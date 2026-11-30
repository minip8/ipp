/**
 * The assessment games' shell: the Games tab of Practice, a game's setup, history and bests, recording a run and
 * deleting runs. Digit span stands for every game here; each game's own play is in its spec
 * (minigame-<game>.spec.ts).
 */
import { MINIGAME_SPECS, MINIGAMES } from '@ipp/contracts';
import { expect, test } from '@playwright/test';
import { sequenceAt } from '../src/features/minigames/digit-span/logic';
import { setup } from './helpers';
import { begin, finished, gamePath, MODES_KEY, resultScore } from './minigame-helpers';
import { digitSpanResult } from './mock-minigames';

test('the Games tab of Practice lists the drill and every game, each with its best', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/quant/practice');
  const tabs = page.getByRole('tablist', { name: 'Practice' });
  await expect(tabs.getByRole('tab')).toHaveText(['Quizzes', 'Games', /^History/]);
  // Nothing of the games among the quizzes: they are the tab's.
  await expect(page.getByTestId('mg-lobby')).toHaveCount(0);
  await tabs.getByRole('tab', { name: 'Games' }).click();
  await expect(page).toHaveURL(/\/quant\/practice\?view=games$/);
  await expect(page.getByTestId('mg-played')).toHaveText(
    `You have played 1 of ${MINIGAMES.length}.`,
  );
  for (const game of MINIGAMES)
    await expect(page.getByTestId(`mg-card-${game}`)).toContainText(MINIGAME_SPECS[game].title);
  // Every game is under one of the groups, the drill first among the speed tests.
  const speed = page.getByRole('region', { name: 'Speed tests' });
  await expect(speed.getByRole('listitem').first()).toContainText('Mental math drill');
  await expect(page.getByTestId('mg-lobby').getByRole('listitem')).toHaveCount(
    MINIGAMES.length + 1,
  );
  await expect(page.getByTestId('mg-card-digit-span')).toContainText('Best 7 at Forward · 3 runs');
  await expect(page.getByTestId('mg-card-tower')).toContainText('Not played yet');
  await page.getByTestId('mg-card-digit-span').click();
  await expect(page).toHaveURL(/\/games\/digit-span$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Digit span' })).toBeVisible();
  // The header keeps Practice lit on the games' pages.
  await expect(page.getByRole('link', { name: 'Practice', exact: true }).first()).toHaveAttribute(
    'aria-current',
    'page',
  );
  // And the way back is to the tab, which Back also returns to.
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
  // The switch leaves the games behind: Software's Practice opens on its quizzes.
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
  await expect(page.getByTestId('mg-bests')).toHaveText('Forward7Reverse5Sorted—');
  await expect(page.getByTestId('mg-runs').getByRole('listitem')).toHaveCount(3);
  await expect(page.getByTestId('mg-runs').getByRole('listitem').first()).toContainText(
    '5 of 7 sequences recalled',
  );

  // Choosing a mode changes the rules and the best, and is remembered.
  await page.getByRole('radio', { name: /Reverse/ }).check();
  await expect(page.getByTestId('mg-best')).toHaveText('Your best at Reverse: 5 digits');
  await expect(page.getByTestId('mg-rules')).toContainText('in reverse order');
  await page.getByRole('radio', { name: /Sorted/ }).check();
  await expect(page.getByTestId('mg-best')).toHaveText('No best yet at Sorted.');
  expect(await page.evaluate((k) => localStorage.getItem(k), MODES_KEY)).toBe(
    JSON.stringify({ 'digit-span': 'sorted' }),
  );
  await page.reload();
  await expect(page.getByRole('radio', { name: /Sorted/ })).toBeChecked();
});

test('a finished run is recorded with the score the server computes, and can set a best', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 11, 'reverse');
  // Recall 3 and 4, then miss 5 twice: a span of 4, under the best of 5.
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

  // Change mode goes back to the setup with the run in the history.
  await page.getByRole('button', { name: 'Change mode' }).click();
  await expect(page.getByTestId('mg-runs').getByRole('listitem')).toHaveCount(4);
  await expect(page.getByRole('radio', { name: /Reverse/ })).toBeChecked();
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
  await finished(page);
  await expect(resultScore(page)).toHaveText('3');
  await expect(page.getByTestId('mg-save')).toContainText('This run was not saved');
  await page.getByRole('button', { name: 'Retry' }).click();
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
  await expect(rows).toHaveCount(3);
  await rows
    .first()
    .getByRole('button', { name: /Delete run/ })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('It is your best at Forward');
  await dialog.getByRole('button', { name: 'Delete run' }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByTestId('mg-bests')).toHaveText('Forward6Reverse5Sorted—');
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
