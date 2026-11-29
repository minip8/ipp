/**
 * Task switching, played in the browser: each trial's cue and stimulus are checked against the
 * game's own generator for the seed, its right answer is computed from the logic, and the keys
 * (or, on a phone, the buttons) answer it right, wrong or not at all. The expected score comes
 * from running the same presses through the game's reducer.
 */
import { expect, type Page, test } from '@playwright/test';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import {
  answerOf,
  cue,
  initRun,
  type RunState,
  runReducer,
  type Side,
  scoreOf,
  type Trial,
  trialsFor,
} from '../src/features/minigames/task-switch/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
const RT = 400;
const BLANK = 250;
const WINDOW = 3000;

type Plan = 'right' | 'wrong' | 'timeout';
const flip = (s: Side): Side => (s === 'left' ? 'right' : 'left');

/** The trial on screen is the deck's `index`-th. */
async function expectTrial(page: Page, mode: string, t: Trial) {
  if (t.stim.kind === 'digit') {
    await expect(page.getByTestId('ts-cue')).toHaveText(cue(mode, t.task));
    await expect(page.getByTestId('ts-digit')).toHaveText(String(t.stim.digit));
  } else {
    await expect(page.getByTestId(`ts-panel-${t.task}`)).toHaveAttribute('data-active', 'true');
    await expect(page.getByTestId(`ts-panel-${t.task === 0 ? 1 : 0}`)).not.toHaveAttribute(
      'data-active',
    );
    await expect(page.getByTestId('ts-sum')).toHaveText(`${t.stim.a} + ${t.stim.b}`);
  }
}

/**
 * Plays `plans` from the first trial, answering with `act`, and returns the reducer's state for
 * the same presses at the same times (the page's clock is the test's).
 */
async function play(
  page: Page,
  mode: string,
  plans: Plan[],
  act: (side: Side, i: number) => Promise<void>,
): Promise<RunState> {
  const deck = trialsFor(mode, SEED);
  let sim = runReducer(initRun(mode, SEED, 0), { type: 'tick', now: COUNTDOWN_MS });
  let at = COUNTDOWN_MS;
  for (const [i, plan] of plans.entries()) {
    const t = deck[i] as Trial;
    await expectTrial(page, mode, t);
    await expect(page.getByTestId('mg-status')).toHaveText(`Trial ${i + 1}`);
    if (plan === 'timeout') {
      await page.clock.runFor(WINDOW);
      at += WINDOW;
      sim = runReducer(sim, { type: 'tick', now: at });
      await expect(page.getByTestId('mg-mark')).toHaveText('Too slow');
    } else {
      await page.clock.runFor(RT);
      at += RT;
      const side = plan === 'right' ? answerOf(t) : flip(answerOf(t));
      await act(side, i);
      sim = runReducer(sim, { type: 'answer', side, now: at });
      await expect(page.getByTestId('mg-mark')).toHaveAttribute(
        'data-outcome',
        plan === 'right' ? 'right' : 'wrong',
      );
    }
    await expect(page.getByTestId('mg-score')).toHaveText(String(scoreOf(sim)));
    // The blank: the stimulus is gone and the buttons do nothing.
    await expect(page.getByTestId('ts-left')).toBeDisabled();
    await page.clock.runFor(BLANK);
    at += BLANK;
    sim = runReducer(sim, { type: 'tick', now: at });
  }
  return sim;
}

const keyFor = (side: Side, i: number) =>
  i % 2 === 0 ? (side === 'left' ? 'ArrowLeft' : 'ArrowRight') : side === 'left' ? 'f' : 'j';

for (const mode of ['classic', 'dual']) {
  test(`${mode}: a run answered from the keys, right, wrong and timed out`, async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'task-switch', SEED, mode);
    const plans: Plan[] = [
      'right',
      'right',
      'wrong',
      'right',
      'timeout',
      'right',
      'right',
      'wrong',
    ];
    const sim = await play(page, mode, plans, async (side, i) => {
      await page.keyboard.press(keyFor(side, i));
      if (i === 1) {
        // A second press, now in the blank, is ignored.
        await page.keyboard.press('ArrowLeft');
      }
    });
    expect(scoreOf(sim)).toBe(2);
    await page.getByTestId('mg-stop').click();
    await finished(page);
    await expect(resultScore(page)).toHaveText('2');
    await expect(page.getByTestId('mg-review-stats')).toContainText('Accuracy63%');
    await expect(page.getByTestId('ts-groups')).toBeVisible();
    await expect(page.getByTestId('ts-advice')).toContainText('few hundred milliseconds');
    await expect(page.getByTestId('mg-save')).toBeVisible();
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'task-switch', mode });
    expect(backend.minigames.runs[0]?.score).toBe(2);
    const recorded = backend.minigames.recorded[0]?.result as { trials: unknown[] };
    expect(recorded.trials).toEqual(sim.trials);
  });
}

test('the clock ends the run, and the trial it cuts is not recorded', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'task-switch', SEED, 'classic');
  let sim = await play(page, 'classic', ['right', 'right', 'right'], (side) =>
    page.keyboard.press(side === 'left' ? 'ArrowLeft' : 'ArrowRight'),
  );
  await page.clock.runFor(90_000);
  sim = runReducer(sim, { type: 'tick', now: COUNTDOWN_MS + 92_000 });
  expect(sim.phase).toBe('over');
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(scoreOf(sim)));
  await expect(page.getByTestId('ts-advice')).toContainText('ran out of time');
  await expect.poll(() => backend.minigames.recorded.length).toBe(1);
  const recorded = backend.minigames.recorded[0]?.result as { trials: unknown[] };
  expect(recorded.trials).toEqual(sim.trials);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the buttons answer, their words following the cue', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'task-switch', SEED, 'classic');
    const deck = trialsFor('classic', SEED);
    const sim = await play(
      page,
      'classic',
      ['right', 'wrong', 'right', 'right'],
      async (side, i) => {
        const t = deck[i] as Trial;
        const words = t.task === 0 ? ['Odd', 'Even'] : ['Low', 'High'];
        const button = page.getByTestId(`ts-${side}`);
        await expect(button).toHaveAccessibleName(words[side === 'left' ? 0 : 1] as string);
        const box = await button.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        await button.tap();
      },
    );
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(scoreOf(sim)));
    await expect.poll(() => backend.minigames.recorded.length).toBe(1);
  });
});
