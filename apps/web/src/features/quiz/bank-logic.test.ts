import type { PublicQuizQuestion, QuizBankItem } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { companyOptions, DEFAULT_FILTERS, filterItems } from './bank-logic';

const q = (id: string, over: Partial<PublicQuizQuestion> = {}): PublicQuizQuestion => ({
  id,
  topic: 'os',
  subtopic: 'Paging',
  difficulty: 'easy',
  type: 'single',
  prompt: id,
  choices: [
    { id: 'a', text: 'A' },
    { id: 'b', text: 'B' },
  ],
  code: null,
  unit: null,
  companies: [],
  ...over,
});
const item = (
  id: string,
  status: QuizBankItem['status'] = 'unanswered',
  over: Partial<PublicQuizQuestion> = {},
): QuizBankItem => ({
  question: q(id, over),
  status,
  score: status === 'correct' ? 1 : status === 'unanswered' ? null : 0,
  answeredAt: status === 'unanswered' ? null : '2026-01-01T00:00:00.000Z',
});

const items = [
  item('p1', 'correct'),
  item('p2', 'incorrect', { difficulty: 'hard' }),
  item('p3', 'unanswered', { type: 'short', choices: null }),
  item('s1', 'partial', { subtopic: 'Scheduling' }),
  item('s2', 'pending', { subtopic: 'Scheduling', type: 'short', choices: null }),
  item('s3', 'unanswered', { subtopic: 'Scheduling', difficulty: 'hard' }),
];
const ids = (xs: QuizBankItem[]) => xs.map((i) => i.question.id);

describe('filtering and grouping', () => {
  it('filters by status group, difficulty and type', () => {
    expect(ids(filterItems(items, DEFAULT_FILTERS))).toEqual(ids(items));
    expect(ids(filterItems(items, { ...DEFAULT_FILTERS, status: 'new' }))).toEqual(['p3', 's3']);
    expect(ids(filterItems(items, { ...DEFAULT_FILTERS, status: 'missed' }))).toEqual([
      'p2',
      's1',
      's2',
    ]);
    expect(ids(filterItems(items, { ...DEFAULT_FILTERS, status: 'correct' }))).toEqual(['p1']);
    expect(
      ids(filterItems(items, { ...DEFAULT_FILTERS, difficulty: 'hard', type: 'single' })),
    ).toEqual(['p2', 's3']);
  });
  it('filters by company and finds questions by its name', () => {
    const tagged = [
      item('c1', 'unanswered', {
        companies: [{ company: 'jane-street', round: 'interview', match: 'reported' }],
      }),
      ...items,
    ];
    const jane = { ...DEFAULT_FILTERS, company: 'jane-street' } as const;
    expect(ids(filterItems(tagged, jane))).toEqual(['c1']);
    expect(ids(filterItems(tagged, { ...DEFAULT_FILTERS, q: 'jane c1' }))).toEqual(['c1']);
    expect(companyOptions(tagged, 'all')).toEqual(['jane-street']);
    expect(companyOptions(items, 'jane-street')).toEqual(['jane-street']);
  });
});
