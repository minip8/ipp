import { describe, expect, it } from 'vitest';
import {
  filterHistory,
  historyKind,
  historyRowKey,
  historyRows,
  Interview,
  PadSummary,
  scoredPads,
  solvedCount,
} from '../src';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (n: number) => new Date(Date.UTC(2026, 10, n)).toISOString();

const pad = (n: number, over: Partial<PadSummary> = {}): PadSummary =>
  PadSummary.parse({
    id: id(n),
    title: 'Two Sum',
    kind: 'practice',
    format: 'coding',
    problemSlug: 'two-sum',
    language: 'cpp',
    status: 'ended',
    startedAt: day(1),
    endedAt: day(1),
    problemTitle: 'Two Sum',
    difficulty: 'easy',
    accepted: false,
    role: 'owner',
    ...over,
  });
const quant = { format: 'quant', problemSlug: null, problemTitle: null } as const;

function interview(
  n: number,
  track: 'software' | 'quant',
  kinds: ('coding' | 'questions')[],
  over: Partial<Interview> = {},
): Interview {
  return Interview.parse({
    id: id(n),
    title: 'Loop',
    track,
    preset: null,
    status: 'ended',
    current: kinds.length - 1,
    interviewer: { style: 'neutral', proactivity: 'normal', voice: false },
    startedAt: day(2),
    endedAt: day(2),
    stages: kinds.map((kind, index) => ({
      index,
      stage:
        kind === 'coding'
          ? { kind, language: 'python', durationMin: 45 }
          : { kind, topics: ['probability'], durationMin: 20 },
      status: 'done',
      pad: {
        id: id(n * 100 + index),
        title: kind === 'coding' ? 'LRU Cache' : 'Probability',
        problemTitle: kind === 'coding' ? 'LRU Cache' : null,
        startedAt: day(2),
        endedAt: day(2),
      },
      result: { report: 'ready', recommendation: 'lean_hire' },
    })),
    ...over,
  });
}

const HIRE = { report: 'ready', recommendation: 'hire' } as const;

describe('the rows of a track', () => {
  const mixed = interview(10, 'quant', ['coding', 'questions'], { startedAt: day(5) });
  const single = interview(11, 'software', ['coding']);
  const pads = [
    pad(1),
    pad(2, { solo: true }),
    pad(3, { status: 'active', endedAt: null }),
    pad(4, quant),
    pad(1000, { interviewId: id(10), accepted: true }),
    pad(1001, { interviewId: id(10), ...quant }),
    pad(1100, { interviewId: id(11) }),
  ];
  const rows = (track: 'software' | 'quant') =>
    historyRows(track, [single, mixed], pads, () => HIRE);

  it('list everything but solo pads once, in one track, newest first', () => {
    expect(rows('software').ended.map(historyRowKey)).toEqual([`iv:${id(11)}`, `pad:${id(1)}`]);
    expect(rows('software').active.map(historyRowKey)).toEqual([`pad:${id(3)}`]);
    expect(rows('quant').ended.map(historyRowKey)).toEqual([`iv:${id(10)}`, `pad:${id(4)}`]);
  });

  it('count a staged interview’s solved stages in the track it was built in', () => {
    expect(solvedCount(rows('quant').ended, pads)).toBe(1);
    expect(solvedCount(rows('software').ended, pads)).toBe(0);
  });

  it('count what the user solved, not the candidate of a room they hosted', () => {
    const hosted = pad(8, { kind: 'room', accepted: true });
    const taken = pad(9, { kind: 'room', role: 'collaborator', accepted: true });
    const { ended } = historyRows('software', [], [hosted, taken], () => HIRE);
    expect(solvedCount(ended, [hosted, taken])).toBe(1);
  });

  it('have a result only for the viewer’s own practice pads', () => {
    const others = [
      pad(5, { kind: 'room' }),
      pad(6, { role: 'collaborator' }),
      pad(7, { kind: 'room', role: 'collaborator' }),
    ];
    const { ended } = historyRows('software', [], others, () => HIRE);
    expect(ended).toHaveLength(3);
    expect(ended.every((r) => r.kind === 'pad' && r.result === null)).toBe(true);
    expect(filterHistory(ended, { q: '', outcome: 'hire' })).toEqual([]);
    expect(scoredPads(ended)).toEqual([]);
  });

  it('split the scores by what was scored, not by track', () => {
    expect(scoredPads(rows('quant').ended).map((s) => [s.padId, s.format])).toEqual([
      [id(1000), 'coding'],
      [id(1001), 'quant'],
      [id(4), 'quant'],
    ]);
  });

  it('are found by who else was in a room', () => {
    const rooms = [pad(5, { kind: 'room', people: ['Casey Lin'] }), pad(6, { kind: 'room' })];
    const { ended } = historyRows('software', [], rooms, () => HIRE);
    expect(filterHistory(ended, { q: 'casey' }).map(historyRowKey)).toEqual([`pad:${id(5)}`]);
  });

  it('are found by what a stage drew, and by one kind each', () => {
    const { ended } = rows('quant');
    expect(filterHistory(ended, { q: 'lru' }).map(historyRowKey)).toEqual([`iv:${id(10)}`]);
    expect(ended.map(historyKind)).toEqual(['staged', 'questions']);
  });
});
