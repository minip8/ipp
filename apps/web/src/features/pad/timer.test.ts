import { describe, expect, it } from 'vitest';
import { clockNews, timerView } from './timer';

const start = Date.parse('2027-01-01T10:00:00Z');
const pad = {
  startedAt: new Date(start).toISOString(),
  endedAt: null,
  durationMin: 45,
  status: 'active' as const,
};

describe('the clock', () => {
  it('stands still until the candidate is there', () => {
    const at = start + 50 * 60_000;
    expect(timerView({ ...pad, clockWaiting: true }, at)).toMatchObject({
      label: '45:00',
      over: false,
      left: null,
    });
    expect(timerView(pad, at)).toMatchObject({ over: true, left: -300 });
  });

  it('says each thing once on the way down, and again after more time was given', () => {
    const said = [301, 300, 299, 1, 0, -1, 600, 299].reduce<{ was: number | null; news: string[] }>(
      ({ was, news }, left) => ({ was: left, news: [...news, clockNews(was, left) ?? ''] }),
      { was: null, news: [] },
    );
    expect(said.news.filter(Boolean)).toEqual(['5 minutes left', 'Time is up', '5 minutes left']);
    expect(clockNews(1000, -60)).toBe('Time is up');
  });
});
