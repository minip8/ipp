'use client';
import { LANGUAGES, type Language } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileIcon, ShuffleIcon, UsersIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CategoryBadge, DifficultyBadge, LANG_LABEL } from '@/components/domain';
import { InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { FieldHint, Input, Label } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { ROOM_NAME_MAX } from '@/features/room/logic';
import { FollowNote, useFollowedRoom } from '@/features/room/next-room';
import { api } from '@/lib/api';
import { scrollBehavior, useFitBelow, useOnScreen } from '@/lib/layout-hooks';
import { loadStartPrefs, type StartPrefs, saveStartPrefs } from '@/lib/prefs';
import { isOpening, qk } from '@/lib/queries';
import { cn } from '@/lib/utils';
import {
  effectiveLanguage,
  filterProblems,
  languageNote,
  NO_FILTERS,
  pickRandom,
  randomPool,
} from './logic';
import {
  ProblemLibrary,
  ProblemPreview,
  RestrictionBadge,
  StatusNote,
  useProblemLibrary,
} from './problem-library';

function randomHint(matching: number | null, inLanguage: Language | null = null): string | null {
  if (matching !== 0) return null;
  return inLanguage
    ? `No problems that match your filters can be solved in ${LANG_LABEL[inLanguage]}.`
    : 'No problems match your filters.';
}

const DURATIONS = [30, 45, 60, 90] as const;
const NO_LIMIT = 'none';

const TOUCH_SEGMENTS = 'max-sm:[&>*]:h-9';

export function HostSetup({ header }: { header?: ReactNode }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const setupPanel = useRef<HTMLElement>(null);
  useFitBelow(setupPanel);
  const setupOnScreen = useOnScreen(setupPanel);
  const lib = useProblemLibrary();
  const { problems, library, filtered } = lib;
  const [selected, setSelected] = useState<string | null>(params.get('problem'));
  const [rolled, setRolled] = useState(false);
  const [blankChosen, setBlankChosen] = useState(false);
  const [prefs, setPrefs] = useState<StartPrefs>(() => loadStartPrefs());
  const [name, setName] = useState('');
  const followed = useFollowedRoom();
  const ids = { lang: useId(), dur: useId(), name: useId() };

  const current = library.find((p) => p.slug === selected);
  const pool = useMemo(() => randomPool(filtered, prefs.language), [filtered, prefs.language]);
  const randomUnavailable = randomHint(
    problems.data && !lib.loading ? pool.length : null,
    pool.length < filtered.length ? prefs.language : null,
  );
  const language = effectiveLanguage(prefs.language, current);
  const offered = current?.languages ?? LANGUAGES;
  const blank = blankChosen && !current;
  const ready = Boolean(current) || blank;

  const chooseBlank = () => {
    setSelected(null);
    setRolled(false);
    setBlankChosen(true);
  };

  const pickAtRandom = () => {
    const p = pickRandom(pool, selected);
    if (!p) return;
    setSelected(p.slug);
    setRolled(true);
  };

  const randomRequested = useRef(params.get('random') !== null);
  const { category, difficulty } = lib;
  useEffect(() => {
    if (!randomRequested.current || !problems.data) return;
    randomRequested.current = false;
    const p = pickRandom(
      randomPool(
        filterProblems(problems.data, { ...NO_FILTERS, category, difficulty, showTopics: false }),
        prefs.language,
      ),
    );
    if (!p) return;
    setSelected(p.slug);
    setRolled(true);
    const next = new URLSearchParams(window.location.search);
    next.delete('random');
    next.set('problem', p.slug);
    window.history.replaceState(null, '', `?${next.toString()}`);
  }, [problems.data, category, difficulty, prefs.language]);

  const update = (patch: Partial<StartPrefs>) => setPrefs((p) => ({ ...p, ...patch }));

  const start = useMutation({
    mutationFn: () => {
      saveStartPrefs(prefs);
      if (!current && !blank) throw new Error('Choose a problem, or start with a blank editor.');
      return api.createPad({
        kind: 'room',
        ...(current ? { problemSlug: current.slug } : { blank: true }),
        language,
        durationMin: prefs.durationMin,
        ...(name.trim() ? { title: name.trim() } : {}),
        ...(followed ? { follows: followed.id } : {}),
      });
    },
    onSuccess: (pad) => {
      void qc.invalidateQueries({ queryKey: qk.pads });
      void qc.invalidateQueries({ queryKey: qk.interviews });
      router.push(`/pads/${pad.id}`);
    },
  });

  return (
    <section aria-labelledby="new-interview-heading">
      <h2 id="new-interview-heading" className="sr-only">
        Host an interview
      </h2>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ProblemLibrary
          lib={lib}
          selected={selected}
          onSelect={(slug) => {
            setSelected(slug);
            setBlankChosen(false);
            setRolled(false);
          }}
          leading={
            <>
              <li>
                <button
                  type="button"
                  onClick={pickAtRandom}
                  disabled={pool.length === 0}
                  className="flex w-full items-center gap-3 border-l-2 border-l-transparent px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px] disabled:opacity-50"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-accent-text">
                    <ShuffleIcon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">Pick a random problem</span>
                    {randomUnavailable && (
                      <span className="block text-xs text-fg-muted">{randomUnavailable}</span>
                    )}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  aria-pressed={blank}
                  onClick={chooseBlank}
                  className={cn(
                    'flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left transition-colors focus-visible:outline-offset-[-2px]',
                    blank
                      ? 'border-l-accent bg-accent-soft/40 hover:bg-accent-soft/50'
                      : 'border-l-transparent hover:bg-surface-2',
                  )}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-accent-text">
                    <FileIcon className="size-4" aria-hidden />
                  </span>
                  <span className="font-medium">Blank editor</span>
                </button>
              </li>
            </>
          }
        />

        <section
          aria-labelledby="setup-heading"
          id="interview-setup"
          ref={setupPanel}
          // Never taller than the window (useFitBelow refines the height): the settings scroll
          // inside the panel and Start stays in view.
          className="stable-gutter min-w-0 scroll-mt-20 rounded-lg border border-border bg-surface lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
        >
          {header && <div className="border-b border-border p-4 max-lg:hidden">{header}</div>}
          <div className="border-b border-border p-4">
            <h2
              id="setup-heading"
              className="text-2xs font-medium tracking-wider text-fg-subtle uppercase"
            >
              Problem
            </h2>
            {blank ? (
              <div className="mt-2">
                <p className="font-medium" data-testid="selected-problem">
                  Blank editor
                </p>
                <p className="mt-0.5 text-sm text-fg-muted">
                  No statement or tests: you give the task yourself, and the code runs as a program.
                  You can switch to a library problem during the interview.
                </p>
                <Button
                  size="sm"
                  className="mt-3 max-sm:h-10"
                  onClick={() => setBlankChosen(false)}
                >
                  Choose a problem instead
                </Button>
              </div>
            ) : !current ? (
              <div className="mt-2">
                <p className="font-medium">No problem selected</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="max-sm:h-10"
                    onClick={pickAtRandom}
                    disabled={pool.length === 0}
                  >
                    <ShuffleIcon /> Pick one at random
                  </Button>
                  <Button size="sm" className="max-sm:h-10" onClick={chooseBlank}>
                    Start with a blank editor
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-2 flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium" data-testid="selected-problem">
                      {current.title}
                    </span>
                    <DifficultyBadge difficulty={current.difficulty} />
                    <CategoryBadge category={current.category} />
                    <RestrictionBadge p={current} />
                    <StatusNote status={lib.statusFor(current.slug)} />
                  </div>
                  {rolled && (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="-mr-1 max-sm:h-9"
                      onClick={pickAtRandom}
                      disabled={pool.length === 0}
                      aria-label="Pick another random problem"
                      title="Pick another random problem matching your filters"
                    >
                      <ShuffleIcon /> Re-roll
                    </Button>
                  )}
                </div>
                <div className="mt-3">
                  <ProblemPreview
                    slug={current.slug}
                    unavailable="The statement could not be loaded. You can still start the interview."
                  />
                </div>
              </>
            )}
          </div>

          <div className="space-y-5 p-4">
            <FollowNote room={followed} />
            <div className="space-y-1.5">
              <Label id={ids.lang}>Language</Label>
              <Segmented
                aria-label="Language"
                className={cn('flex w-full', TOUCH_SEGMENTS)}
                value={language}
                onValueChange={(l: Language) => update({ language: l })}
                options={offered.map((l) => ({ value: l, label: LANG_LABEL[l] }))}
              />
              {languageNote(prefs.language, current) && (
                <p className="text-xs text-fg-muted" data-testid="language-note">
                  {languageNote(prefs.language, current)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label id={ids.dur}>Duration</Label>
              <Segmented
                aria-label="Duration"
                className={cn('flex w-full max-sm:[&>*]:px-1', TOUCH_SEGMENTS)}
                value={prefs.durationMin === null ? NO_LIMIT : String(prefs.durationMin)}
                onValueChange={(v) => update({ durationMin: v === NO_LIMIT ? null : Number(v) })}
                options={[
                  ...DURATIONS.map((d) => ({ value: String(d), label: `${d} min` })),
                  { value: NO_LIMIT, label: 'No limit' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={ids.name}>Room name (optional)</Label>
              <Input
                id={ids.name}
                value={name}
                maxLength={ROOM_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
              />
              <FieldHint>Whoever joins sees it.</FieldHint>
            </div>

            <div className="rounded-md border border-border bg-surface-2 px-3 py-2.5">
              <p className="flex items-center gap-2 text-sm font-medium">
                <UsersIcon className="size-4 text-accent-text" aria-hidden /> You are the
                interviewer
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-fg-muted">
                <li>A shared editor, chat and whiteboard with whoever you invite.</li>
                <li>
                  Only you see the interviewer notes, the reference solution and your own notes.
                </li>
                <li>
                  The AI stays out of the conversation. With your API key it can give you a second
                  opinion on the code, and an assessment afterwards.
                </li>
                <li>You can change the problem during the interview.</li>
              </ul>
            </div>
          </div>
          <div className="bottom-bar sticky bottom-0 z-10 space-y-2 rounded-b-lg border-t border-border bg-surface p-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))] lg:pb-4">
            <InlineError error={start.error} />
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => start.mutate()}
              pending={isOpening(start)}
              disabled={!ready}
              aria-describedby={ready ? undefined : 'start-hint'}
            >
              <UsersIcon />
              Create room
            </Button>
            {!ready && (
              <p id="start-hint" className="text-center text-xs text-fg-muted">
                Choose a problem or a blank editor to start.
              </p>
            )}
          </div>
        </section>
      </div>

      <div
        className={cn(
          'bottom-bar fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden',
          setupOnScreen && 'hidden',
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm">
            <span className="text-fg-muted">Problem: </span>
            <span className={cn('font-medium', !ready && 'text-fg-muted')}>
              {current ? current.title : blank ? 'Blank editor' : 'None selected'}
            </span>
          </p>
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
    </section>
  );
}
