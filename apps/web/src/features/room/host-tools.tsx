'use client';
import {
  HOST_NOTES_MAX,
  type HostView,
  LANGUAGES,
  type Language,
  type SolutionReview,
} from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckIcon,
  CircleAlertIcon,
  LockIcon,
  MessageCircleQuestionIcon,
  NotebookPenIcon,
  SparklesIcon,
} from 'lucide-react';
import {
  type RefObject,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { CodeBlock } from '@/components/code-block';
import { LANG_LABEL } from '@/components/domain';
import { Markdown } from '@/components/markdown';
import { ErrorState, InlineError, useRetryCountdown } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { usePad } from '@/features/pad/session';
import { ApiRequestError, api, errorMessage, retryLabel } from '@/lib/api';
import { formatTimeOfDay } from '@/lib/format';
import { hasNothingToShow, qk, useAiKey } from '@/lib/queries';
import { useSessionEnded } from '@/lib/session';
import { cn } from '@/lib/utils';
import { REVIEW_VERDICT, reviewNote } from './logic';
import { NotesSaver } from './notes-saver';

export function useHostView(padId: string) {
  return useQuery({
    queryKey: qk.hostView(padId),
    queryFn: () => api.hostView(padId),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
}

export function OnlyYou({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-2xs text-fg-subtle">
      <LockIcon className="size-3 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

export function HostGuide() {
  const { state } = usePad();
  const view = useHostView(state.pad.id);
  const [lang, setLang] = useState<Language | null>(null);
  if (view.isPending)
    return (
      <div role="status" aria-busy="true" aria-label="Loading the guide" className="space-y-2 p-4">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
      </div>
    );
  if (hasNothingToShow(view))
    return <ErrorState error={view.error} onRetry={() => view.refetch()} compact />;
  const guide = view.data.problem;
  if (!guide)
    return (
      <div className="space-y-2 px-4 py-4 text-sm text-fg-muted">
        <OnlyYou>Only you see this tab.</OnlyYou>
        <p>
          A blank room has no interviewer notes or reference solution. Choose a problem from the
          library to get both.
        </p>
      </div>
    );
  const offered = LANGUAGES.filter((l) => guide.referenceSolutions[l]);
  const shown =
    (lang && offered.includes(lang) ? lang : null) ??
    (offered.includes(state.pad.language) ? state.pad.language : offered[0]);
  const solution = shown ? guide.referenceSolutions[shown] : undefined;
  return (
    <div className="space-y-5 px-4 py-4">
      <OnlyYou>Only you see this tab. Your candidate cannot open it.</OnlyYou>
      <section aria-labelledby="guide-notes">
        <h3
          id="guide-notes"
          className="text-2xs font-medium tracking-wider text-fg-subtle uppercase"
        >
          Interviewer notes
        </h3>
        <Markdown className="mt-2 text-[13.5px]">{guide.interviewerNotes}</Markdown>
      </section>
      {shown && solution && (
        <section aria-labelledby="guide-solution">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="guide-solution"
              className="text-2xs font-medium tracking-wider text-fg-subtle uppercase"
            >
              Reference solution
            </h3>
            {offered.length > 1 && (
              <Segmented
                aria-label="Solution language"
                size="sm"
                value={shown}
                onValueChange={(l: Language) => setLang(l)}
                options={offered.map((l) => ({ value: l, label: LANG_LABEL[l] }))}
              />
            )}
          </div>
          <CodeBlock code={solution} language={shown} className="mt-2 text-xs" />
        </section>
      )}
    </div>
  );
}

const NotesDraftSchema = z.object({ text: z.string(), base: z.string() });
const draftKey = (padId: string) => `ipp-host-notes-${padId}`;

function useNotesSaver(padId: string) {
  const qc = useQueryClient();
  const [saver] = useState(
    () =>
      new NotesSaver({
        save: (notes, baseVersion) => api.saveHostNotes(padId, notes, baseVersion),
        load: async () => {
          const { notes, notesVersion } = await api.hostView(padId);
          return { notes, version: notesVersion };
        },
        draft: {
          get: () => {
            try {
              const raw = window.sessionStorage.getItem(draftKey(padId));
              return raw ? NotesDraftSchema.parse(JSON.parse(raw)) : null;
            } catch {
              return null;
            }
          },
          set: (d) => {
            try {
              if (d) window.sessionStorage.setItem(draftKey(padId), JSON.stringify(d));
              else window.sessionStorage.removeItem(draftKey(padId));
            } catch {}
          },
        },
        onServer: ({ notes, version }) => {
          qc.setQueryData<HostView>(qk.hostView(padId), (old) =>
            old ? { ...old, notes, notesVersion: version } : old,
          );
          void qc.invalidateQueries({ queryKey: qk.report(padId) });
        },
        isConflict: (e) => e instanceof ApiRequestError && e.code === 'notes_changed',
        isPassing: (e) =>
          !(e instanceof ApiRequestError) || e.status === 0 || e.status >= 500 || e.isRateLimited,
      }),
  );
  useEffect(() => {
    saver.start();
    const flush = () => void saver.flush().catch(() => {});
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' || saver.unsaved) flush();
      // They may have been written on another device meanwhile.
      else void qc.invalidateQueries({ queryKey: qk.hostView(padId), exact: true });
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!saver.unsaved) return;
      flush();
      e.preventDefault();
    };
    window.addEventListener('online', flush);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', flush);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibility);
      saver.stop();
    };
  }, [saver, padId, qc]);
  return saver;
}

/** Text that changed under the reader's hands must not throw their caret to the end. */
function caretAfter(prev: string, caret: number, next: string): number {
  if (next.startsWith(prev.slice(0, caret))) return caret;
  const rest = prev.slice(caret);
  return next.endsWith(rest) ? next.length - rest.length : next.length;
}

export type NotesHandle = {
  /** Adds a paragraph and saves; rejects when it could not. Trying again does not add it twice. */
  append: (paragraph: string) => Promise<void>;
};

export function PrivateNotes({
  padId,
  handle,
  className,
  onFailed,
}: {
  padId: string;
  handle?: RefObject<NotesHandle | null>;
  className?: string;
  /** Whether what is written here could not be saved. */
  onFailed?: (failed: boolean) => void;
}) {
  const view = useHostView(padId);
  const saver = useNotesSaver(padId);
  const {
    text: value,
    status,
    merged,
  } = useSyncExternalStore(saver.subscribe, saver.getView, saver.getView);
  const server = view.data;
  useEffect(() => {
    if (server) saver.loaded({ notes: server.notes, version: server.notesVersion });
  }, [server, saver]);

  const signedOut = useSessionEnded();
  useEffect(() => {
    if (!signedOut && saver.unsaved) void saver.flush().catch(() => {});
  }, [signedOut, saver]);

  const failed = status === 'failed';
  useEffect(() => {
    // Stays up through the retries, until one works.
    if (failed || status === 'saved') onFailed?.(failed);
  }, [failed, status, onFailed]);

  useImperativeHandle(
    handle,
    () => ({ append: (paragraph) => saver.append(paragraph, HOST_NOTES_MAX) }),
    [saver],
  );

  const box = useRef<HTMLTextAreaElement>(null);
  const shown = useRef({ text: '', caret: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    const { text, caret } = shown.current;
    if (value === null || value === text) return;
    if (el && document.activeElement === el) {
      const at = caretAfter(text, caret, value);
      el.setSelectionRange(at, at);
    }
    shown.current.text = value;
  }, [value]);

  if (hasNothingToShow(view))
    return <ErrorState error={view.error} onRetry={() => view.refetch()} compact />;
  return (
    <div className={cn('flex h-full flex-col', className)}>
      <label htmlFor="host-notes" className="sr-only">
        Your private notes
      </label>
      <textarea
        id="host-notes"
        ref={box}
        value={value ?? ''}
        disabled={value === null}
        maxLength={HOST_NOTES_MAX}
        onChange={(e) => {
          shown.current = { text: e.target.value, caret: e.target.selectionStart };
          saver.edit(e.target.value);
        }}
        onSelect={(e) => {
          shown.current.caret = e.currentTarget.selectionStart;
        }}
        onBlur={() => {
          if (saver.unsaved) void saver.flush().catch(() => {});
        }}
        placeholder={
          'Your notes on the candidate: what went well, where they needed help, what to ask next.\n\nOnly you can read these. They stay with the report after the interview.'
        }
        className="min-h-0 flex-1 resize-none bg-transparent px-4 py-3 text-[13.5px] leading-relaxed text-fg outline-none placeholder:text-fg-subtle max-lg:text-base"
      />
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-4 py-1.5">
        <OnlyYou>Only you see these notes</OnlyYou>
        <p className="text-2xs text-fg-subtle" role="status" data-testid="host-notes-status">
          {value === null ? (
            ''
          ) : value.length > HOST_NOTES_MAX ? (
            <span className="font-medium text-bad-text">Too long to save: shorten them</span>
          ) : failed ? (
            <button
              type="button"
              className="font-medium text-bad-text hover:underline"
              onClick={() => void saver.flush().catch(() => {})}
            >
              Not saved. Try again
            </button>
          ) : status === 'saved' ? (
            merged ? (
              'Saved, with what you wrote on another device'
            ) : (
              'Saved'
            )
          ) : (
            'Saving…'
          )}
        </p>
      </div>
    </div>
  );
}

type Asked = {
  review: SolutionReview;
  question: string | null;
  slug: string | null;
  title: string;
};

function KeepReview({ asked, notes }: { asked: Asked; notes: RefObject<NotesHandle | null> }) {
  const keep = useMutation({
    mutationFn: async () => {
      if (!notes.current) throw new Error('Your notes have not loaded yet.');
      await notes.current.append(reviewNote(asked.title, asked.review, asked.question));
    },
    onError: (e) => toast.error('It was not added to your notes', { description: errorMessage(e) }),
  });
  return (
    <Button
      size="xs"
      variant="ghost"
      className="max-lg:h-9"
      aria-disabled={keep.isPending || keep.isSuccess}
      onClick={() => keep.mutate()}
    >
      {keep.isSuccess ? <CheckIcon /> : <NotebookPenIcon />}
      {keep.isSuccess ? 'In your notes' : 'Add to my notes'}
    </Button>
  );
}

function ReviewCard({ asked, notes }: { asked: Asked; notes: RefObject<NotesHandle | null> }) {
  const { review, question } = asked;
  const v = REVIEW_VERDICT[review.verdict];
  return (
    <article
      className="rounded-lg border border-border bg-surface"
      data-testid="review"
      data-verdict={review.verdict}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Badge tone={v.tone}>
          {review.verdict === 'correct' ? <CheckIcon /> : <CircleAlertIcon />}
          {v.label}
        </Badge>
        <span className="ml-auto text-2xs text-fg-subtle">
          {LANG_LABEL[review.language]} at {formatTimeOfDay(review.createdAt)}
        </span>
        <p className="w-full truncate text-xs text-fg-muted">{asked.title}</p>
      </header>
      <div className="space-y-3 px-3 py-3 text-[13.5px] leading-relaxed">
        {question && review.answer && (
          <div className="rounded-md bg-surface-2 px-3 py-2">
            <p className="flex items-start gap-1.5 text-xs font-medium text-fg-muted">
              <MessageCircleQuestionIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {question}
            </p>
            <p className="mt-1">{review.answer}</p>
          </div>
        )}
        <p>{review.summary}</p>
        {review.issues.length > 0 && (
          <div>
            <h4 className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">Issues</h4>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {review.issues.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        {review.complexity && (
          <div>
            <h4 className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">
              Complexity
            </h4>
            <p className="mt-1">{review.complexity}</p>
          </div>
        )}
        {review.followUps.length > 0 && (
          <div>
            <h4 className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">
              You could ask
            </h4>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {review.followUps.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <footer className="flex items-center justify-between gap-2 border-t border-border py-1 pr-1 pl-3">
        <span className="min-w-0 truncate font-mono text-2xs text-fg-subtle">{review.model}</span>
        <KeepReview asked={asked} notes={notes} />
      </footer>
    </article>
  );
}

const REVIEWS_KEPT = 12;

export function SecondOpinion({ notes }: { notes: RefObject<NotesHandle | null> }) {
  const { state } = usePad();
  const key = useAiKey();
  const qc = useQueryClient();
  const [question, setQuestion] = useState('');
  const [reviews, setReviews] = useState<Asked[]>([]);
  const slug = state.pad.problemSlug;
  const ask = useMutation({
    mutationFn: async (q: string): Promise<Asked> => ({
      slug,
      title: state.problem?.title ?? 'Blank editor',
      review: await api.reviewSolution(state.pad.id, q || undefined),
      question: q || null,
    }),
    onSuccess: (asked) => {
      setReviews((r) => [asked, ...r].slice(0, REVIEWS_KEPT));
      setQuestion('');
    },
    onError: () => void qc.invalidateQueries({ queryKey: qk.aiKey }),
  });
  const wait = useRetryCountdown(ask.error);
  const keyState = key.data?.state;
  const current = reviews.filter((r) => r.slug === slug);
  const earlier = reviews.filter((r) => r.slug !== slug);
  const card = (r: Asked) => <ReviewCard key={r.review.createdAt} asked={r} notes={notes} />;

  return (
    <div className="flex h-full flex-col">
      <div className="stable-gutter min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        <OnlyYou>Only you see this. The AI never writes in the chat.</OnlyYou>
        {keyState && keyState !== 'active' ? (
          <AiKeyPrompt
            state={keyState}
            size="sm"
            testId="review-key-prompt"
            title={
              keyState === 'rejected'
                ? 'Your API key was rejected'
                : 'The second opinion runs on your own API key'
            }
          >
            Add a key and the AI can read the code for you: whether it is correct, what breaks it,
            and what to ask next.
          </AiKeyPrompt>
        ) : current.length === 0 && !ask.isPending ? (
          <div className="flex flex-col items-center px-4 pt-8 text-center text-sm text-fg-muted">
            <SparklesIcon className="mb-2 size-5 text-fg-subtle" aria-hidden />
            <p className="font-medium text-fg">A second pair of eyes</p>
            <p className="mt-1 max-w-64 text-xs">
              Ask at any point. The AI reads the code as it is now, with the problem&apos;s notes
              and reference solution, and tells you whether it holds up.
            </p>
          </div>
        ) : null}
        {ask.isPending && (
          <p className="flex items-center gap-2 text-sm text-fg-muted" role="status">
            <Spinner /> Reading the code…
          </p>
        )}
        <InlineError error={ask.error} />
        {current.map(card)}
        {earlier.length > 0 && (
          <details data-testid="earlier-reviews">
            <summary className="cursor-pointer rounded-sm py-1 text-xs font-medium text-fg-muted hover:text-fg">
              Earlier problems ({earlier.length})
            </summary>
            <div className="mt-2 space-y-3">{earlier.map(card)}</div>
          </details>
        )}
      </div>
      <form
        className="shrink-0 space-y-2 border-t border-border p-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ask.isPending && wait === 0) ask.mutate(question.trim());
        }}
      >
        <label htmlFor="review-question" className="sr-only">
          Something specific to check (optional)
        </label>
        <input
          id="review-question"
          value={question}
          maxLength={1000}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={keyState !== undefined && keyState !== 'active'}
          placeholder="Anything specific to check? (optional)"
          className="h-8 w-full rounded-md border border-control bg-surface px-2.5 text-[13.5px] outline-none placeholder:text-fg-subtle focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20 disabled:opacity-60 max-lg:h-10 max-lg:text-base"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="w-full max-lg:h-10"
          pending={ask.isPending}
          aria-disabled={wait > 0}
          disabled={keyState !== undefined && keyState !== 'active'}
          data-testid="review-button"
        >
          <SparklesIcon />
          {wait > 0
            ? retryLabel(wait)
            : question.trim()
              ? 'Ask about the code'
              : current.length
                ? 'Review the code again'
                : 'Review the code now'}
        </Button>
      </form>
    </div>
  );
}
