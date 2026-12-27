/**
 * One interview: the problem, the tests and the conversation, for a panel that is shown somewhere.
 * Where that is, an editor's tab or a window of its own, is up to the `Place`.
 */
import { basename } from 'node:path';
import type { CustomTest, JudgeTestResult, Language, Run } from '@ipp/contracts';
import MarkdownIt from 'markdown-it';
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
import {
  type LogLevel,
  PracticeSession,
  RECENT_RUNS,
  type SessionEvent,
  type Terms,
} from './session';
import type { SyncState } from './site/site';

const STREAM_MS = 100;
const markdown = new MarkdownIt({ html: false, linkify: false });

export type Interviewer = SessionState['agent'];

/** What all interviews share. */
export interface InterviewHost {
  sessions: SavedSessions;
  /** For what is worth keeping between runs. */
  storage: string;
  /** Folder with launcher.py and the drivers. */
  drivers: string;
  /** The user's own tools, as set. Empty: look for one. */
  tools(): { python: string; cpp: string; javaHome: string };
  /** How new interviews are held, as set. */
  terms(): Terms;
  launch(agent: AgentId): AgentLaunch;
  installed(agent: AgentId): boolean;
  signInAgent(agent: AgentId): void;
  signInSite(): Promise<void>;
  /** Opens the page that says how to install it, or its setting. */
  fix(missing: MissingTool, how: 'install' | 'settings'): Promise<void>;
  /** From an interview that is over to the next one. */
  next(what: 'choose' | 'again' | 'site', slug: string): Promise<void>;
  /** Saves a run to the user's account, now or later. */
  record(run: Run, source: string): Promise<SyncState>;
  log(level: LogLevel, line: string): void;
  showLog(): void;
}

/** Where one interview takes place. */
export interface Place {
  send(m: ToPanel): void;
  /** Null: the file is gone. */
  readCode(): string | null;
  /** So that what runs is what the user sees. */
  save(): Promise<void>;
  goTo(line: number, column: number | null): Promise<void>;
  copy(text: string): Promise<void>;
  confirmEnd(question: string, detail: string): Promise<boolean>;
  runStarts(): void;
  ran(run: Run, source: string): void;
  /** The interviewer said something, or the feedback is there. */
  arrived(): void;
  /** Something that decides which commands make sense. */
  changed(): void;
}

export interface InterviewStart {
  problem: BundledProblem;
  language: Language;
  agent: Interviewer;
  file: string;
  restore?: SessionState;
}

export class Interview {
  readonly problem: BundledProblem;
  readonly language: Language;
  private agent: Interviewer;
  private path: string;
  /** Null without an interviewer. */
  private model: AcpModelClient | null;
  private session: PracticeSession;
  private running: { abort: AbortController; done: Promise<void> } | null = null;
  private progress = { done: 0, total: 0, stage: null as string | null };
  private finishing = false;
  private written: Promise<unknown> | null = null;
  private asking = false;
  private trouble: Trouble | null = null;
  private streaming: { id: string; text: string; timer: NodeJS.Timeout | undefined } | null = null;
  private missing: MissingTool | null = null;
  private shown: RunView | null = null;
  /** Of the run that is shown, with what the hidden tests got. */
  private results: JudgeTestResult[] = [];
  private lastCode = '';
  private saved: ToPanel | null = null;
  private stopped = false;

  constructor(
    private readonly host: InterviewHost,
    private readonly place: Place,
    { problem, language, agent, file, restore }: InterviewStart,
  ) {
    this.problem = problem;
    this.language = language;
    this.agent = agent;
    this.path = file;
    this.model = this.connect(agent);
    this.session = this.open(restore);
    // What a test of the user's own asked for is not kept.
    const last = this.session.runs.find((r) => r.mode !== 'custom');
    if (last) this.shown = runView(last, problem, basename(file));
    if (!restore) host.sessions.create(problem, this.state());
  }

  get file(): string {
    return this.path;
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
      (line) => this.host.log('info', `agent: ${line}`),
    );
  }

  moved(file: string): void {
    this.path = file;
    this.save();
  }

  private state(): SessionState {
    const { pad, transcript, runs, notes, assessment, endCode } = this.session;
    return {
      v: 1,
      agent: this.agent,
      file: this.path,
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
    if (this.stopped) return; // its data may have been removed since
    try {
      this.host.sessions.save(this.state());
    } catch (err) {
      this.host.log('warn', `The interview could not be saved: ${String(err)}`);
    }
  }

  private readCode(): string {
    const code = this.place.readCode();
    if (code === null) throw new Error(`Your solution file is gone: ${this.path}`);
    this.lastCode = code;
    return code;
  }

  private post(m: ToPanel): void {
    if (!this.stopped) this.place.send(m);
  }

  async receive(m: FromPanel): Promise<void> {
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
        await this.place.goTo(m.line, m.column);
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
        this.host.showLog();
        break;
      case 'signInSite':
        await this.host.signInSite();
        break;
      case 'finish':
        await this.finish();
        break;
      case 'copyFeedback':
        if (this.session.assessment)
          await this.place.copy(feedbackMarkdown(this.problem.title, this.session.assessment));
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

  private clock(): Clock {
    const { startedAt, endedAt, durationMin } = this.session.pad;
    const until = endedAt ? Date.parse(endedAt) : Date.now();
    return {
      elapsedMs: until - Date.parse(startedAt),
      limitMin: durationMin,
      running: !endedAt,
    };
  }

  private confirmEnd(): Promise<boolean> {
    const { runs, pad } = this.session;
    const min = Math.floor((Date.now() - Date.parse(pad.startedAt)) / 60_000);
    const last = runs.find((r) => r.mode === 'submit');
    const detail = [
      last
        ? last.verdict === 'accepted'
          ? 'Your last submission passed every test.'
          : 'Your last submission did not pass every test.'
        : runs.length < RECENT_RUNS
          ? 'You have not submitted yet.'
          : '',
      `You have worked for ${min < 1 ? 'less than a minute' : min === 1 ? '1 minute' : `${min} minutes`}. The conversation cannot be continued afterwards.`,
    ];
    return this.place.confirmEnd(
      `End the interview on ${this.problem.title}?`,
      detail.filter(Boolean).join('\n\n'),
    );
  }

  private async finish(): Promise<void> {
    if (this.agent === 'none' || this.finishing || this.asking) return;
    if (!this.ended) {
      this.asking = true;
      const sure = await this.confirmEnd().finally(() => {
        this.asking = false;
      });
      if (!sure || this.stopped) return;
    }
    this.finishing = true;
    this.endStream();
    this.setTrouble(null);
    let assessment = null;
    try {
      const work = this.session.finish();
      this.written = work;
      this.post({ type: 'finishing', clock: this.clock() });
      this.place.changed();
      assessment = await work;
    } finally {
      this.finishing = false;
      this.post({ type: 'feedback', assessment });
      if (assessment) this.place.arrived();
      if (!assessment) this.failed(this.model?.lastError ?? null, 'The feedback was not written.');
    }
  }

  /** `error`: null when the agent did answer, but not with something that can be used. */
  private failed(error: Error | null, first = ''): void {
    if (this.agent === 'none' || this.stopped) return;
    const { label } = AGENTS[this.agent];
    if (error) this.host.log('warn', `${label}: ${error.message}`);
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
      log: (level, line) => this.host.log(level, line),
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
          this.place.arrived();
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

  codeChanged(): void {
    if (!this.ended) this.session.codeChanged();
  }

  pasted(chars: number): void {
    if (!this.ended) this.session.pasted(chars);
  }

  stopRun(): void {
    this.running?.abort.abort();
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
    if (this.running || this.stopped) return;
    this.place.runStarts();
    const abort = new AbortController();
    const work = this.runOnce(mode, abort.signal, custom);
    const done = work.then(
      () => {},
      () => {},
    );
    this.running = { abort, done };
    this.place.changed();
    const finished = await work.finally(() => {
      this.running = null;
      this.place.changed();
    });
    // The website keeps only runs of the problem's own tests.
    if (finished && mode !== 'custom')
      this.synced(await this.host.record(finished.run, finished.source));
  }

  /** Null when it did not get to an answer. */
  private async runOnce(
    mode: RunKind,
    signal: AbortSignal,
    custom?: CustomTest,
  ): Promise<{ run: Run; source: string } | null> {
    this.missing = null;
    const tests = custom
      ? [{ id: 'custom', ...custom, expected: null }]
      : this.problem.tests.filter((t) => mode === 'submit' || !t.hidden);
    const onProgress = (done: number, total: number, stage: string | null = null) => {
      this.progress = { done, total, stage };
      this.post({ type: 'running', ...this.progress });
    };
    onProgress(0, tests.length);
    try {
      await this.place.save();
      const source = this.readCode();
      const result = await runTests({
        problem: this.problem,
        language: this.language,
        source,
        tests,
        ...this.host.tools(),
        assets: this.host.drivers,
        storage: this.host.storage,
        signal,
        onProgress,
        onStage: (stage) => onProgress(0, tests.length, stage),
      });
      this.results = result.tests;
      const run = this.session.runFinished(result, mode);
      this.shown = runView(run, this.problem, basename(this.path), custom);
      this.place.ran(run, source);
      this.post({ type: 'run', run: this.shown });
      return { run, source };
    } catch (err) {
      if (!(err instanceof RunCancelled)) this.host.log('error', String((err as Error).stack));
      if (err instanceof MissingTool) this.missing = err;
      this.post({
        type: 'runFailed',
        mode,
        text: (err as Error).message,
        fixable: this.missing !== null,
      });
      return null;
    }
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
    const test = hiddenTest(nth, this.problem, this.results, basename(this.path));
    if (test) this.post({ type: 'revealed', nth, test });
  }

  /** Resolves once feedback that is being written is there, or has failed. */
  async settled(): Promise<void> {
    await this.written?.catch(() => {});
  }

  /** Null when it is not written. */
  get feedback(): string | null {
    const { assessment } = this.session;
    return assessment && feedbackMarkdown(this.problem.title, assessment);
  }

  /** Ends everything that runs. Resolves when the solution, too, has stopped. */
  async stop(): Promise<void> {
    if (this.stopped) return;
    if (!this.ended) this.save();
    this.stopped = true;
    this.endStream();
    this.session.dispose();
    this.model?.dispose();
    this.running?.abort.abort();
    await this.running?.done;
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
