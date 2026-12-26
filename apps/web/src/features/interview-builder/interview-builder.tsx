'use client';
/**
 * The interview builder: the Interviews tab's "Practise with the AI" in both tracks. A staged
 * mock interview is assembled on the left (cards to start from: the track's presets, the user's
 * saved plans and their own custom draft; then the plan shown: its stages in order, each editable
 * in place, movable and removable, and buttons to add any kind of stage); the setup panel on the
 * right (on a phone, after the plan) has the page's `header` (the kind-of-interview switch), the
 * plan's total, the interviewer's options, the key every stage runs on, and Start, which creates
 * the interview from the plan shown and opens its first stage's pad.
 *
 * What is selected and the custom draft are separate (`selection.ts`): choosing a preset or a
 * saved plan leaves the draft as it was, and editing either starts a draft from it, asking first
 * when that would replace one holding work. Both are remembered per track in this browser. A link
 * may select a preset or preview a plan of one stage (`linkFromParams`); once the user chooses
 * something else, the link's params leave the URL so a reload shows what was chosen.
 */
import {
  INTERVIEW_STAGES_MAX,
  type InterviewSettings,
  type InterviewTemplate,
  interviewMinutes,
  type Language,
  presetsOf,
  STAGE_KIND_INFO,
  STAGE_KINDS,
  type StageKind,
  type Track,
} from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangleIcon, PlayIcon, PlusIcon, SaveIcon, Trash2Icon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { LoadErrorLine, useRetryCountdown } from '@/components/states';
import { Button } from '@/components/ui/button';
import { AiKeyDialog } from '@/features/ai-key/ai-key-dialog';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { rejectedTitle } from '@/features/ai-key/logic';
import { WithoutKey } from '@/features/ai-key/without-key';
import { ConfirmDeleteDialog } from '@/features/delete-history/confirm-delete-dialog';
import { planTotal } from '@/features/interview/logic';
import { STAGE_ICON } from '@/features/interview/stage-icon';
import { useStageNames } from '@/features/interview/use-names';
import { InterviewerOptions, useSpeechSupported } from '@/features/new/interviewer-options';
import { ApiRequestError, api } from '@/lib/api';
import { scrollBehavior, useFitBelow, useOnScreen } from '@/lib/layout-hooks';
import { loadStartPrefs, saveStartPrefs } from '@/lib/prefs';
import { hasNothingToShow, isOpening, qk, useAiKey, useMe } from '@/lib/queries';
import { AGAIN_PARAM } from '@/lib/track';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from './confirm-dialog';
import {
  addStage,
  canAddStage,
  canRemoveStage,
  createRequest,
  defaultTopics,
  fitLanguages,
  fitTopics,
  moveStage,
  removeStage,
  replaceStage,
} from './logic';
import { PresetPicker } from './preset-picker';
import { focusChosenCard } from './return-focus';
import { RenameDialog, SaveDialog } from './save-dialog';
import {
  afterDelete,
  afterRename,
  afterSave,
  againLink,
  applyLink,
  type Builder,
  type Ctx,
  choose,
  discard,
  dropEmptyPreview,
  edit,
  fitBuilder,
  linkFromParams,
  linkKey,
  loadBuilder,
  onDraft,
  originLabel,
  previewLabel,
  reconcile,
  type SavedPlan,
  type Selection,
  saveOffer,
  selectionLabel,
  shownPlan,
  startPlan,
  suggestedName,
  withdrawnStages,
  withoutLink,
} from './selection';
import { StageCard } from './stage-card';
import { StartError } from './start-error';
import { useBuilder } from './use-builder';

function initialBuilder(track: Track, params: URLSearchParams): Builder {
  const stored = loadBuilder(track, loadStartPrefs().language);
  const link = linkFromParams(params, track, stored.language);
  return link ? applyLink(stored, link) : stored;
}

function initialInterviewer(): InterviewSettings {
  const { style, proactivity, voice, model } = loadStartPrefs().interviewer;
  return { style, proactivity, voice, ...(model ? { model } : {}) };
}

function dropLink() {
  const search = withoutLink(window.location.search);
  if (search === null) return;
  const { pathname, hash } = window.location;
  window.history.replaceState(null, '', `${pathname}${search ? `?${search}` : ''}${hash}`);
}

const byName = (list: InterviewTemplate[]) =>
  [...list].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }),
  );

type StageControl = 'edit' | 'up' | 'down';
/** The first of `controls` that can be used, on the stage at `index`. */
type Focus = { index: number; controls: StageControl[] };
/** What goes with a change of the plan once it is made. */
type After = { expanded: number | null; focus?: Focus; say?: string; removed?: number };
type Pending = { before: Builder; next: Builder; language: Language; after: After };

export function InterviewBuilder({ track, header }: { track: Track; header?: ReactNode }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const me = useMe();
  const aiKey = useAiKey();
  const voiceOk = useSpeechSupported();
  const names = useStageNames();
  const presets = useMemo(() => presetsOf(track), [track]);
  const panel = useRef<HTMLElement>(null);
  useFitBelow(panel);
  const panelOnScreen = useOnScreen(panel);
  const [b, setB, catchUp] = useBuilder(track, () =>
    initialBuilder(track, new URLSearchParams(params.toString())),
  );
  const [interviewer, setInterviewer] = useState<InterviewSettings>(initialInterviewer);
  const setOptions = (patch: Partial<InterviewSettings>) => {
    const next = { ...interviewer, ...patch };
    setInterviewer(next);
    saveStartPrefs({ ...loadStartPrefs(), interviewer: { ...next, enabled: true } });
  };
  const [expanded, setExpanded] = useState<number | null>(null);
  const [keyDialog, setKeyDialog] = useState(false);
  // An edit that would replace a draft holding work, waiting for the user's answer.
  const [pending, setPending] = useState<Pending | null>(null);
  const [discarding, setDiscarding] = useState(false);
  // `draft`: the draft an edit would replace, saved before the edit is made.
  const [saving, setSaving] = useState<'shown' | 'draft' | null>(null);
  const [said, setSaid] = useState('');
  const [renaming, setRenaming] = useState<SavedPlan | null>(null);
  const [deleting, setDeleting] = useState<SavedPlan | null>(null);

  const problems = useQuery({ queryKey: qk.problems({}), queryFn: () => api.problems() });
  const topics = useQuery({ queryKey: qk.quizTopics, queryFn: api.quizTopics });
  const account = me.data ? !me.data.guest : false;
  const templates = useQuery({
    queryKey: qk.interviewTemplates,
    queryFn: api.interviewTemplates,
    enabled: account,
  });

  const fallbackTopics = useMemo(
    () => defaultTopics(topics.data ?? [], track, b.language),
    [topics.data, track, b.language],
  );
  const saved = useMemo<SavedPlan[]>(
    () =>
      byName(templates.data ?? [])
        .filter((t) => t.track === track)
        .map((t) => {
          let stages = t.stages;
          if (problems.data) stages = fitLanguages(stages, problems.data);
          if (topics.data) stages = fitTopics(stages, topics.data, fallbackTopics);
          return { id: t.id, name: t.name, stages };
        }),
    [templates.data, track, problems.data, topics.data, fallbackTopics],
  );
  const ctx: Ctx = useMemo(() => ({ track, saved }), [track, saved]);

  useEffect(() => {
    if (!problems.data) return;
    const list = problems.data;
    setB((x) => fitBuilder(x, (stages) => fitLanguages(stages, list)));
  }, [problems.data, setB]);
  useEffect(() => {
    if (!topics.data) return;
    const list = topics.data;
    setB((x) =>
      fitBuilder(dropEmptyPreview(x, list, track), (stages) =>
        fitTopics(stages, list, defaultTopics(list, track, x.language)),
      ),
    );
  }, [topics.data, track, setB]);
  useEffect(() => {
    if (!templates.data) return;
    const list = templates.data.filter((t) => t.track === track);
    setB((x) => reconcile(x, list, track));
  }, [templates.data, track, setB]);

  const link = linkKey(params);
  const appliedLink = useRef(link);
  useEffect(() => {
    if (link === appliedLink.current) return;
    appliedLink.current = link;
    if (!link) return;
    const next = linkFromParams(new URLSearchParams(link), track, b.language);
    if (next) setB((x) => applyLink(x, next));
    setExpanded(null);
  }, [link, track, b.language, setB]);

  const againId = params.get(AGAIN_PARAM);
  const again = useQuery({
    queryKey: qk.interview(againId ?? ''),
    queryFn: () => api.interview(againId ?? ''),
    enabled: againId !== null,
  });
  // Once for each time the link is followed: a later refetch must not take back a choice.
  const appliedAgain = useRef<string | null>(null);
  useEffect(() => {
    if (againId === null) appliedAgain.current = null;
    if (againId === null || !again.data || appliedAgain.current === againId) return;
    appliedAgain.current = againId;
    const earlier = again.data;
    // The lists may have loaded before it, and what fits a plan to them runs only when they do.
    setB((x) =>
      fitBuilder(applyLink(x, againLink(earlier)), (stages) => {
        const fitted = problems.data ? fitLanguages(stages, problems.data) : stages;
        return topics.data ? fitTopics(fitted, topics.data, fallbackTopics) : fitted;
      }),
    );
    setExpanded(null);
  }, [againId, again.data, problems.data, topics.data, fallbackTopics, setB]);

  const plan = shownPlan(b, ctx);
  const withdrawn = problems.data ? withdrawnStages(plan.stages, problems.data) : [];
  const total = planTotal(plan.stages);
  const offer = account ? saveOffer(b, ctx) : null;

  const keyState = aiKey.data?.state ?? 'active';
  const needsKey = keyState !== 'active';

  const start = useMutation({
    mutationFn: () => {
      saveStartPrefs({ ...loadStartPrefs(), language: b.language });
      return api.createInterview(createRequest(track, startPlan(b, ctx, names), interviewer));
    },
    onSuccess: ({ interview, padId }) => {
      qc.setQueryData(qk.interview(interview.id), interview);
      void qc.invalidateQueries({ queryKey: qk.interviews });
      void qc.invalidateQueries({ queryKey: qk.pads });
      router.push(padId ? `/pads/${padId}` : `/interviews/${interview.id}`);
    },
    onError: (e) => {
      if (e instanceof ApiRequestError && e.code === 'ai_key_missing')
        void qc.invalidateQueries({ queryKey: qk.aiKey });
    },
  });
  const wait = useRetryCountdown(start.error);
  const { reset } = start;
  const planKey = JSON.stringify(plan.stages);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the plan changes
  useEffect(() => reset(), [planKey, reset]);

  const stageList = useRef<HTMLOListElement>(null);
  const focusStage = ({ index, controls }: Focus) => {
    const card = stageList.current?.children[index];
    controls
      .map((c) => card?.querySelector<HTMLButtonElement>(`[data-control="${c}"]`))
      .find((button) => button && !button.disabled)
      ?.focus();
  };
  // The cards are keyed by place, so focus would stay on the place and not go with the stage.
  const focusNext = useRef<Focus | null>(null);
  const focusOnClose = useRef<Focus | null>(null);
  useEffect(() => {
    if (focusNext.current) focusStage(focusNext.current);
    focusNext.current = null;
  });

  const undo = useRef<{ toast: string | number; draft: Builder['draft'] } | null>(null);
  const dropUndo = useCallback(() => {
    if (undo.current) toast.dismiss(undo.current.toast);
    undo.current = null;
  }, []);
  // Undo puts back the plan from before the removal: once the draft has changed again, by an
  // edit here or in another tab, that would lose the change.
  useEffect(() => {
    if (undo.current && undo.current.draft !== b.draft) dropUndo();
  }, [b.draft, dropUndo]);
  useEffect(() => dropUndo, [dropUndo]);

  const offerUndo = (index: number, before: Builder, after: Builder) => {
    dropUndo();
    const id = toast(`Stage ${index + 1} removed`, {
      action: {
        label: 'Undo',
        onClick: () => {
          undo.current = null;
          setB((x) => (x.draft === after.draft ? { ...before, language: x.language } : x));
          setExpanded(null);
          focusNext.current = { index, controls: ['edit'] };
        },
      },
    });
    undo.current = { toast: id, draft: after.draft };
  };

  const select = (s: Selection) => {
    setB(choose(catchUp(), s, ctx));
    setExpanded(null);
    if (s.kind !== 'preview') dropLink();
  };

  const apply = (before: Builder, next: Builder, after: After) => {
    setB(next);
    setExpanded(after.expanded);
    setSaid(after.say ?? '');
    if (after.removed !== undefined) offerUndo(after.removed, before, next);
    if (next.selection.kind !== before.selection.kind) dropLink();
  };
  const change = (stages: typeof plan.stages, after: Partial<After> = {}) => {
    const before = catchUp();
    const { next, ask } = edit(before, stages, ctx);
    if (next === before) return;
    const then: After = { expanded, ...after };
    if (ask) {
      setPending({ before, next, language: b.language, after: then });
      return;
    }
    focusNext.current = then.focus ?? null;
    apply(before, next, then);
  };
  const add = (kind: StageKind) => {
    if (!canAddStage(plan.stages)) return;
    const stages = addStage(plan.stages, kind, {
      language: b.language,
      topics: defaultTopics(topics.data ?? [], track, b.language),
    });
    change(stages, { expanded: plan.stages.length });
  };
  const move = (index: number, by: -1 | 1) => {
    const to = index + by;
    let open = expanded;
    if (expanded === index) open = to;
    else if (expanded === to) open = index;
    change(moveStage(plan.stages, index, by), {
      expanded: open,
      focus: { index: to, controls: by < 0 ? ['up', 'down'] : ['down', 'up'] },
      say: `Stage moved to ${to + 1} of ${plan.stages.length}`,
    });
  };
  const remove = (index: number) => {
    if (!canRemoveStage(plan.stages)) return;
    let open = expanded;
    if (expanded === index) open = null;
    else if (expanded !== null && expanded > index) open = expanded - 1;
    change(removeStage(plan.stages, index), {
      expanded: open,
      focus: { index: Math.min(index, plan.stages.length - 2), controls: ['edit'] },
      removed: index,
    });
  };

  const replaceDraft = () => {
    if (!pending) return;
    focusOnClose.current = pending.after.focus ?? null;
    apply(pending.before, { ...pending.next, language: b.language }, pending.after);
    setPending(null);
    dropLink();
  };
  const keepDraft = () => {
    if (!pending) return;
    setB((x) => ({ ...x, language: pending.language }));
    setPending(null);
  };

  const setTemplates = (f: (list: InterviewTemplate[]) => InterviewTemplate[]) =>
    qc.setQueryData<InterviewTemplate[]>(qk.interviewTemplates, (list) =>
      list ? byName(f(list)) : list,
    );
  const onSaved = (t: InterviewTemplate, how: 'update' | 'new') => {
    setTemplates((list) => [...list.filter((x) => x.id !== t.id), t]);
    void qc.invalidateQueries({ queryKey: qk.interviewTemplates });
    if (saving === 'draft') replaceDraft();
    else {
      setB((x) => afterSave(x, t));
      setExpanded(null);
      dropLink();
    }
    setSaving(null);
    toast.success(how === 'update' ? `Updated “${t.name}”` : `Saved as “${t.name}”`);
  };

  const full = !canAddStage(plan.stages);
  const begin = () => (needsKey ? setKeyDialog(true) : start.mutate());
  const custom = b.selection.kind === 'custom';
  const shownName = selectionLabel(b, ctx, names);
  const draftSize = b.draft
    ? `${b.draft.stages.length}-stage plan (${interviewMinutes(b.draft.stages)} min)`
    : 'custom plan';
  const toSave = saving === 'draft' ? onDraft(b) : b;
  const saveAs = account ? saveOffer(toSave, ctx) : null;

  return (
    <div
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]"
      data-testid="builder"
    >
      <section aria-labelledby="plan-heading" className="min-w-0 space-y-5">
        <div>
          <h3 className="mb-2 text-2xs font-medium tracking-wider text-fg-subtle uppercase">
            Start from
          </h3>
          {account && hasNothingToShow(templates) && (
            <LoadErrorLine className="mb-2" onRetry={() => templates.refetch()}>
              Your saved interviews could not be loaded.
            </LoadErrorLine>
          )}
          {againId !== null && hasNothingToShow(again) && (
            <LoadErrorLine className="mb-2" onRetry={() => again.refetch()}>
              The plan of that interview could not be loaded.
            </LoadErrorLine>
          )}
          <PresetPicker
            presets={presets}
            saved={saved}
            preview={
              b.preview
                ? {
                    label: previewLabel(b.preview, names),
                    stages: b.preview.stages,
                    again: b.preview.source.kind === 'again',
                  }
                : null
            }
            draft={b.draft?.stages ?? null}
            value={b.selection}
            onChoose={select}
            onRename={setRenaming}
            onDelete={setDeleting}
          />
        </div>

        <div className="rounded-lg border border-border bg-surface">
          <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border py-1.5 pr-2 pl-4">
            <h2 id="plan-heading" className="mr-auto text-sm font-semibold">
              Your interview
            </h2>
            <span
              className="text-xs text-fg-muted tabular max-sm:hidden"
              data-testid="plan-total-inline"
            >
              {total}
            </span>
            {(offer || custom) && (
              <div className="flex items-center gap-1">
                {offer && (
                  <Button size="sm" onClick={() => setSaving('shown')} data-testid="save-plan">
                    <SaveIcon /> Save
                  </Button>
                )}
                {custom && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDiscarding(true)}
                    aria-label="Discard custom plan"
                  >
                    <Trash2Icon /> Discard
                  </Button>
                )}
              </div>
            )}
          </div>
          <p className="sr-only" aria-live="polite" data-testid="plan-said">
            {said}
          </p>
          <ol
            ref={stageList}
            className="space-y-2 p-3 sm:p-4"
            aria-label="Stages"
            data-testid="plan"
          >
            {plan.stages.map((stage, i) => (
              <StageCard
                // biome-ignore lint/suspicious/noArrayIndexKey: see above
                key={i}
                stage={stage}
                index={i}
                count={plan.stages.length}
                track={track}
                names={names}
                withdrawn={withdrawn.includes(i)}
                expanded={expanded === i}
                onExpandedChange={(open) => setExpanded(open ? i : null)}
                onChange={(s, refocus) =>
                  change(
                    replaceStage(plan.stages, i, s),
                    refocus ? { focus: { index: i, controls: ['edit'] } } : {},
                  )
                }
                onLanguage={(l) => setB((x) => ({ ...x, language: l }))}
                onMove={(by) => move(i, by)}
                onRemove={() => remove(i)}
                canRemove={canRemoveStage(plan.stages)}
              />
            ))}
          </ol>
          <div className="border-t border-border px-4 py-3">
            <p className="text-xs font-medium text-fg-muted" id="add-stage-label">
              Add a stage
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: a row of buttons named by the label */}
            <div
              role="group"
              aria-labelledby="add-stage-label"
              className="mt-2 flex flex-wrap gap-2"
            >
              {STAGE_KINDS.map((kind) => {
                const Icon = STAGE_ICON[kind];
                return (
                  <Button
                    key={kind}
                    size="sm"
                    className="max-sm:h-10 max-sm:flex-1"
                    disabled={full}
                    onClick={() => add(kind)}
                    title={STAGE_KIND_INFO[kind].description}
                    aria-label={`Add ${STAGE_KIND_INFO[kind].label.toLowerCase()}`}
                  >
                    <PlusIcon aria-hidden className="max-sm:hidden" />
                    <Icon aria-hidden className="sm:hidden" />
                    {STAGE_KIND_INFO[kind].label}
                  </Button>
                );
              })}
            </div>
            {full && (
              <p className="mt-2 text-xs text-fg-muted" data-testid="stages-full">
                An interview has at most {INTERVIEW_STAGES_MAX} stages. Remove one to add another.
              </p>
            )}
          </div>
        </div>
      </section>

      <section
        ref={panel}
        aria-label="Interview setup"
        id="interview-setup"
        // Never taller than the window (useFitBelow refines it): the options scroll inside and
        // Start stays in view.
        className="stable-gutter min-w-0 scroll-mt-20 rounded-lg border border-border bg-surface lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
        data-testid="builder-setup"
      >
        {header && <div className="border-b border-border p-4 max-lg:hidden">{header}</div>}
        <div className="border-b border-border p-4">
          <p className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">
            Your interview
          </p>
          <p className="mt-1.5 font-medium tabular" aria-live="polite" data-testid="plan-total">
            {total}
          </p>
        </div>
        <div className="space-y-5 p-4">
          {needsKey && (
            <AiKeyPrompt
              size="sm"
              testId="interview-key-prompt"
              state={keyState === 'rejected' ? 'rejected' : 'missing'}
              title={
                keyState === 'rejected'
                  ? rejectedTitle(aiKey.data?.provider)
                  : 'The interview runs on your own AI API key'
              }
              footer={keyState !== 'rejected' && <WithoutKey track={track} />}
            >
              {keyState === 'rejected'
                ? 'Save a working key to start an interview.'
                : 'The interviewer runs every stage on it, so an interview cannot start without one.'}
            </AiKeyPrompt>
          )}
          <div className="rounded-md border border-border px-3 pt-3 pb-3.5">
            <p className="mb-3 text-sm font-medium">Interviewer</p>
            <InterviewerOptions value={interviewer} onChange={setOptions} voiceOk={voiceOk} />
          </div>
        </div>
        <div className="bottom-bar sticky bottom-0 z-10 space-y-2 rounded-b-lg border-t border-border bg-surface p-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))] lg:pb-4">
          {start.error && (
            <p
              role="alert"
              className="flex items-start gap-2 text-sm text-bad-text"
              data-testid="start-error"
            >
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <StartError error={start.error} />
              </span>
            </p>
          )}
          {withdrawn.length > 0 && (
            <p className="flex items-start gap-2 text-sm text-warn-text" data-testid="withdrawn">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {withdrawn.length === 1
                  ? `The problem of stage ${(withdrawn[0] ?? 0) + 1} is`
                  : `The problems of stages ${withdrawn.map((i) => i + 1).join(', ')} are`}{' '}
                no longer available. Choose another to start.
              </span>
            </p>
          )}
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            pending={isOpening(start)}
            aria-disabled={wait > 0}
            disabled={withdrawn.length > 0 || again.isLoading}
            onClick={begin}
          >
            <PlayIcon />
            Start the interview
          </Button>
        </div>
      </section>

      <AiKeyDialog
        open={keyDialog}
        onOpenChange={setKeyDialog}
        title="Add your API key to start"
        description="The interviewer runs every stage on your own API key (Anthropic, OpenAI, Google Gemini or OpenRouter)."
        submitLabel="Save key and start"
        onSaved={() => start.mutate()}
      />

      <ConfirmDialog
        open={pending !== null && saving !== 'draft'}
        title="Replace your custom plan?"
        confirm="Replace it"
        cancel="Keep my custom plan"
        onConfirm={replaceDraft}
        onCancel={keepDraft}
        extra={account && <Button onClick={() => setSaving('draft')}>Save it first</Button>}
        focusOnClose={() => {
          const focus = focusOnClose.current;
          focusOnClose.current = null;
          if (focus) focusStage(focus);
          return focus !== null;
        }}
        testId="replace-draft"
      >
        Your {draftSize} is not saved and will be deleted. Changing {shownName} starts a new custom
        plan in its place.
      </ConfirmDialog>

      <ConfirmDialog
        open={discarding}
        title="Discard your custom plan?"
        confirm="Discard"
        onConfirm={() => {
          setB(discard(b, ctx));
          setExpanded(null);
          setDiscarding(false);
          dropLink();
        }}
        onCancel={() => setDiscarding(false)}
        testId="discard-draft"
      >
        Your {draftSize} will be deleted, and the plan goes back to {originLabel(b, ctx, names)}.
      </ConfirmDialog>

      {saveAs && (
        <SaveDialog
          open={saving !== null}
          onOpenChange={(open) => !open && setSaving(null)}
          track={track}
          stages={shownPlan(toSave, ctx).stages}
          suggested={suggestedName(toSave, ctx, names)}
          update={saveAs.update}
          onSaved={onSaved}
        />
      )}
      <RenameDialog
        plan={renaming}
        onClose={() => setRenaming(null)}
        onRenamed={(t) => {
          setTemplates((list) => list.map((x) => (x.id === t.id ? t : x)));
          void qc.invalidateQueries({ queryKey: qk.interviewTemplates });
          setB((x) => afterRename(x, t));
          setRenaming(null);
        }}
      />
      <ConfirmDeleteDialog
        copy={
          deleting
            ? {
                action: 'Delete',
                title: `Delete “${deleting.name}”?`,
                description: 'The saved plan goes from Your interviews.',
                lostHeading: 'What happens',
                lost: [
                  `Its plan (${planTotal(deleting.stages)}) is deleted.`,
                  'Interviews you started from it are kept, with their reports.',
                ],
                confirm: 'Delete',
                pending: 'Deleting',
                done: `Deleted “${deleting.name}”`,
                failed: 'It could not be deleted.',
              }
            : null
        }
        confirmKey={deleting?.id ?? null}
        onConfirm={async () => {
          if (!deleting) return;
          const id = deleting.id;
          try {
            await api.deleteInterviewTemplate(id);
          } catch (e) {
            if (!(e instanceof ApiRequestError && e.isNotFound)) throw e;
          }
          setTemplates((list) => list.filter((x) => x.id !== id));
          void qc.invalidateQueries({ queryKey: qk.interviewTemplates });
          setB((x) => afterDelete(x, id, track));
        }}
        onClose={() => {
          setDeleting(null);
          setTimeout(() => {
            if (!document.activeElement || document.activeElement === document.body)
              focusChosenCard();
          }, 50);
        }}
      />

      <div
        className={cn(
          'bottom-bar fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden',
          panelOnScreen && 'hidden',
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm font-medium tabular">{total}</p>
          <Button
            size="lg"
            variant="primary"
            onClick={() =>
              document
                .getElementById('interview-setup')
                ?.scrollIntoView({ behavior: scrollBehavior() })
            }
          >
            Set up interview
          </Button>
        </div>
      </div>
    </div>
  );
}
