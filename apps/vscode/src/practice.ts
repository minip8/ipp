/** An interview in a VS Code window: its panel, the document and the marks in it. One per window. */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { parseDiagnostics, type Run } from '@ipp/contracts';
import {
  Interview,
  type Interviewer,
  type InterviewHost,
  type InterviewStart,
  type Place,
} from '@ipp/practice/interview';
import type { AgentId } from '@ipp/practice/interviewer/agents';
import type { FromPanel, RunKind, ToPanel } from '@ipp/practice/messages';
import { PANEL_BODY } from '@ipp/practice/panel-body';
import type { BundledProblem } from '@ipp/practice/problem';
import type { SyncState } from '@ipp/practice/site/site';
import { movedPath } from '@ipp/practice/solutions';
import * as vscode from 'vscode';

export const VIEW = 'interviewpp';
const PASTE_CHARS = 100;

export interface Host extends InterviewHost {
  extensionUri: vscode.Uri;
  /** Compile errors, on the lines they are about. */
  problems: vscode.DiagnosticCollection;
  /** The panel was closed while the feedback was being written. */
  cutShort(id: string, title: string): void;
  /** Something that decides which commands make sense, or how many messages wait. */
  changed(): void;
  closed(practice: Practice): void;
}

export class Practice implements Place {
  readonly problem: BundledProblem;
  private readonly interview: Interview;
  private readonly panel: vscode.WebviewPanel;
  private readonly subscriptions: vscode.Disposable[] = [];
  /** Messages that came while the panel was behind another tab. */
  unseen = 0;
  private disposed = false;

  constructor(
    private readonly host: Host,
    start: InterviewStart,
    revived?: vscode.WebviewPanel,
  ) {
    const { problem } = start;
    this.problem = problem;
    const dist = vscode.Uri.joinPath(host.extensionUri, 'dist');
    const options = { enableScripts: true, localResourceRoots: [dist] };
    this.panel =
      revived ??
      vscode.window.createWebviewPanel(
        VIEW,
        problem.title,
        { viewColumn: vscode.ViewColumn.Two, preserveFocus: true },
        { ...options, retainContextWhenHidden: true },
      );
    this.panel.webview.options = options;
    this.panel.title = problem.title; // a panel brought back has the mark it had
    this.interview = new Interview(host, this, start);
    this.subscriptions.push(
      this.panel.onDidDispose(() => {
        const cut = this.interview.writingFeedback && !this.disposed;
        this.dispose();
        if (cut) host.cutShort(this.id, problem.title);
      }),
      this.panel.webview.onDidReceiveMessage((m: FromPanel) => this.receive(m)),
      vscode.workspace.onDidChangeTextDocument((e) => this.edited(e)),
      this.panel.onDidChangeViewState(() => this.seen()),
    );
    this.panel.webview.html = page(this.panel.webview, dist);
  }

  get language() {
    return this.interview.language;
  }
  get file(): string {
    return this.interview.file;
  }
  get ended(): boolean {
    return this.interview.ended;
  }
  get busy(): boolean {
    return this.interview.busy;
  }
  get writingFeedback(): boolean {
    return this.interview.writingFeedback;
  }
  get talking(): boolean {
    return this.interview.talking;
  }
  get interviewer(): Interviewer {
    return this.interview.interviewer;
  }
  get id(): string {
    return this.interview.id;
  }

  talk(): void {
    this.panel.reveal(undefined, false);
    this.send({ type: 'focusInput' });
  }

  async reveal(): Promise<void> {
    this.panel.reveal(undefined, true);
    // With the solution closed, the panel has moved to the first column: do not cover it.
    if (this.ended && !existsSync(this.file)) return;
    const alone = this.panel.viewColumn === vscode.ViewColumn.One;
    await vscode.window.showTextDocument(vscode.Uri.file(this.file), {
      viewColumn: alone ? vscode.ViewColumn.Beside : vscode.ViewColumn.One,
    });
  }

  moved(from: string, to: string): void {
    const file = movedPath(this.file, from, to);
    if (!file) return;
    this.host.problems.clear();
    this.interview.moved(file);
    this.host.changed();
  }

  run(mode: RunKind): Promise<void> {
    return this.interview.run(mode);
  }

  stopRun(): void {
    this.interview.stopRun();
  }

  synced(s: SyncState): void {
    this.interview.synced(s);
  }

  agentLoginClosed(agent: AgentId): Promise<void> {
    return this.interview.agentLoginClosed(agent);
  }

  /** Looked up each time: closing the tab ends a document, and reopening makes another. */
  private document(): vscode.TextDocument | undefined {
    const uri = vscode.Uri.file(this.file).toString();
    return vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri);
  }

  private async receive(m: FromPanel): Promise<void> {
    try {
      await this.interview.receive(m);
    } catch (err) {
      this.host.log('error', String((err as Error).stack));
      void vscode.window.showErrorMessage(`interview++: ${(err as Error).message}`);
    }
  }

  // --- Place

  send(m: ToPanel): void {
    if (!this.disposed) void this.panel.webview.postMessage(m);
  }

  readCode(): string | null {
    const open = this.document();
    if (open) return open.getText();
    return existsSync(this.file) ? readFileSync(this.file, 'utf8') : null;
  }

  async save(): Promise<void> {
    await this.document()?.save();
  }

  async copy(text: string): Promise<void> {
    await vscode.env.clipboard.writeText(text);
  }

  async confirmEnd(question: string, detail: string): Promise<boolean> {
    const end = 'End and get feedback';
    return (await vscode.window.showWarningMessage(question, { modal: true, detail }, end)) === end;
  }

  changed(): void {
    this.host.changed();
  }

  runStarts(): void {
    if (!this.panel.visible) this.panel.reveal(undefined, true);
    this.host.problems.clear();
  }

  async goTo(line: number, column: number | null): Promise<void> {
    const uri = vscode.Uri.file(this.file);
    const shown = vscode.window.visibleTextEditors.find(
      (e) => e.document.uri.toString() === uri.toString(),
    );
    const at = new vscode.Position(Math.max(0, line - 1), Math.max(0, (column ?? 1) - 1));
    await vscode.window.showTextDocument(uri, {
      viewColumn: shown?.viewColumn ?? vscode.ViewColumn.One,
      selection: new vscode.Range(at, at),
    });
  }

  ran(run: Run, source: string): void {
    const document = this.document();
    // Edited meanwhile, the lines may be others.
    if (!document || document.getText() !== source) return;
    this.host.problems.set(
      document.uri,
      parseDiagnostics(run).map((d) => {
        const line = document.lineAt(Math.min(Math.max(d.line, 1), document.lineCount) - 1);
        const start = line.firstNonWhitespaceCharacterIndex;
        // Compilers disagree on how wide a tab is.
        const exact =
          d.column !== null && !line.text.includes('\t') && d.column <= line.text.length
            ? new vscode.Position(line.lineNumber, d.column - 1)
            : null;
        const range = exact
          ? (document.getWordRangeAtPosition(exact) ?? new vscode.Range(exact, line.range.end))
          : new vscode.Range(line.range.start.with(undefined, start), line.range.end);
        const found = new vscode.Diagnostic(
          range,
          d.message,
          d.severity === 'warning'
            ? vscode.DiagnosticSeverity.Warning
            : vscode.DiagnosticSeverity.Error,
        );
        found.source = 'interview++';
        return found;
      }),
    );
  }

  arrived(): void {
    if (this.panel.visible || this.disposed) return;
    this.unseen++;
    this.panel.title = `● ${this.problem.title}`;
    this.host.changed();
  }

  private seen(): void {
    if (!this.panel.visible || !this.unseen) return;
    this.unseen = 0;
    this.panel.title = this.problem.title;
    this.host.changed();
  }

  private edited(e: vscode.TextDocumentChangeEvent): void {
    if (e.document !== this.document() || e.contentChanges.length === 0) return;
    this.host.problems.clear();
    this.interview.codeChanged();
    if (e.reason !== undefined) return; // undo and redo bring back text, they do not paste it
    const added = Math.max(...e.contentChanges.map((c) => c.text.length - c.rangeLength));
    if (added >= PASTE_CHARS) this.interview.pasted(added);
  }

  /** Ends everything that runs. The panel stays, so VS Code can bring it back after a reload. */
  stop(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.host.problems.clear();
    void this.interview.stop();
    for (const s of this.subscriptions) s.dispose();
    this.host.closed(this);
  }

  dispose(): void {
    this.stop();
    this.panel.dispose();
  }
}

function page(webview: vscode.Webview, dist: vscode.Uri): string {
  const nonce = randomBytes(16).toString('hex');
  const file = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(dist, name));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
<link rel="stylesheet" href="${file('webview.css')}">
<title>interview++</title>
</head>
<body>
${PANEL_BODY}
<script nonce="${nonce}" src="${file('webview.js')}"></script>
</body>
</html>`;
}
