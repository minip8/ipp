import type { AnswerFeedback, PublicQuizQuestion } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { isUnsendable, numericProblem, resumeIndex, toResponse } from './logic';

const single: PublicQuizQuestion = {
  id: 'q-single',
  topic: 'os',
  subtopic: 'x',
  difficulty: 'easy',
  type: 'single',
  prompt: 'Pick **one**',
  choices: [
    { id: 'a', text: 'Alpha' },
    { id: 'b', text: 'Beta' },
  ],
  code: null,
  unit: null,
};
const multiple: PublicQuizQuestion = { ...single, id: 'q-multi', type: 'multiple' };
const output: PublicQuizQuestion = {
  ...single,
  id: 'q-out',
  type: 'output',
  choices: null,
  code: { language: 'cpp', standard: 'C++20', source: 'int main(){}' },
};

const fb = (over: Partial<AnswerFeedback>): AnswerFeedback => ({
  questionId: 'q-single',
  score: 1,
  correct: true,
  correctAnswer: 'a',
  explanation: '',
  feedback: null,
  gradedBy: 'auto',
  needsSelfGrade: false,
  ...over,
});

describe('outcomes and navigation', () => {
  it('resumes at the first unfinished question', () => {
    const qs = [single, multiple, output];
    expect(resumeIndex(qs, {}, [], 'practice')).toBe(0);
    expect(
      resumeIndex(qs, { 'q-single': { type: 'single', choice: 'a' } }, [fb({})], 'practice'),
    ).toBe(1);
    expect(resumeIndex(qs, { 'q-single': { type: 'single', choice: 'a' } }, [], 'exam')).toBe(1);
    expect(
      resumeIndex(
        qs,
        { 'q-single': { type: 'single', choice: 'a' } },
        [fb({ needsSelfGrade: true })],
        'practice',
      ),
    ).toBe(0);
  });
});

describe('numeric answers', () => {
  it('sends nothing while empty or not a number, and says why only for the latter', () => {
    for (const value of ['', '   ']) {
      expect(toResponse({ type: 'numeric', value })).toBeNull();
      expect(numericProblem(value)).toBeNull();
      expect(isUnsendable({ type: 'numeric', value })).toBe(false);
    }
    for (const value of ['abc', '5/', '1/0', '0.1.2', 'e5']) {
      expect(toResponse({ type: 'numeric', value })).toBeNull();
      expect(numericProblem(value)).toMatch(/^Enter a number/);
      expect(isUnsendable({ type: 'numeric', value })).toBe(true);
    }
    expect(isUnsendable({ type: 'short', text: 'abc' })).toBe(false);
  });
});
