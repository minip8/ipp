import type { LspCompletionItem, LspDiagnostic, LspLanguage, LspRange } from '@ipp/contracts';
import type * as MonacoNS from 'monaco-editor';
import { wsBaseUrl } from '@/lib/env';
import { LspClient } from './lsp-client';
import type { Monaco } from './monaco-loader';

const MARKERS = 'language-server';

const TRIGGERS: Record<LspLanguage, { completion: string[]; signature: string[] }> = {
  cpp: { completion: ['.', '>', ':'], signature: ['(', ',', '{', '<'] },
  python: { completion: ['.'], signature: ['(', ','] },
};

/** LSP's CompletionItemKind, from 1. Monaco has the same kinds under other numbers. */
const KINDS = [
  'Text',
  'Method',
  'Function',
  'Constructor',
  'Field',
  'Variable',
  'Class',
  'Interface',
  'Module',
  'Property',
  'Unit',
  'Value',
  'Enum',
  'Keyword',
  'Snippet',
  'Color',
  'File',
  'Reference',
  'Folder',
  'EnumMember',
  'Constant',
  'Struct',
  'Event',
  'Operator',
  'TypeParameter',
] as const;

type Item = MonacoNS.languages.CompletionItem & { from?: { completion: number; index: number } };

/** Adds completion, signatures, hover, go to definition and live errors to one model. */
export function attachLanguageServer(o: {
  monaco: Monaco;
  editor: MonacoNS.editor.IStandaloneCodeEditor;
  model: MonacoNS.editor.ITextModel;
  language: LspLanguage;
  padId: string;
  getTicket: () => Promise<string>;
  showErrors: boolean;
}): () => void {
  const { monaco, editor, model, language } = o;
  const client = new LspClient({
    language,
    url: (ticket) => `${wsBaseUrl()}/ws/pads/${o.padId}/lsp?ticket=${encodeURIComponent(ticket)}`,
    getTicket: o.getTicket,
    getText: () => model.getValue(monaco.editor.EndOfLinePreference.LF),
    onDiagnostics: (items) => {
      if (o.showErrors && !model.isDisposed())
        monaco.editor.setModelMarkers(
          model,
          MARKERS,
          items.map((d) => toMarker(monaco, d)),
        );
    },
  });

  const at = (p: MonacoNS.IPosition) => ({ line: p.lineNumber - 1, character: p.column - 1 });
  const toItem = (
    i: LspCompletionItem,
    word: MonacoNS.IRange,
    from: { completion: number; index: number },
  ): Item => ({
    label:
      i.signature || i.description
        ? { label: i.label, detail: i.signature, description: i.description }
        : i.label,
    kind: monaco.languages.CompletionItemKind[KINDS[i.kind - 1] ?? 'Text'],
    insertText: i.insertText,
    insertTextRules: i.snippet
      ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
      : undefined,
    range: i.range ? toRange(i.range) : word,
    sortText: i.sortText,
    filterText: i.filterText,
    documentation: i.documentation ? { value: i.documentation } : undefined,
    // The cursor lands between the parentheses: show what goes there.
    command: /\(.*\$/.test(i.insertText)
      ? { id: 'editor.action.triggerParameterHints', title: '' }
      : undefined,
    from,
  });

  const { languages } = monaco;
  const disposables = [
    editor.onDidFocusEditorText(() => client.wake()),
    model.onDidChangeContent(() => {
      client.changed();
      // Not for a collaborator's edits: whoever only watches needs no server.
      if (editor.hasTextFocus()) client.wake();
    }),
    languages.registerCompletionItemProvider(language, {
      triggerCharacters: TRIGGERS[language].completion,
      async provideCompletionItems(m, position, context) {
        if (m !== model) return null;
        const { id, value } = await client.ask({
          type: 'completion',
          position: at(position),
          trigger: context.triggerCharacter,
        });
        // Null, not an empty list, lets Monaco fall back to words from the file.
        if (!value) return null;
        const w = m.getWordUntilPosition(position);
        const word = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: w.startColumn,
          endColumn: position.column,
        };
        return {
          incomplete: value.incomplete,
          suggestions: value.items.map((i, index) => toItem(i, word, { completion: id, index })),
        };
      },
      async resolveCompletionItem(item: Item) {
        if (!item.from || item.documentation) return item;
        const { value } = await client.ask({ type: 'resolve', ...item.from });
        return value
          ? {
              ...item,
              detail: value.detail,
              documentation: value.documentation ? { value: value.documentation } : undefined,
            }
          : item;
      },
    }),
    languages.registerSignatureHelpProvider(language, {
      signatureHelpTriggerCharacters: TRIGGERS[language].signature,
      signatureHelpRetriggerCharacters: [')'],
      async provideSignatureHelp(m, position) {
        if (m !== model) return null;
        const { value } = await client.ask({ type: 'signature', position: at(position) });
        if (!value) return null;
        return {
          value: {
            activeSignature: value.activeSignature,
            activeParameter: value.activeParameter,
            signatures: value.signatures.map((s) => ({
              label: s.label,
              documentation: s.documentation ? { value: s.documentation } : undefined,
              activeParameter: s.activeParameter,
              parameters: s.parameters.map((label) => ({ label })),
            })),
          },
          dispose() {},
        };
      },
    }),
    languages.registerHoverProvider(language, {
      async provideHover(m, position) {
        if (m !== model) return null;
        const { value } = await client.ask({ type: 'hover', position: at(position) });
        return value
          ? {
              contents: [{ value: value.markdown }],
              range: value.range ? toRange(value.range) : undefined,
            }
          : null;
      },
    }),
    languages.registerDefinitionProvider(language, {
      async provideDefinition(m, position) {
        if (m !== model) return null;
        const { value } = await client.ask({ type: 'definition', position: at(position) });
        return value ? { uri: m.uri, range: toRange(value) } : null;
      },
    }),
  ];
  if (editor.hasTextFocus()) client.wake();

  return () => {
    for (const d of disposables) d.dispose();
    client.dispose();
  };
}

const toRange = (r: LspRange): MonacoNS.IRange => ({
  startLineNumber: r.start.line + 1,
  startColumn: r.start.character + 1,
  endLineNumber: r.end.line + 1,
  endColumn: r.end.character + 1,
});

function toMarker(monaco: Monaco, d: LspDiagnostic): MonacoNS.editor.IMarkerData {
  const severity = {
    error: monaco.MarkerSeverity.Error,
    warning: monaco.MarkerSeverity.Warning,
    info: monaco.MarkerSeverity.Info,
    hint: monaco.MarkerSeverity.Hint,
  }[d.severity];
  return { ...toRange(d.range), severity, message: d.message };
}
