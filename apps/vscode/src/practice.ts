/** The panel of one interview: the problem, the tests and the conversation. One per window. */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JudgeResult, Language, Run } from '@ipp/contracts';
import MarkdownIt from 'markdown-it';
import * as vscode from 'vscode';
import { AcpModelClient } from './interviewer/acp-model';
import { AGENTS, type AgentId, type AgentLaunch } from './interviewer/agents';
import type { FromPanel, ToPanel } from './messages';
import type { BundledProblem } from './problem';
import { RunCancelled, runTests } from './runner/run-tests';
import type { SavedSessions, SessionState } from './saved-sessions';
import { PracticeSession } from './session';
import type { SyncState } from './site/site';
import { movedPath } from './solutions';

export const VIEW = 'interviewpp';
const PASTE_CHARS = 100;
const markdown = new MarkdownIt({ html: false, linkify: false });

export interface Host {
  extensionUri: vscode.Uri;
  output: vscode.LogOutputChannel;
  sessions: SavedSessions;
  /** The user's own tools, as set. Empty: look for one. */
  tools(): { python: string; cpp: string; javaHome: string };
  /** For what is worth keeping between runs. */
  storage: string;
  launch(agent: AgentId): AgentLaunch;
  signInAgent(agent: AgentId): void;
  signInSite(): Promise<void>;
  /** Saves a run to the user's account, now or later. */
  record(run: Run, source: string): Promise<SyncState>;
  closed(practice: Practice): void;
}

export interface PracticeStart {
  problem: BundledProblem;
  language: Language;
  agent: AgentId;
  file: string;
  restore?: SessionState;
}

export class Practice {
  readonly problem: BundledProblem;
  readonly language: Language;
  readonly agent: AgentId;
  private file: string;
  private readonly panel: vscode.WebviewPanel;
  private readonly model: AcpModelClient;
  private readonly subscriptions: vscode.Disposable[] = [];
  private readonly session: PracticeSession;
  private running: AbortController | null = null;
  private progress = { done: 0, total: 0, stage: null as string | null };
  private finishing = false;
  private lastRun: JudgeResult | null = null;
  private lastCode = '';
  private saved: ToPanel | null = null;
  private disposed = false;

  constructor(
    private readonly host: Host,
    { problem, language, agent, file, restore }: PracticeStart,
    revived?: vscode.WebviewPanel,
  ) {
    this.problem = problem;
    this.language = language;
    this.agent = agent;
    this.file = file;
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
    // Launched afresh for each session, so a changed setting applies.
    this.model = new AcpModelClient(
      AGENTS[agent].label,
      () => host.launch(agent),
      (line) => host.output.info(`agent: ${line}`),
    );
    this.session = this.open(restore);
    if (!restore) host.sessions.create(problem, this.state());
    this.subscriptions.push(
      this.panel.onDidDispose(() => this.dispose()),
      this.panel.webview.onDidReceiveMessage((m: FromPanel) => this.receive(m)),
      vscode.workspace.onDidChangeTextDocument((e) => this.edited(e)),
    );
    this.panel.webview.html = page(this.panel.webview, dist);
  }

  get ended(): boolean {
    return this.session.ended;
  }

  get busy(): boolean {
    return this.running !== null;
  }

  get id(): string {
    return this.session.pad.id;
  }

  async reveal(): Promise<void> {
    this.panel.reveal(undefined, true);
    // With the solution closed, the panel has moved to the first column: do not cover it.
    const alone = this.panel.viewColumn === vscode.ViewColumn.One;
    await vscode.window.showTextDocument(vscode.Uri.file(this.file), {
      viewColumn: alone ? vscode.ViewColumn.Beside : vscode.ViewColumn.One,
    });
  }

  moved(from: string, to: string): void {
    const file = movedPath(this.file, from, to);
    if (!file) return;
    this.file = file;
    this.save();
  }

  private state(): SessionState {
    const { pad, transcript, runs, notes, assessment } = this.session;
    return {
      v: 1,
      agent: this.agent,
      file: this.file,
      savedAt: Date.now(),
      pad,
      transcript,
      runs,
      notes,
      assessment,
    };
  }

  private save(): void {
    try {
      this.host.sessions.save(this.state());
    } catch (err) {
      this.host.output.warn(`The interview could not be saved: ${String(err)}`);
    }
  }

  /** Looked up each time: closing the tab ends a document, and reopening makes another. */
  private document(): vscode.TextDocument | undefined {
    const uri = vscode.Uri.file(this.file).toString();
    return vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri);
  }

  private readCode(): string {
    const open = this.document();
    if (open) this.lastCode = open.getText();
    else if (existsSync(this.file)) this.lastCode = readFileSync(this.file, 'utf8');
    else throw new Error(`Your solution file is gone: ${this.file}`);
    return this.lastCode;
  }

  private post(m: ToPanel): void {
    if (!this.disposed) void this.panel.webview.postMessage(m);
  }

  private async receive(m: FromPanel): Promise<void> {
    try {
      await this.handle(m);
    } catch (err) {
      this.host.output.error(err as Error);
      void vscode.window.showErrorMessage(`interview++: ${(err as Error).message}`);
    }
  }

  private async handle(m: FromPanel): Promise<void> {
    switch (m.type) {
      case 'ready':
        this.fill();
        break;
      case 'say':
        this.session.say(m.text);
        break;
      case 'run':
        await this.run(m.mode);
        break;
      case 'stop':
        this.running?.abort();
        break;
      case 'reveal':
        this.revealTest(m.id);
        break;
      case 'signIn':
        this.host.signInAgent(this.agent);
        break;
      case 'signInSite':
        await this.host.signInSite();
        break;
      case 'finish':
        await this.finish();
        break;
    }
  }

  /** Everything the panel shows. It asks again when it is moved to another window. */
  private fill(): void {
    const { session } = this;
    this.post({
      type: 'init',
      title: this.problem.title,
      difficulty: this.problem.difficulty,
      statementHtml: markdown.render(this.problem.statement),
      agent: AGENTS[this.agent].label,
      session: this.id,
      ended: session.ended,
    });
    for (const { id, role, text } of session.transcript)
      this.post({ type: 'message', message: { id, role, text }, html: markdown.render(text) });
    if (this.running) this.post({ type: 'running', ...this.progress });
    else if (session.runs[0]) this.post({ type: 'run', run: session.runs[0] });
    if (this.saved) this.post(this.saved);
    if (this.finishing) this.post({ type: 'finishing' });
    else if (session.assessment) this.post({ type: 'feedback', assessment: session.assessment });
  }

  private async finish(): Promise<void> {
    if (this.finishing) return;
    this.finishing = true;
    this.post({ type: 'finishing' });
    let assessment = null;
    try {
      assessment = await this.session.finish();
    } finally {
      this.finishing = false;
      this.post({ type: 'feedback', assessment });
    }
  }

  private open(restore: SessionState | undefined): PracticeSession {
    return new PracticeSession({
      problem: this.problem,
      language: this.language,
      model: this.model,
      provider: AGENTS[this.agent].provider,
      ...(restore ? { restore } : {}),
      readCode: () => {
        try {
          return this.readCode();
        } catch {
          return this.lastCode; // the conversation goes on without the file; tests say it is gone
        }
      },
      onChange: () => this.save(),
      log: (line) => this.host.output.debug(line),
      onEvent: (e) => {
        if (e.type === 'message') {
          const { id, role, text } = e.message;
          this.post({ type: 'message', message: { id, role, text }, html: markdown.render(text) });
        } else if (e.type === 'problem')
          this.post({
            type: 'notice',
            text: e.text,
            signIn: /not signed in|log ?in|\bauth(entication|orization)?\b|\b401\b/i.test(e.text),
          });
        else this.post(e);
      },
    });
  }

  private edited(e: vscode.TextDocumentChangeEvent): void {
    if (e.document !== this.document() || e.contentChanges.length === 0 || this.ended) return;
    this.session.codeChanged();
    if (e.reason !== undefined) return; // undo and redo bring back text, they do not paste it
    const added = Math.max(...e.contentChanges.map((c) => c.text.length - c.rangeLength));
    if (added >= PASTE_CHARS) this.session.pasted(added);
  }

  private async run(mode: 'samples' | 'submit'): Promise<void> {
    if (this.running) return;
    const tests = this.problem.tests.filter((t) => mode === 'submit' || !t.hidden);
    this.running = new AbortController();
    const onProgress = (done: number, total: number, stage: string | null = null) => {
      this.progress = { done, total, stage };
      this.post({ type: 'running', ...this.progress });
    };
    onProgress(0, tests.length);
    let run: Run;
    let source: string;
    try {
      await this.document()?.save();
      source = this.readCode();
      const result = await runTests({
        problem: this.problem,
        language: this.language,
        source,
        tests,
        ...this.host.tools(),
        assets: join(this.host.extensionUri.fsPath, 'dist', 'drivers'),
        storage: this.host.storage,
        signal: this.running.signal,
        onProgress,
        onStage: (stage) => onProgress(0, tests.length, stage),
      });
      this.lastRun = result;
      run = this.session.runFinished(result, mode);
      this.post({ type: 'run', run });
    } catch (err) {
      if (!(err instanceof RunCancelled)) this.host.output.error(err as Error);
      this.post({ type: 'runFailed', text: (err as Error).message });
      return;
    } finally {
      this.running = null;
    }
    this.synced(await this.host.record(run, source));
  }

  synced(s: SyncState): void {
    this.saved = {
      type: 'saved',
      text: syncLine(s),
      signIn: s.state === 'signedOut' || s.state === 'expired',
    };
    this.post(this.saved);
  }

  private revealTest(id: string): void {
    const test = this.problem.tests.find((t) => t.id === id);
    if (!test) return;
    const got = this.lastRun?.tests.find((t) => t.id === id);
    const clip = (v: unknown) => {
      const s = JSON.stringify(v);
      return s.length > 2000 ? `${s.slice(0, 2000)}… (${s.length} characters)` : s;
    };
    this.post({
      type: 'revealed',
      test: {
        id,
        input: clip(test.calls.map((c) => c.args)),
        expected: clip(test.expected),
        got: got?.actual ? clip(got.actual) : (got?.message ?? null),
      },
    });
  }

  /** Ends everything that runs. The panel stays, so VS Code can bring it back after a reload. */
  stop(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running?.abort();
    if (!this.ended) this.save();
    this.session.dispose();
    this.model.dispose();
    for (const s of this.subscriptions) s.dispose();
    this.host.closed(this);
  }

  dispose(): void {
    this.stop();
    this.panel.dispose();
  }
}

function syncLine(s: SyncState): string {
  const runs = (n: number) => (n === 1 ? '1 run' : `${n} runs`);
  switch (s.state) {
    case 'signedOut':
      return 'Sign in to the website to save your solves.';
    case 'expired':
      return `The website signed you out. Sign in again to save ${runs(s.waiting)}.`;
    case 'waiting':
      return `${runs(s.waiting)} not saved to your account yet. This is tried again on its own.`;
    case 'saved':
      return 'Saved to your account.';
    case 'refused':
      return `Not saved to your account: ${s.reason}`;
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
<main>
<section><h1 id="title"></h1><span id="difficulty" class="difficulty"></span><div id="statement"></div></section>
<section id="tests">
<div class="bar"><button id="samples">Run samples</button><button id="submit">Submit</button><button id="stop" class="quiet" hidden>Stop</button><button id="finish" class="quiet">Finish and get feedback</button></div>
<div id="results" aria-live="polite"></div>
<p id="saved" aria-live="polite"></p>
</section>
<section id="chat">
<div id="log" aria-live="polite"></div>
<div id="thinking" class="bar" hidden></div>
<form id="form"><textarea id="input" rows="2" aria-label="Message to the interviewer" placeholder="Talk to the interviewer"></textarea><button>Send</button></form>
</section>
</main>
<script nonce="${nonce}" src="${file('webview.js')}"></script>
</body>
</html>`;
}
