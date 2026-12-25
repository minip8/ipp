import {
  activeStage,
  type Interview,
  type InterviewStage,
  type InterviewStageView,
  interviewMinutes,
  LANGUAGE_LABELS,
  type ProblemCategory,
  type Recommendation,
  STAGE_KIND_INFO,
  type StageStatus,
  stageQuestionCount,
  upcomingStage,
} from '@ipp/contracts';
import { DIFFICULTY_LABEL, formatDuration, plural } from '@/lib/format';

export type Names = {
  problem: (slug: string) => string | undefined;
  topic: (slug: string) => string | undefined;
};

const readable = (slug: string) => {
  const s = slug.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const CATEGORY_WORD: Record<ProblemCategory, string> = {
  dsa: 'DSA',
  implementation: 'implementation',
  'data-structure': 'data structure',
};

type CodingStage = Extract<InterviewStage, { kind: 'coding' }>;

export function problemLabel(stage: CodingStage, names: Names): string {
  if (stage.problemSlug) return names.problem(stage.problemSlug) ?? readable(stage.problemSlug);
  const words = [
    'Random',
    stage.difficulty && DIFFICULTY_LABEL[stage.difficulty].toLowerCase(),
    stage.category && CATEGORY_WORD[stage.category],
    'problem',
  ];
  return words.filter(Boolean).join(' ');
}

export function topicsLabel(topics: readonly string[], names: Names): string {
  const titles = topics.map((t) => names.topic(t) ?? readable(t));
  if (titles.length <= 3) return titles.join(', ');
  return `${titles.slice(0, 2).join(', ')} and ${titles.length - 2} more`;
}

export function stageSummary(
  stage: InterviewStage,
  names: Names,
  problemTitle?: string | null,
): string {
  const min = `${stage.durationMin} min`;
  if (stage.kind === 'coding')
    return `${problemTitle ?? problemLabel(stage, names)} · ${LANGUAGE_LABELS[stage.language]} · ${min}`;
  if (stage.kind === 'questions')
    return `${topicsLabel(stage.topics, names)} · ${plural(stageQuestionCount(stage) ?? 0, 'question')} · ${min}`;
  return `${STAGE_KIND_INFO.game.label} · ${min}`;
}

/**
 * The summary under a stage's own title (the kind's label), which a game's summary would only
 * repeat: "One game against the interviewer · 15 min".
 */
export function stageDetail(
  stage: InterviewStage,
  names: Names,
  problemTitle?: string | null,
): string {
  return stage.kind === 'game'
    ? `One game against the interviewer · ${stage.durationMin} min`
    : stageSummary(stage, names, problemTitle);
}

export const planTotal = (stages: readonly Pick<InterviewStage, 'durationMin'>[]) =>
  `${plural(stages.length, 'stage')} · ${interviewMinutes(stages)} min`;

export const STAGE_STATUS_LABEL: Record<StageStatus, string> = {
  upcoming: 'Up next',
  active: 'Under way',
  done: 'Done',
  skipped: 'Skipped',
};

const RECOMMENDATION_LABEL: Record<Recommendation, string> = {
  no_hire: 'No hire',
  lean_no_hire: 'Lean no hire',
  lean_hire: 'Lean hire',
  hire: 'Hire',
  strong_hire: 'Strong hire',
};
export const recommendationLabel = (r: Recommendation) => RECOMMENDATION_LABEL[r];

export function stagePosition(interview: Pick<Interview, 'stages' | 'current'>): string {
  const active = activeStage(interview);
  const index = active ? active.index : interview.current;
  return `Stage ${index + 1} of ${interview.stages.length}`;
}

type HubAction =
  | { kind: 'continue'; stage: InterviewStageView; padId: string }
  | { kind: 'start'; stage: InterviewStageView; from: number }
  | { kind: 'none' };

export function hubAction(interview: Interview): HubAction {
  if (interview.status !== 'active') return { kind: 'none' };
  const active = activeStage(interview);
  if (active?.pad) return { kind: 'continue', stage: active, padId: active.pad.id };
  const next = upcomingStage(interview);
  if (next) return { kind: 'start', stage: next, from: interview.current };
  return { kind: 'none' };
}

export const interviewHref = (interview: Interview): string => {
  const a = hubAction(interview);
  return a.kind === 'continue' ? `/pads/${a.padId}` : `/interviews/${interview.id}`;
};

/**
 * Whether a stage or pad ran so far over its plan that it was left open rather than worked on:
 * the time between its start and its end then says nothing about how long it took.
 */
export const isLeftOpen = (sec: number, plannedMin: number | null) =>
  sec > (plannedMin === null ? 4 * 3600 : (2 * plannedMin + 30) * 60);

export type TimeSpent = {
  /** Without the stages left open and an open stage that is past its plan. */
  sec: number;
  leftOpen: number;
  past: { index: number; plannedMin: number } | null;
};

export function timeSpent(interview: Pick<Interview, 'stages'>, now = Date.now()): TimeSpent {
  const out: TimeSpent = { sec: 0, leftOpen: 0, past: null };
  for (const s of interview.stages) {
    if (!s.pad) continue;
    const { durationMin } = s.stage;
    const end = s.pad.endedAt ? Date.parse(s.pad.endedAt) : now;
    const sec = Math.max(0, (end - Date.parse(s.pad.startedAt)) / 1000);
    if (!s.pad.endedAt && sec > durationMin * 60)
      out.past = { index: s.index, plannedMin: durationMin };
    else if (isLeftOpen(sec, durationMin)) out.leftOpen++;
    else out.sec += sec;
  }
  return out;
}

export function timeSpentLabel({ sec, leftOpen, past }: TimeSpent): string {
  return [
    sec > 0 ? `${formatDuration(sec)} spent` : null,
    leftOpen > 0 ? `${plural(leftOpen, 'stage')} left open` : null,
    past ? `stage ${past.index + 1} past its ${past.plannedMin} min` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** What each stage was: what it drew once it started, its kind before that. */
export const stageLine = (interview: Pick<Interview, 'stages'>): string =>
  interview.stages
    .map((s) => s.pad?.problemTitle ?? s.pad?.title ?? STAGE_KIND_INFO[s.stage.kind].label)
    .join(' · ');

/** How many stages the overall result is worked out from. */
export const assessedStages = (interview: Pick<Interview, 'stages'>) =>
  interview.stages.filter((s) => s.result?.recommendation).length;

/** What ending an interview now does. */
export function endingSummary(interview: Pick<Interview, 'stages'>): string {
  const left = interview.stages.filter((s) => s.status === 'upcoming').length;
  return [
    interview.stages.some((s) => s.status === 'active')
      ? 'The stage under way ends and its report is written.'
      : null,
    left > 0
      ? `The ${plural(left, 'stage')} not started ${left === 1 ? 'is' : 'are'} skipped.`
      : null,
    'The overall result is worked out from the stages you took.',
  ]
    .filter(Boolean)
    .join(' ');
}

export const reportsPending = (interview: Pick<Interview, 'stages'>) =>
  interview.stages.some((s) => s.result?.report === 'pending');
