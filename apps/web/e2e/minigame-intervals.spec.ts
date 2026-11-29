/**
 * Interval estimation, played in the browser: each question's true value is computed here from
 * the seed with the game's own deck, and intervals are typed around it, some holding it and some
 * not, with a skip, a refused answer and a question left to run out.
 */
import { intervalsPoints } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  deckFor,
  formatValue,
  type IntervalsQuestion,
} from '../src/features/minigames/intervals/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

type Plan = 'tight' | 'wide' | 'miss' | 'skip' | 'timeout';
const PLAN: Plan[] = [
  'tight',
  'wide',
  'miss',
  'skip',
  'timeout',
  'tight',
  'wide',
  'tight',
  'miss',
  'wide',
  'tight',
  'tight',
  'miss',
  'wide',
  'tight',
];

/** The bounds typed for a question, as text, around its truth or beside it. */
function bounds(q: IntervalsQuestion, plan: Plan): [string, string] {
  const places = q.decimals + 2;
  const [a, b] = plan === 'tight' ? [0.97, 1.03] : plan === 'wide' ? [0.6, 1.5] : [1.2, 1.4];
  return [(q.truth * a).toFixed(places), (q.truth * b).toFixed(places)];
}

const pointsFor = (q: IntervalsQuestion, plan: Plan) => {
  if (plan === 'skip' || plan === 'timeout') return 0;
  const [lo, hi] = bounds(q, plan);
  return intervalsPoints(q.truth, Number(lo), Number(hi));
};

async function expectQuestion(page: Page, q: IntervalsQuestion, i: number) {
  await expect(page.getByTestId('mg-status')).toContainText(`Question ${i + 1} of 15`);
  await expect(page.getByTestId('iv-question')).toHaveText(q.text);
  if (q.kind === 'dots')
    await expect(page.getByTestId('iv-dots').locator('circle')).toHaveCount(q.truth);
}

const truthText = (q: IntervalsQuestion) =>
  `True value ${formatValue(q.truth, q.unit, q.decimals)}`;

for (const mode of ['mixed', 'probability']) {
  test(`${mode}: fifteen intervals, some holding the truth, scored as the contract scores them`, async ({
    page,
  }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'intervals', SEED, mode);
    const deck = deckFor(mode, SEED);
    let expected = 0;
    for (const [i, q] of deck.entries()) {
      const plan = PLAN[i] as Plan;
      await expectQuestion(page, q, i);
      await expect(page.getByTestId('iv-lo')).toBeFocused();
      if (i === 0) {
        // Low above High is refused with a note, and nothing else happens.
        await page.keyboard.type('500');
        await page.keyboard.press('Tab');
        await page.keyboard.type('100');
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('iv-note')).toHaveText('Low must not be above High.');
        await expect(page.getByTestId('mg-status')).toContainText('Question 1 of 15');
        await page.getByTestId('iv-lo').fill('');
        await page.getByTestId('iv-hi').fill('');
        await page.getByTestId('iv-lo').focus();
      }
      const mark = page.getByTestId('iv-mark').getByTestId('mg-mark');
      if (plan === 'skip') {
        await page.getByTestId('iv-skip').click();
        await expect(mark).toHaveText(`${truthText(q)}. Skipped: 0 points`);
      } else if (plan === 'timeout') {
        // Typed but not sent: running out scores 0 whatever is in the fields.
        const [lo, hi] = bounds(q, 'wide');
        await page.keyboard.type(lo);
        await page.keyboard.press('Enter');
        await page.keyboard.type(hi);
        await page.clock.runFor(45_000);
        await expect(mark).toHaveText(`${truthText(q)}. Out of time: 0 points`);
      } else {
        const [lo, hi] = bounds(q, plan);
        // Enter in Low moves to High; Enter in High submits.
        await page.keyboard.type(lo);
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('iv-hi')).toBeFocused();
        await page.keyboard.type(hi);
        await page.keyboard.press('Enter');
        const points = pointsFor(q, plan);
        await expect(mark).toHaveAttribute('data-outcome', points > 0 ? 'right' : 'wrong');
        await expect(mark).toHaveText(
          points > 0
            ? `${truthText(q)}. Inside your interval: ${points} points`
            : `${truthText(q)}. Outside your interval: 0 points`,
        );
      }
      expected += pointsFor(q, plan);
      await expect(page.getByTestId('mg-score')).toHaveText(String(expected));
      await page.clock.runFor(1500);
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(expected));
    await expect(page.getByTestId('iv-rows').getByRole('listitem')).toHaveCount(15);
    await expect(page.getByTestId('iv-rows').locator('[data-outcome="miss"]')).toHaveCount(3);
    await expect(page.getByTestId('mg-review-stats')).toContainText('Held the truth10 of 13');
    await expect(page.getByTestId('iv-lesson')).toContainText('80 to 90% sure');
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'intervals', mode });
    expect(backend.minigames.runs[0]?.score).toBe(expected);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('taps the fields and the buttons, and Stop ends the run with what was answered', async ({
    page,
  }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'intervals', SEED + 1, 'mixed');
    const deck = deckFor('mixed', SEED + 1);
    let expected = 0;
    for (const [i, plan] of (['tight', 'miss', 'wide'] as const).entries()) {
      const q = deck[i] as IntervalsQuestion;
      await expectQuestion(page, q, i);
      const [lo, hi] = bounds(q, plan);
      await page.getByTestId('iv-lo').tap();
      await page.keyboard.type(lo);
      await page.getByTestId('iv-hi').tap();
      await page.keyboard.type(hi);
      await page.getByTestId('iv-submit').tap();
      // The tap on Submit kept focus in the fields (a phone's keyboard stays up).
      await expect(page.getByTestId('iv-hi')).toBeFocused();
      expected += pointsFor(q, plan);
      await expect(page.getByTestId('mg-score')).toHaveText(String(expected));
      await page.clock.runFor(1500);
    }
    await page.getByTestId('iv-skip').tap();
    await page.clock.runFor(1500);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(expected));
    await expect(page.getByTestId('iv-rows').getByRole('listitem')).toHaveCount(4);
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
