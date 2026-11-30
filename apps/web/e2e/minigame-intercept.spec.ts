/**
 * Intercept, played in the browser. The page's clock is paused by `begin`, so the spec owns
 * time: it runs the clock to each ball's start, to the ideal moment to fire (from the ball's own
 * times in the game's logic) give or take a chosen error, and on to the meeting, and replays the
 * same presses at the same times through the game's reducer, which gives the errors, the credit
 * and the score to expect. Nothing is hard-coded.
 */
import {
  INTERCEPT_FEEDBACK_MS,
  interceptCredit,
  interceptErrorMs,
  interceptScore,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  BALL_R,
  ballAt,
  coverSpan,
  currentBall,
  idealMs,
  initRun,
  type RunState,
  resolveMs,
  resultOf,
  runReducer,
  runScore,
} from '../src/features/minigames/intercept/logic';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

/** A little more than one animation frame. */
const FRAME = 20;

/** The run as the page plays it, and the same run in the reducer, kept in step. */
class Run {
  t = COUNTDOWN_MS;
  sim: RunState;
  constructor(
    private page: Page,
    mode: string,
    seed: number,
    private how: 'key' | 'tap' = 'key',
  ) {
    // The page's run started when Start was pressed; `begin` returns 3 s later.
    this.sim = runReducer(initRun(mode, seed, 0), { type: 'tick', now: this.t });
  }
  get stage() {
    return this.page.getByTestId('intercept-stage');
  }
  ball() {
    const b = currentBall(this.sim);
    if (!b) throw new Error('no ball');
    return b;
  }
  /**
   * Run the clock to `at`. The page notices a change at its next animation frame or tick, so a
   * check of what it shows waits a frame past the change: `until(at + FRAME)`.
   */
  async until(at: number) {
    if (at <= this.t) return;
    await this.page.clock.runFor(at - this.t);
    this.t = at;
    this.sim = runReducer(this.sim, { type: 'tick', now: this.t });
  }
  async fire() {
    if (this.how === 'tap') await this.page.getByTestId('intercept-fire').tap();
    else await this.page.keyboard.press('Space');
    this.sim = runReducer(this.sim, { type: 'fire', now: this.t });
  }
  /**
   * Play the next ball: fire `offset` ms after its ideal moment (null: never) and wait for the
   * meeting, then check what the page shows of it.
   */
  async play(offset: number | null) {
    const index = this.sim.index;
    await expect(this.stage).toHaveAttribute('data-phase', 'ready');
    await expect(this.stage).toHaveAttribute('data-ball', String(index));
    const b = this.ball();
    await this.until(this.sim.motionAt + FRAME);
    await expect(this.stage).toHaveAttribute('data-phase', 'moving');
    if (offset !== null) {
      await this.until(this.sim.motionAt + Math.max(0, idealMs(b) + offset));
      await this.fire();
      await expect(this.stage).toHaveAttribute('data-fired', 'true');
    }
    await this.until(this.sim.motionAt + resolveMs(b, this.sim.fireMs) + FRAME);
    const trial = this.sim.trials[index];
    if (!trial) throw new Error('the ball was not settled');
    const error = interceptErrorMs(trial);
    expect(error).toBe(offset === null ? null : Math.max(-idealMs(b), offset));
    await expect(this.stage).toHaveAttribute('data-phase', 'result');
    await expect(this.stage).toHaveAttribute('data-error', String(error ?? 'none'));
    await expect(this.page.getByTestId('mg-mark')).toContainText(
      `${interceptCredit(error)} points`,
    );
    await expect(this.page.getByTestId('mg-score')).toHaveText(String(runScore(this.sim)));
    // On to the next ball's wait.
    await this.until(this.sim.phaseAt + INTERCEPT_FEEDBACK_MS + FRAME);
  }
  expectedScore() {
    const r = resultOf(this.sim);
    return r ? interceptScore(r.trials) : 0;
  }
}

/** The ball's centre as drawn. */
async function drawnBallX(page: Page) {
  return Number(await page.getByTestId('intercept-ball').getAttribute('cx'));
}

const SEED = 4242;

test('in sight: hits, near misses either way, a ball let go, and what is drawn is what is scored', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'intercept', SEED, 'open');
  const run = new Run(page, 'open', SEED);
  await expect(run.stage).toHaveAttribute('data-phase', 'ready');
  await expect(page.getByTestId('intercept-cover')).toHaveCount(0);

  // A press while the ball waits is ignored, and the practice shot flies.
  await run.until(run.t + 400);
  await expect(page.getByTestId('intercept-preview')).toBeVisible();
  await run.fire();
  await expect(run.stage).toHaveAttribute('data-fired', 'false');

  // Half a second into the first ball's run, the ball is drawn where the logic puts it (to
  // within one animation frame of travel).
  const b = run.ball();
  await run.until(run.sim.motionAt + 500);
  expect(Math.abs((await drawnBallX(page)) - ballAt(b, 500).x)).toBeLessThan(3);
  // Fired at the ideal moment: a direct hit.
  await run.until(run.sim.motionAt + idealMs(b));
  await run.fire();
  await run.until(run.t + FRAME);
  await expect(page.getByTestId('intercept-shot')).toBeVisible();
  // A second press changes nothing.
  await run.until(run.t + 50);
  await run.fire();
  expect(run.sim.fireMs).toBe(idealMs(b));
  await run.until(run.sim.motionAt + resolveMs(b, run.sim.fireMs) + FRAME);
  await expect(run.stage).toHaveAttribute('data-error', '0');
  await expect(page.getByTestId('mg-mark')).toHaveAttribute('data-outcome', 'right');
  await expect(page.getByTestId('mg-mark')).toContainText('Direct hit');
  await expect(page.getByTestId('mg-score')).toHaveText('100');
  // The meeting stands still: the ball is at the crossing.
  expect(Math.abs((await drawnBallX(page)) - b.cx)).toBeLessThan(0.01);
  await run.until(run.sim.phaseAt + INTERCEPT_FEEDBACK_MS + FRAME);

  for (const offset of [-60, 140, null, 15, -400]) await run.play(offset);
  expect(run.sim.trials.map((t) => interceptErrorMs(t))).toEqual([0, -60, 140, null, 15, -400]);
  await expect(page.getByTestId('mg-status')).toHaveText('Ball 7 of 18');

  // The rest go by without a shot.
  await run.until(run.t + 120_000);
  expect(run.sim.phase).toBe('over');
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('intercept-trials')).toContainText('140 ms late');
  await expect(page.getByTestId('intercept-advice')).toContainText('without a shot');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'intercept',
    mode: 'open',
    result: resultOf(run.sim),
  });
  expect(backend.minigames.runs[0]?.score).toBe(run.expectedScore());
});

test('behind cover: the ball is hidden before the crossing and shown at the meeting', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const seed = 99;
  await begin(page, 'intercept', seed, 'covered');
  const run = new Run(page, 'covered', seed);
  await expect(page.getByTestId('intercept-cover')).toBeVisible();
  // Once out of sight the ball is drawn under the cover, and the shot is fired blind.
  const b = run.ball();
  const span = coverSpan(b);
  if (!span) throw new Error('no cover');
  await run.until(run.sim.motionAt + b.ballMs - b.hiddenMs + 100);
  const x = await drawnBallX(page);
  expect(x - BALL_R).toBeGreaterThan(span[0]);
  expect(x + BALL_R).toBeLessThan(span[1]);
  await expect(page.getByTestId('intercept-revealed')).toHaveCount(0);
  // Fired 150 ms early: at the meeting the ball is still behind the cover, and shown there.
  await run.until(run.sim.motionAt + idealMs(b) - 150);
  await run.fire();
  await run.until(run.sim.motionAt + resolveMs(b, run.sim.fireMs) + FRAME);
  await expect(run.stage).toHaveAttribute('data-error', '-150');
  await expect(page.getByTestId('intercept-revealed')).toBeVisible();
  await expect(page.getByTestId('mg-mark')).toContainText('150 ms early');
  await run.until(run.sim.phaseAt + INTERCEPT_FEEDBACK_MS + FRAME);
  for (const offset of [0, 80, -30, 25, 0]) await run.play(offset);
  await expect(page.getByTestId('mg-status')).toHaveText('Ball 7 of 18');
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('intercept-breakdown')).toContainText('Long cover');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'intercept',
    mode: 'covered',
    result: resultOf(run.sim),
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the field fits and the button fires under a thumb', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'intercept', SEED + 1, 'open');
    const run = new Run(page, 'open', SEED + 1, 'tap');
    const field = await run.stage.boundingBox();
    expect(field?.width).toBeLessThanOrEqual(390 - 24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    const button = await page.getByTestId('intercept-fire').boundingBox();
    expect(button?.height).toBeGreaterThanOrEqual(44);
    for (const offset of [0, -100, 40]) await run.play(offset);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
