import type { PublicQuizQuestion } from '@ipp/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attemptDrafts,
  bankDrafts,
  forgetAllDrafts,
  forgetAttemptDrafts,
  forgetDraftsOf,
} from './drafts';

const question = (id: string, type: 'single' | 'numeric'): PublicQuizQuestion => ({
  id,
  topic: 't',
  subtopic: 's',
  difficulty: 'easy',
  type,
  prompt: 'p',
  choices:
    type === 'single'
      ? [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ]
      : null,
  code: null,
  unit: null,
  companies: [],
});
const q = question('q1', 'numeric');
const pick = question('q2', 'single');
const typed = (value: string) => ({ type: 'numeric' as const, value });
const A1 = '00000000-0000-4000-8000-000000000001';
const A2 = '00000000-0000-4000-8000-000000000002';

beforeEach(() => {
  const localStorage: Record<string, string> = Object.create({
    getItem(this: Record<string, string>, k: string) {
      return Object.hasOwn(this, k) ? this[k] : null;
    },
    setItem(this: Record<string, string>, k: string, v: string) {
      this[k] = v;
    },
    removeItem(this: Record<string, string>, k: string) {
      delete this[k];
    },
  });
  vi.stubGlobal('window', { localStorage });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('kept drafts', () => {
  it('come back to their own user, attempt and question only', () => {
    attemptDrafts('u1', A1).save(q, typed('0.5'), null);
    expect(attemptDrafts('u1', A1).load(q, null)).toEqual(typed('0.5'));
    expect(attemptDrafts('u2', A1).load(q, null)).toBeNull();
    expect(attemptDrafts('u1', A2).load(q, null)).toBeNull();
    expect(bankDrafts('u1').load(q, null)).toBeNull();
    expect(attemptDrafts('u1', A1).load(question('q9', 'numeric'), null)).toBeNull();
    // Nobody known to be signed in: nothing is written for whoever comes next.
    attemptDrafts(undefined, A2).save(q, typed('7'), null);
    expect(Object.keys(window.localStorage)).toHaveLength(1);
  });

  it('never come back over an answer recorded since', () => {
    const drafts = attemptDrafts('u1', A1);
    drafts.save(q, typed('0.5'), null);
    expect(drafts.load(q, typed('0.7'))).toBeNull();
    drafts.save(q, typed('0.5'), typed('0.7'));
    expect(drafts.load(q, typed('0.7'))).toEqual(typed('0.5'));
  });

  it('go once sent, unless changed while they were on their way', () => {
    const drafts = attemptDrafts('u1', A1);
    drafts.save(q, typed('0.5'), null);
    drafts.sent(q, typed('0.5'));
    expect(drafts.load(q, typed('0.5'))).toBeNull();
    drafts.save(q, typed('0.6'), null);
    drafts.sent(q, typed('0.5'));
    expect(drafts.load(q, typed('0.5'))).toEqual(typed('0.6'));
  });

  it('are left out when the question changed, and after a month', () => {
    const drafts = bankDrafts('u1');
    drafts.save(pick, { type: 'single', choice: 'b' }, null);
    expect(drafts.load({ ...pick, choices: [{ id: 'a', text: 'A' }] }, null)).toBeNull();
    expect(drafts.load({ ...pick, type: 'multiple' }, null)).toBeNull();
    expect(drafts.load(pick, null)).toEqual({ type: 'single', choice: 'b' });
    vi.useFakeTimers({ now: Date.now() + 31 * 24 * 3_600_000 });
    expect(drafts.load(pick, null)).toBeNull();
    bankDrafts('u1');
    expect(Object.keys(window.localStorage)).toEqual([]);
  });

  it('are forgotten with the attempt, the history or the session', () => {
    const fill = () => {
      attemptDrafts('u1', A1).save(q, typed('1'), null);
      attemptDrafts('u1', A2).save(q, typed('2'), null);
      bankDrafts('u1').save(q, typed('3'), null);
      bankDrafts('u2').save(q, typed('4'), null);
    };
    fill();
    forgetAttemptDrafts(A1);
    expect(attemptDrafts('u1', A1).load(q, null)).toBeNull();
    expect(attemptDrafts('u1', A2).load(q, null)).toEqual(typed('2'));
    forgetDraftsOf('u1');
    expect(attemptDrafts('u1', A2).load(q, null)).toBeNull();
    expect(bankDrafts('u1').load(q, null)).toBeNull();
    expect(bankDrafts('u2').load(q, null)).toEqual(typed('4'));
    fill();
    forgetAllDrafts();
    expect(Object.keys(window.localStorage)).toEqual([]);
  });
});
