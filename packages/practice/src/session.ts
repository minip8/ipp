/**
 * One practice session, kept in memory: what the API's database and sockets do for a pad, for one
 * person on one machine. The interviewer itself is the website's, unchanged.
 */
import { randomUUID } from 'node:crypto';
import {
  type InterviewerSettings,
  type JudgeResult,
  type Language,
  type Message,
  type Pad,
  problemScaffold,
  type ReportAssessment,
  type Run,
  type RunMode,
} from '@ipp/contracts';
import {
  createInterviewer,
  type InterviewerRuntime,
  type ModelClient,
  type ModelError,
  type NewMessage,
} from '@ipp/interviewer';
import type { BundledProblem } from './problem';
import type { SessionState } from './saved-sessions';

const TICK_MS = 5000;
export const RECENT_RUNS = 10;
const USER = 'local';

export type SessionEvent =
  | { type: 'message'; message: Message }
  | { type: 'delta'; id: string; delta: string }
  | { type: 'discard'; id: string }
  | { type: 'thinking'; active: boolean }
  | { type: 'failed'; error: ModelError };

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface Terms extends Pick<InterviewerSettings, 'style' | 'proactivity'> {
  /** Null: no limit. */
  durationMin: number | null;
}

export interface SessionOptions {
  problem: BundledProblem;
  language: Language;
  /** Null: only the problem and its tests. */
  interviewer: { model: ModelClient; provider: 'anthropic' | 'openai' } | null;
  /** For a new interview: a saved one keeps its own. */
  terms?: Terms;
  readCode: () => string;
  /** An earlier session to carry on with. */
  restore?: Pick<SessionState, 'pad' | 'transcript' | 'runs' | 'notes' | 'assessment' | 'endCode'>;
  /** Something worth saving changed. */
  onChange?: () => void;
  onEvent: (e: SessionEvent) => void;
  log?: (level: LogLevel, line: string) => void;
}

export class PracticeSession {
  readonly pad: Pad;
  readonly transcript: Message[];
  /** Newest first. */
  readonly runs: Run[];
  readonly notes: string[];
  assessment: ReportAssessment | null;
  /** The file goes on changing after the interview, and its feedback may be asked for later. */
  endCode: string | null;
  private readonly interviewer: InterviewerRuntime | null;
  private tick: NodeJS.Timeout | undefined;

  constructor(private readonly o: SessionOptions) {
    const from = o.restore;
    this.transcript = [...(from?.transcript ?? [])];
    this.runs = [...(from?.runs ?? [])];
    this.notes = [...(from?.notes ?? [])];
    this.assessment = from?.assessment ?? null;
    this.endCode = from?.endCode ?? null;
    this.pad = from?.pad ?? {
      id: randomUUID(),
      ownerId: USER,
      title: o.problem.title,
      kind: 'practice',
      format: 'coding',
      problemSlug: o.problem.slug,
      language: o.language,
      status: 'active',
      durationMin: o.terms?.durationMin ?? null,
      interviewer: {
        enabled: o.interviewer !== null,
        style: o.terms?.style ?? 'neutral',
        proactivity: o.terms?.proactivity ?? 'normal',
        voice: false,
      },
      shareToken: null,
      startedAt: new Date().toISOString(),
      endedAt: null,
      interviewId: null,
    };
    this.interviewer = o.interviewer && this.hire(o.interviewer);
    if (this.ended || !this.interviewer) return;
    if (this.transcript.length === 0)
      this.interviewer.handle(this.pad.id, { type: 'session_started' });
    this.tick = setInterval(() => this.interviewer?.handle(this.pad.id, { type: 'tick' }), TICK_MS);
  }

  private hire({
    model,
    provider,
  }: NonNullable<SessionOptions['interviewer']>): InterviewerRuntime {
    const { o } = this;
    const log = (level: LogLevel) => (obj: object, msg?: string) =>
      o.log?.(level, `${msg ?? ''} ${JSON.stringify(obj)}`);
    return createInterviewer(
      { model: model.model },
      {
        now: () => new Date(),
        // There is no key: the agent holds the login. The interviewer only asks whether it may speak.
        resolveKey: async () => ({ ok: true, keyId: USER, provider, apiKey: '' }),
        keyRejected: async () => {},
        loadContext: async () => ({
          pad: this.pad,
          problem: o.problem,
          language: this.pad.language,
          code: (this.ended ? this.endCode : null) ?? o.readCode(),
          notes: '',
          transcript: [...this.transcript],
          recentRuns: [...this.runs],
          privateNotes: [...this.notes],
          now: new Date(),
        }),
        saveMessage: async (_, m) => this.add('interviewer', m),
        appendPrivateNote: async (_, note) => {
          this.notes.push(note);
          o.onChange?.();
        },
        emit: (_, e) => {
          if (e.type === 'message.delta')
            o.onEvent({ type: 'delta', id: e.messageId, delta: e.delta });
          if (e.type === 'message.discarded') o.onEvent({ type: 'discard', id: e.messageId });
          if (e.type === 'interviewer.thinking') o.onEvent({ type: 'thinking', active: e.active });
        },
        checkBudget: async () => ({ ok: true }),
        log: { info: log('info'), warn: log('warn'), error: log('error') },
      },
      {
        modelClient: model,
        trace: (_, e) => o.log?.('debug', `trace ${JSON.stringify(e)}`),
        onReplyFailed: (_, error) => o.onEvent({ type: 'failed', error }),
      },
    );
  }

  get ended(): boolean {
    return this.pad.status === 'ended';
  }

  /** Asks again for the greeting or the reply that failed. */
  retry(): void {
    if (this.ended || !this.interviewer) return;
    const last = this.transcript.at(-1);
    if (last?.role === 'candidate') this.ask(last.text);
    else if (!last) {
      // The interviewer counts a greeting as given once it has tried.
      this.interviewer.release(this.pad.id);
      this.interviewer.handle(this.pad.id, { type: 'session_started' });
    }
  }

  private ask(text: string): void {
    this.interviewer?.handle(this.pad.id, {
      type: 'candidate_message',
      text,
      via: 'text',
      userId: USER,
    });
  }

  private add(role: Message['role'], m: Omit<NewMessage, 'intent'> & Partial<NewMessage>): Message {
    const message: Message = {
      id: m.id ?? randomUUID(),
      padId: this.pad.id,
      role,
      kind: m.kind,
      intent: m.intent ?? null,
      text: m.text,
      via: 'text',
      userId: role === 'candidate' ? USER : null,
      createdAt: new Date().toISOString(),
    };
    this.transcript.push(message);
    this.o.onChange?.();
    this.o.onEvent({ type: 'message', message });
    return message;
  }

  say(text: string): void {
    if (this.ended) return;
    this.add('candidate', { kind: 'chat', text });
    this.ask(text);
  }

  codeChanged(): void {
    this.interviewer?.handle(this.pad.id, { type: 'code_changed' });
  }

  pasted(chars: number): void {
    this.interviewer?.handle(this.pad.id, {
      type: 'telemetry',
      kind: 'paste',
      chars,
      unsure: true,
    });
  }

  runFinished(result: JudgeResult, mode: RunMode): Run {
    const run = toRun(result, mode, this.pad, this.o.problem);
    if (this.ended) return run; // the feedback is about the interview, not what came after
    this.runs.unshift(run);
    this.runs.length = Math.min(this.runs.length, RECENT_RUNS);
    this.o.onChange?.();
    this.interviewer?.handle(this.pad.id, {
      type: 'run_finished',
      run,
      hiddenFailures: run.tests.filter((t) => t.hidden && t.verdict !== 'pass').length,
    });
    return run;
  }

  /** Ends the interview and asks for the written feedback. Again, if it could not be written. */
  async finish(): Promise<ReportAssessment | null> {
    if (!this.interviewer) return null;
    if (!this.ended) {
      this.endCode = this.o.readCode();
      this.dispose();
      this.pad.status = 'ended';
      this.pad.endedAt = new Date().toISOString();
      this.o.onChange?.();
    }
    this.assessment ??= await this.interviewer.generateAssessment(this.pad.id);
    this.o.onChange?.();
    return this.assessment;
  }

  dispose(): void {
    clearInterval(this.tick);
    this.interviewer?.handle(this.pad.id, { type: 'session_ended' });
    this.interviewer?.release(this.pad.id);
  }
}

/** Hidden tests keep only their verdict here, for the interviewer as much as for the panel. */
export function toRun(
  result: JudgeResult,
  mode: RunMode,
  pad: Pick<Pad, 'id' | 'language'>,
  problem: Pick<BundledProblem, 'slug' | 'tests'>,
): Run {
  const hidden = new Set(problem.tests.filter((t) => t.hidden).map((t) => t.id));
  const now = new Date().toISOString();
  return {
    id: result.runId,
    padId: pad.id,
    userId: USER,
    problemSlug: problem.slug,
    mode,
    language: pad.language,
    status: 'finished',
    verdict: result.verdict,
    compile: result.compile,
    file: null,
    tests: result.tests.map((t) =>
      hidden.has(t.id)
        ? { hidden: true, id: t.id, verdict: t.verdict, timeMs: t.timeMs }
        : { ...t, hidden: false },
    ),
    passed: result.tests.filter((t) => t.verdict === 'pass').length,
    total: result.tests.length,
    message: result.message,
    createdAt: now,
    finishedAt: now,
  };
}

/** Code as the website has it, whose starter comments are about the website's buttons. */
export const fromWebsite = (code: string) =>
  code
    .replace(
      '"Run" executes this file exactly as written - call your code here to try it out.',
      'Run this file yourself to try things out: call your code here.',
    )
    .replace('"Run tests" and "Submit" ignore', '"Run samples" and "Submit" ignore');

export const starterCode = (problem: BundledProblem, language: Language) =>
  fromWebsite(problemScaffold(problem, language));
