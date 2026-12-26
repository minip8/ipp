import { expect, it } from 'vitest';
import { calendarWeeks } from './logic';

it('lays the days out in weeks from Monday, and shades them by the busiest', () => {
  const none = { questions: 0, interviews: 0, games: 0 };
  const weeks = calendarWeeks({
    from: '2026-10-05',
    today: '2026-12-26',
    days: [
      { day: '2026-10-06', problems: 1, ...none },
      { day: '2026-12-26', problems: 40, ...none },
    ],
  });
  const cells = weeks.flat();
  expect([weeks.length, cells.length]).toEqual([12, 84]);
  expect(weeks[0]?.[1]).toMatchObject({ day: '2026-10-06', level: 1 });
  expect(weeks[11]?.[5]).toMatchObject({ day: '2026-12-26', level: 4, ahead: false });
  expect(cells.filter((c) => c.ahead).map((c) => c.day)).toEqual(['2026-12-27']);
  expect(cells.filter((c) => c.level > 0)).toHaveLength(2);
});
