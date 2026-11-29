/**
 * Visual review screenshots for number sequences: the setup, the multiple-choice test (a
 * sequence, the strip with answers, the Finish confirmation), the typed test with a mark, and
 * the results. Run with SCREENS=1 playwright test screens-minigame-sequences.
 */
import { expect, test } from '@playwright/test';
import { deckOf, type Question } from '../src/features/minigames/sequences/logic';
import { setup, shoot } from './helpers';
import { begin, gamePath } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;
const rightIndex = (q: Question) => q.optionTexts?.indexOf(q.answerText) ?? -1;

for (const width of WIDTHS) {
  test.describe(`number sequences at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('standard: setup, a sequence, the confirmation and the results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('sequences'));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-sequences-setup', { fullPage: true });

      await begin(page, 'sequences', SEED, 'standard');
      const deck = deckOf('standard', SEED);
      await shoot(page, 'mg-sequences-first');
      for (let i = 0; i < 10; i++) {
        const q = deck[i] as Question;
        await page.clock.runFor(4000);
        await page.keyboard.press(String((((i % 3 === 1 ? 1 : 0) + rightIndex(q)) % 5) + 1));
        await page.keyboard.press('ArrowRight');
      }
      // A sequence with its missing term inside, when the test has one early enough.
      const inside = deck.findIndex((q, i) => i > 10 && q.blank !== q.shown.length - 1);
      if (inside > 0) {
        await page
          .getByTestId('seq-strip')
          .getByRole('button', { name: `Sequence ${inside + 1}` })
          .click();
        await page.keyboard.press('3');
      }
      await shoot(page, 'mg-sequences-play', { fullPage: true });
      await page.getByTestId('seq-finish').click();
      await expect(page.getByTestId('seq-confirm')).toBeVisible();
      await shoot(page, 'mg-sequences-confirm');
      await page.getByTestId('seq-finish-confirm').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-sequences-results', { fullPage: true });
    });

    test('sprint: typing and the mark of the last answer', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await begin(page, 'sequences', SEED, 'sprint');
      const deck = deckOf('sprint', SEED);
      await page.clock.runFor(5000);
      await page.keyboard.type((deck[0] as Question).answerText);
      await page.keyboard.press('Enter');
      await page.keyboard.type(String((deck[1] as Question).answer.n + 2));
      await page.keyboard.press('Enter');
      await page.keyboard.type('1');
      await shoot(page, 'mg-sequences-sprint');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await shoot(page, 'mg-sequences-sprint-results', { fullPage: true });
    });
  });
}
