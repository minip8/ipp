import {
  type CreateInterviewRequest,
  INTERVIEW_STAGES_MAX,
  type InterviewPreset,
  type InterviewSettings,
  type InterviewStage,
  LANGUAGE_TOPIC,
  LANGUAGES,
  type Language,
  type ProblemSummary,
  presetStages,
  presetsOf,
  type QuizTrack,
  quantQuestionCount,
  STAGE_KIND_INFO,
  STAGE_TOPICS_MAX,
  type StageKind,
  type Track,
} from '@ipp/contracts';
import { type Names, problemLabel, topicsLabel } from '@/features/interview/logic';
import { effectiveLanguage } from '@/features/new/logic';
import { ApiRequestError, errorMessage, formatRetry } from '@/lib/api';
import { plural } from '@/lib/format';
import { topicsOf } from '@/lib/track';

export type Plan = {
  preset: string | null;
  stages: InterviewStage[];
};

export const presetPlan = (preset: InterviewPreset, language: Language): Plan => ({
  preset: preset.id,
  stages: presetStages(preset, language),
});

export function defaultPlan(track: Track, language: Language): Plan {
  const [first] = presetsOf(track);
  if (!first) throw new Error(`no preset for ${track}`);
  return presetPlan(first, language);
}

function canonical(stage: InterviewStage): string {
  const entries = Object.entries(stage).filter(([, v]) => v !== undefined);
  entries.sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}

export const sameStages = (a: readonly InterviewStage[], b: readonly InterviewStage[]) =>
  a.length === b.length && a.every((s, i) => canonical(s) === canonical(b[i] as InterviewStage));

export function matchingPreset(
  stages: readonly InterviewStage[],
  track: Track,
): InterviewPreset | null {
  return (
    presetsOf(track).find((p) => LANGUAGES.some((l) => sameStages(stages, presetStages(p, l)))) ??
    null
  );
}

export const canAddStage = (stages: readonly InterviewStage[]) =>
  stages.length < INTERVIEW_STAGES_MAX;
export const canRemoveStage = (stages: readonly InterviewStage[]) => stages.length > 1;

type StageDefaults = { language: Language; topics: string[] };

function newStage(kind: StageKind, d: StageDefaults): InterviewStage {
  if (kind === 'coding')
    return { kind, difficulty: 'medium', language: d.language, durationMin: 45 };
  if (kind === 'questions') return { kind, topics: [...d.topics], durationMin: 20 };
  return { kind, durationMin: 15 };
}

export function addStage(
  stages: readonly InterviewStage[],
  kind: StageKind,
  d: StageDefaults,
): InterviewStage[] {
  return canAddStage(stages) ? [...stages, newStage(kind, d)] : [...stages];
}

export function removeStage(stages: readonly InterviewStage[], index: number): InterviewStage[] {
  return canRemoveStage(stages) ? stages.filter((_, i) => i !== index) : [...stages];
}

export function moveStage(
  stages: readonly InterviewStage[],
  index: number,
  by: -1 | 1,
): InterviewStage[] {
  const to = index + by;
  const next = [...stages];
  const a = next[index];
  const b = next[to];
  if (!a || !b) return next;
  next[index] = b;
  next[to] = a;
  return next;
}

export const replaceStage = (
  stages: readonly InterviewStage[],
  index: number,
  stage: InterviewStage,
): InterviewStage[] => stages.map((s, i) => (i === index ? stage : s));

export function toggleTopic(topics: readonly string[], slug: string): string[] {
  if (topics.includes(slug))
    return topics.length > 1 ? topics.filter((t) => t !== slug) : [...topics];
  return topics.length < STAGE_TOPICS_MAX ? [...topics, slug] : [...topics];
}

export function fitLanguages(
  stages: readonly InterviewStage[],
  problems: readonly Pick<ProblemSummary, 'slug' | 'languages'>[],
): InterviewStage[] {
  return stages.map((s) => {
    if (s.kind !== 'coding' || !s.problemSlug) return s;
    const p = problems.find((x) => x.slug === s.problemSlug);
    const language = effectiveLanguage(s.language, p);
    return language === s.language ? s : { ...s, language };
  });
}

export function fitTopics(
  stages: readonly InterviewStage[],
  topics: readonly { slug: string }[],
  fallback: readonly string[],
): InterviewStage[] {
  const known = new Set(topics.map((t) => t.slug));
  return stages.map((s) => {
    if (s.kind !== 'questions' || s.topics.every((t) => known.has(t))) return s;
    const kept = s.topics.filter((t) => known.has(t));
    return { ...s, topics: kept.length > 0 ? kept : [...fallback] };
  });
}

type TopicLike = { slug: string; track: QuizTrack; also?: readonly Track[] };

export function topicChoices<T extends TopicLike>(
  topics: readonly T[],
  track: Track,
): { mine: T[]; more: T[] } {
  const mine = topicsOf(topics, track);
  const inMine = new Set(mine.map((t) => t.slug));
  return { mine, more: topics.filter((t) => !inMine.has(t.slug)) };
}

export function defaultTopics(
  topics: readonly TopicLike[],
  track: Track,
  language: Language,
): string[] {
  const mine = topicsOf(topics, track);
  const own = LANGUAGE_TOPIC[language];
  if (track === 'software' && own && mine.some((t) => t.slug === own)) return [own];
  const first = mine[0]?.slug;
  if (first) return [first];
  return [track === 'quant' ? 'probability' : (own ?? 'operating-systems')];
}

export function questionsShape(durationMin: number): string {
  const n = Math.max(1, quantQuestionCount(durationMin));
  return `${plural(n, 'question')}, about ${plural(Math.round(durationMin / n), 'minute')} each`;
}

const TITLE_MAX = 120;

function stageTitle(stage: InterviewStage, names: Names): string {
  if (stage.kind === 'coding')
    return stage.problemSlug ? problemLabel(stage, names) : STAGE_KIND_INFO.coding.label;
  if (stage.kind === 'game') return STAGE_KIND_INFO.game.label;
  const [first, ...more] = stage.topics;
  const topic = topicsLabel(first ? [first] : [], names);
  return more.length > 0 ? `${topic} + ${more.length} more` : topic;
}

/** A plan that is no preset is called after its stages, so that two of them can be told apart. */
export function interviewTitle(plan: Plan, track: Track, names: Names): string {
  const preset = matchingPreset(plan.stages, track);
  if (preset) return preset.label;
  const title = plan.stages.map((s) => stageTitle(s, names)).join(', ');
  return title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1).trimEnd()}…` : title;
}

export function createRequest(
  track: Track,
  { plan, title }: { plan: Plan; title: string },
  interviewer: InterviewSettings,
): CreateInterviewRequest {
  return { track, preset: plan.preset, title, stages: plan.stages, interviewer };
}

export function startError(e: unknown): string {
  if (!(e instanceof ApiRequestError)) return errorMessage(e);
  if (e.code === 'ai_key_missing')
    return 'Every stage runs on your own AI API key. Add a working key, then start again.';
  if (e.isRateLimited)
    return e.retryAfter
      ? `You have started a lot of interviews in a short time. You can start another in ${formatRetry(e.retryAfter)}.`
      : 'You have started a lot of interviews in a short time. Try again in a few minutes.';
  if (e.code === 'account_required') return 'Sign in with an account to start an interview.';
  return e.message;
}
