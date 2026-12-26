import type { InterviewerSettings, Run } from '@ipp/contracts';
import type { Trigger } from './types';

type Proactivity = InterviewerSettings['proactivity'];
type Style = InterviewerSettings['style'];

interface Tuning {
  minGapMs: number;
  considerGapMs: number;
  stallMs: number;
  maxUnanswered: number;
  repeatFailures: number;
  /** React to a single failed submission (hidden tests the candidate cannot see). */
  reactToSubmitFailure: boolean;
  reactToSampleFailure: boolean;
  reactToSamplesPass: boolean;
  checkpointReviews: boolean;
  pasteMinChars: number;
  timeChecks: ReadonlyArray<'half' | 'ten' | 'five'>;
}

const TUNING: Record<Proactivity, Tuning> = {
  low: {
    minGapMs: 180_000,
    considerGapMs: 120_000,
    stallMs: 180_000,
    maxUnanswered: 1,
    repeatFailures: 4,
    reactToSubmitFailure: false,
    reactToSampleFailure: false,
    reactToSamplesPass: false,
    checkpointReviews: false,
    pasteMinChars: 600,
    timeChecks: ['five'],
  },
  normal: {
    minGapMs: 90_000,
    considerGapMs: 60_000,
    stallMs: 100_000,
    maxUnanswered: 2,
    repeatFailures: 3,
    reactToSubmitFailure: true,
    reactToSampleFailure: false,
    reactToSamplesPass: false,
    checkpointReviews: false,
    pasteMinChars: 300,
    timeChecks: ['half', 'ten', 'five'],
  },
  high: {
    minGapMs: 45_000,
    considerGapMs: 30_000,
    stallMs: 60_000,
    maxUnanswered: 3,
    repeatFailures: 2,
    reactToSubmitFailure: true,
    reactToSampleFailure: true,
    reactToSamplesPass: true,
    checkpointReviews: true,
    pasteMinChars: 150,
    timeChecks: ['half', 'ten', 'five'],
  },
};

const STYLE_STALL_FACTOR: Record<Style, number> = {
  supportive: 0.8,
  neutral: 1,
  tough: 1.3,
};

export const CONST = {
  typingQuietMs: 8_000,
  /** A just-sent candidate message may be followed by another; don't jump in. */
  candidateTalkingMs: 10_000,
  floorGapMs: 20_000,
  floorConsiderGapMs: 10_000,
  stallEscalation: 2.5,
  checkpointIntervalMs: 45_000,
  maxDeferMs: 60_000,
  staleTypingMs: 4_000,
  maxConsiderations: 80,
  maxProactiveMessages: 30,
  approachMinLines: 3,
  approachExplainedWords: 30,
  checkpointMinNewLines: 8,
} as const;

type MomentKind =
  | 'greeting'
  | 'time_up'
  | 'run_accepted'
  | 'run_failed_repeat'
  | 'paste'
  | 'run_failed'
  | 'samples_passed'
  | 'time_check'
  | 'stall'
  | 'checkpoint'
  | 'approach_check';

const PRIORITY: Record<MomentKind, number> = {
  greeting: 100,
  time_up: 90,
  run_accepted: 80,
  run_failed_repeat: 70,
  paste: 60,
  run_failed: 55,
  samples_passed: 50,
  time_check: 45,
  stall: 40,
  approach_check: 35,
  checkpoint: 30,
};

export interface Moment {
  kind: MomentKind;
  createdAt: number;
  expiresAt: number;
  notBefore?: number;
  quietMs: number;
  /** Use the floor gaps instead of the proactivity gaps. */
  bypassGap?: boolean;
  bypassCap?: boolean;
  /** The model is told it must speak (greeting, time up). */
  mustSpeak?: boolean;
  /** Typing cancels it: the candidate is acting on the thing we would comment on. */
  cancelOnEdit?: boolean;
  detail: string;
  data?: Record<string, number | string | boolean>;
}

export interface PolicyState {
  settings: InterviewerSettings;
  startedAt: number | null;
  durationMs: number | null;
  ended: boolean;
  wrappedUp: boolean;
  greeted: boolean;
  lastCodeChangeAt: number | null;
  codeChangesSinceCheckpoint: number;
  lastCheckpointAt: number | null;
  lastCandidateMsgAt: number | null;
  lastInterviewerMsgAt: number | null;
  lastConsideredAt: number | null;
  lastActivityAt: number | null;
  stallLevel: number;
  unanswered: number;
  consecutiveFailures: number;
  accepted: boolean;
  approachAsked: boolean;
  linesAtLastReview: number;
  firedTimeChecks: string[];
  considerations: number;
  proactiveMessages: number;
  backoffUntil: number | null;
  pending: Moment[];
  quant: boolean;
}

export const DEFAULT_SETTINGS: InterviewerSettings = {
  enabled: true,
  style: 'neutral',
  proactivity: 'normal',
  voice: false,
};

export function initialPolicyState(): PolicyState {
  return {
    settings: { ...DEFAULT_SETTINGS },
    startedAt: null,
    durationMs: null,
    ended: false,
    wrappedUp: false,
    greeted: false,
    lastCodeChangeAt: null,
    codeChangesSinceCheckpoint: 0,
    lastCheckpointAt: null,
    lastCandidateMsgAt: null,
    lastInterviewerMsgAt: null,
    lastConsideredAt: null,
    lastActivityAt: null,
    stallLevel: 0,
    unanswered: 0,
    consecutiveFailures: 0,
    accepted: false,
    approachAsked: false,
    linesAtLastReview: 0,
    firedTimeChecks: [],
    considerations: 0,
    proactiveMessages: 0,
    backoffUntil: null,
    pending: [],
    quant: false,
  };
}

function tuningFor(s: PolicyState): Tuning {
  return TUNING[s.settings.proactivity];
}

const FAILURE_VERDICTS = new Set([
  'wrong_answer',
  'runtime_error',
  'time_limit',
  'memory_limit',
  'output_limit',
  'compile_error',
  'invalid_submission',
]);

function push(s: PolicyState, m: Moment): void {
  s.pending = s.pending.filter((p) => p.kind !== m.kind);
  s.pending.push(m);
}

const mmss = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return sec === 0 ? `${m} min` : `${m} min ${sec} s`;
};

/** Update state for a trigger. Never decides to speak by itself. */
export function observe(s: PolicyState, trigger: Trigger, now: number): void {
  const t = tuningFor(s);
  switch (trigger.type) {
    case 'session_started':
      if (!s.greeted && !s.ended) {
        push(s, {
          kind: 'greeting',
          createdAt: now,
          expiresAt: now + 10 * 60_000,
          quietMs: 0,
          bypassGap: true,
          bypassCap: true,
          mustSpeak: true,
          detail: 'The session has just started.',
        });
      }
      s.lastActivityAt ??= now;
      return;

    case 'candidate_message':
      s.lastCandidateMsgAt = now;
      s.lastActivityAt = now;
      s.unanswered = 0;
      s.stallLevel = 0;
      s.pending = s.pending.filter((p) => p.kind === 'time_check' || p.kind === 'time_up');
      return;

    case 'code_changed':
      s.lastCodeChangeAt = now;
      s.lastActivityAt = now;
      s.stallLevel = 0;
      s.codeChangesSinceCheckpoint += 1;
      s.pending = s.pending.filter((p) => !(p.cancelOnEdit || p.kind === 'stall'));
      return;

    case 'scratch_changed':
      s.lastCodeChangeAt = now;
      s.lastActivityAt = now;
      s.stallLevel = 0;
      s.pending = s.pending.filter((p) => !(p.cancelOnEdit || p.kind === 'stall'));
      return;

    case 'run_finished': {
      const run = trigger.run;
      s.lastActivityAt = now;
      s.stallLevel = 0;
      onRun(s, t, run, trigger.hiddenFailures, now);
      return;
    }

    case 'telemetry':
      if (trigger.kind === 'paste' && (trigger.chars ?? 0) >= t.pasteMinChars) {
        push(s, {
          kind: 'paste',
          createdAt: now,
          expiresAt: now + 120_000,
          notBefore: now + 4_000,
          quietMs: 4_000,
          bypassGap: true,
          detail: `The candidate just ${trigger.unsure ? "pasted, or accepted from the editor's suggestions," : 'pasted'} ${trigger.chars} characters into the editor.`,
          data: { chars: trigger.chars ?? 0 },
        });
      }
      return;

    case 'clock_changed':
      moreTime(s, trigger.durationMin, now);
      return;

    case 'language_changed':
    case 'key_changed':
    case 'tick':
      return;

    case 'session_ended':
      s.ended = true;
      s.pending = [];
      return;
  }
}

/** What was said about the old end is said again as the new one comes near. */
function moreTime(s: PolicyState, durationMin: number | null, now: number): void {
  s.durationMs = durationMin === null ? null : durationMin * 60_000;
  s.pending = s.pending.filter((p) => p.kind !== 'time_check' && p.kind !== 'time_up');
  if (s.startedAt === null || s.durationMs === null) return;
  const remaining = s.durationMs - (now - s.startedAt);
  if (remaining <= 0) return;
  s.wrappedUp = false;
  s.firedTimeChecks = [
    ...s.firedTimeChecks.filter((id) => id === 'half'),
    // Whoever just added time knows how much is left.
    ...(remaining <= 10 * 60_000 ? ['ten'] : []),
    ...(remaining <= 5 * 60_000 ? ['five'] : []),
  ];
}

function onRun(s: PolicyState, t: Tuning, run: Run, hiddenFailures: number, now: number): void {
  const judged = run.mode === 'samples' || run.mode === 'submit';
  if (!judged || run.verdict === null || run.verdict === 'internal_error') return;
  const where = run.mode === 'submit' ? 'Submission' : 'Sample run';
  if (run.verdict === 'accepted') {
    s.consecutiveFailures = 0;
    s.pending = s.pending.filter((p) => p.kind !== 'run_failed' && p.kind !== 'run_failed_repeat');
    if (run.mode === 'submit') {
      s.accepted = true;
      push(s, {
        kind: 'run_accepted',
        createdAt: now,
        expiresAt: now + 180_000,
        notBefore: now + 3_000,
        quietMs: 3_000,
        bypassGap: true,
        bypassCap: true,
        detail: `The submission passed all ${run.total} tests (samples and hidden).`,
      });
    } else if (t.reactToSamplesPass && !s.accepted) {
      push(s, {
        kind: 'samples_passed',
        createdAt: now,
        expiresAt: now + 120_000,
        notBefore: now + 10_000,
        quietMs: CONST.typingQuietMs,
        cancelOnEdit: true,
        detail: `All ${run.total} sample tests pass; nothing has been submitted yet.`,
      });
    }
    return;
  }
  if (!FAILURE_VERDICTS.has(run.verdict)) return;
  s.consecutiveFailures += 1;
  const summary = `${where} finished: ${run.verdict}, ${run.passed}/${run.total} passed${hiddenFailures > 0 ? ` (${hiddenFailures} hidden test${hiddenFailures === 1 ? '' : 's'} failing)` : ''}.`;
  if (s.consecutiveFailures >= t.repeatFailures) {
    push(s, {
      kind: 'run_failed_repeat',
      createdAt: now,
      expiresAt: now + 180_000,
      quietMs: CONST.typingQuietMs,
      bypassGap: true,
      detail: `${summary} That is ${s.consecutiveFailures} failed runs in a row.`,
      data: { failures: s.consecutiveFailures },
    });
    return;
  }
  const react =
    run.verdict !== 'compile_error' &&
    ((run.mode === 'submit' && t.reactToSubmitFailure) ||
      (run.mode === 'samples' && t.reactToSampleFailure));
  if (react) {
    push(s, {
      kind: 'run_failed',
      createdAt: now,
      expiresAt: now + 120_000,
      notBefore: now + 15_000,
      quietMs: CONST.typingQuietMs,
      bypassGap: true,
      cancelOnEdit: true,
      detail: summary,
    });
  }
}

function derive(s: PolicyState, now: number): void {
  const t = tuningFor(s);
  if (!s.quant && s.startedAt !== null && s.durationMs !== null) {
    const elapsed = now - s.startedAt;
    const remaining = s.durationMs - elapsed;
    const fire = (id: string, ok: boolean, m: () => Moment) => {
      if (ok && !s.firedTimeChecks.includes(id)) {
        s.firedTimeChecks.push(id);
        push(s, m());
      }
    };
    const near = (thresholdRemaining: number) =>
      remaining <= thresholdRemaining && remaining > thresholdRemaining - 120_000;
    const clock = (label: string, mustSpeak = false, kind: MomentKind = 'time_check'): Moment => ({
      kind,
      createdAt: now,
      expiresAt: now + (kind === 'time_up' ? 5 * 60_000 : 150_000),
      quietMs: CONST.typingQuietMs,
      bypassGap: true,
      bypassCap: kind === 'time_up',
      mustSpeak,
      detail: label,
      data: { remainingMin: Math.max(0, Math.round(remaining / 60_000)) },
    });
    const half = s.durationMs / 2;
    if (t.timeChecks.includes('half')) {
      fire('half', !s.accepted && near(half) && remaining >= 12 * 60_000, () =>
        clock(`Halfway point: ${mmss(remaining)} of ${mmss(s.durationMs ?? 0)} remain.`),
      );
    }
    if (t.timeChecks.includes('ten') && s.durationMs >= 25 * 60_000) {
      fire('ten', near(10 * 60_000), () => clock(`${mmss(remaining)} remain in the session.`));
    }
    if (t.timeChecks.includes('five')) {
      fire('five', near(5 * 60_000), () => clock(`${mmss(remaining)} remain in the session.`));
    }
    fire('up', remaining <= 0, () => clock('Time is up for this session.', true, 'time_up'));
  }

  if (s.greeted) {
    const base = Math.max(s.lastActivityAt ?? 0, s.lastInterviewerMsgAt ?? 0, s.startedAt ?? 0);
    const idle = now - base;
    const threshold = t.stallMs * STYLE_STALL_FACTOR[s.settings.style];
    const next =
      s.stallLevel === 0
        ? threshold
        : s.stallLevel === 1
          ? threshold * CONST.stallEscalation
          : Infinity;
    if (base > 0 && idle >= next) {
      s.stallLevel += 1;
      push(s, {
        kind: 'stall',
        createdAt: now,
        expiresAt: now + 60_000,
        quietMs: 0,
        bypassGap: true,
        cancelOnEdit: true,
        detail: `No edits, runs or messages from the candidate for ${mmss(idle)}.`,
        data: { idleMs: idle, level: s.stallLevel },
      });
    }
  }

  if (
    !s.quant &&
    s.codeChangesSinceCheckpoint > 0 &&
    s.lastCodeChangeAt !== null &&
    now - s.lastCodeChangeAt >= CONST.typingQuietMs &&
    (s.lastCheckpointAt === null || now - s.lastCheckpointAt >= CONST.checkpointIntervalMs)
  ) {
    s.codeChangesSinceCheckpoint = 0;
    s.lastCheckpointAt = now;
    push(s, {
      kind: 'checkpoint',
      createdAt: now,
      expiresAt: now + 60_000,
      quietMs: CONST.typingQuietMs,
      bypassGap: true,
      cancelOnEdit: true,
      detail: 'The candidate paused typing.',
    });
  }
}

type BlockReason =
  | 'waiting'
  | 'ended'
  | 'disabled'
  | 'typing'
  | 'candidate_talking'
  | 'gap'
  | 'consider_gap'
  | 'unanswered_cap'
  | 'backoff'
  | 'session_cap';

export function blocked(s: PolicyState, m: Moment, now: number): BlockReason | null {
  const t = tuningFor(s);
  if (s.ended) return 'ended';
  if (!s.settings.enabled) return 'disabled';
  if (m.kind === 'greeting') return null;
  if (s.wrappedUp) return 'ended';
  if (s.backoffUntil !== null && now < s.backoffUntil && !m.mustSpeak) return 'backoff';
  if (m.notBefore !== undefined && now < m.notBefore) return 'waiting';
  const waited = now - m.createdAt;
  const typingFor = s.lastCodeChangeAt === null ? Infinity : now - s.lastCodeChangeAt;
  if (typingFor < m.quietMs && !(m.mustSpeak && waited >= CONST.maxDeferMs)) return 'typing';
  if (s.lastCandidateMsgAt !== null && now - s.lastCandidateMsgAt < CONST.candidateTalkingMs)
    return 'candidate_talking';
  if (m.mustSpeak) return null;
  if (
    s.considerations >= CONST.maxConsiderations ||
    s.proactiveMessages >= CONST.maxProactiveMessages
  )
    return 'session_cap';
  if (!m.bypassCap && s.unanswered >= t.maxUnanswered) return 'unanswered_cap';
  const gap = m.bypassGap ? CONST.floorGapMs : t.minGapMs;
  if (s.lastInterviewerMsgAt !== null && now - s.lastInterviewerMsgAt < gap) return 'gap';
  const cgap = m.bypassGap ? CONST.floorConsiderGapMs : t.considerGapMs;
  if (s.lastConsideredAt !== null && now - s.lastConsideredAt < cgap) return 'consider_gap';
  return null;
}

export function poll(s: PolicyState, now: number): Moment | null {
  if (s.ended) return null;
  derive(s, now);
  s.pending = s.pending.filter((m) => m.expiresAt > now);
  let best: Moment | null = null;
  for (const m of s.pending) {
    if (blocked(s, m, now) !== null) continue;
    if (!best || PRIORITY[m.kind] > PRIORITY[best.kind]) best = m;
  }
  return best;
}

export function take(s: PolicyState, m: Moment): void {
  s.pending = s.pending.filter((p) => p !== m);
}

export function markConsidered(s: PolicyState, m: Moment, now: number): void {
  s.lastConsideredAt = now;
  s.considerations += 1;
  if (m.kind === 'approach_check') s.approachAsked = true;
  if (m.kind === 'greeting') s.greeted = true;
  if (m.kind === 'time_up') s.wrappedUp = true;
}

export function onInterviewerMessage(s: PolicyState, now: number, proactive: boolean): void {
  s.lastInterviewerMsgAt = now;
  s.greeted = true;
  if (proactive) {
    s.unanswered += 1;
    s.proactiveMessages += 1;
  }
}

export function stillAppropriate(
  s: PolicyState,
  m: Moment,
  now: number,
  decidedFrom: number,
): boolean {
  if (s.ended) return false;
  if (m.mustSpeak || m.kind === 'run_accepted') return true;
  if (s.lastCandidateMsgAt !== null && s.lastCandidateMsgAt >= decidedFrom) return false;
  if (s.lastCodeChangeAt !== null && now - s.lastCodeChangeAt < CONST.staleTypingMs) return false;
  return true;
}

interface CodeFacts {
  newLines: number;
  candidateWords: number;
}

export function codeFacts(code: string, scaffold: string, candidateTexts: string[]): CodeFacts {
  const norm = (l: string) => l.trim();
  const scaffoldLines = new Set(scaffold.split('\n').map(norm).filter(Boolean));
  const meaningful = code
    .split('\n')
    .map(norm)
    .filter(
      (l) => l && !scaffoldLines.has(l) && !/^(\/\/|#|\/\*|\*)/.test(l) && !/^[{}();]+$/.test(l),
    );
  const candidateWords = candidateTexts.reduce(
    (n, t) => n + t.split(/\s+/).filter(Boolean).length,
    0,
  );
  return { newLines: meaningful.length, candidateWords };
}

export function refine(
  s: PolicyState,
  m: Moment,
  facts: CodeFacts,
  hasInterviewerMessage: boolean,
  now: number,
): Moment | null {
  const t = tuningFor(s);
  switch (m.kind) {
    case 'greeting':
      return hasInterviewerMessage ? null : m;
    case 'checkpoint': {
      if (
        !s.approachAsked &&
        facts.newLines >= CONST.approachMinLines &&
        facts.candidateWords < CONST.approachExplainedWords
      ) {
        return {
          ...m,
          kind: 'approach_check',
          detail: `The candidate has started coding (${facts.newLines} lines beyond the scaffold) and has written only ${facts.candidateWords} words in chat so far.`,
          data: { newLines: facts.newLines },
        };
      }
      const gapOk = s.lastInterviewerMsgAt === null || now - s.lastInterviewerMsgAt >= t.minGapMs;
      const considerOk = s.lastConsideredAt === null || now - s.lastConsideredAt >= t.considerGapMs;
      if (
        t.checkpointReviews &&
        gapOk &&
        considerOk &&
        facts.newLines - s.linesAtLastReview >= CONST.checkpointMinNewLines
      ) {
        s.linesAtLastReview = facts.newLines;
        return {
          ...m,
          detail: `Periodic look at the code: ${facts.newLines} lines written beyond the scaffold.`,
        };
      }
      return null;
    }
    case 'time_check':
      return m;
    default:
      return m;
  }
}
