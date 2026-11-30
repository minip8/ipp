/**
 * Rotation, played in the browser. The page's clock is paused by `begin`, so the spec owns
 * time: it waits a known while on each pair, answers, waits out the blank, and replays the same
 * answers at the same times through the game's own reducer, which gives the pairs, the right
 * answers and the score to expect. Nothing is hard-coded.
 */
import { ROTATION_GAP_MS, rotationClockMs, rotationScore } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  initRun,
  isSame,
  pairKey,
  type RunState,
  resultOf,
  runReducer,
  runScore,
} from '../src/features/minigames/rotation/logic';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

/** How long each pair is looked at before the answer. */
const LOOK_MS = 700;
type How = 'arrows' | 'letters' | 'tap';

/** The run as the page plays it, and the same run in the reducer, kept in step. */
class Run {
  t = COUNTDOWN_MS;
  sim: RunState;
  constructor(
    private page: Page,
    private mode: string,
    seed: number,
  ) {
    // The page's run started when Start was pressed; `begin` returns 3 s later.
    this.sim = runReducer(initRun(mode, seed, 0), { type: 'tick', now: this.t });
  }
  async wait(ms: number) {
    await this.page.clock.runFor(ms);
    this.t += ms;
    this.sim = runReducer(this.sim, { type: 'tick', now: this.t });
  }
  /** The pair up is the one the seed gives. */
  async expectPair() {
    expect(this.sim.phase).toBe('pair');
    const pair = this.sim.pairs[this.sim.index];
    if (!pair) throw new Error('no pair');
    const stage = this.page.getByTestId('rot-stage');
    await expect(stage).toHaveAttribute('data-pair', String(this.sim.index));
    await expect(stage).toHaveAttribute('data-key', pairKey(pair));
    await expect(this.page.getByTestId('rot-right-svg')).toBeVisible();
    return pair;
  }
  async press(same: boolean, how: How) {
    const cubes = this.mode === 'cubes';
    if (how === 'tap') await this.page.getByTestId(same ? 'rot-yes' : 'rot-no').tap();
    else if (how === 'arrows') await this.page.keyboard.press(same ? 'ArrowLeft' : 'ArrowRight');
    else await this.page.keyboard.press(same ? (cubes ? 'y' : 's') : cubes ? 'n' : 'm');
    this.sim = runReducer(this.sim, { type: 'answer', same, now: this.t });
    await expect(this.page.getByTestId('mg-score')).toHaveText(String(runScore(this.sim)));
  }
  /** Answer the pair up, right or wrong, then wait out the blank to the next. */
  async answer(right: boolean, how: How = 'arrows') {
    const pair = await this.expectPair();
    await this.wait(LOOK_MS);
    await this.press(right === isSame(pair), how);
    await expect(this.page.getByTestId('mg-mark')).toHaveAttribute(
      'data-outcome',
      right ? 'right' : 'wrong',
    );
    // The blank: the panels are empty and an answer changes nothing.
    await expect(this.page.getByTestId('rot-stage')).toHaveAttribute('data-phase', 'blank');
    await expect(this.page.getByTestId('rot-right-svg')).toHaveCount(0);
    await this.press(true, how);
    await this.wait(ROTATION_GAP_MS + 50);
  }
  expectedScore() {
    const r = resultOf(this.sim);
    return r ? rotationScore(r.trials) : 0;
  }
}

const SEED = 3131;

test('quarter turns: arrows and letters, an answer too soon, then the clock runs out', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'rotation', SEED, 'quarter');
  const run = new Run(page, 'quarter', SEED);
  await expect(page.getByTestId('rot-yes')).toHaveText(/Same/);
  // An answer the moment the pair appears is a guess: ignored.
  await run.expectPair();
  await run.press(true, 'arrows');
  await expect(page.getByTestId('mg-mark')).toHaveCount(0);
  expect(run.sim.trials).toHaveLength(0);

  const plan = [true, true, false, true, false, true, true, true];
  for (const [i, right] of plan.entries()) await run.answer(right, i % 2 ? 'letters' : 'arrows');

  // The rest of the clock goes by on one pair, which is not recorded.
  await run.wait(rotationClockMs('quarter'));
  expect(run.sim.phase).toBe('over');
  expect(run.sim.trials).toHaveLength(plan.length);
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Same pairs');
  await expect(page.getByTestId('rot-turns').getByRole('row')).toHaveCount(3);
  await expect(page.getByTestId('rot-miss')).toHaveCount(2);
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'rotation',
    mode: 'quarter',
    result: resultOf(run.sim),
  });
  expect(backend.minigames.runs[0]?.score).toBe(run.expectedScore());
});

test('any angle: tilted figures, stopped part-way', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const seed = 77;
  await begin(page, 'rotation', seed, 'free');
  const run = new Run(page, 'free', seed);
  for (let i = 0; i < 10; i++) await run.answer(i % 3 !== 1, 'letters');
  await run.expectPair();
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('rot-turns').getByRole('row')).toHaveCount(7);
  await expect(page.getByTestId('rot-miss')).toHaveCount(3);
  await expect(page.getByTestId('rot-advice')).toContainText('mirror image');
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'rotation',
    mode: 'free',
    result: resultOf(run.sim),
  });
});

test('cube nets: yes and no by keys, the misses explained', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const seed = 9;
  await begin(page, 'rotation', seed, 'cubes');
  const run = new Run(page, 'cubes', seed);
  await expect(page.getByTestId('rot-yes')).toHaveText(/Yes/);
  for (let i = 0; i < 8; i++) await run.answer(i % 4 !== 2, i % 2 ? 'letters' : 'arrows');
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Possible cubes');
  await expect(page.getByTestId('rot-kinds').getByRole('row')).toHaveCount(4);
  await expect(page.getByTestId('rot-miss')).toHaveCount(2);
  await expect(page.getByTestId('rot-misses')).toContainText(/It can|It cannot/);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'rotation',
    mode: 'cubes',
    result: resultOf(run.sim),
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the buttons answer under a thumb and the pair fits the screen', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'rotation', SEED + 5, 'cubes');
    const run = new Run(page, 'cubes', SEED + 5);
    for (const right of [true, false, true, true]) {
      const left = await page.getByTestId('rot-left').boundingBox();
      const right2 = await page.getByTestId('rot-right').boundingBox();
      expect(left?.x).toBeGreaterThanOrEqual(16);
      expect((right2?.x ?? 0) + (right2?.width ?? 0)).toBeLessThanOrEqual(390 - 16);
      expect(left?.width).toBeGreaterThanOrEqual(150);
      await run.answer(right, 'tap');
    }
    const box = await page.getByTestId('rot-yes').boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
    expect(run.expectedScore()).toBe(2);
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
