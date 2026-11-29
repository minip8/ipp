import { describe, expect, it } from 'vitest';
import {
  LIKELIHOOD_FEEDBACK_MS,
  LIKELIHOOD_QUESTIONS,
  type LikelihoodEvent,
  type LikelihoodQuestion,
  likelihood,
  likelihoodCompare,
  likelihoodCorrect,
  likelihoodGapsOk,
  likelihoodQuestionMs,
  likelihoodRightOrder,
  likelihoodScore,
  likelihoodTally,
  likelihoodValidEvents,
} from '../src';

const ev = (num: number, den: number, text = `Event ${num}/${den}`): LikelihoodEvent => ({
  text,
  num,
  den,
});
// 1/6 (16.7%), 1/2 (50%), 1/4 (25%): right order B, C, A.
const events: LikelihoodQuestion['events'] = [ev(1, 6), ev(1, 2), ev(1, 4)];
const q = (answer: LikelihoodQuestion['answer'], ms = 5000, e = events): LikelihoodQuestion => ({
  events: e,
  answer,
  ms,
});
const problems = (questions: LikelihoodQuestion[], mode = 'standard', elapsed = 3_600_000) =>
  likelihood.check?.({ questions }, mode, elapsed) ?? [];

describe('likelihood ranking', () => {
  it('compares fractions exactly and orders from most to least likely', () => {
    expect(likelihoodCompare(ev(1, 3), ev(2, 6))).toBe(0);
    expect(likelihoodCompare(ev(1, 3), ev(33, 100))).toBe(1);
    expect(likelihoodCompare({ num: 10n ** 11n, den: 10n ** 11n + 1n }, ev(99, 100))).toBe(1);
    expect(likelihoodRightOrder(events)).toEqual([1, 2, 0]);
    expect(likelihoodRightOrder([ev(3, 10), ev(2, 10), ev(1, 10)])).toEqual([0, 1, 2]);
  });

  it('marks only the exact order right', () => {
    expect(likelihoodCorrect(q([1, 2, 0]))).toBe(true);
    expect(likelihoodCorrect(q([1, 0, 2]))).toBe(false);
    expect(likelihoodCorrect(q([0, 1, 2]))).toBe(false);
    expect(likelihoodCorrect(q('skipped'))).toBe(false);
    expect(likelihoodCorrect(q('timed-out', 60_000))).toBe(false);
  });

  it('scores right less wrong, skips and timeouts nothing, in every mode', () => {
    const run = [q([1, 2, 0]), q([1, 2, 0]), q([2, 1, 0]), q('skipped'), q('timed-out', 60_000)];
    expect(likelihoodTally(run)).toEqual({ right: 2, wrong: 1, skipped: 1, timedOut: 1 });
    expect(likelihoodScore(run)).toBe(1);
    expect(likelihood.score({ questions: run }, 'standard')).toBe(1);
    expect(likelihood.score({ questions: [q([0, 1, 2]), q([0, 2, 1])] }, 'tight')).toBe(-2);
    expect(likelihood.score({ questions: [q('skipped')] }, 'tight')).toBe(0);
  });

  it('applies each mode’s rule on how far apart the chances are', () => {
    // 10%, 13%, 16%: three points apart everywhere.
    const three = [ev(10, 100), ev(13, 100), ev(16, 100)];
    expect(likelihoodGapsOk(three, 'standard')).toBe(true);
    expect(likelihoodGapsOk(three, 'tight')).toBe(true);
    expect(likelihoodGapsOk([ev(10, 100), ev(129, 1000), ev(16, 100)], 'standard')).toBe(false);
    // 10%, 15%, 30%: fine apart, too far for tight.
    expect(likelihoodGapsOk([ev(10, 100), ev(15, 100), ev(30, 100)], 'standard')).toBe(true);
    expect(likelihoodGapsOk([ev(10, 100), ev(15, 100), ev(30, 100)], 'tight')).toBe(false);
    // Neighbours 1 and 4 apart are tight; 0.9 apart is not.
    expect(likelihoodGapsOk([ev(10, 100), ev(11, 100), ev(15, 100)], 'tight')).toBe(true);
    expect(likelihoodGapsOk([ev(10, 100), ev(109, 1000), ev(15, 100)], 'tight')).toBe(false);
    expect(likelihoodValidEvents([ev(1, 50), ev(49, 50), ev(1, 2)])).toBe(true);
    expect(likelihoodValidEvents([ev(1, 51), ev(1, 3), ev(1, 2)])).toBe(false);
    expect(likelihoodValidEvents([ev(1, 3), ev(2, 6), ev(1, 2)])).toBe(false);
  });

  it('accepts results the game produces and refuses impossible ones', () => {
    expect(problems([q([1, 2, 0]), q('skipped', 100), q('timed-out', 60_000)])).toEqual([]);
    const tight: LikelihoodQuestion['events'] = [ev(10, 100), ev(13, 100), ev(16, 100)];
    expect(problems([q('timed-out', 40_000, tight), q([2, 1, 0], 100, tight)], 'tight')).toEqual(
      [],
    );
    expect(problems([q('timed-out', 59_000)])).toHaveLength(1);
    expect(problems([q([0, 1, 2], 45_000, tight)], 'tight')).toEqual([
      'question 1 took 45000 ms of a 40000 ms clock',
    ]);
    expect(problems([q([0, 0, 2])])).toEqual(['question 1 is not ranked in an order of all three']);
    expect(problems([q([1, 2, 0], 5000, [ev(1, 6), ev(2, 12), ev(1, 2)])])).toEqual([
      'question 1 has probabilities out of range or equal',
    ]);
    expect(problems([q([1, 2, 0], 5000, [ev(1, 6), ev(1, 100), ev(1, 2)])])).toHaveLength(1);
    expect(problems([q([1, 2, 0], 5000, [ev(7, 6), ev(1, 3), ev(1, 2)])])).toHaveLength(1);
    // 1/6, 1/2, 1/4 are 8 or more points apart: never a tight question.
    expect(problems([q([1, 2, 0])], 'tight')).toEqual([
      'question 1 is not as far apart as the mode deals them',
    ]);
    // Two answers of 5 s with the mark between them need 12 s.
    expect(problems([q([1, 2, 0]), q([1, 2, 0])], 'standard', 11_999)).toEqual([
      'the questions took longer than the run',
    ]);
    expect(
      problems([q([1, 2, 0]), q([1, 2, 0])], 'standard', 10_000 + LIKELIHOOD_FEEDBACK_MS),
    ).toEqual([]);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => likelihood.result.safeParse(result).success;
    expect(ok({ questions: [q([1, 2, 0])] })).toBe(true);
    expect(ok({ questions: [] })).toBe(false);
    expect(
      ok({ questions: Array.from({ length: LIKELIHOOD_QUESTIONS + 1 }, () => q('skipped')) }),
    ).toBe(false);
    expect(ok({ questions: [q([1, 2, 3])] })).toBe(false);
    expect(ok({ questions: [q([1, 2])] as unknown[] })).toBe(false);
    expect(ok({ questions: [{ ...q('skipped'), answer: 'pass' }] })).toBe(false);
    expect(ok({ questions: [q('skipped', -1)] })).toBe(false);
    expect(ok({ questions: [q('skipped', 1.5)] })).toBe(false);
    expect(ok({ questions: [q('skipped', 5000, [ev(0, 6), ev(1, 2), ev(1, 4)])] })).toBe(false);
    expect(ok({ questions: [q('skipped', 5000, [ev(1, 6), ev(1, 2), ev(1, 4, '')])] })).toBe(false);
    expect(
      ok({ questions: [q('skipped', 5000, [ev(1, 6), ev(1, 2), ev(1, 4, 'x'.repeat(101))])] }),
    ).toBe(false);
    expect(ok({ questions: [{ ...q('skipped'), events: events.slice(0, 2) }] })).toBe(false);
  });

  it('gives each mode its clock', () => {
    expect(likelihoodQuestionMs('standard')).toBe(60_000);
    expect(likelihoodQuestionMs('tight')).toBe(40_000);
    expect(likelihood.maxElapsedMs('tight')).toBeLessThan(likelihood.maxElapsedMs('standard'));
    expect(likelihood.maxElapsedMs('standard')).toBeLessThanOrEqual(3_600_000);
  });
});
