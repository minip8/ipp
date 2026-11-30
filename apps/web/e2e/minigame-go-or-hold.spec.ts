/**
 * Go or hold, played in the browser. The page's clock is paused by `begin`, so the spec owns
 * time: it waits out each blank (its length is the seed's), checks the shape and the cue are the
 * ones the game's own logic deals, presses or holds at a known moment, and replays the same
 * presses at the same times through the game's reducer, which gives the marks and the score to
 * expect. Nothing is hard-coded.
 */
import { goOrHoldTiming } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  type Item,
  initRun,
  isTarget,
  type RunState,
  resultOf,
  runReducer,
  runScore,
} from '../src/features/minigames/go-or-hold/logic';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

/** How long after a shape appears the spec presses. */
const RT = 380;

/** The run as the page plays it, and the same run in the reducer, kept in step. */
class Run {
  t = COUNTDOWN_MS;
  sim: RunState;
  readonly windowMs: number;
  constructor(
    private page: Page,
    mode: string,
    seed: number,
    private how: 'space' | 'enter' | 'tap' = 'space',
  ) {
    // The page's run started when Start was pressed; `begin` returns 3 s later.
    this.sim = runReducer(initRun(mode, seed, 0), { type: 'tick', now: this.t });
    this.windowMs = goOrHoldTiming(mode).windowMs;
  }
  async wait(ms: number) {
    await this.page.clock.runFor(ms);
    this.t += ms;
    this.sim = runReducer(this.sim, { type: 'tick', now: this.t });
  }
  /** Wait out the blank and check the shape and the cue are the ones the seed gives. */
  async nextShape(): Promise<Item> {
    const item = this.sim.items[this.sim.index];
    if (!item) throw new Error('no shape');
    await this.wait(item.gapMs);
    expect(this.sim.phase).toBe('shape');
    const stage = this.page.getByTestId('goh-stage');
    await expect(stage).toHaveAttribute('data-item', String(this.sim.index));
    const cue = this.page.getByTestId('goh-cue');
    await expect(cue).toHaveAttribute('data-rule', String(item.rule));
    if (item.ruleChange) await expect(cue).toHaveAttribute('data-new', 'true');
    else await expect(cue).not.toHaveAttribute('data-new');
    return item;
  }
  async press() {
    if (this.how === 'tap') await this.page.getByTestId('goh-go').tap();
    else await this.page.keyboard.press(this.how === 'enter' ? 'Enter' : 'Space');
    this.sim = runReducer(this.sim, { type: 'press', now: this.t });
    await this.expectScore();
  }
  async expectScore() {
    await expect(this.page.getByTestId('mg-score')).toHaveText(String(runScore(this.sim)));
  }
  /** Answer the next shape right (press for a target, hold otherwise) or wrong. */
  async respond(right: boolean) {
    const item = await this.nextShape();
    if (isTarget(item) === right) {
      await this.wait(RT);
      await this.press();
    } else {
      await this.wait(this.windowMs);
      await this.expectScore();
    }
    expect(this.sim.trials).toHaveLength(this.sim.index);
    await expect(this.page.getByTestId('mg-mark')).toHaveAttribute(
      'data-outcome',
      right ? 'right' : 'wrong',
    );
  }
  /** The rest of the run, left alone. */
  async waitOut() {
    const rest = this.sim.items
      .slice(this.sim.index)
      .reduce((s, x) => s + x.gapMs + this.windowMs, 0);
    await this.wait(rest + 500);
    expect(this.sim.phase).toBe('over');
  }
}

const SEED = 2024;

test('standard: hits, holds, a false alarm, a miss, ignored presses, then to the end', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'go-or-hold', SEED, 'standard');
  const run = new Run(page, 'standard', SEED);
  await expect(page.getByTestId('goh-stage')).toHaveAttribute('data-phase', 'gap');
  // A press in the blank is ignored.
  await run.press();
  await expect(page.getByTestId('mg-mark')).toHaveCount(0);

  // Through the first rule change, with one false alarm and one miss on the way.
  const firstChange = run.sim.items.findIndex((x) => x.ruleChange);
  const wrongs = new Set([
    run.sim.items.findIndex((x) => !isTarget(x)),
    run.sim.items.findIndex(isTarget),
  ]);
  for (let i = 0; i < firstChange + 4; i++) await run.respond(!wrongs.has(i));
  expect(run.sim.trials.length).toBe(firstChange + 4);
  // Straight after a press the blank is up again, and another press changes nothing.
  await expect(page.getByTestId('goh-stage')).toHaveAttribute('data-phase', 'gap');
  await run.press();

  await run.waitOut();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(runScore(run.sim)));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Hit rate');
  await expect(page.getByTestId('goh-holds')).toContainText('after a change');
  await expect(page.getByTestId('goh-mistakes')).toContainText('it was one to hold');
  await expect(page.getByTestId('goh-advice')).toContainText('targets go by');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'go-or-hold',
    mode: 'standard',
    result: resultOf(run.sim),
  });
  expect(backend.minigames.runs[0]?.score).toBe(runScore(run.sim));
});

test('fast: every shape right from Enter, stopped part-way', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const seed = 77;
  await begin(page, 'go-or-hold', seed, 'fast');
  const run = new Run(page, 'fast', seed, 'enter');
  for (let i = 0; i < 14; i++) await run.respond(true);
  expect(runScore(run.sim)).toBeGreaterThan(0);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(runScore(run.sim)));
  await expect(page.getByText('None: every target pressed')).toBeVisible();
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'go-or-hold',
    mode: 'fast',
    result: resultOf(run.sim),
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the Go button answers under a thumb', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'go-or-hold', SEED + 5, 'standard');
    const run = new Run(page, 'standard', SEED + 5, 'tap');
    for (const right of [true, true, false, true, true, true]) await run.respond(right);
    const box = await page.getByTestId('goh-go').boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(runScore(run.sim)));
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
