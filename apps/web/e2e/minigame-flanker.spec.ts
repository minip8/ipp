/**
 * Arrows (the flanker task), played in the browser. The page's clock is paused by `begin`, so
 * the spec owns time: it waits out each fixation with `runFor`, presses at a known moment, and
 * replays the same presses at the same times through the game's own reducer, which gives the
 * rows, the right answers and the score to expect. Nothing is hard-coded.
 */
import { type FlankerDir, flankerScore } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  initRun,
  type RunState,
  resultOf,
  rowAnswer,
  runReducer,
  runScore,
} from '../src/features/minigames/flanker/logic';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const flip = (d: FlankerDir): FlankerDir => (d === 1 ? -1 : 1);
/** Longer than the longest fixation plus a tick: the next row is up after this. */
const SHOW_WAIT_MS = 800;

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
  async wait(ms: number) {
    await this.page.clock.runFor(ms);
    this.t += ms;
    this.sim = runReducer(this.sim, { type: 'tick', now: this.t });
  }
  /** Wait for the next row and check it is the one the seed gives. */
  async nextRow() {
    await this.wait(SHOW_WAIT_MS);
    expect(this.sim.phase).toBe('row');
    const row = this.sim.rows[this.sim.index];
    if (!row) throw new Error('no row');
    const stage = this.page.getByTestId('flanker-stage');
    await expect(stage).toHaveAttribute('data-row', String(this.sim.index));
    await expect(stage).toHaveAttribute('data-style', String(row.style));
    return row;
  }
  async press(dir: FlankerDir) {
    if (this.how === 'tap')
      await this.page.getByTestId(dir === 1 ? 'flanker-right' : 'flanker-left').tap();
    else await this.page.keyboard.press(dir === 1 ? 'ArrowRight' : 'ArrowLeft');
    this.sim = runReducer(this.sim, { type: 'press', dir, now: this.t });
    await expect(this.page.getByTestId('mg-score')).toHaveText(String(runScore(this.sim)));
  }
  /** Answer the next row, right or wrong. */
  async answer(right: boolean) {
    const row = await this.nextRow();
    const dir = right ? rowAnswer(row) : flip(rowAnswer(row));
    await this.press(dir);
    await expect(this.page.getByTestId('mg-mark')).toHaveAttribute(
      'data-outcome',
      right ? 'right' : 'wrong',
    );
  }
  expectedScore() {
    const r = resultOf(this.sim);
    return r ? flankerScore(r.trials) : 0;
  }
}

const SEED = 2024;

test('centre arrow: right and wrong answers, a timeout, an early press, then the clock', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'flanker', SEED, 'classic');
  const run = new Run(page, 'classic', SEED);
  await expect(page.getByTestId('flanker-stage')).toHaveAttribute('data-phase', 'fixation');
  // A press during the fixation is ignored.
  await run.press(1);
  await expect(page.getByTestId('mg-mark')).toHaveCount(0);

  for (const right of [true, true, false, true]) await run.answer(right);
  // Straight after an answer the dot is up again, and a press changes nothing.
  await expect(page.getByTestId('flanker-stage')).toHaveAttribute('data-phase', 'fixation');
  await run.press(-1);
  expect(run.sim.trials).toHaveLength(4);

  // A row left alone times out after two seconds.
  await run.nextRow();
  await run.wait(2000);
  expect(run.sim.trials.at(-1)?.outcome).toBe('timeout');
  await expect(page.getByTestId('mg-mark')).toHaveAttribute('data-outcome', 'skipped');
  await expect(page.getByTestId('mg-score')).toHaveText(String(runScore(run.sim)));

  for (const right of [true, false, true]) await run.answer(right);

  // The rest of the minute goes by unanswered: every row times out but the last.
  await run.wait(62_000);
  expect(run.sim.phase).toBe('over');
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Accuracy');
  await expect(page.getByTestId('flanker-advice')).toContainText('timed out');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'flanker',
    mode: 'classic',
    result: resultOf(run.sim),
  });
  expect(backend.minigames.runs[0]?.score).toBe(run.expectedScore());
});

test('changing rule: solid and outlined rows, stopped part-way', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const seed = 77;
  await begin(page, 'flanker', seed, 'rule');
  const run = new Run(page, 'rule', seed);
  const styles = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const row = await run.nextRow();
    styles.add(row.style);
    // One wrong answer on an incongruent row of each style.
    const wrong =
      !row.congruent && !run.sim.trials.some((t) => !t.congruent && t.style === row.style);
    const dir = wrong ? flip(rowAnswer(row)) : rowAnswer(row);
    await run.press(dir);
  }
  expect(styles.size).toBe(2);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
  await expect(page.getByTestId('flanker-breakdown')).toContainText('Outlined (outer)');
  await expect(page.getByTestId('mg-save').getByText('Saved')).toBeVisible();
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'flanker',
    mode: 'rule',
    result: resultOf(run.sim),
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the buttons answer under a thumb', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'flanker', SEED + 5, 'rule');
    const run = new Run(page, 'rule', SEED + 5, 'tap');
    for (const right of [true, false, true, true]) await run.answer(right);
    const box = await page.getByTestId('flanker-left').boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(run.expectedScore()));
    expect(run.expectedScore()).toBe(2);
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
