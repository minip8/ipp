import { type HistoryRow, PadSummary } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { filtersFromParams, lowestLately, rowLength, soloRows, withFilters } from './logic';

const pad = (over: Partial<PadSummary> = {}): PadSummary =>
  PadSummary.parse({
    id: '00000000-0000-4000-8000-000000000001',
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
    durationMin: 45,
    ...over,
  });
const row = (p: PadSummary): HistoryRow => ({ kind: 'pad', pad: p, result: null });

describe('the solo rows', () => {
  it('are the solo pads and no others', () => {
    const rows = soloRows([pad(), pad({ solo: true }), pad({ solo: true, status: 'active' })]);
    expect(rows.ended.map((r) => r.kind === 'pad' && r.pad.solo)).toEqual([true]);
    expect(rows.active).toHaveLength(1);
  });
});

describe('the length of a row', () => {
  it('is not the days a pad was left open', () => {
    expect(rowLength(row(pad()))).toBe(42 * 60);
    expect(rowLength(row(pad({ endedAt: '2026-11-03T10:00:00.000Z' })))).toBe('left_open');
    const noPlan = { durationMin: null, endedAt: '2026-11-01T13:00:00.000Z' };
    expect(rowLength(row(pad(noPlan)))).toBe(3 * 3600);
    expect(rowLength(row(pad({ status: 'active', endedAt: null })))).toBeNull();
  });
});

describe('the filters in the URL', () => {
  it('survive the round trip, leave other params alone, and drop what they do not know', () => {
    const search = withFilters('?view=history', { q: 'graph', kind: 'room' });
    expect(search).toBe('view=history&q=graph&kind=room');
    expect(filtersFromParams(new URLSearchParams(search))).toEqual({ q: 'graph', kind: 'room' });
    expect(withFilters(search, { q: '' })).toBe('view=history');
    expect(filtersFromParams(new URLSearchParams('kind=x&outcome=y'))).toEqual({ q: '' });
  });
});

describe('the lowest dimension lately', () => {
  const report = (communication: number, speed: number) => ({
    scores: [
      { dimension: 'communication' as const, score: communication },
      { dimension: 'speed' as const, score: speed },
    ],
  });
  const dims = ['communication', 'speed'] as const;
  it('looks at the latest reports only, and names none when they tie', () => {
    const old = report(1, 4);
    expect(lowestLately([report(4, 2), report(4, 2), report(4, 2), old, old], dims)).toBe('speed');
    expect(lowestLately([report(3, 3)], dims)).toBeNull();
    expect(lowestLately([], dims)).toBeNull();
  });
});
