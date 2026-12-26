/** The panel of one interview: the problem, the tests and the conversation. One per window. */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
  type CustomTest,
  type JudgeTestResult,
  type Language,
  parseDiagnostics,
  type Run,
} from '@ipp/contracts';
import MarkdownIt from 'markdown-it';
import * as vscode from 'vscode';
import { CustomTestError, customText, parseCustom } from './custom';
import { feedbackMarkdown } from './feedback';
import { AcpModelClient } from './interviewer/acp-model';
import { AGENTS, type AgentId, type AgentLaunch } from './interviewer/agents';
import { explain } from './interviewer/trouble';
import type { Clock, FromPanel, RunKind, ToPanel, Trouble } from './messages';
import { MissingTool } from './missing';
import type { BundledProblem } from './problem';
import { aboutView, hiddenTest, type RunView, runView } from './results';
import { RunCancelled, runTests } from './runner/run-tests';
import type { SavedSessions, SessionState } from './saved-sessions';
import { PracticeSession, RECENT_RUNS, type SessionEvent, type Terms } from './session';
import type { SyncState } from './site/site';
import { movedPath } from './solutions';

export const VIEW = 'interviewpp';
const PASTE_CHARS = 100;
const STREAM_MS = 100;
const markdown = new MarkdownIt({ html: false, linkify: false });

export type Interviewer = SessionState['agent'];

export interface Host {
  extensionUri: vscode.Uri;
  output: vscode.LogOutputChannel;
  /** Compile errors, on the lines they are about. */
  problems: vscode.DiagnosticCollection;
  sessions: SavedSessions;
  /** The user's own tools, as set. Empty: look for one. */
  tools(): { python: string; cpp: string; javaHome: string };
  /** How new interviews are held, as set. */
  terms(): Terms;
  /** For what is worth keeping between runs. */
  storage: string;
  launch(agent: AgentId): AgentLaunch;
  signInAgent(agent: AgentId): void;
  installed(agent: AgentId): boolean;
  signInSite(): Promise<void>;
  /** Opens the page that says how to install it, or its setting. */
  fix(missing: MissingTool, how: 'install' | 'settings'): Promise<void>;
  /** From an interview that is over to the next one. */
  next(what: 'choose' | 'again' | 'site', slug: string): Promise<void>;
  /** The panel was closed while the feedback was being written. */
  cutShort(id: string, title: string): void;
  /** Saves a run to the user's account, now or later. */
  record(run: Run, source: string): Promise<SyncState>;
  /** Something that decides which commands make sense, or how many messages wait. */
  changed(): void;
  closed(practice: Practice): void;
}

export interface PracticeStart {
  problem: BundledProblem;
  language: Language;
  agent: Interviewer;
  file: string;
  restore?: SessionState;
}

export class Practice {
  readonly problem: BundledProblem;
  readonly language: Language;
  private agent: Interviewer;
  file: string;
  private readonly panel: vscode.WebviewPanel;
  /** Null without an interviewer. */
  private model: AcpModelClient | null;
  private readonly subscriptions: vscode.Disposable[] = [];
  private session: PracticeSession;
  private running: AbortController | null = null;
  private progress = { done: 0, total: 0, stage: null as string | null };
  private finishing = false;
  private asking = false;
  /** Messages that came while the panel was behind another tab. */
  unseen = 0;
  private trouble: Trouble | null = null;
  private streaming: { id: string; text: string; timer: NodeJS.Timeout | undefined } | null = null;
  private missing: MissingTool | null = null;
  private shown: RunView | null = null;
  /** Of the run that is shown, with what the hidden tests got. */
  private results: JudgeTestResult[] = [];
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
    this.panel.title = problem.title; // a panel brought back has the mark it had
    this.model = this.connect(agent);
    this.session = this.open(restore);
    // What a test of the user's own asked for is not kept.
    const last = this.session.runs.find((r) => r.mode !== 'custom');
    if (last) this.shown = runView(last, problem, basename(file));
    if (!restore) host.sessions.create(problem, this.state());
    this.subscriptions.push(
      this.panel.onDidDispose(() => {
        const cut = this.finishing && !this.disposed;
        this.dispose();
        if (cut) host.cutShort(this.id, problem.title);
      }),
      this.panel.webview.onDidReceiveMessage((m: FromPanel) => this.receive(m)),
      vscode.workspace.onDidChangeTextDocument((e) => this.edited(e)),
      this.panel.onDidChangeViewState(() => this.seen()),
    );
    this.panel.webview.html = page(this.panel.webview, dist);
  }

  get ended(): boolean {
    return this.session.ended;
  }

  get busy(): boolean {
    return this.running !== null;
  }

  get writingFeedback(): boolean {
    return this.finishing;
  }

  /** There is someone to write to. */
  get talking(): boolean {
    return this.agent !== 'none' && !this.ended;
  }

  get interviewer(): Interviewer {
    return this.agent;
  }

  get id(): string {
    return this.session.pad.id;
  }

  /** The agent is started afresh for each session, so a changed setting applies. */
  private connect(agent: Interviewer): AcpModelClient | null {
    if (agent === 'none') return null;
    return new AcpModelClient(
      AGENTS[agent].label,
      () => this.host.launch(agent),
      (line) => this.host.output.info(`agent: ${line}`),
    );
  }

  talk(): void {
    this.panel.reveal(undefined, false);
    this.post({ type: 'focusInput' });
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
    this.file = file;
    this.save();
    this.host.changed();
  }

  private state(): SessionState {
    const { pad, transcript, runs, notes, assessment, endCode } = this.session;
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
      endCode,
    };
  }

  private save(): void {
    if (this.disposed) return; // its data may have been removed since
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
      case 'custom':
        await this.runCustom(m.text);
        break;
      case 'stop':
        this.stopRun();
        break;
      case 'fix':
        if (this.missing) await this.host.fix(this.missing, m.with);
        break;
      case 'reveal':
        this.revealTest(m.nth);
        break;
      case 'goto':
        await this.goTo(m.line, m.column);
        break;
      case 'signIn':
        if (this.agent !== 'none') this.host.signInAgent(this.agent);
        break;
      case 'retry':
        await this.retry();
        break;
      case 'switchAgent':
        await this.switchAgent();
        break;
      case 'showLog':
        this.host.output.show();
        break;
      case 'signInSite':
        await this.host.signInSite();
        break;
      case 'finish':
        await this.finish();
        break;
      case 'copyFeedback':
        if (this.session.assessment)
          await vscode.env.clipboard.writeText(
            feedbackMarkdown(this.problem.title, this.session.assessment),
          );
        break;
      case 'next':
        await this.host.next(m.what, this.problem.slug);
        break;
    }
  }

  /** Everything the panel shows. It asks again when it is moved to another window. */
  private fill(): void {
    const { session } = this;
    const first = this.problem.tests.find((t) => !t.hidden) ?? { ctorArgs: [], calls: [] };
    this.post({
      type: 'init',
      title: this.problem.title,
      difficulty: this.problem.difficulty,
      statementHtml: markdown.render(this.problem.statement),
      about: aboutView(this.problem, this.language),
      custom: customText(this.problem.signature, first),
      agent: this.agent === 'none' ? null : AGENTS[this.agent].label,
      session: this.id,
      ended: session.ended,
      clock: this.clock(),
    });
    for (const { id, role, text } of session.transcript)
      this.post({
        type: 'message',
        message: { id, role, text },
        html: markdown.render(text),
        old: true,
      });
    if (this.running) this.post({ type: 'running', ...this.progress });
    else if (this.shown) this.post({ type: 'run', run: this.shown });
    if (this.saved) this.post(this.saved);
    if (this.trouble) this.post({ type: 'trouble', trouble: this.trouble });
    if (this.finishing) this.post({ type: 'finishing', clock: this.clock() });
    else if (session.assessment) this.post({ type: 'feedback', assessment: session.assessment });
  }

  private async goTo(line: number, column: number | null): Promise<void> {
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

  private mark(run: Run, source: string): void {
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

  private clock(): Clock {
    const { startedAt, endedAt, durationMin } = this.session.pad;
    const until = endedAt ? Date.parse(endedAt) : Date.now();
    return {
      elapsedMs: until - Date.parse(startedAt),
      limitMin: durationMin,
      running: !endedAt,
    };
  }

  private async confirmEnd(): Promise<boolean> {
    const { runs, pad } = this.session;
    const min = Math.floor((Date.now() - Date.parse(pad.startedAt)) / 60_000);
    const last = runs.find((r) => r.mode === 'submit');
    const end = 'End and get feedback';
    const picked = await vscode.window.showWarningMessage(
      `End the interview on ${this.problem.title}?`,
      {
        modal: true,
        detail: [
          last
            ? last.verdict === 'accepted'
              ? 'Your last submission passed every test.'
              : 'Your last submission did not pass every test.'
            : runs.length < RECENT_RUNS
              ? 'You have not submitted yet.'
              : '',
          `You have worked for ${min < 1 ? 'less than a minute' : min === 1 ? '1 minute' : `${min} minutes`}. The conversation cannot be continued afterwards.`,
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
      end,
    );
    return picked === end;
  }

  private async finish(): Promise<void> {
    if (this.agent === 'none' || this.finishing || this.asking) return;
    if (!this.ended) {
      this.asking = true;
      const sure = await this.confirmEnd().finally(() => {
        this.asking = false;
      });
      if (!sure || this.disposed) return;
    }
    this.finishing = true;
    this.endStream();
    this.setTrouble(null);
    let assessment = null;
    try {
      const work = this.session.finish();
      this.post({ type: 'finishing', clock: this.clock() });
      this.host.changed();
      assessment = await work;
    } finally {
      this.finishing = false;
      this.post({ type: 'feedback', assessment });
      if (assessment) this.arrived();
      if (!assessment) this.failed(this.model?.lastError ?? null, 'The feedback was not written.');
    }
  }

  /** `error`: null when the agent did answer, but not with something that can be used. */
  private failed(error: Error | null, first = ''): void {
    if (this.agent === 'none' || this.disposed) return;
    const { label } = AGENTS[this.agent];
    if (error) this.host.output.warn(`${label}: ${error.message}`);
    const { text, signIn } = explain(label, error);
    const other = this.other();
    this.setTrouble({
      text: [first, text].filter(Boolean).join(' '),
      signIn,
      other: other && AGENTS[other].label,
    });
  }

  private setTrouble(trouble: Trouble | null): void {
    this.trouble = trouble;
    this.post({ type: 'trouble', trouble });
  }

  private other(): AgentId | null {
    const other = this.agent === 'claude' ? 'codex' : 'claude';
    return this.host.installed(other) ? other : null;
  }

  /** The user may have signed in to it since. */
  async agentLoginClosed(agent: AgentId): Promise<void> {
    if (agent === this.agent && this.trouble?.signIn) await this.retry();
  }

  private async retry(): Promise<void> {
    // Pressed twice, it would ask twice.
    if (!this.trouble) return;
    // A new process reads a login the user has made since.
    if (this.trouble.signIn) this.model?.dispose();
    this.setTrouble(null);
    if (this.ended) await this.finish();
    else this.session.retry();
  }

  private async switchAgent(): Promise<void> {
    const other = this.other();
    if (!other || !this.trouble) return;
    const state = this.state();
    if (!this.ended) this.session.dispose();
    this.model?.dispose();
    this.agent = other;
    this.model = this.connect(other);
    this.endStream();
    this.session = this.open({ ...state, agent: other });
    if (!this.ended) this.save();
    // A greeting that is still owed is given by the new session itself.
    if (state.transcript.length === 0 && !this.ended) this.setTrouble(null);
    this.fill();
    await this.retry();
  }

  private open(restore: SessionState | undefined): PracticeSession {
    return new PracticeSession({
      problem: this.problem,
      language: this.language,
      interviewer:
        this.model && this.agent !== 'none'
          ? { model: this.model, provider: AGENTS[this.agent].provider }
          : null,
      ...(restore ? { restore } : { terms: this.host.terms() }),
      readCode: () => {
        try {
          return this.readCode();
        } catch {
          return this.lastCode; // the conversation goes on without the file; tests say it is gone
        }
      },
      onChange: () => this.save(),
      log: (level, line) => this.host.output[level](line),
      onEvent: (e) => this.happened(e),
    });
  }

  private happened(e: SessionEvent): void {
    // Ending the interview cuts off a reply; what still arrives of it is not worth showing.
    if (this.finishing) return;
    switch (e.type) {
      case 'message': {
        const { id, role, text } = e.message;
        if (role === 'interviewer') {
          this.endStream();
          this.arrived();
        }
        if (this.trouble) this.setTrouble(null);
        this.post({ type: 'message', message: { id, role, text }, html: markdown.render(text) });
        break;
      }
      case 'delta':
        if (this.streaming?.id !== e.id) {
          this.endStream();
          this.streaming = { id: e.id, text: '', timer: undefined };
        }
        this.streaming.text += e.delta;
        this.streaming.timer ??= setTimeout(() => this.showStream(), STREAM_MS);
        break;
      case 'discard':
        this.endStream();
        this.post(e);
        break;
      case 'thinking':
        this.post(e);
        break;
      case 'failed':
        this.failed(e.error);
        break;
    }
  }

  private arrived(): void {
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

  private showStream(): void {
    if (!this.streaming) return;
    const { id, text } = this.streaming;
    this.streaming.timer = undefined;
    this.post({ type: 'stream', id, html: markdown.render(text) });
  }

  private endStream(): void {
    clearTimeout(this.streaming?.timer);
    this.streaming = null;
  }

  private edited(e: vscode.TextDocumentChangeEvent): void {
    if (e.document !== this.document() || e.contentChanges.length === 0) return;
    this.host.problems.clear();
    if (this.ended) return;
    this.session.codeChanged();
    if (e.reason !== undefined) return; // undo and redo bring back text, they do not paste it
    const added = Math.max(...e.contentChanges.map((c) => c.text.length - c.rangeLength));
    if (added >= PASTE_CHARS) this.session.pasted(added);
  }

  stopRun(): void {
    this.running?.abort();
  }

  private async runCustom(text: string): Promise<void> {
    let test: CustomTest;
    try {
      test = parseCustom(this.problem.signature, text);
    } catch (err) {
      if (!(err instanceof CustomTestError)) throw err;
      this.post({ type: 'customError', text: err.message });
      return;
    }
    this.post({ type: 'customError', text: null });
    await this.run('custom', test);
  }

  async run(mode: RunKind, custom?: CustomTest): Promise<void> {
    if (this.running) return;
    this.missing = null;
    if (!this.panel.visible) this.panel.reveal(undefined, true);
    const tests = custom
      ? [{ id: 'custom', ...custom, expected: null }]
      : this.problem.tests.filter((t) => mode === 'submit' || !t.hidden);
    this.running = new AbortController();
    const onProgress = (done: number, total: number, stage: string | null = null) => {
      this.progress = { done, total, stage };
      this.post({ type: 'running', ...this.progress });
    };
    onProgress(0, tests.length);
    this.host.problems.clear();
    this.host.changed();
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
      this.results = result.tests;
      run = this.session.runFinished(result, mode);
      this.shown = runView(run, this.problem, basename(this.file), custom);
      this.mark(run, source);
      this.post({ type: 'run', run: this.shown });
    } catch (err) {
      if (!(err instanceof RunCancelled)) this.host.output.error(err as Error);
      if (err instanceof MissingTool) this.missing = err;
      this.post({
        type: 'runFailed',
        mode,
        text: (err as Error).message,
        fixable: this.missing !== null,
      });
      return;
    } finally {
      this.running = null;
      this.host.changed();
    }
    // The website keeps only runs of the problem's own tests.
    if (mode !== 'custom') this.synced(await this.host.record(run, source));
  }

  synced(s: SyncState): void {
    this.saved = {
      type: 'saved',
      text: syncLine(s),
      signIn: s.state === 'signedOut' || s.state === 'expired',
    };
    this.post(this.saved);
  }

  private revealTest(nth: number): void {
    const test = hiddenTest(nth, this.problem, this.results, basename(this.file));
    if (test) this.post({ type: 'revealed', nth, test });
  }

  /** Ends everything that runs. The panel stays, so VS Code can bring it back after a reload. */
  stop(): void {
    if (this.disposed) return;
    if (!this.ended) this.save();
    this.disposed = true;
    this.host.problems.clear();
    this.running?.abort();
    this.endStream();
    this.session.dispose();
    this.model?.dispose();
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
      return 'Not saved yet. Sign in to the website to save your solves.';
    case 'expired':
      return `The website signed you out. Sign in again to save ${runs(s.waiting)}.`;
    case 'waiting':
      return `${runs(s.waiting)} not saved to your account yet. This is tried again on its own.`;
    case 'saved':
      return 'Saved to your account.';
    case 'nothing':
      return 'You are signed in. Your runs are saved to your account from now on.';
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
<div id="announce" class="unseen" role="status" aria-atomic="false"></div>
<section id="problem" aria-labelledby="title"><h1 id="title"></h1><span id="difficulty" class="difficulty"></span><div id="statement"></div><div id="about"></div></section>
<div id="split-problem" class="split" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Height of the problem" aria-controls="problem"></div>
<section id="tests" aria-labelledby="tests-title">
<h2 id="tests-title" class="unseen">Tests</h2>
<div class="bar"><button id="samples">Run samples</button><button id="submit">Submit</button><button id="own" class="quiet" aria-expanded="false" aria-controls="custom">Custom test</button><button id="stop" class="quiet" hidden>Stop</button><span id="clock" role="timer"></span><button id="finish" class="quiet" title="End the interview and get feedback" hidden>Finish</button></div>
<form id="custom" hidden><label for="custom-input">Your own test, with values in JSON</label><textarea id="custom-input" rows="3" spellcheck="false"></textarea><p id="custom-error" role="alert"></p><button id="run-custom">Run this test</button></form>
<div id="results"></div>
<p id="saved"></p>
</section>
<div id="split-tests" class="split" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Height of the tests" aria-controls="tests"></div>
<section id="chat" aria-labelledby="chat-title" hidden>
<h2 id="chat-title" class="unseen">Conversation with the interviewer</h2>
<div id="log" role="log" aria-live="off" aria-labelledby="chat-title" tabindex="0"></div>
<div id="thinking" class="line" role="status"></div>
<div id="writing" class="line" hidden>Writing your feedback. This can take a minute or two…</div>
<div id="trouble" class="line" hidden></div>
<form id="form"><textarea id="input" rows="2" aria-label="Message to the interviewer" placeholder="Talk to the interviewer"></textarea><button>Send</button></form>
<div id="next" class="line" hidden></div>
</section>
</main>
<script nonce="${nonce}" src="${file('webview.js')}"></script>
</body>
</html>`;
}
