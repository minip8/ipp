import { hostedPrompt, type QuizBank, QuizQuestion } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
  composedPrompt,
  NO_BANK_FILTERS,
  pageLabel,
  parseSavedSetup,
  restorePicks,
  searchPublicBank,
  topicsForTrack,
} from './logic';

const QUESTIONS = QuizQuestion.array().parse([
  {
    id: 'q-single',
    topic: 'probability',
    subtopic: 'Conditioning',
    difficulty: 'medium',
    type: 'single',
    prompt: 'Which is it?  ',
    choices: [
      { id: 'a', text: '$\\frac{1}{3}$' },
      { id: 'b', text: ' One half ' },
    ],
    answer: 'a',
    explanation: '',
  },
  {
    id: 'q-multiple',
    topic: 'options',
    subtopic: 'Parity',
    difficulty: 'hard',
    type: 'multiple',
    prompt: 'Which hold?',
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    answer: ['a', 'b'],
    explanation: '',
  },
  {
    id: 'q-output',
    topic: 'python',
    subtopic: 'Functions',
    difficulty: 'easy',
    type: 'output',
    prompt: 'What does this print?',
    language: 'python',
    standard: 'Python 3.12',
    code: 'print("```")\n\n',
    answer: { kind: 'output', output: '```' },
    explanation: '',
  },
  {
    id: 'q-numeric',
    topic: 'probability',
    subtopic: 'Dice',
    difficulty: 'easy',
    type: 'numeric',
    prompt: 'Sum of $8$?',
    answer: '5/36',
    explanation: '',
  },
]);

const publicOf = (q: QuizQuestion) => ({
  id: q.id,
  topic: q.topic,
  subtopic: q.subtopic,
  difficulty: q.difficulty,
  type: q.type,
  prompt: q.prompt,
  choices: q.type === 'single' || q.type === 'multiple' ? q.choices : null,
  code: q.type === 'output' ? { language: q.language, standard: q.standard, source: q.code } : null,
  unit: null,
});

describe('what the candidate is shown', () => {
  it('composes every type exactly as the server poses it', () => {
    for (const q of QUESTIONS) expect(composedPrompt(publicOf(q))).toBe(hostedPrompt(q));
  });
});

describe('the bank browser', () => {
  it('searches the public bank as the host’s search does', () => {
    const bank = (
      slug: string,
      title: string,
      track: 'quant' | 'fundamentals',
      ids: string[],
      also: ('software' | 'quant')[] = [],
    ) =>
      ({
        topic: { slug, title, description: '', track, also },
        items: QUESTIONS.filter((q) => ids.includes(q.id)).map((q) => ({
          question: publicOf(q),
          status: 'unanswered',
          score: null,
          answeredAt: null,
        })),
      }) as QuizBank;
    const banks = [
      bank('python', 'Python', 'fundamentals', ['q-output'], ['quant']),
      bank('probability', 'Probability', 'quant', ['q-single', 'q-numeric']),
      bank('options', 'Options', 'quant', ['q-multiple']),
      bank('cpp', 'C++', 'fundamentals', []),
    ];
    const all = searchPublicBank(banks, NO_BANK_FILTERS, ['q-numeric']);
    expect(all.topics.map((t) => t.slug)).toEqual(['probability', 'options', 'python']);
    expect(all.items.map((i) => i.question.id)).toEqual([
      'q-single',
      'q-numeric',
      'q-multiple',
      'q-output',
    ]);
    expect(all.items.find((i) => i.question.id === 'q-numeric')?.status).toBe('queued');
    expect(all.items.every((i) => i.material === null)).toBe(true);
    expect(
      searchPublicBank(banks, { offset: 0, track: 'software' }, []).items.map((i) => i.question.id),
    ).toEqual(['q-output']);
    expect(
      searchPublicBank(banks, { offset: 0, track: 'quant' }, []).items.map((i) => i.question.id),
    ).toEqual(['q-single', 'q-numeric', 'q-multiple', 'q-output']);
    expect(topicsForTrack(all.topics, 'quant').map((t) => t.slug)).toEqual([
      'probability',
      'options',
      'python',
    ]);
    expect(topicsForTrack(all.topics, 'software').map((t) => t.slug)).toEqual(['python']);
    expect(topicsForTrack(all.topics, undefined)).toEqual(all.topics);
    expect(searchPublicBank(banks, { offset: 0, q: 'PARITY' }, []).items[0]?.question.id).toBe(
      'q-multiple',
    );
    expect(searchPublicBank(banks, { offset: 0, q: 'q-out' }, []).total).toBe(1);
    const topic = searchPublicBank(banks, { offset: 0, topic: 'probability' }, []);
    expect(topic.subtopics).toEqual(['Conditioning', 'Dice']);
    expect(searchPublicBank(banks, { offset: 0, type: 'single' }, []).total).toBe(1);
    const paged = searchPublicBank(banks, { offset: 2 }, [], 1);
    expect(paged.items.map((i) => i.question.id)).toEqual(['q-multiple']);
    expect(pageLabel(paged)).toBe('3–3 of 4');
    expect(pageLabel({ total: 0, offset: 0, items: [] })).toBe('No questions');
  });
});

describe('the lined-up questions survive leaving the setup', () => {
  it('restores the lined-up questions and drops the ones gone', () => {
    const banks = [
      {
        topic: {
          slug: 'probability',
          title: 'Probability',
          description: '',
          track: 'quant',
          also: [],
        },
        items: QUESTIONS.filter((q) => q.id === 'q-single' || q.id === 'q-numeric').map((q) => ({
          question: publicOf(q),
          status: 'unanswered',
          score: null,
          answeredAt: null,
        })),
      },
    ] as QuizBank[];
    const raw = JSON.stringify({
      ids: ['q-numeric', 'q-gone', 'q-single', 'q-numeric'],
      durationMin: 60,
    });
    const saved = parseSavedSetup(raw);
    expect(saved).toEqual({
      ids: ['q-numeric', 'q-gone', 'q-single', 'q-numeric'],
      durationMin: 60,
    });
    const picks = restorePicks(saved?.ids ?? [], banks);
    expect(picks.map((p) => p.id)).toEqual(['q-numeric', 'q-single']);
    expect(picks[0]?.topicTitle).toBe('Probability');
    expect(parseSavedSetup(null)).toBeNull();
    expect(parseSavedSetup('{not json')).toBeNull();
    expect(parseSavedSetup(JSON.stringify({ ids: [1], durationMin: 45 }))).toBeNull();
  });
});
