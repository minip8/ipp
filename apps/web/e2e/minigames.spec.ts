import { MINIGAME_SPECS, MINIGAMES } from '@ipp/contracts';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { sequenceAt } from '../src/features/minigames/digit-span/logic';
import { setup } from './helpers';
import {
  begin,
  COUNTDOWN_MS,
  finished,
  gamePath,
  MODES_KEY,
  pauseClock,
  resultScore,
  results,
} from './minigame-helpers';
import { digitSpanResult } from './mock-minigames';

test('the Games tab of Practice lists the drill and every game, each with its best', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/quant/practice');
  const tabs = page.getByRole('tablist', { name: 'Practice' });
  await expect(tabs.getByRole('tab')).toHaveText(['Quizzes', 'Games', /^History/]);
  await expect(page.getByTestId('mg-lobby')).toHaveCount(0);
  await tabs.getByRole('tab', { name: 'Games' }).click();
  await expect(page).toHaveURL(/\/quant\/practice\?view=games$/);
  for (const game of MINIGAMES)
    await expect(page.getByTestId(`mg-card-${game}`)).toContainText(MINIGAME_SPECS[game].title);
  const speed = page.getByRole('region', { name: 'Speed tests' });
  await expect(speed.getByRole('listitem').first()).toContainText('Mental math drill');
  const recent = page.getByTestId('mg-recent').getByRole('listitem');
  await expect(recent).toHaveCount(2);
  await expect(recent.first()).toContainText('Best 7 at Forward');
  await expect(recent.last()).toContainText('Mental math drill');
  await expect(page.getByTestId('mg-lobby').getByRole('listitem')).toHaveCount(
    MINIGAMES.length + 1 + 2,
  );
  await expect(page.getByTestId('mg-card-digit-span')).toContainText('Best 7 at Forward · 3 runs');
  await expect(page.getByTestId('mg-card-tower')).toContainText('Not played yet');
  await page.getByTestId('mg-card-digit-span').click();
  await expect(page).toHaveURL(/\/games\/digit-span$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Digit span' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Practice', exact: true }).first()).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('main').getByRole('link', { name: 'Games' }).click();
  await expect(page).toHaveURL(/\/quant\/practice\?view=games$/);
  await expect(page.getByRole('tab', { name: 'Games' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('mg-card-digit-span')).toBeVisible();
});

test('the games are Quant’s: Software has no such tab, and the old lobby address leads to it', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/software/practice?view=games');
  await expect(page.getByRole('tablist', { name: 'Practice' }).getByRole('tab')).toHaveText([
    'Quizzes',
    'Problems',
    /^History/,
  ]);
  await expect(page.getByRole('tab', { name: 'Quizzes' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('mg-lobby')).toHaveCount(0);
  await page.goto('/quant/practice/games');
  await expect(page).toHaveURL(/\/quant\/practice\?view=games$/);
  await expect(page.getByTestId('mg-card-digit-span')).toBeVisible();
  await page.getByRole('navigation', { name: 'Track' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/software\/practice$/);
});

test('a game page shows the mode, its rules, the best to beat and the history', async ({
  page,
}) => {
  await setup(page);
  await page.goto(gamePath('digit-span'));
  await expect(page.getByTestId('mg-best')).toHaveText('Your best at Forward: 7 digits');
  await expect(page.getByTestId('mg-rules').getByRole('listitem')).toHaveCount(4);
  await expect(page.getByTestId('mg-rules')).toContainText('in the same order');
  await expect(page.getByTestId('mg-bests')).toHaveText('Forward7Reverse5Sorted–');
  const rows = page.getByTestId('mg-runs').getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('5 of 7 sequences recalled');
  await expect(page.getByTestId('trend-mean')).toHaveText('6.5');
  await page.getByRole('radio', { name: 'All modes' }).click();
  await expect(rows).toHaveCount(3);

  await page.getByRole('radio', { name: /Reverse/ }).check();
  await expect(page.getByTestId('mg-best')).toHaveText('Your best at Reverse: 5 digits');
  await expect(page.getByTestId('mg-rules')).toContainText('in reverse order');
  await page.getByRole('radio', { name: /Sorted/ }).check();
  await expect(page.getByTestId('mg-best')).toHaveText('No best yet at Sorted.');
  expect(await page.evaluate((k) => localStorage.getItem(k), MODES_KEY)).toBe(
    JSON.stringify({ 'digit-span': 'sorted' }),
  );
  await page.reload();
  // The history has a "Sorted" of its own, once it has loaded.
  await expect(page.getByRole('radio', { name: /^Sorted Type/ })).toBeChecked();
});

test('a finished run is recorded with the score the server computes, and can set a best', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 11, 'reverse');
  for (const [i, length] of [3, 4, 5, 5].entries()) {
    const shown = sequenceAt(11, i, length);
    await page.clock.runFor(length * 1000);
    await page.keyboard.type(i < 2 ? [...shown].reverse().join('') : '00');
    await page.keyboard.press('Enter');
    await page.clock.runFor(1500);
  }
  await finished(page);
  await expect(resultScore(page)).toHaveText('4');
  await expect(page.getByTestId('mg-save')).toHaveText(
    'Saved to your history. Your best at Reverse is 5.',
  );
  await expect(page.getByTestId('mg-new-best')).toHaveCount(0);
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'digit-span', mode: 'reverse' });

  await page.getByRole('button', { name: 'Change mode' }).first().click();
  await expect(page.getByTestId('mg-runs').getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('radio', { name: /Reverse/ }).first()).toBeChecked();
});

test('a run that fails to save can be retried, and the results stand meanwhile', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => {
    b.minigames.clear();
    b.minigames.failNextRecord = 500;
  });
  await begin(page, 'digit-span', 3);
  const shown = sequenceAt(3, 0, 3);
  await page.clock.runFor(3000);
  await page.keyboard.type(shown);
  await page.keyboard.press('Enter');
  await page.clock.runFor(1500);
  await page.getByTestId('mg-stop').click();
  await page.getByTestId('mg-stop-confirm').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('3');
  await expect(page.getByTestId('mg-save')).toContainText('This run was not saved');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('mg-save')).toHaveText('Saved to your history.');
  await expect(page.getByTestId('mg-new-best')).toBeVisible();
  expect(backend.minigames.runs).toHaveLength(1);
});

test('stopping before anything is answered goes back to the setup and records nothing', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 3);
  await page.getByTestId('mg-stop').click();
  await page.clock.resume();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  expect(backend.minigames.recorded).toEqual([]);
});

test('a run can be deleted, handing its best on, and the history cleared', async ({ page }) => {
  const backend = await setup(page);
  await page.goto(gamePath('digit-span'));
  const rows = page.getByTestId('mg-runs').getByRole('listitem');
  await page.getByRole('radio', { name: 'All modes' }).click();
  await expect(rows).toHaveCount(3);
  await rows
    .first()
    .getByRole('button', { name: /Delete run/ })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('It is your best at Forward');
  await dialog.getByRole('button', { name: 'Delete run' }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByTestId('mg-bests')).toHaveText('Forward6Reverse5Sorted–');
  await expect(page.getByTestId('mg-best')).toHaveText('Your best at Forward: 6 digits');

  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear history' }).click();
  await expect(page.getByText('No runs yet')).toBeVisible();
  expect(backend.minigames.runs).toEqual([]);
});

test('an unknown game points back to the Games tab', async ({ page }) => {
  await setup(page);
  await page.goto('/quant/practice/games/chess');
  await expect(page.getByRole('heading', { name: 'No such game' })).toBeVisible();
  await page.getByRole('link', { name: 'See them all' }).click();
  await expect(page).toHaveURL(/\/quant\/practice\?view=games$/);
});

test('the history of one game is not another game’s', async ({ page }) => {
  await setup(page, (b) => {
    b.minigames.add('digit-span', 'sorted', digitSpanResult(8, 'sorted'));
  });
  await page.goto(gamePath('digit-span'));
  await expect(page.getByTestId('mg-bests')).toHaveText('Forward7Reverse5Sorted8');
  await page.goto('/quant/practice?view=games');
  await expect(page.getByTestId('mg-card-digit-span')).toContainText('Best 8 at Sorted · 4 runs');
});

async function tabTo(page: Page, target: Locator) {
  const focused = () => target.evaluate((el) => el === document.activeElement);
  for (let i = 0; i < 60 && !(await focused()); i++) await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
}

test('the key that ends a game cannot start the next, pressed again or still held', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 11, 'reverse');
  for (const length of [3, 3]) {
    await page.keyboard.up('Enter');
    await page.clock.runFor(length * 1000);
    await page.keyboard.type('00');
    await page.keyboard.down('Enter');
    await page.clock.runFor(1500);
  }
  await expect(results(page)).toBeVisible();
  await expect(results(page).getByRole('heading').first()).toBeFocused();
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(results(page)).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(backend.minigames.recorded).toHaveLength(1);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Play again' }).first()).toBeFocused();
});

test('the answer sent as the drill’s time runs out does not start another drill', async ({
  page,
}) => {
  await page.clock.install();
  await setup(page);
  await page.goto('/quant/practice/drill?seed=8');
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeEnabled();
  await pauseClock(page);
  await start.click();
  await page.clock.runFor(COUNTDOWN_MS + 500);
  await page.getByTestId('drill-answer').fill('1');
  await page.keyboard.press('Enter');
  await page.keyboard.type('1');
  await page.clock.runFor(10 * 60_000);
  const over = page.getByTestId('drill-results');
  await expect(over).toBeVisible();
  await expect(over.getByRole('heading').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(over).toBeVisible();
});

test('Enter presses the button reached with Tab, and the game’s own key works after a click', async ({
  page,
}) => {
  await page.clock.install();
  await setup(page);
  await begin(page, 'order-book', 5);
  const mark = page.getByTestId('ob-mark');
  await tabTo(page, page.getByTestId('ob-buy-0'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('ob-qty-0')).toHaveText('+1');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('ob-qty-0')).toHaveText('+2');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(page.getByTestId('ob-qty-0')).toHaveText('+3');
  await page.keyboard.press('Enter');
  await page.clock.runFor(100);
  await expect(page.getByTestId('ob-buy-0')).toBeFocused();
  await expect(mark).toBeEmpty();

  await page.getByRole('heading', { level: 1 }).evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page.getByTestId('ob-back-0').click();
  await expect(page.getByTestId('ob-qty-0')).toHaveText('+2');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('ob-qty-0')).toHaveText('+2');
  await expect(mark).not.toBeEmpty();
});

test('Stop works from the keyboard where Enter and Space are the answer', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  for (const key of ['Enter', 'Space', 'Escape']) {
    await begin(page, 'go-or-hold', 4);
    await page.keyboard.press('Space');
    await page.clock.runFor(4000);
    if (key !== 'Escape') await tabTo(page, page.getByTestId('mg-stop'));
    await page.keyboard.press(key);
    await finished(page);
  }
});

test('a focused Go still answers as Space goes down, and once', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await begin(page, 'go-or-hold', 4);
  await tabTo(page, page.getByTestId('goh-go'));
  const stage = page.getByTestId('goh-stage');
  while ((await stage.getAttribute('data-item')) === null) await page.clock.runFor(50);
  await page.clock.runFor(200);
  await page.keyboard.down('Space');
  await expect(page.getByTestId('goh-mark')).toContainText(/ ms/);
  const mark = await page.getByTestId('goh-mark').textContent();
  await page.keyboard.up('Space');
  await expect(page.getByTestId('goh-mark')).toHaveText(mark ?? '');
});

test('Escape closes what is open before it stops the run', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await begin(page, 'sliding-blocks', 5);
  const board = page.getByTestId('sb-board');
  await page.getByRole('button', { name: /account/i }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.clock.runFor(500);
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(board).toBeVisible();
  await page.keyboard.press('b');
  await expect(board).toHaveAttribute('data-selected', 'B');
  await page.keyboard.press('Escape');
  await expect(board).toHaveAttribute('data-selected', '');
  await page.keyboard.press('Escape');
  await expect(board).toBeHidden();
});

test('Escape in the long sequences test asks before it ends the run', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await begin(page, 'sequences', 5, 'standard');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('seq-confirm')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('seq-confirm')).toBeHidden();
  await expect(page.getByTestId('mg-play')).toBeVisible();
});
