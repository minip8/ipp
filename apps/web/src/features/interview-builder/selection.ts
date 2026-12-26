/**
 * What the builder shows and keeps, as pure rules: a **selection** (a built-in preset, one of the
 * user's saved plans, the custom draft, or a link's preview) and a **draft** (the user's own plan
 * in progress, or none). The two are separate: choosing a preset or a saved plan shows it and
 * leaves the draft as it was, and choosing "Custom" shows the draft again.
 *
 * Editing the plan shown while anything but the draft is selected starts a draft from it; when a
 * draft already holds work that would be lost (it is no preset and no saved plan), the builder
 * asks first (`edit` says so). A link's preview (`?problem=`, `?topics=`, `?random=1`, `?again=`) is what
 * Start would run but is not the draft, and is never remembered: the URL brings it back.
 *
 * The selection and the draft are remembered per track in this browser (`StoredBuilder`, v2);
 * the plan remembered by the version before (v1, one plan and the preset it came from) becomes
 * the selected preset when it still is one, else the draft.
 */
import {
  INTERVIEW_STAGES_MAX,
  INTERVIEW_TEMPLATE_NAME_MAX,
  INTERVIEW_TEMPLATES_MAX,
  type Interview,
  InterviewStage,
  type InterviewTemplate,
  Language,
  type ProblemSummary,
  presetById,
  presetsOf,
  STAGE_KIND_INFO,
  STAGE_TOPICS_MAX,
  type Track,
} from '@ipp/contracts';
import { z } from 'zod';
import { type Names, problemLabel, topicsLabel } from '@/features/interview/logic';
import { ApiRequestError } from '@/lib/api';
import { storage } from '@/lib/storage';
import { AGAIN_PARAM, TOPICS_PARAM } from '@/lib/track';
import {
  defaultPlan,
  interviewTitle,
  matchingPreset,
  type Plan,
  presetPlan,
  sameStages,
} from './logic';

export type SavedPlan = Pick<InterviewTemplate, 'id' | 'name' | 'stages'>;

export type Persistent =
  | { kind: 'preset'; id: string }
  | { kind: 'saved'; id: string; name: string; stages: InterviewStage[] }
  | { kind: 'custom' };
export type Selection = Persistent | { kind: 'preview' };

export type Draft = {
  preset: string | null;
  stages: InterviewStage[];
  template: string | null;
};

type LinkSource =
  | { kind: 'problem'; slug: string }
  | { kind: 'topics'; topics: string[] }
  | { kind: 'random' }
  /** An earlier interview, taken again with its plan. */
  | { kind: 'again'; id: string; title: string };
export type Preview = { source: LinkSource; stages: InterviewStage[] };

export type Builder = {
  selection: Selection;
  stored: Persistent;
  draft: Draft | null;
  preview: Preview | null;
  language: Language;
};

export type Ctx = { track: Track; saved: readonly SavedPlan[] };

const presetSelection = (id: string): Persistent => ({ kind: 'preset', id });
const savedSelection = (t: SavedPlan): Persistent => ({
  kind: 'saved',
  id: t.id,
  name: t.name,
  stages: t.stages,
});

function defaultSelection(track: Track): Persistent {
  const [first] = presetsOf(track);
  if (!first) throw new Error(`no preset for ${track}`);
  return presetSelection(first.id);
}

export function initialBuilder(track: Track, language: Language): Builder {
  const selection = defaultSelection(track);
  return { selection, stored: selection, draft: null, preview: null, language };
}

/** The plan the builder shows, and Start would run. */
export function shownPlan(b: Builder, ctx: Ctx): Plan {
  const s = b.selection;
  if (s.kind === 'preset') {
    const p = presetById(s.id);
    if (p && p.track === ctx.track) return presetPlan(p, b.language);
  } else if (s.kind === 'saved') {
    const t = ctx.saved.find((x) => x.id === s.id);
    return { preset: null, stages: t?.stages ?? s.stages };
  } else if (s.kind === 'custom') {
    if (b.draft) return { preset: b.draft.preset, stages: b.draft.stages };
  } else if (b.preview) return { preset: null, stages: b.preview.stages };
  return defaultPlan(ctx.track, b.language);
}

export function previewLabel(preview: Preview, names: Names): string {
  if (preview.source.kind === 'again') return preview.source.title;
  const [stage] = preview.stages;
  if (stage?.kind === 'coding') return problemLabel(stage, names);
  if (stage?.kind === 'questions') return topicsLabel(stage.topics, names);
  return 'Your link';
}

export function selectionLabel(b: Builder, ctx: Ctx, names: Names): string {
  const s = b.selection;
  if (s.kind === 'preset') return presetById(s.id)?.label ?? 'this preset';
  if (s.kind === 'saved') return ctx.saved.find((t) => t.id === s.id)?.name ?? s.name;
  if (s.kind === 'preview' && b.preview) return previewLabel(b.preview, names);
  return 'your custom plan';
}

const isKept = (stages: readonly InterviewStage[], ctx: Ctx) =>
  matchingPreset(stages, ctx.track) !== null || ctx.saved.some((t) => sameStages(t.stages, stages));

/** Whether replacing the draft would lose work: it exists and is no preset and no saved plan. */
export const draftHoldsWork = (draft: Draft | null, ctx: Ctx) =>
  draft !== null && !isKept(draft.stages, ctx);

const draftOrigin = (b: Builder, ctx: Ctx): SavedPlan | null =>
  (b.draft?.template && ctx.saved.find((t) => t.id === b.draft?.template)) || null;

/**
 * Choosing a card. The draft is never touched, except that choosing Custom with no draft starts
 * one from the plan shown (so "start from Trader, then change it" is one click on either route).
 */
export function choose(b: Builder, selection: Selection, ctx: Ctx): Builder {
  if (selection.kind === 'preview' && !b.preview) return b;
  let draft = b.draft;
  if (selection.kind === 'custom' && !draft) {
    const plan = shownPlan(b, ctx);
    draft = {
      preset: plan.preset,
      stages: plan.stages,
      template: b.selection.kind === 'saved' ? b.selection.id : null,
    };
  }
  return {
    ...b,
    selection,
    stored: selection.kind === 'preview' ? b.stored : selection,
    draft,
  };
}

/**
 * The plan shown edited into `stages`. On the draft, the draft changes. On anything else a draft
 * starts from it and Custom is selected; `ask` says the draft it replaces holds work that would
 * be lost, so the user is asked first. A preset's coding stage in another language is still the
 * preset (the builder's language follows it), and an edit that changes nothing is none.
 */
export function edit(
  b: Builder,
  stages: InterviewStage[],
  ctx: Ctx,
): { next: Builder; ask: boolean } {
  if (b.selection.kind === 'custom' && b.draft)
    return { next: { ...b, draft: { ...b.draft, stages } }, ask: false };
  const plan = shownPlan(b, ctx);
  if (sameStages(plan.stages, stages)) return { next: b, ask: false };
  if (b.selection.kind === 'preset' && matchingPreset(stages, ctx.track)?.id === b.selection.id)
    return { next: b, ask: false };
  const custom: Persistent = { kind: 'custom' };
  return {
    next: {
      ...b,
      selection: custom,
      stored: custom,
      draft: {
        preset: plan.preset,
        stages,
        template: b.selection.kind === 'saved' ? b.selection.id : null,
      },
    },
    ask: draftHoldsWork(b.draft, ctx),
  };
}

/** What the draft was started from, to go back to when it is discarded. */
function originSelection(b: Builder, ctx: Ctx): Persistent {
  const saved = draftOrigin(b, ctx);
  if (saved) return savedSelection(saved);
  const preset = trackPreset(b.draft?.preset ?? null, ctx.track);
  return preset ? presetSelection(preset) : defaultSelection(ctx.track);
}

export const originLabel = (b: Builder, ctx: Ctx, names: Names) =>
  selectionLabel({ ...b, selection: originSelection(b, ctx) }, ctx, names);

export function discard(b: Builder, ctx: Ctx): Builder {
  const selection = originSelection(b, ctx);
  return { ...b, selection, stored: selection, draft: null };
}

/** The draft shown, whatever is selected: what "Save it first" saves. */
export const onDraft = (b: Builder): Builder => ({ ...b, selection: { kind: 'custom' } });

export function saveOffer(b: Builder, ctx: Ctx): { update: SavedPlan | null } | null {
  if (isKept(shownPlan(b, ctx).stages, ctx)) return null;
  return { update: b.selection.kind === 'custom' ? draftOrigin(b, ctx) : null };
}

export function afterSave(b: Builder, t: SavedPlan): Builder {
  const selection = savedSelection(t);
  const same = b.draft && sameStages(b.draft.stages, t.stages);
  return { ...b, selection, stored: selection, draft: same ? null : b.draft };
}

export function afterRename(b: Builder, t: SavedPlan): Builder {
  const fix = (s: Persistent) => (s.kind === 'saved' && s.id === t.id ? savedSelection(t) : s);
  return {
    ...b,
    selection: b.selection.kind === 'preview' ? b.selection : fix(b.selection),
    stored: fix(b.stored),
  };
}

export function afterDelete(b: Builder, id: string, track: Track): Builder {
  const fix = (s: Persistent) => (s.kind === 'saved' && s.id === id ? defaultSelection(track) : s);
  const draft = b.draft?.template === id ? { ...b.draft, template: null } : b.draft;
  return {
    ...b,
    selection: b.selection.kind === 'preview' ? b.selection : fix(b.selection),
    stored: fix(b.stored),
    draft,
  };
}

export function reconcile(b: Builder, saved: readonly SavedPlan[], track: Track): Builder {
  const fix = (s: Persistent): Persistent => {
    if (s.kind !== 'saved') return s;
    const t = saved.find((x) => x.id === s.id);
    if (!t) return defaultSelection(track);
    return t.name === s.name && sameStages(t.stages, s.stages) ? s : savedSelection(t);
  };
  const selection = b.selection.kind === 'preview' ? b.selection : fix(b.selection);
  const stored = fix(b.stored);
  return selection === b.selection && stored === b.stored ? b : { ...b, selection, stored };
}

function uniqueName(base: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.trim().toLowerCase()));
  const name = base.trim().slice(0, INTERVIEW_TEMPLATE_NAME_MAX) || 'My interview';
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const next = `${name.slice(0, INTERVIEW_TEMPLATE_NAME_MAX - suffix.length).trimEnd()}${suffix}`;
    if (!used.has(next.toLowerCase())) return next;
  }
}

export function suggestedName(b: Builder, ctx: Ctx, names: Names): string {
  const plan = shownPlan(b, ctx);
  const origin = b.selection.kind === 'custom' ? draftOrigin(b, ctx) : null;
  const preset = presetById(plan.preset);
  const [only, ...rest] = plan.stages;
  let base = 'My interview';
  if (origin) base = origin.name;
  else if (preset) base = `${preset.label} (custom)`;
  else if (only && rest.length === 0 && only.kind === 'coding' && only.problemSlug)
    base = problemLabel(only, names);
  else if (only && rest.length === 0 && only.kind === 'questions')
    base = topicsLabel(only.topics, names);
  return uniqueName(
    base,
    ctx.saved.map((t) => t.name),
  );
}

type TemplateProblem =
  | { kind: 'name'; text: string }
  | { kind: 'limit'; text: string }
  | { kind: 'rate' }
  | { kind: 'gone'; text: string }
  | { kind: 'other' };

export function templateProblem(e: unknown, name: string): TemplateProblem | null {
  if (!e) return null;
  if (!(e instanceof ApiRequestError)) return { kind: 'other' };
  if (e.code === 'template_name_taken')
    return {
      kind: 'name',
      text: `You already have an interview called “${name.trim()}” on this track. Choose another name.`,
    };
  if (e.code === 'template_limit')
    return {
      kind: 'limit',
      text: `You have ${INTERVIEW_TEMPLATES_MAX} saved interviews, the most you can keep. Delete one of them first, then save this one.`,
    };
  if (e.isRateLimited) return { kind: 'rate' };
  if (e.isNotFound)
    return { kind: 'gone', text: 'That saved interview no longer exists. Save this as a new one.' };
  return { kind: 'other' };
}

export function stageKinds(stages: readonly InterviewStage[]): string {
  const words = stages.map((s, i) => {
    const label = STAGE_KIND_INFO[s.kind].label;
    return i === 0 ? label : label.toLowerCase();
  });
  return words.join(', ');
}

export function startPlan(b: Builder, ctx: Ctx, names: Names): { plan: Plan; title: string } {
  const plan = shownPlan(b, ctx);
  const s = b.selection;
  if (s.kind === 'preset' && plan.preset === s.id)
    return { plan, title: presetById(s.id)?.label ?? interviewTitle(plan, ctx.track, names) };
  if (s.kind === 'saved')
    return { plan, title: ctx.saved.find((t) => t.id === s.id)?.name ?? s.name };
  if (s.kind === 'preview' && b.preview?.source.kind === 'again')
    return { plan, title: b.preview.source.title };
  return { plan, title: interviewTitle(plan, ctx.track, names) };
}

export function fitBuilder(
  b: Builder,
  refit: (stages: InterviewStage[]) => InterviewStage[],
): Builder {
  const fitted = (stages: InterviewStage[]) => {
    const next = refit(stages);
    return next.every((s, i) => s === stages[i]) ? stages : next;
  };
  const draftStages = b.draft ? fitted(b.draft.stages) : null;
  const previewStages = b.preview ? fitted(b.preview.stages) : null;
  if (draftStages === (b.draft?.stages ?? null) && previewStages === (b.preview?.stages ?? null))
    return b;
  return {
    ...b,
    draft:
      b.draft && draftStages && draftStages !== b.draft.stages
        ? { ...b.draft, stages: draftStages }
        : b.draft,
    preview:
      b.preview && previewStages && previewStages !== b.preview.stages
        ? { ...b.preview, stages: previewStages }
        : b.preview,
  };
}

/** The stages whose problem is no longer offered: an interview with one of them cannot start. */
export function withdrawnStages(
  stages: readonly InterviewStage[],
  problems: readonly Pick<ProblemSummary, 'slug'>[],
): number[] {
  const known = new Set(problems.map((p) => p.slug));
  return stages.flatMap((s, i) =>
    s.kind === 'coding' && s.problemSlug && !known.has(s.problemSlug) ? [i] : [],
  );
}

/** What the picker shows of many saved plans: the first few, and always the chosen one. */
export function shownSaved(saved: readonly SavedPlan[], chosen: string | null): SavedPlan[] {
  const chosenAt = saved.findIndex((t) => t.id === chosen);
  if (chosenAt < SAVED_SHOWN) return saved.slice(0, SAVED_SHOWN);
  return [...saved.slice(0, SAVED_SHOWN - 1), ...saved.slice(chosenAt, chosenAt + 1)];
}
export const SAVED_SHOWN = 6;

export function dropEmptyPreview(b: Builder, topics: readonly { slug: string }[], track: Track) {
  const source = b.preview?.source;
  if (source?.kind !== 'topics') return b;
  const known = new Set(topics.map((t) => t.slug));
  if (source.topics.some((t) => known.has(t))) return b;
  const preview = null;
  if (b.selection.kind !== 'preview') return { ...b, preview };
  const selection = defaultSelection(track);
  return { ...b, preview, selection, stored: selection };
}

const SLUG = /^[a-z0-9-]+$/;

const LINK_PARAMS = [
  'preset',
  'path',
  AGAIN_PARAM,
  'problem',
  TOPICS_PARAM,
  'random',
  'difficulty',
  'category',
] as const;

/** The plan of an earlier interview, as `?again=` shows it once the interview has loaded. */
export const againLink = (i: Pick<Interview, 'id' | 'title' | 'stages'>): Link => ({
  kind: 'preview',
  preview: {
    source: { kind: 'again', id: i.id, title: i.title },
    stages: i.stages.map((s) => s.stage),
  },
});

type Link = { kind: 'preset'; id: string } | { kind: 'preview'; preview: Preview };

export function linkFromParams(
  params: URLSearchParams,
  track: Track,
  language: Language,
): Link | null {
  const named = presetById(params.get('preset') ?? params.get('path'));
  if (named && named.track === track) return { kind: 'preset', id: named.id };
  const problem = params.get('problem');
  if (problem && SLUG.test(problem))
    return {
      kind: 'preview',
      preview: {
        source: { kind: 'problem', slug: problem },
        stages: [{ kind: 'coding', problemSlug: problem, language, durationMin: 45 }],
      },
    };
  const topicsParam = params.get(TOPICS_PARAM);
  if (topicsParam !== null) {
    const topics = [
      ...new Set(
        topicsParam
          .split(',')
          .map((t) => t.trim())
          .filter((t) => SLUG.test(t)),
      ),
    ].slice(0, STAGE_TOPICS_MAX);
    if (topics.length === 0) {
      const [first] = presetsOf(track);
      return first ? { kind: 'preset', id: first.id } : null;
    }
    return {
      kind: 'preview',
      preview: {
        source: { kind: 'topics', topics },
        stages: [{ kind: 'questions', topics, durationMin: 20 }],
      },
    };
  }
  if (params.has('random')) {
    const stage = InterviewStage.safeParse({
      kind: 'coding',
      difficulty: params.get('difficulty') ?? undefined,
      category: params.get('category') ?? undefined,
      language,
      durationMin: 45,
    });
    return {
      kind: 'preview',
      preview: {
        source: { kind: 'random' },
        stages: [stage.success ? stage.data : { kind: 'coding', language, durationMin: 45 }],
      },
    };
  }
  return null;
}

export function applyLink(b: Builder, link: Link): Builder {
  if (link.kind === 'preset') {
    const selection = presetSelection(link.id);
    return { ...b, selection, stored: selection };
  }
  return { ...b, preview: link.preview, selection: { kind: 'preview' } };
}

export function linkKey(params: URLSearchParams): string {
  const q = new URLSearchParams();
  for (const p of LINK_PARAMS) {
    const v = params.get(p);
    if (v !== null) q.set(p, v);
  }
  return q.toString();
}

export function withoutLink(search: string): string | null {
  const q = new URLSearchParams(search);
  if (!LINK_PARAMS.some((p) => q.has(p))) return null;
  for (const p of LINK_PARAMS) q.delete(p);
  return q.toString();
}

const Stages = z.array(InterviewStage).min(1).max(INTERVIEW_STAGES_MAX);

const StoredPlan = z.object({
  v: z.literal(1),
  preset: z.string().nullable(),
  stages: Stages,
  language: Language,
});

const StoredBuilder = z.object({
  v: z.literal(2),
  language: Language,
  selection: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('preset'), id: z.string() }),
    z.object({ kind: z.literal('saved'), id: z.string(), name: z.string(), stages: Stages }),
    z.object({ kind: z.literal('custom') }),
  ]),
  draft: z
    .object({ preset: z.string().nullable(), stages: Stages, template: z.string().nullable() })
    .nullable(),
});
type StoredBuilder = z.infer<typeof StoredBuilder>;

const trackPreset = (id: string | null, track: Track) => {
  const p = presetById(id);
  return p?.track === track ? p.id : null;
};

export function parseStoredBuilder(raw: unknown, track: Track, language: Language): Builder {
  const v2 = StoredBuilder.safeParse(raw);
  if (v2.success) {
    const { draft: d, selection: s, language: l } = v2.data;
    const draft = d ? { ...d, preset: trackPreset(d.preset, track) } : null;
    const valid =
      (s.kind === 'preset' && trackPreset(s.id, track) !== null) ||
      (s.kind === 'custom' && draft !== null) ||
      s.kind === 'saved';
    const selection = valid ? s : defaultSelection(track);
    return { selection, stored: selection, draft, preview: null, language: l };
  }
  const v1 = StoredPlan.safeParse(raw);
  if (v1.success) {
    const { stages, preset, language: l } = v1.data;
    const matched = matchingPreset(stages, track);
    if (matched) {
      const selection = presetSelection(matched.id);
      return { selection, stored: selection, draft: null, preview: null, language: l };
    }
    const selection: Persistent = { kind: 'custom' };
    return {
      selection,
      stored: selection,
      draft: { preset: trackPreset(preset, track), stages, template: null },
      preview: null,
      language: l,
    };
  }
  return initialBuilder(track, language);
}

export const toStored = (b: Builder): StoredBuilder => ({
  v: 2,
  language: b.language,
  selection: b.stored,
  draft: b.draft,
});

const builderKey = (track: Track) => `ipp:interview-plan:${track}`;

export const loadBuilder = (track: Track, language: Language) =>
  parseStoredBuilder(storage.get<unknown>(builderKey(track), null), track, language);

export const saveBuilder = (track: Track, b: Builder) =>
  storage.set(builderKey(track), toStored(b));

/** What is stored now, to compare with later: another tab may have written since. */
export const storedBuilder = (track: Track): string =>
  JSON.stringify(storage.get<unknown>(builderKey(track), null));

export const isBuilderKey = (key: string | null, track: Track) => key === builderKey(track);

/**
 * The draft another tab stored, taken over: a user has one custom draft, and a tab that kept an
 * older copy would write it back over the newer. What is selected here stays, so a draft that is
 * shown here and was discarded there stays too.
 */
export function takeDraft(b: Builder, other: Builder): Builder {
  if (!other.draft && b.selection.kind === 'custom') return b;
  if (JSON.stringify(other.draft) === JSON.stringify(b.draft)) return b;
  return { ...b, draft: other.draft };
}
