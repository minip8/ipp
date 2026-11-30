/**
 * Visual review screenshots for Stop the needle: the setup, the run (the countdown, a dial still
 * and sweeping, the mark of a stop, three dials at once) and the results of both modes. Run with
 * SCREENS=1 playwright test screens-minigame-stop-the-needle.
 */
import {
  STOP_THE_NEEDLE_READY_MS,
  STOP_THE_NEEDLE_RESULT_MS,
  stopTheNeedleDialMs,
} from '@ipp/contracts';
import { type Page, test } from '@playwright/test';
import {
  centreMs,
  type NeedleDial,
  needleRounds,
  zoneMs,
} from '../src/features/minigames/stop-the-needle/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;
/** Past the page's tick, so what is due is on screen. */
const TICK_MS = 60;

const keyOf = (mode: string, k: number) => (mode === 'multi' ? String(k + 1) : 'Space');

/**
 * Plays a round to a plan (ms after the needles start for each dial, null to let it run out),
 * from the moment it appears to the next one's; `shot` is taken `at` ms into the sweep.
 */
async function playRound(
  page: Page,
  mode: string,
  dials: NeedleDial[],
  plan: (number | null)[],
  shot?: { at: number; name: string },
) {
  await page.clock.runFor(STOP_THE_NEEDLE_READY_MS);
  let into = 0;
  const events = [
    ...plan.flatMap((p, k) => (p === null ? [] : [{ at: p, k }])),
    ...(shot ? [{ at: shot.at, k: -1 }] : []),
  ].sort((a, b) => a.at - b.at);
  for (const e of events) {
    if (e.at > into) await page.clock.runFor(e.at - into);
    into = Math.max(into, e.at);
    if (e.k < 0 && shot) await shoot(page, shot.name);
    else await page.keyboard.press(keyOf(mode, e.k));
  }
  const end = Math.max(...dials.map((d, k) => plan[k] ?? stopTheNeedleDialMs(d.speed, mode)));
  if (end > into) await page.clock.runFor(end - into);
  await page.clock.runFor(STOP_THE_NEEDLE_RESULT_MS);
}

async function start(page: Page, mode: string) {
  await page.clock.install();
  await setup(page, (b) => b.minigames.clear());
  await rememberMode(page, 'stop-the-needle', mode);
  await page.goto(gamePath('stop-the-needle', SEED));
  await page.getByTestId('mg-rules').waitFor();
}

async function results(page: Page, name: string) {
  await page.getByTestId('mg-stop').click();
  await page.getByTestId('mg-results').waitFor();
  await page.clock.resume();
  await page.getByTestId('mg-save').getByText('Saved').waitFor();
  await shoot(page, name, { fullPage: true });
}

for (const width of WIDTHS) {
  test.describe(`stop the needle at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('one dial: setup, run and results', async ({ page }) => {
      await start(page, 'single');
      await shoot(page, 'mg-stop-the-needle-setup', { fullPage: true });
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-stop-the-needle-countdown');
      await page.clock.runFor(3000 + TICK_MS);
      await shoot(page, 'mg-stop-the-needle-ready');

      // The first dial by hand, from a tick into its still moment: sweeping, then stopped late.
      const rounds = needleRounds(SEED, 'single');
      const first = rounds[0]?.[0] as NeedleDial;
      const approach = Math.round(centreMs(first) * 0.7);
      await page.clock.runFor(STOP_THE_NEEDLE_READY_MS - TICK_MS + approach);
      await shoot(page, 'mg-stop-the-needle-sweep');
      await page.clock.runFor(Math.round(centreMs(first) + zoneMs(first) * 0.25) - approach);
      await page.keyboard.press('Space');
      await page.clock.runFor(TICK_MS);
      await shoot(page, 'mg-stop-the-needle-mark');
      await page.clock.runFor(STOP_THE_NEEDLE_RESULT_MS - TICK_MS);

      for (let i = 1; i < 8; i++) {
        const d = rounds[i]?.[0] as NeedleDial;
        const c = Math.round(centreMs(d));
        const plan =
          i === 3 ? c - Math.round(zoneMs(d)) : i === 5 ? null : c + ((i * 37) % 30) - 15;
        await playRound(
          page,
          'single',
          [d],
          [plan],
          i === 3
            ? { at: c - Math.round(zoneMs(d)) + TICK_MS, name: 'mg-stop-the-needle-outside' }
            : undefined,
        );
      }
      await results(page, 'mg-stop-the-needle-results');
    });

    test('several dials: three at once and results', async ({ page }) => {
      await start(page, 'multi');
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      const rounds = needleRounds(SEED, 'multi');
      for (let i = 0; i < 7; i++) {
        const dials = rounds[i] as NeedleDial[];
        const plan = dials.map((d, k) =>
          i === 2 && k === 0 ? null : Math.round(centreMs(d)) + ((i * 13 + k * 29) % 40) - 20,
        );
        const firstStop = Math.min(...plan.flatMap((p) => (p === null ? [] : [p])));
        await playRound(
          page,
          'multi',
          dials,
          plan,
          i === 5
            ? { at: Math.round(firstStop * 0.8), name: 'mg-stop-the-needle-three' }
            : i === 6
              ? { at: firstStop + TICK_MS, name: 'mg-stop-the-needle-three-mark' }
              : undefined,
        );
      }
      await results(page, 'mg-stop-the-needle-multi-results');
    });
  });
}
