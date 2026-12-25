'use client';
/**
 * Asks before a run that would be lost is left or stopped. Leaving the site is the browser's
 * question (`beforeunload`); links and Back within it are asked about here. The run goes on
 * meanwhile: its clock cannot be paused.
 */
import { useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** Runs that can last this long ask before Stop: a stray tap would cost minutes of answers. */
export const ASK_BEFORE_STOP_MS = 3 * 60_000;

interface RunGuard {
  atStake: RefObject<() => boolean>;
  long: boolean;
}

const nothing = () => false;
const RunGuardContext = createContext<RunGuard | null>(null);

/** Says whether the run, as it stands, holds anything that would be recorded. */
export function useAtStake(atStake: () => boolean) {
  const guard = useContext(RunGuardContext);
  useEffect(() => {
    if (guard) guard.atStake.current = atStake;
  });
  useEffect(
    () => () => {
      if (guard) guard.atStake.current = nothing;
    },
    [guard],
  );
}

/** Whether Stop must ask first, now. */
export function useAsksBeforeStop() {
  const guard = useContext(RunGuardContext);
  return () => !!guard?.long && guard.atStake.current();
}

const MARK = 'ippRun';

/**
 * `begin` goes in the click that starts a run. It adds a history entry for Back to take away, so
 * that Back can be asked about; with nothing to lose, that Back goes on to the page before.
 */
export function useRunGuard(longestMs: number | null) {
  const router = useRouter();
  const atStake = useRef(nothing);
  const onMark = useRef(false);
  const href = useRef('');
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);

  const begin = useCallback(() => {
    if (window.history.state?.[MARK] !== true) window.history.pushState({ [MARK]: true }, '');
    onMark.current = true;
    href.current = window.location.href;
  }, []);

  useEffect(() => {
    onMark.current = window.history.state?.[MARK] === true;
    href.current = window.location.href;
    const leave = (go: () => void) => {
      if (atStake.current()) setLeaving({ go });
      else go();
    };
    const onPop = (e: PopStateEvent) => {
      const was = onMark.current;
      onMark.current = e.state?.[MARK] === true;
      if (was && !onMark.current && window.location.href === href.current)
        leave(() => window.history.back());
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      if (!link || !atStake.current()) return;
      if (link.origin !== window.location.origin) return;
      if (link.target && link.target !== '_self') return;
      e.preventDefault();
      e.stopPropagation();
      // A menu the link is in did not hear the click that closes it.
      link
        .closest('[role="menu"]')
        ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const to = link.pathname + link.search + link.hash;
      setLeaving({ go: () => (onMark.current ? router.replace(to) : router.push(to)) });
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (atStake.current()) e.preventDefault();
    };
    window.addEventListener('popstate', onPop);
    // Ahead of React, which would follow the link.
    window.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [router]);

  const long = longestMs !== null && longestMs >= ASK_BEFORE_STOP_MS;
  const value = useMemo(() => ({ atStake, long }), [long]);
  const stay = () => {
    setLeaving(null);
    begin();
  };
  const guarded = (run: ReactNode) => (
    <RunGuardContext value={value}>
      {run}
      <Dialog open={leaving !== null} onOpenChange={(open) => !open && stay()}>
        <DialogContent className="max-w-md" hideClose>
          <DialogHeader>
            <DialogTitle>Leave this run?</DialogTitle>
            <DialogDescription>
              It will not be saved. To keep what you have done so far, stop the run instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="danger"
              onClick={() => {
                atStake.current = nothing;
                setLeaving(null);
                leaving?.go();
              }}
            >
              Leave
            </Button>
            <Button variant="primary" onClick={stay}>
              Keep playing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </RunGuardContext>
  );
  return { begin, guarded, ended: useCallback(() => setLeaving(null), []) };
}

/** The question Stop asks, in place of what stood beside the clock, so that nothing moves. */
export function useStopQuestion(onStop: () => void) {
  const asks = useAsksBeforeStop();
  const [asking, setAsking] = useState<false | 'pointer' | 'keyboard'>(false);
  const stop = useRef(onStop);
  useEffect(() => {
    stop.current = onStop;
  });
  useEffect(() => {
    if (!asking) return;
    // Enter answers it, Escape and going on with the game take it back.
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const at = e.target instanceof Element ? e.target : null;
      if (at?.closest('[role="dialog"], [role="menu"]')) return;
      if (['Tab', 'Shift'].includes(e.key)) return;
      if (e.key === 'Enter' || e.key === ' ') {
        if (at?.matches('button:focus-visible, a[href]:focus-visible')) return;
      }
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
      setAsking(false);
      if (e.key === 'Enter') stop.current();
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [asking]);
  const request = () => {
    if (!asks()) onStop();
    else
      setAsking(document.activeElement?.matches('button:focus-visible') ? 'keyboard' : 'pointer');
  };
  const question = asking ? (
    <>
      <p role="alert" className="min-w-0 truncate text-sm font-medium">
        Stop now?
      </p>
      <span className="ml-auto flex items-center gap-2">
        <Button
          size="sm"
          variant="danger"
          className="max-sm:h-9"
          // Stop, reached with the keyboard, has just gone from under the focus.
          autoFocus={asking === 'keyboard'}
          onClick={onStop}
          data-testid="mg-stop-confirm"
        >
          Stop
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="max-sm:h-9"
          onClick={() => setAsking(false)}
        >
          Keep going
        </Button>
      </span>
    </>
  ) : null;
  return { request, question };
}
