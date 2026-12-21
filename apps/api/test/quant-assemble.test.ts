import { QuantGame, type QuizDifficulty } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import {
  type AssembledRound,
  type AssembleInput,
  type AssembleWithGameInput,
  assembleRound,
  assembleWithGame,
  difficultySlots,
  gameSlot,
  type PoolQuestion,
  roundPicks,
} from '../src/quant/assemble';
import { seededRand } from '../src/random';

const LEVELS: QuizDifficulty[] = ['easy', 'medium', 'hard'];
const TOPICS = ['probability', 'brainteasers', 'betting-market-making', 'options'];

function richPool(per = 4, topics = TOPICS): PoolQuestion[] {
  const pool: PoolQuestion[] = [];
  for (const topic of topics)
    for (const difficulty of LEVELS)
      for (let k = 0; k < per; k++)
        pool.push({
          id: `${topic}-${difficulty}-${k}`,
          topic,
          subtopic: `${difficulty}-${k}`,
          difficulty,
          type: k % 2 === 0 ? 'short' : 'numeric',
        });
  return pool;
}

function input(over: Partial<AssembleInput> & { seed?: number } = {}): AssembleInput {
  return {
    pool: richPool(),
    seen: new Map(),
    recent: new Set(),
    n: 4,
    topics: TOPICS,
    rand: seededRand(over.seed ?? 1),
    ...over,
  };
}

const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);

describe('assembleRound over a rich pool', () => {
  it.each([3, 4, 6])('a %i-question round keeps every rule, for every seed', (n) => {
    for (const seed of SEEDS) {
      const picks = assembleRound(input({ n, seed }));
      expect(picks, `seed ${seed}`).not.toBeNull();
      const p = picks as PoolQuestion[];
      expect(p).toHaveLength(n);
      expect(new Set(p.map((q) => q.id)).size).toBe(n);
      expect(p.map((q) => q.difficulty)).toEqual(difficultySlots(n));
      expect(new Set(p.map((q) => `${q.topic}/${q.subtopic}`)).size).toBe(n);
      expect(p.some((q) => q.type === 'short')).toBe(true);
      expect(p.some((q) => q.type === 'numeric')).toBe(true);
      const counts = new Map<string, number>();
      for (const q of p) counts.set(q.topic, (counts.get(q.topic) ?? 0) + 1);
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(Math.ceil(n / TOPICS.length));
      expect(counts.size).toBe(Math.min(n, TOPICS.length));
    }
  });
});

describe('assembleRound over a thin pool', () => {
  it('relaxes the topic before the difficulty', () => {
    const pool = richPool(2, ['probability', 'brainteasers']).filter(
      (q) => !(q.topic === 'brainteasers' && q.difficulty === 'hard'),
    );
    for (const seed of SEEDS) {
      const picks = assembleRound(
        input({ pool, n: 4, seed, topics: ['probability', 'brainteasers'] }),
      );
      expect(picks?.map((q) => q.difficulty)).toEqual(['easy', 'medium', 'medium', 'hard']);
      expect(picks?.find((q) => q.difficulty === 'hard')?.topic).toBe('probability');
    }
  });
});

function game(id: string, difficulty: QuizDifficulty, dice = 3): QuantGame {
  return QuantGame.parse({
    id,
    topic: 'betting-market-making',
    title: `Game ${id}`,
    difficulty,
    prompt: `Make me a market on game ${id}.`,
    components: Array.from({ length: dice }, (_, i) => ({
      label: `Die ${i + 1}`,
      faces: [1, 2, 3, 4, 5, 6],
    })),
    payoff: 'sum',
    reveal: [0],
    tick: 0.5,
    maxSize: 5,
    counterparty: 'COUNTERPARTY',
    hints: ['HINT-1', 'HINT-2'],
    explanation: 'EXPLANATION',
    expect: { fair: 3.5 * dice, sd: 1, min: dice, max: 6 * dice },
  });
}
const GAMES = [game('g-easy', 'easy'), game('g-medium', 'medium'), game('g-hard', 'hard')];

function gameInput(
  over: Partial<AssembleWithGameInput> & { seed?: number } = {},
): AssembleWithGameInput {
  const { difficulties: _unused, ...bank } = input(over);
  return {
    ...bank,
    games: GAMES,
    wantGame: true,
    topicTitle: (slug) => `Title of ${slug}`,
    ...over,
  };
}

describe('assembleWithGame', () => {
  it.each([3, 4, 6])('a %i-question round has one game, in the second slot', (n) => {
    for (const seed of SEEDS) {
      const round = assembleWithGame(gameInput({ n, seed }));
      expect(round, `seed ${seed}`).not.toBeNull();
      const r = round as AssembledRound;
      expect(r.game?.index).toBe(gameSlot(n));
      expect(gameSlot(n)).toBe(1);
      const slots = difficultySlots(n);
      expect(r.questions.map((q) => q.difficulty)).toEqual(slots.filter((_, i) => i !== 1));
      expect(new Set(r.questions.map((q) => q.id)).size).toBe(n - 1);
      expect(new Set(r.questions.map((q) => `${q.topic}/${q.subtopic}`)).size).toBe(n - 1);
      const pick = r.game?.pick;
      expect(pick?.difficulty).toBe(slots[1]);
      expect(pick).toMatchObject({
        questionId: 'g-medium',
        topic: 'betting-market-making',
        topicTitle: 'Title of betting-market-making',
        unit: null,
        hintsAvailable: 2,
      });
      const g = pick?.game;
      expect(g?.values).toHaveLength(3);
      for (const v of g?.values ?? []) expect([1, 2, 3, 4, 5, 6]).toContain(v);
      expect(g).toMatchObject({ revealed: 0, quote: null, events: [], position: 0, cash: 0 });
      const picks = roundPicks(r, (q) => ({
        questionId: q.id,
        topic: q.topic,
        topicTitle: q.topic,
        difficulty: q.difficulty,
        prompt: q.id,
        unit: null,
        hintsAvailable: 0,
      }));
      expect(picks).toHaveLength(n);
      expect(picks.flatMap((p, i) => (p.game ? [i] : []))).toEqual([1]);
    }
  });

  it('never takes a recent game while another is left, and one when none is', () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const r = assembleWithGame(gameInput({ n: 4, seed, recent: new Set(['g-medium']) }));
      const id = r?.game?.pick.questionId as string;
      expect(id).not.toBe('g-medium');
      seen.add(id);
      const all = assembleWithGame(
        gameInput({ n: 4, seed, recent: new Set(GAMES.map((g) => g.id)) }),
      );
      expect(all?.game?.pick.questionId).toBe('g-medium');
    }
    expect(seen).toEqual(new Set(['g-easy', 'g-hard']));
  });
});
