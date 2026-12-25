/**
 * Verdicts the host has written but not saved, by question index: the open question's and any
 * edited in the Asked list. Kept in sessionStorage, so a refresh does not lose them. HOST-ONLY.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import type { VerdictDraft } from './logic';

const Drafts = z.record(
  z.string(),
  z.object({ score: z.number().min(0).max(1).nullable(), summary: z.string() }),
);
type Drafts = z.infer<typeof Drafts>;

const keyOf = (padId: string) => `ipp-quant-drafts-${padId}`;

function load(padId: string): Drafts {
  try {
    return Drafts.parse(JSON.parse(window.sessionStorage.getItem(keyOf(padId)) ?? '{}'));
  } catch {
    return {};
  }
}

function store(padId: string, drafts: Drafts) {
  try {
    if (Object.keys(drafts).length === 0) window.sessionStorage.removeItem(keyOf(padId));
    else window.sessionStorage.setItem(keyOf(padId), JSON.stringify(drafts));
  } catch {}
}

export function useVerdictDrafts(padId: string) {
  const [drafts, setDrafts] = useState(() => load(padId));
  useEffect(() => store(padId, drafts), [padId, drafts]);
  const set = useCallback(
    (index: number, d: VerdictDraft) => setDrafts((all) => ({ ...all, [index]: d })),
    [],
  );
  const drop = useCallback(
    (index: number) =>
      setDrafts((all) => {
        const { [index]: _, ...rest } = all;
        return rest;
      }),
    [],
  );
  return useMemo(
    () => ({ of: (index: number): VerdictDraft | null => drafts[index] ?? null, set, drop }),
    [drafts, set, drop],
  );
}
