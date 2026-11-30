/**
 * Quick estimates, played in the browser: each item's true value is computed here from the seed
 * with the game's own deck, and answers are typed around it in every form the field reads (plain,
 * grouped, e notation, a suffix key), some close and some far, with a refused answer, a skip and
 * an item left to run out of its minute.
 */
import { type QuickEstimatesItem, quickEstimatesPoints } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  deckFor,
  formatAnswer,
  KIND_LABEL,
  markOf,
  parseAnswer,
  type QuickItem,
  RULE_LABEL,
} from '../src/features/minigames/quick-estimates/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
const MARK_MS = 2000;
const ITEM_MS = 60_000;

type Plan = 'close' | 'rough' | 'far' | 'science' | 'skip' | 'timeout';
const PLAN: Plan[] = [
  'close',
  'rough',
  'science',
  'skip',
  'far',
  'timeout',
  'close',
  'science',
  'rough',
  'close',
  'far',
  'close',
  'rough',
  'science',
  'close',
  'rough',
  'close',
];

/** What is typed for an item: its truth, near it, far from it, or in e notation. */
function typedFor(q: QuickItem, plan: Plan): string {
  if (q.rule === 'exact') {
    if (plan === 'rough') return String(q.truth + 1);
    if (plan === 'far') return String(q.truth + 7);
    return String(q.truth);
  }
  if (plan === 'rough') return (q.truth * 1.25).toPrecision(5);
  if (plan === 'far') return (q.truth * 3).toPrecision(3);
  if (plan === 'science') return (q.truth * 1.02).toExponential(2);
  return q.truth.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

const readValue = (text: string) => {
  const p = parseAnswer(text);
  if (!p.ok) throw new Error(`"${text}" is not read as a number`);
  return p.value;
};

const entryFor = (q: QuickItem, answer: QuickEstimatesItem['answer']): QuickEstimatesItem => ({
  family: q.family,
  text: q.text,
  truth: q.truth,
  shortcut: q.shortcut,
  answer,
  ms: 0,
});

async function expectItem(page: Page, q: QuickItem, i: number, total: number) {
  await expect(page.getByTestId('mg-status')).toHaveText(`Item ${i + 1} of ${total}`);
  await expect(page.getByTestId('qe-question')).toHaveText(q.text);
  await expect(page.getByTestId('qe-tag')).toHaveText(
    `${RULE_LABEL[q.rule]}·${KIND_LABEL[q.kind]}`,
  );
}

test('17 items: answers typed in every form, scored as the contract scores them', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'quick-estimates', SEED, 'standard');
  const deck = deckFor('standard', SEED);
  expect(deck).toHaveLength(PLAN.length);
  const field = page.getByTestId('qe-answer');
  const mark = page.getByTestId('qe-mark').getByTestId('mg-mark');
  let expected = 0;
  for (const [i, q] of deck.entries()) {
    const plan = PLAN[i] as Plan;
    await expectItem(page, q, i, 17);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('');
    if (i === 0) {
      // Not a number: refused with a note, the text kept, nothing counted.
      await page.keyboard.type('3.2e');
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('qe-note')).toHaveText(
        'Type a number, like 3,200,000, 3.2e6 or 3.2M.',
      );
      await expect(field).toHaveValue('3.2e');
      await expect(page.getByTestId('mg-status')).toHaveText('Item 1 of 17');
      await field.fill('');
    }
    if (plan === 'skip') {
      await page.keyboard.press('Shift+Enter');
      await expect(mark).toHaveText(markOf(entryFor(q, { outcome: 'skipped' })).text);
    } else if (plan === 'timeout') {
      // Typed but not sent: running out scores 0 whatever is in the field.
      await page.keyboard.type(String(q.truth));
      await page.clock.runFor(ITEM_MS);
      await expect(mark).toHaveText(markOf(entryFor(q, { outcome: 'timeout' })).text);
    } else {
      const text = typedFor(q, plan);
      await page.keyboard.type(text);
      // The line under the field says what it read before anything is sent.
      await expect(page.getByTestId('qe-reading')).toHaveText(
        `Reads as ${formatAnswer(readValue(text))}`,
      );
      await page.keyboard.press('Enter');
      const answer = { outcome: 'answered' as const, value: readValue(text) };
      const m = markOf(entryFor(q, answer));
      await expect(mark).toHaveAttribute('data-outcome', m.outcome);
      await expect(mark).toHaveText(m.text);
      expected += quickEstimatesPoints(q.rule, q.truth, answer.value);
    }
    await expect(page.getByTestId('mg-score')).toHaveText(String(expected));
    // The field takes nothing while the mark shows.
    await expect(field).toHaveJSProperty('readOnly', true);
    await page.clock.runFor(MARK_MS);
  }
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(expected));
  const rows = page.getByTestId('qe-rows').getByRole('listitem');
  await expect(rows).toHaveCount(17);
  await expect(page.getByTestId('qe-rows').locator('[data-outcome="skipped"]')).toHaveCount(1);
  await expect(page.getByTestId('qe-rows').locator('[data-outcome="timeout"]')).toHaveCount(1);
  await expect(rows.first()).toContainText(deck[0]?.shortcut ?? '');
  await expect(page.getByTestId('mg-review-stats')).toContainText(`Points${expected} / 170`);
  await expect(page.getByTestId('qe-kinds')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'quick-estimates',
    mode: 'standard',
  });
  expect(backend.minigames.runs[0]?.score).toBe(expected);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('9 items: the suffix keys and the buttons, and Stop ends the run with what was answered', async ({
    page,
  }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'quick-estimates', SEED + 1, 'short');
    const deck = deckFor('short', SEED + 1);
    expect(deck).toHaveLength(9);
    const field = page.getByTestId('qe-answer');
    let expected = 0;
    for (let i = 0; i < 3; i++) {
      const q = deck[i] as QuickItem;
      await expectItem(page, q, i, 9);
      // A mantissa and the thousand key: 1.23k reads as 1,230.
      const mantissa =
        q.rule === 'exact'
          ? String(q.truth)
          : Number((q.truth / 1000).toPrecision(3)).toLocaleString('en-US', {
              useGrouping: false,
              maximumFractionDigits: 12,
            });
      const text = q.rule === 'exact' ? mantissa : `${mantissa}k`;
      await page.keyboard.type(mantissa);
      if (q.rule !== 'exact') await page.getByTestId('qe-suffix-k').tap();
      await expect(field).toHaveValue(text);
      await expect(page.getByTestId('qe-reading')).toHaveText(
        `Reads as ${formatAnswer(readValue(text))}`,
      );
      await page.getByTestId('qe-submit').tap();
      // The taps kept focus in the field (a phone's keyboard stays up).
      await expect(field).toBeFocused();
      expected += quickEstimatesPoints(q.rule, q.truth, readValue(text));
      await expect(page.getByTestId('mg-score')).toHaveText(String(expected));
      await page.clock.runFor(MARK_MS);
    }
    await page.getByTestId('qe-skip').tap();
    await page.clock.runFor(MARK_MS);
    await expectItem(page, deck[4] as QuickItem, 4, 9);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(expected));
    await expect(page.getByTestId('qe-rows').getByRole('listitem')).toHaveCount(4);
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'quick-estimates', mode: 'short' });
  });
});
