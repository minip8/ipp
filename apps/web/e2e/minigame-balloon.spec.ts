/**
 * Balloon risk, played in the browser: every balloon's burst point is computed here from the
 * seed with the game's own logic, and a plan banks some balloons and bursts others.
 */
import { balloonCount, balloonRanges } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { balloonKinds, burstPointAt } from '../src/features/minigames/balloon/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

interface Balloon {
  n: number;
  point: number;
}
const balloonsOf = (mode: string): Balloon[] =>
  balloonKinds(mode, SEED).map((kind, i) => {
    const n = balloonRanges(mode)[kind] as number;
    return { n, point: burstPointAt(SEED, i, n) };
  });

/**
 * The plan for a balloon: bank after `pumps`, or pump to its burst point. Every third balloon is
 * pumped to its burst; the others bank one short of it, or at half the range, whichever is less.
 */
const planOf = (b: Balloon, i: number) =>
  i % 3 === 2
    ? { pumps: b.point, burst: true }
    : { pumps: Math.min(b.point - 1, b.n / 2), burst: false };

/** Plays a balloon; `press` is how a pump or bank is made. Returns the points it banked. */
async function playBalloon(
  page: Page,
  i: number,
  count: number,
  b: Balloon,
  press: (what: 'pump' | 'bank') => Promise<void>,
) {
  await expect(page.getByTestId('mg-status')).toContainText(`Balloon ${i + 1} of ${count}`);
  await expect(page.getByTestId('balloon-points')).toHaveText('0');
  await expect(page.getByTestId('balloon-bank')).toBeDisabled();
  let plan = planOf(b, i);
  // A balloon that bursts on the first pump cannot be banked: it is a burst whatever the plan.
  if (plan.pumps < 1) plan = { pumps: b.point, burst: true };
  for (let p = 1; p <= plan.pumps; p++) {
    await press('pump');
    if (p < b.point) await expect(page.getByTestId('balloon-points')).toHaveText(String(p));
  }
  if (plan.burst) {
    await expect(page.getByTestId('balloon-burst')).toHaveText(`Burst: ${plan.pumps} points lost`);
    // Presses during the pause are ignored.
    await press('pump');
    await page.clock.runFor(1000);
    return 0;
  }
  await press('bank');
  await expect(page.getByTestId('balloon-banked')).toHaveText(`+${plan.pumps} banked`);
  await press('pump');
  await page.clock.runFor(700);
  return plan.pumps;
}

for (const mode of ['classic', 'colours']) {
  test(`${mode}: a whole run banks some balloons and bursts others`, async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'balloon', SEED, mode);
    const balloons = balloonsOf(mode);
    const count = balloonCount(mode);
    let total = 0;
    for (const [i, b] of balloons.entries()) {
      total += await playBalloon(page, i, count, b, (what) =>
        page.keyboard.press(what === 'pump' ? 'Space' : 'Enter'),
      );
      if (i < count - 1) await expect(page.getByTestId('mg-score')).toHaveText(String(total));
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(total));
    await expect(page.getByTestId('mg-review-stats')).toContainText(`Points banked${total}`);
    const ranges = balloonRanges(mode);
    for (const n of ranges) await expect(page.getByTestId(`balloon-kind-${n}`)).toBeVisible();
    await expect(page.getByTestId('balloon-chart')).toHaveCount(ranges.length);
    await expect(page.getByTestId('balloon-advice')).toContainText('noisy');
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'balloon', mode });
    expect(backend.minigames.runs[0]?.score).toBe(total);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the buttons play it, and Stop keeps only the finished balloons', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'balloon', SEED, 'classic');
    const balloons = balloonsOf('classic').slice(0, 3);
    let total = 0;
    for (const [i, b] of balloons.entries())
      total += await playBalloon(page, i, 20, b, (what) =>
        page.getByTestId(what === 'pump' ? 'balloon-pump' : 'balloon-bank').tap({ force: true }),
      );
    // A pump into the fourth balloon, then Stop: that balloon is not recorded.
    const fourth = balloonsOf('classic')[3] as Balloon;
    if (fourth.point > 1) await page.getByTestId('balloon-pump').tap();
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(total));
    const bursts = balloons.filter((b, i) => i % 3 === 2 || b.point === 1).length;
    await expect(page.getByTestId('mg-review-stats')).toContainText(`Burst${bursts} of 3`);
    expect(backend.minigames.recorded).toHaveLength(1);
    const recorded = backend.minigames.recorded[0] as { result: { balloons: unknown[] } };
    expect(recorded.result.balloons).toHaveLength(3);
  });
});

test('a clicked button keeps no focus: Space then pumps and Enter banks, once each', async ({
  page,
}) => {
  await page.clock.install();
  await setup(page, (b) => b.minigames.clear());
  // A seed whose first balloon survives four pumps.
  const seed = Array.from({ length: 200 }, (_, s) => s).find(
    (s) => burstPointAt(s, 0, 32) > 4,
  ) as number;
  await begin(page, 'balloon', seed, 'classic');
  await page.getByTestId('balloon-pump').click();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('balloon-points')).toHaveText('2');
  await page.getByTestId('balloon-pump').click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('balloon-banked')).toHaveText('+3 banked');
});
