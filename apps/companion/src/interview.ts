/** One interview: what `practice.ts` does in VS Code, for a window that is somewhere else. */
import { readFileSync, unwatchFile, watchFile } from 'node:fs';
import { basename } from 'node:path';
import type { CustomTest, JudgeTestResult, Language } from '@ipp/contracts';
import MarkdownIt from 'markdown-it';
import { CustomTestError, customText, parseCustom } from '../../vscode/src/custom';
import { feedbackMarkdown } from '../../vscode/src/feedback';
import { AcpModelClient } from '../../vscode/src/interviewer/acp-model';
import { AGENTS, type AgentId, type AgentLaunch } from '../../vscode/src/interviewer/agents';
import { explain } from '../../vscode/src/interviewer/trouble';
import type { Clock, RunKind, Trouble } from '../../vscode/src/messages';
import { MissingTool } from '../../vscode/src/missing';
import type { BundledProblem } from '../../vscode/src/problem';
import { aboutView, hiddenTest, type RunView, runView } from '../../vscode/src/results';
import { RunCancelled, runTests } from '../../vscode/src/runner/run-tests';
import type { SavedSessions, SessionState } from '../../vscode/src/saved-sessions';
import { PracticeSession, type SessionEvent } from '../../vscode/src/session';
import type { FromWindow, ToWindow } from './messages';

const STREAM_MS = 100;
/** Polled: editors save by replacing the file, which ends a watch on it. */
const WATCH_MS = 500;
const markdown = new MarkdownIt({ html: false, linkify: false });

export interface Host {
  sessions: SavedSessions;
  /** Folder with launcher.py and the drivers. */
  drivers: string;
  storage: string;
  send(m: ToWindow): void;
  log(line: string): void;
  launch(agent: AgentId): AgentLaunch;
  installed(agent: AgentId): boolean;
  /** What to type in a terminal. */
  signInCommand(agent: AgentId): string;
  openPage(url: string): void;
  goTo(file: string, line: number, column: number): void;
  showLog(): void;
  next(what: 'choose' | 'again' | 'site'): void;
}

export interface InterviewStart {
  problem: BundledProblem;
  language: Language;
  agent: SessionState['agent'];
  file: string;
  restore?: SessionState;
}

export class Interview {
  readonly problem: BundledProblem;
  readonly file: string;
  private readonly language: Language;
  private agent: SessionState['agent'];
  private model: AcpModelClient | null;
  private session: PracticeSession;
  private code = '';
  private savedAt = 0;
  private running: { abort: AbortController; done: Promise<void> } | null = null;
  private progress = { done: 0, total: 0, stage: null as string | null };
  private finishing: Promise<void> | null = null;
  private trouble: Trouble | null = null;
  private streaming: { id: string; text: string; timer: NodeJS.Timeout | undefined } | null = null;
  private missing: MissingTool | null = null;
  private shown: RunView | null = null;
  private results: JudgeTestResult[] = [];
  private disposed = false;

  constructor(
    private readonly host: Host,
    { problem, language, agent, file, restore }: InterviewStart,
  ) {
    this.problem = problem;
    this.language = language;
    this.agent = agent;
    this.file = file;
    this.readCode();
    this.model = this.connect(agent);
    this.session = this.open(restore);
    const last = this.session.runs.find((r) => r.mode !== 'custom');
    if (last) this.shown = runView(last, problem, basename(file));
    if (!restore) host.sessions.create(problem, this.state());
    watchFile(file, { interval: WATCH_MS }, (now) => {
      if (now.mtimeMs === 0) return; // gone, or about to be replaced
      const before = this.code;
      this.readCode();
      this.savedAt = now.mtimeMs;
      this.host.send({ type: 'savedAt', at: this.savedAt });
      if (this.code !== before && !this.session.ended) this.session.codeChanged();
    });
  }

  /** Written, if it was. */
  get feedback(): string | null {
    const { assessment } = this.session;
    return assessment && feedbackMarkdown(this.problem.title, assessment);
  }

  private connect(agent: SessionState['agent']): AcpModelClient | null {
    if (agent === 'none') return null;
    return new AcpModelClient(
      AGENTS[agent].label,
      () => this.host.launch(agent),
      (line) => this.host.log(`agent: ${line}`),
    );
  }

  private state(): SessionState {
    const { pad, transcript, runs, notes, assessment, endCode } = this.session;
    const { agent, file } = this;
    const savedAt = Date.now();
    return { v: 1, agent, file, savedAt, pad, transcript, runs, notes, assessment, endCode };
  }

  private save(): void {
    if (this.disposed) return;
    try {
      this.host.sessions.save(this.state());
    } catch (err) {
      this.host.log(`The interview could not be saved: ${String(err)}`);
    }
  }

  /** What it was before, when the file is gone: the conversation goes on without it. */
  private readCode(): boolean {
    try {
      this.code = readFileSync(this.file, 'utf8');
      return true;
    } catch {
      return false;
    }
  }

  private open(restore: SessionState | undefined): PracticeSession {
    return new PracticeSession({
      problem: this.problem,
      language: this.language,
      interviewer:
        this.model && this.agent !== 'none'
          ? { model: this.model, provider: AGENTS[this.agent].provider }
          : null,
      ...(restore ? { restore } : {}),
      readCode: () => {
        this.readCode();
        return this.code;
      },
      onChange: () => this.save(),
      log: (level, line) => this.host.log(`${level}: ${line}`),
      onEvent: (e) => this.happened(e),
    });
  }

  async receive(m: FromWindow): Promise<void> {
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
        this.running?.abort.abort();
        break;
      case 'fix':
        if (this.missing && m.with === 'install') this.host.openPage(this.missing.help);
        else
          this.host.send({
            type: 'notice',
            text: 'There are no settings yet. interview++ looks for your tools on the PATH of the terminal it was started in.',
          });
        break;
      case 'reveal': {
        const test = hiddenTest(m.nth, this.problem, this.results, basename(this.file));
        if (test) this.host.send({ type: 'revealed', nth: m.nth, test });
        break;
      }
      case 'goto':
        this.host.goTo(this.file, Math.max(1, Number(m.line)), Math.max(1, Number(m.column ?? 1)));
        break;
      case 'signIn':
        if (this.agent !== 'none')
          this.host.send({
            type: 'notice',
            text: `Run this in a terminal, then choose "Try again": ${this.host.signInCommand(this.agent)}`,
          });
        break;
      case 'retry':
        await this.retry();
        break;
      case 'switchAgent':
        await this.switchAgent();
        break;
      case 'showLog':
        this.host.showLog();
        break;
      case 'finish':
        if (this.session.ended || 'sure' in m) await this.finish();
        else
          this.host.send({
            type: 'confirmFinish',
            text: 'End the interview and get your feedback? The conversation cannot be continued afterwards.',
          });
        break;
      case 'copyFeedback':
        if (this.feedback) this.host.send({ type: 'copy', text: this.feedback });
        break;
      case 'next':
        this.host.next(m.what);
        break;
      case 'signInSite':
        break; // never offered: there is no account here yet
    }
  }

  private fill(): void {
    const { session, host } = this;
    const first = this.problem.tests.find((t) => !t.hidden) ?? { ctorArgs: [], calls: [] };
    host.send({
      type: 'init',
      title: this.problem.title,
      difficulty: this.problem.difficulty,
      statementHtml: markdown.render(this.problem.statement),
      about: aboutView(this.problem, this.language),
      custom: customText(this.problem.signature, first),
      agent: this.agent === 'none' ? null : AGENTS[this.agent].label,
      session: session.pad.id,
      ended: session.ended,
      clock: this.clock(),
    });
    for (const { id, role, text } of session.transcript)
      host.send({
        type: 'message',
        message: { id, role, text },
        html: markdown.render(text),
        old: true,
      });
    if (this.running) host.send({ type: 'running', ...this.progress });
    else if (this.shown) host.send({ type: 'run', run: this.shown });
    if (this.trouble) host.send({ type: 'trouble', trouble: this.trouble });
    if (this.finishing) host.send({ type: 'finishing', clock: this.clock() });
    else if (session.assessment) host.send({ type: 'feedback', assessment: session.assessment });
    if (this.savedAt) host.send({ type: 'savedAt', at: this.savedAt });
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

  private happened(e: SessionEvent): void {
    // Ending the interview cuts off a reply; what still arrives of it is not worth showing.
    if (this.finishing) return;
    switch (e.type) {
      case 'message': {
        const { id, role, text } = e.message;
        if (role === 'interviewer') this.endStream();
        if (this.trouble) this.setTrouble(null);
        this.host.send({
          type: 'message',
          message: { id, role, text },
          html: markdown.render(text),
        });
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
        this.host.send(e);
        break;
      case 'thinking':
        this.host.send(e);
        break;
      case 'failed':
        this.failed(e.error);
        break;
    }
  }

  private showStream(): void {
    if (!this.streaming) return;
    const { id, text } = this.streaming;
    this.streaming.timer = undefined;
    this.host.send({ type: 'stream', id, html: markdown.render(text) });
  }

  private endStream(): void {
    clearTimeout(this.streaming?.timer);
    this.streaming = null;
  }

  private async runCustom(text: string): Promise<void> {
    let test: CustomTest;
    try {
      test = parseCustom(this.problem.signature, text);
    } catch (err) {
      if (!(err instanceof CustomTestError)) throw err;
      this.host.send({ type: 'customError', text: err.message });
      return;
    }
    this.host.send({ type: 'customError', text: null });
    await this.run('custom', test);
  }

  private async run(mode: RunKind, custom?: CustomTest): Promise<void> {
    if (this.running || this.disposed) return;
    const abort = new AbortController();
    const done = this.runOnce(mode, abort.signal, custom).finally(() => {
      this.running = null;
    });
    this.running = { abort, done };
    await done;
  }

  private async runOnce(mode: RunKind, signal: AbortSignal, custom?: CustomTest): Promise<void> {
    this.missing = null;
    const tests = custom
      ? [{ id: 'custom', ...custom, expected: null }]
      : this.problem.tests.filter((t) => mode === 'submit' || !t.hidden);
    const onProgress = (done: number, total: number, stage: string | null = null) => {
      this.progress = { done, total, stage };
      this.host.send({ type: 'running', ...this.progress });
    };
    onProgress(0, tests.length);
    try {
      if (!this.readCode()) throw new Error(`Your solution file is gone: ${this.file}`);
      const result = await runTests({
        problem: this.problem,
        language: this.language,
        source: this.code,
        tests,
        python: '',
        cpp: '',
        javaHome: '',
        assets: this.host.drivers,
        storage: this.host.storage,
        signal,
        onProgress,
        onStage: (stage) => onProgress(0, tests.length, stage),
      });
      if (this.disposed) return;
      this.results = result.tests;
      const run = this.session.runFinished(result, mode);
      this.shown = runView(run, this.problem, basename(this.file), custom);
      this.host.send({ type: 'run', run: this.shown });
    } catch (err) {
      if (!(err instanceof RunCancelled)) this.host.log(String((err as Error).stack));
      if (err instanceof MissingTool) this.missing = err;
      // Its advice is to change a setting of the extension.
      const text =
        err instanceof MissingTool
          ? `${err.what} Install it, and make sure it is on your PATH.`
          : (err as Error).message;
      this.host.send({ type: 'runFailed', mode, text, fixable: this.missing !== null });
    }
  }

  private async finish(): Promise<void> {
    if (this.agent === 'none' || this.finishing || this.disposed) return;
    this.endStream();
    this.setTrouble(null);
    this.finishing = this.writeFeedback();
    try {
      await this.finishing;
    } finally {
      this.finishing = null;
      this.host.send({ type: 'feedback', assessment: this.session.assessment });
      if (!this.session.assessment)
        this.failed(this.model?.lastError ?? null, 'The feedback was not written.');
    }
  }

  private async writeFeedback(): Promise<void> {
    const work = this.session.finish();
    this.host.send({ type: 'finishing', clock: this.clock() });
    await work;
  }

  /** `error`: null when the agent did answer, but not with something that can be used. */
  private failed(error: Error | null, first = ''): void {
    if (this.agent === 'none' || this.disposed) return;
    const { label } = AGENTS[this.agent];
    if (error) this.host.log(`${label}: ${error.message}`);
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
    this.host.send({ type: 'trouble', trouble });
  }

  private other(): AgentId | null {
    const other = this.agent === 'claude' ? 'codex' : 'claude';
    return this.host.installed(other) ? other : null;
  }

  private async retry(): Promise<void> {
    // Pressed twice, it would ask twice.
    if (!this.trouble) return;
    // A new process reads a login the user has made since.
    if (this.trouble.signIn) this.model?.dispose();
    this.setTrouble(null);
    if (this.session.ended) await this.finish();
    else this.session.retry();
  }

  private async switchAgent(): Promise<void> {
    const other = this.other();
    if (!other || !this.trouble) return;
    const state = this.state();
    if (!this.session.ended) this.session.dispose();
    this.model?.dispose();
    this.agent = other;
    this.model = this.connect(other);
    this.endStream();
    this.session = this.open({ ...state, agent: other });
    this.save();
    // A greeting that is still owed is given by the new session itself.
    if (state.transcript.length === 0 && !this.session.ended) this.setTrouble(null);
    this.fill();
    await this.retry();
  }

  /** Waits for feedback that is being written: it cannot be asked for again. */
  async settled(): Promise<void> {
    await this.finishing?.catch(() => {});
  }

  /** Resolves once nothing it started is running. */
  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.save();
    this.disposed = true;
    unwatchFile(this.file);
    this.endStream();
    this.session.dispose();
    this.model?.dispose();
    this.running?.abort.abort();
    await this.running?.done;
  }
}
