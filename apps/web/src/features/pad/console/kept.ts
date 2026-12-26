/** What the user typed into the console of a pad, kept in this browser so that a reload does not lose it. */
import { CAPS, type CustomTest } from '@ipp/contracts';
import { storage } from '@/lib/storage';
import type { DraftTest } from './custom-tests';

const draftsKey = (padId: string, problem: string | null = null) =>
  `ipp:custom-tests:${padId}${problem ? `:${problem}` : ''}`;
export const loadDrafts = (padId: string, problem: string | null): DraftTest[] =>
  storage.get<DraftTest[]>(draftsKey(padId, problem), []).slice(0, CAPS.customTests);
export const saveDrafts = (padId: string, problem: string | null, drafts: DraftTest[]) =>
  storage.set(draftsKey(padId, problem), drafts.slice(0, CAPS.customTests));

const stdinKey = (padId: string) => `ipp:stdin:${padId}`;
export const loadStdin = (padId: string) => storage.get(stdinKey(padId), '');
export const saveStdin = (padId: string, stdin: string) =>
  stdin ? storage.set(stdinKey(padId), stdin) : storage.remove(stdinKey(padId));

const RUN_INPUTS_KEPT = 20;
const inputsKey = (padId: string) => `ipp:run-inputs:${padId}`;

/** What this browser's custom runs were given, by run: a run does not echo its inputs. */
export const loadRunInputs = (padId: string) =>
  new Map(storage.get<[string, CustomTest[]][]>(inputsKey(padId), []));
export const saveRunInputs = (padId: string, inputs: ReadonlyMap<string, CustomTest[]>) =>
  storage.set(inputsKey(padId), [...inputs].slice(-RUN_INPUTS_KEPT));

/** Whoever signs out leaves none of this behind for the next person at this computer. */
export function forgetPadInputs() {
  for (const prefix of [draftsKey(''), stdinKey(''), inputsKey('')])
    for (const k of storage.keys(prefix)) storage.remove(k);
}
