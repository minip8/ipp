/** From a language server's answers to the contract's: field by field, so nothing else gets out. */
import type {
  LspCompletion,
  LspDiagnostic,
  LspHover,
  LspRange,
  LspResolved,
  LspSignatureHelp,
} from '@ipp/contracts';

const MAX_ITEMS = 200;
const MAX_DOC_CHARS = 8000;

type Doc = string | { value?: string; kind?: string; language?: string };

export type RawItem = {
  label: string;
  labelDetails?: { detail?: string; description?: string };
  kind?: number;
  detail?: string;
  documentation?: Doc;
  insertText?: string;
  insertTextFormat?: number;
  textEdit?: { newText: string; range: LspRange };
  sortText?: string;
  filterText?: string;
};
type RawCompletion = RawItem[] | { items?: RawItem[]; isIncomplete?: boolean } | null;
type RawSignature = {
  label: string;
  documentation?: Doc;
  parameters?: { label: string | [number, number] }[];
  activeParameter?: number;
};
type RawSignatureHelp = {
  signatures?: RawSignature[];
  activeSignature?: number;
  activeParameter?: number;
} | null;
type RawLocation = {
  uri?: string;
  range?: LspRange;
  targetUri?: string;
  targetSelectionRange?: LspRange;
};

function docText(d: Doc | undefined): string | undefined {
  const text = typeof d === 'string' ? d : d?.value;
  if (!text) return undefined;
  const body = typeof d === 'object' && d.language ? `\`\`\`${d.language}\n${text}\n\`\`\`` : text;
  return body.length > MAX_DOC_CHARS ? `${body.slice(0, MAX_DOC_CHARS)}…` : body;
}

export function rawItems(raw: unknown): RawItem[] {
  const r = raw as RawCompletion;
  return (Array.isArray(r) ? r : (r?.items ?? [])).slice(0, MAX_ITEMS);
}

export function completion(raw: unknown): LspCompletion | null {
  const items = rawItems(raw);
  if (items.length === 0) return null;
  const r = raw as RawCompletion;
  return {
    incomplete:
      !Array.isArray(r) && (r?.isIncomplete === true || (r?.items?.length ?? 0) > MAX_ITEMS),
    items: items.map((i) => ({
      // clangd pads labels to line up its "will insert an #include" dot.
      label: i.label.trim(),
      signature: i.labelDetails?.detail || undefined,
      description: i.labelDetails?.description || undefined,
      kind: i.kind ?? 1,
      insertText: i.textEdit?.newText ?? i.insertText ?? i.label.trim(),
      snippet: i.insertTextFormat === 2,
      range: i.textEdit?.range,
      sortText: i.sortText,
      filterText: i.filterText,
      documentation: docText(i.documentation),
    })),
  };
}

export function resolved(raw: unknown): LspResolved | null {
  const r = raw as RawItem | null;
  return r ? { detail: r.detail || undefined, documentation: docText(r.documentation) } : null;
}

export function hover(raw: unknown): LspHover | null {
  const r = raw as { contents?: Doc | Doc[]; range?: LspRange } | null;
  const parts = Array.isArray(r?.contents) ? r.contents : [r?.contents];
  const markdown = parts
    .map(docText)
    .filter((p) => p !== undefined)
    .join('\n\n');
  return markdown ? { markdown, range: r?.range } : null;
}

export function signatureHelp(raw: unknown): LspSignatureHelp | null {
  const r = raw as RawSignatureHelp;
  if (!r?.signatures?.length) return null;
  return {
    activeSignature: r.activeSignature ?? 0,
    activeParameter: r.activeParameter ?? 0,
    signatures: r.signatures.map((s) => {
      let from = 0;
      return {
        label: s.label,
        documentation: docText(s.documentation),
        activeParameter: s.activeParameter,
        parameters: (s.parameters ?? []).map(({ label }): [number, number] => {
          if (typeof label !== 'string') return label;
          const at = s.label.indexOf(label, from);
          if (at < 0) return [0, 0];
          from = at + label.length;
          return [at, from];
        }),
      };
    }),
  };
}

export function definition(raw: unknown, uri: string): LspRange | null {
  const all = (Array.isArray(raw) ? raw : raw ? [raw] : []) as RawLocation[];
  const here = all.find((l) => (l.uri ?? l.targetUri) === uri);
  return here?.range ?? here?.targetSelectionRange ?? null;
}

const SEVERITY = ['error', 'warning', 'info', 'hint'] as const;

export function diagnostics(raw: unknown): LspDiagnostic[] {
  const list = (raw ?? []) as { range: LspRange; severity?: number; message: string }[];
  return list.slice(0, MAX_ITEMS).map((d) => ({
    range: d.range,
    severity: SEVERITY[(d.severity ?? 1) - 1] ?? 'error',
    message: d.message.slice(0, MAX_DOC_CHARS),
  }));
}
