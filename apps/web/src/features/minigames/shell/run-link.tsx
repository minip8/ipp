'use client';
import { useSearchParams } from 'next/navigation';
import type * as React from 'react';

const PARAM = 'run';

/** The past run a game's page is showing, from `?run=<id>`. */
export const usePastRun = () => useSearchParams().get(PARAM);

const without = (search: string) => {
  const q = new URLSearchParams(search);
  q.delete(PARAM);
  return q;
};

const address = (q: URLSearchParams) =>
  `${window.location.pathname}${q.size ? `?${q.toString()}` : ''}`;

/** Takes `?run=` off the address without a step in the history: a new run starts from there. */
export function closePastRun() {
  if (new URLSearchParams(window.location.search).has(PARAM))
    window.history.replaceState(null, '', address(without(window.location.search)));
}

/**
 * Opens a past run on the page it is linked from or, without `run`, goes back to that page's own
 * view. The data is there already, so nothing is fetched and it works offline.
 */
export function RunLink({
  href,
  run,
  ...props
}: Omit<React.ComponentProps<'a'>, 'onClick'> & { href: string; run?: string }) {
  return (
    <a
      {...props}
      href={run ? `${href}?${PARAM}=${run}` : href}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const q = without(window.location.search);
        if (run) q.set(PARAM, run);
        window.history.pushState(null, '', address(q));
        window.scrollTo(0, 0);
      }}
    />
  );
}
