/**
 * Stop the needle, played in the browser. The page's clock is paused by `begin`, so the spec owns
 * time: it waits out each round's still moment, runs the clock to the instant it means to press
 * (the needle's arrival at its zone's middle, computed from the game's own logic and the seed),
 * checks the drawn needle is where the contract says it is, presses, and replays the same presses
 * at the same times through the game's reducer, which gives the marks and the score to expect.
 */
import {
  STOP_THE_NEEDLE_READY_MS,
  STOP_THE_NEEDLE_RESULT_MS,
  stopTheNeedleAngle,
  stopTheNeedleDialMs,
  stopTheNeedleOffset,
  stopTheNeedleOutcome,
  stopTheNeedleScore,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import {
  centreMs,
  currentDials,
  initRun,
  type NeedleDial,
  type RunState,
  resultOf,
  runReducer,
  runScore,
  zoneMs,
} from '../src/features/minigames/stop-the-needle/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

/** Longer than the page's tick: what is due has been noticed after this. */
const TICK_MS = 60;

/** A press planned for a dial, in ms after its needle started; null leaves it to run out. */
type Plan = number | null;

/** The run as the page plays it, and the same run in the reducer, kept in step. */
class Run {
  t = COUNTDOWN_MS;
  /** Ms since the round on screen started sweeping. */
  into = 0;
  sim: RunState;
  constructor(
    private page: Page,
    private mode: string,
    seed: number,
    private how: 'key' | 'tap' = 'key',
  ) {
    // The page's run started when Start was pressed; `begin` returns 3 s later.
    this.sim = runReducer(initRun(mode, seed, 0), { type: 'tick', now: this.t });
  }
  async wait(ms: number) {
    if (ms <= 0) return;
    await this.page.clock.runFor(ms);
    this.t += ms;
    this.into += ms;
    this.sim = runReducer(this.sim, { type: 'tick', now: this.t });
  }
  dials() {
    return currentDials(this.sim);
  }
  limit(d: NeedleDial) {
    return stopTheNeedleDialMs(d.speed, this.mode);
  }
  /**
   * The round is up and still: wait for its needles to start, then check it is the seed's. (The
   * page notices a scheduled change at its next tick, up to 50 ms after it; a press places
   * itself at its own time, but what is on screen is only checked once the tick has been.)
   */
  async ready() {
    expect(this.sim.phase).toBe('ready');
    await this.wait(STOP_THE_NEEDLE_READY_MS);
    this.into = 0;
    expect(this.sim.phase).toBe('sweep');
    const stage = this.page.getByTestId('stn-stage');
    await expect(stage).toHaveAttribute('data-round', String(this.sim.index));
    await expect(this.page.getByTestId(/^stn-dial-/)).toHaveCount(this.dials().length);
    await expect(this.page.getByTestId('mg-status')).toHaveText(
      this.mode === 'multi'
        ? `Round ${this.sim.index + 1} of 10 · ${this.dials().length} dials`
        : `Dial ${this.sim.index + 1} of 20`,
    );
  }
  /** The drawn needle is where the contract puts it, a frame behind at most. */
  async needleAt(k: number) {
    const d = this.dials()[k] as NeedleDial;
    const drawn = Number(await this.page.getByTestId(`stn-needle-${k}`).getAttribute('data-angle'));
    const off = Math.abs(
      stopTheNeedleOffset({ ...d, zone: stopTheNeedleAngle(d, this.into) }, drawn),
    );
    expect(off).toBeLessThanOrEqual((d.speed * 20) / 1000 + 0.1);
  }
  async press(k: number) {
    if (this.how === 'tap') await this.page.getByTestId(`stn-dial-${k}`).tap();
    else await this.page.keyboard.press(this.mode === 'multi' ? String(k + 1) : 'Space');
    this.sim = runReducer(this.sim, { type: 'press', dial: k, now: this.t });
  }
  /** Play the round on screen to the plan, then wait out the marks. */
  async play(plan: Plan[], onSweep?: () => Promise<void>) {
    await this.ready();
    await onSweep?.();
    const dials = this.dials();
    const order = plan
      .map((p, k) => [p, k] as const)
      .filter((x): x is readonly [number, number] => x[0] !== null)
      .sort((a, b) => a[0] - b[0]);
    for (const [p, k] of order) {
      await this.wait(p - this.into);
      await this.needleAt(k);
      await this.press(k);
      const d = dials[k] as NeedleDial;
      const dial = this.page.getByTestId(`stn-dial-${k}`);
      await expect(dial).toHaveAttribute('data-state', stopTheNeedleOutcome(d, p));
      // The needle is drawn exactly where it was marked.
      await expect(this.page.getByTestId(`stn-needle-${k}`)).toHaveAttribute(
        'data-angle',
        stopTheNeedleAngle(d, p).toFixed(1),
      );
      await expect(this.page.getByTestId('mg-score')).toHaveText(String(runScore(this.sim)));
    }
    const end = Math.max(...dials.map((d, k) => plan[k] ?? this.limit(d)));
    await this.wait(end - this.into + TICK_MS);
    for (const [k, p] of plan.entries())
      if (p === null)
        await expect(this.page.getByTestId(`stn-dial-${k}`)).toHaveAttribute('data-state', 'miss');
    await expect(this.page.getByTestId('mg-score')).toHaveText(String(runScore(this.sim)));
    await this.wait(STOP_THE_NEEDLE_RESULT_MS - TICK_MS);
  }
  /** After the last round: past the page's next tick, which ends the run. */
  async end() {
    await this.wait(TICK_MS);
    expect(this.sim.phase).toBe('over');
  }
  /** The first arrival at the middle of dial `k`'s zone, in whole ms. */
  centre(k: number, shift = 0) {
    return Math.round(centreMs(this.dials()[k] as NeedleDial) + shift);
  }
  expectedScore() {
    const r = resultOf(this.sim);
    return r ? stopTheNeedleScore(r) : 0;
  }
}

const SEED = 2024;

test('one dial: stops in the middle, early, late, outside, a second pass and a miss', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'stop-the-needle', SEED, 'single');
  const run = new Run(page, 'single', SEED);
  await expect(page.getByTestId('stn-stage')).toHaveAttribute('data-phase', 'ready');
  // A press before the needle moves is ignored.
  await page.keyboard.press('Space');
  await expect(page.getByTestId('stn-dial-0')).toHaveAttribute('data-state', 'sweeping');

  for (let i = 0; i < 20; i++) {
    const d = run.dials()[0] as NeedleDial;
    const turn = (360 / d.speed) * 1000;
    const plan: Plan =
      i === 2
        ? run.centre(0, zoneMs(d) * 0.3)
        : i === 5
          ? run.centre(0, -zoneMs(d) * 0.4)
          : i === 7
            ? run.centre(0, -zoneMs(d))
            : i === 9
              ? null
              : i === 12
                ? run.centre(0, turn)
                : run.centre(0);
    await run.play([plan]);
  }
  await run.end();
  const r = resultOf(run.sim);
  expect(
    r?.rounds.map((x) =>
      stopTheNeedleOutcome(x.dials[0] as NeedleDial, x.dials[0]?.pressMs ?? null),
    ),
  ).toEqual(Array.from({ length: 20 }, (_, i) => (i === 7 ? 'outside' : i === 9 ? 'miss' : 'hit')));
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('mg-review-stats')).toContainText('In the zone90%');
  await expect(page.getByTestId('stn-review-dials').locator('li')).toHaveCount(20);
  await expect(page.getByTestId('stn-advice')).toContainText('never stopped');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'stop-the-needle',
    mode: 'single',
    result: r,
  });
  expect(backend.minigames.runs[0]?.score).toBe(run.expectedScore());
});

test('several dials: each stopped by its own key, one left to run out, a whole run', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const seed = 77;
  await begin(page, 'stop-the-needle', seed, 'multi');
  const run = new Run(page, 'multi', seed);
  for (let i = 0; i < 10; i++) {
    const n = run.dials().length;
    expect(n).toBe(i < 5 ? 2 : 3);
    const plan: Plan[] = Array.from({ length: n }, (_, k) => {
      if (i === 2 && k === 1) return null;
      if (i === 7 && k === 2) return run.centre(k, -zoneMs(run.dials()[k] as NeedleDial));
      return run.centre(k);
    });
    await run.play(plan);
  }
  await run.end();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('stn-speed')).toContainText('Three at once');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'stop-the-needle',
    mode: 'multi',
    result: resultOf(run.sim),
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the dials stop under a thumb, three at once included', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'stop-the-needle', SEED + 5, 'multi');
    const run = new Run(page, 'multi', SEED + 5, 'tap');
    // Three dials side by side fit the screen, each large enough to tap.
    const sizes = async () => {
      for (const k of [0, 1, 2]) {
        const box = await page.getByTestId(`stn-dial-${k}`).boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(90);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
      }
    };
    for (let i = 0; i < 6; i++)
      await run.play(
        run.dials().map((_, k) => run.centre(k)),
        i === 5 ? sizes : undefined,
      );
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
    expect(run.expectedScore()).toBe(100 * (5 * 2 + 3));
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
