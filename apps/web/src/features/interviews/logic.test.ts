import { Interview, PadSummary } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { padsInTrack, rowKey, rowsInTrack, soloRows } from './logic';

const pad = (over: Partial<PadSummary> & Pick<PadSummary, 'id'>): PadSummary =>
  PadSummary.parse({
    title: 'Two Sum',
    kind: 'practice',
    format: 'coding',
    problemSlug: 'two-sum',
    language: 'cpp',
    status: 'ended',
    startedAt: '2026-11-01T10:00:00.000Z',
    endedAt: '2026-11-01T10:42:00.000Z',
    problemTitle: 'Two Sum',
    difficulty: 'easy',
    accepted: false,
    role: 'owner',
    ...over,
  });

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const PADS = [
  pad({ id: id(1), status: 'active', endedAt: null }),
  pad({ id: id(2), accepted: true }),
  pad({ id: id(3), kind: 'room', problemSlug: null, problemTitle: null, title: 'Blank room' }),
  pad({
    id: id(4),
    format: 'quant',
    problemSlug: null,
    problemTitle: null,
    difficulty: null,
    title: 'Trader quant round',
    quantPath: 'trader',
  }),
  pad({
    id: id(5),
    format: 'quant',
    kind: 'room',
    problemSlug: null,
    problemTitle: null,
    difficulty: null,
    title: 'Quant interview',
    status: 'active',
    endedAt: null,
  }),
  pad({
    id: id(6),
    format: 'quant',
    kind: 'room',
    role: 'collaborator',
    problemSlug: null,
    problemTitle: null,
    difficulty: null,
    title: 'Quant interview with Casey',
  }),
];

function interview(o: {
  n: number;
  track: 'software' | 'quant';
  status?: 'active' | 'ended';
  startedAt: string;
  stages?: ('coding' | 'questions')[];
}): Interview {
  const kinds = o.stages ?? ['coding', 'questions'];
  return Interview.parse({
    id: id(o.n),
    title: 'Onsite loop',
    track: o.track,
    preset: null,
    status: o.status ?? 'ended',
    current: kinds.length - 1,
    interviewer: { style: 'neutral', proactivity: 'normal', voice: false },
    startedAt: o.startedAt,
    endedAt: o.status === 'active' ? null : o.startedAt,
    stages: kinds.map((kind, index) => ({
      index,
      stage:
        kind === 'coding'
          ? { kind, language: 'python', durationMin: 45 }
          : { kind, topics: ['probability'], durationMin: 20 },
      status: o.status === 'active' && index === kinds.length - 1 ? 'active' : 'done',
      pad: {
        id: id(o.n * 100 + index),
        title: kind === 'coding' ? 'LRU Cache' : 'Probability',
        problemTitle: kind === 'coding' ? 'LRU Cache' : null,
        startedAt: o.startedAt,
        endedAt: o.status === 'active' && index === kinds.length - 1 ? null : o.startedAt,
      },
      result: { report: 'ready', recommendation: 'hire' },
    })),
  });
}

describe('the pads of a track', () => {
  it('never lists a stage’s pad on its own, in either track', () => {
    const stages = [
      pad({ id: id(7), interviewId: id(50) }),
      pad({ id: id(8), format: 'quant', interviewId: id(50), problemSlug: null }),
    ];
    for (const track of ['software', 'quant'] as const) {
      const { active, ended } = padsInTrack([...PADS, ...stages], track);
      expect([...active, ...ended].map((p) => p.id)).not.toContain(id(7));
      expect([...active, ...ended].map((p) => p.id)).not.toContain(id(8));
    }
  });
});

describe('solo pads', () => {
  it('are listed by Practice or Interviews, never both and never neither', () => {
    const pads = [
      ...PADS,
      pad({ id: id(20), solo: true, status: 'active', endedAt: null }),
      pad({ id: id(21), solo: true }),
    ];
    const solo = soloRows(pads);
    expect([...solo.active, ...solo.ended].map(rowKey)).toEqual([`pad:${id(20)}`, `pad:${id(21)}`]);
    const listed = (['software', 'quant'] as const).flatMap((t) => {
      const { active, ended } = padsInTrack(pads, t);
      return [...active, ...ended].map((p) => p.id);
    });
    expect(listed.toSorted()).toEqual(PADS.map((p) => p.id).toSorted());
  });
});

describe('the rows of a track', () => {
  const staged = interview({ n: 10, track: 'software', startedAt: '2026-11-03T10:00:00.000Z' });
  const single = interview({
    n: 11,
    track: 'software',
    startedAt: '2026-10-30T10:00:00.000Z',
    stages: ['coding'],
  });
  const quantOne = interview({ n: 12, track: 'quant', startedAt: '2026-11-02T10:00:00.000Z' });
  const live = interview({
    n: 13,
    track: 'software',
    status: 'active',
    startedAt: '2026-11-04T10:00:00.000Z',
  });
  const stagePads = [
    pad({ id: id(1000), interviewId: id(10), accepted: true }),
    pad({ id: id(1001), interviewId: id(10), format: 'quant', problemSlug: null }),
    pad({ id: id(1100), interviewId: id(11), title: 'LRU Cache', problemTitle: 'LRU Cache' }),
  ];
  const all = [...PADS, ...stagePads];

  it('lists an interview in the track it was built in, merged with pads by start, newest first', () => {
    const { active, ended } = rowsInTrack([staged, single, quantOne, live], all, 'software');
    expect(active.map((r) => r.kind)).toEqual(['interview', 'pad']);
    expect(ended.map((r) => (r.kind === 'pad' ? r.pad.id : r.interview.id))).toEqual([
      id(10),
      id(2),
      id(3),
      id(11),
    ]);
    const quant = rowsInTrack([staged, single, quantOne, live], all, 'quant');
    expect(quant.ended.map((r) => r.kind)).toEqual(['interview', 'pad', 'pad']);
  });
});
