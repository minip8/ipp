import { expect, type Page, test } from '@playwright/test';
import { sequenceAt } from '../src/features/minigames/digit-span/logic';
import { setup } from './helpers';
import {
  begin,
  COUNTDOWN_MS,
  finished,
  gamePath,
  pauseClock,
  resultScore,
  results,
} from './minigame-helpers';
import type { MockBackend } from './mock-api';

const RUNS = /\/api\/minigames\/runs$/;
const SIGNED_OUT = { error: { code: 'unauthorized', message: 'Sign in required' } };

/** One sequence recalled in Digit span, which has no clock. */
async function answerOne(page: Page, seed: number) {
  await page.clock.runFor(3000);
  await page.keyboard.type(sequenceAt(seed, 0, 3));
  await page.keyboard.press('Enter');
  await page.clock.runFor(1500);
}

async function stop(page: Page) {
  await page.getByTestId('mg-stop').click();
  await page.getByTestId('mg-stop-confirm').click();
  await finished(page);
}

const own = (b: MockBackend) => b.minigames.runs.filter((r) => r.score === 3);

test('a run that slept past its clock, or had none, is saved', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'flanker', 4);
  await page.clock.runFor(5000);
  await page.clock.fastForward(3 * 60_000);
  await page.clock.runFor(200);
  await finished(page);
  await expect(page.getByTestId('mg-save')).toContainText('Saved to your history');

  await begin(page, 'digit-span', 4);
  await answerOne(page, 4);
  await page.clock.fastForward(40 * 60_000);
  await stop(page);
  await expect(page.getByTestId('mg-save')).toContainText('Saved to your history');
  expect(backend.minigames.recorded.at(-1)?.elapsedMs).toBeGreaterThan(40 * 60_000);
});

test('a run the server refuses offers no retry and does not wait', async ({ page }) => {
  await page.clock.install();
  await setup(page, (b) => {
    b.minigames.failNextRecord = 400;
  });
  await begin(page, 'digit-span', 3);
  await answerOne(page, 3);
  await stop(page);
  await expect(page.getByTestId('mg-save')).toContainText('could not be saved');
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Change mode' }).first().click();
  await expect(page.getByTestId('mg-best')).toBeVisible();
  await expect(page.getByTestId('unsaved-runs')).toHaveCount(0);
});

test('an unsaved run outlives Play again and a reload, and is stored once', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => {
    b.minigames.failNextRecord = 500;
  });
  await begin(page, 'digit-span', 3);
  await answerOne(page, 3);
  await stop(page);
  await expect(page.getByTestId('mg-save')).toContainText('This run was not saved');
  await pauseClock(page);
  await page.getByRole('button', { name: 'Play again' }).first().click();
  await page.clock.runFor(COUNTDOWN_MS);
  await page.keyboard.press('Escape');
  await page.clock.resume();
  await expect(page.getByTestId('unsaved-runs')).toContainText('1 run not saved');
  expect(own(backend)).toHaveLength(0);

  await page.reload();
  await expect.poll(() => own(backend).length).toBe(1);
  await expect(page.getByTestId('unsaved-runs')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('mg-best')).toBeVisible();
  expect(own(backend)).toHaveLength(1);
});

test('a run finished offline is saved on reconnecting', async ({ page, context }) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 3);
  await answerOne(page, 3);
  await context.setOffline(true);
  await page.route(RUNS, (r) => r.abort('internetdisconnected'));
  await stop(page);
  await expect(page.getByTestId('mg-save')).toHaveText(
    'You are offline: this run will be saved when you reconnect.',
  );
  await page.unroute(RUNS);
  await context.setOffline(false);
  await expect(page.getByTestId('mg-save')).toContainText('Saved to your history');
  expect(own(backend)).toHaveLength(1);
});

test('a run finished signed out waits for its own user, never another', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 3);
  await answerOne(page, 3);
  backend.fail(/POST .*\/minigames\/runs$/, 401, SIGNED_OUT);
  await stop(page);
  await expect(page.getByTestId('mg-save')).toContainText('You are signed out');
  await expect(resultScore(page)).toHaveText('3');

  const owner = backend.me;
  const posts = () => backend.requests.filter((r) => r.method === 'POST' && RUNS.test(r.path));
  const before = posts().length;
  backend.me = { ...owner, id: 'someone-else', email: 'else@example.com' };
  await page.goto(gamePath('digit-span'));
  await expect(page.getByTestId('mg-best')).toBeVisible();
  await expect(page.getByTestId('unsaved-runs')).toHaveCount(0);
  expect(posts()).toHaveLength(before);

  backend.me = owner;
  await page.reload();
  await expect.poll(() => own(backend).length).toBe(1);
});

test('leaving a run with answers asks first, by a link, a menu or Back', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page);
  await page.goto('/quant/practice?view=games');
  await page.getByTestId('mg-card-digit-span').click();
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeEnabled();
  await pauseClock(page);
  await start.click();
  await page.clock.runFor(COUNTDOWN_MS + 3000);
  await page.keyboard.type('00');
  await page.keyboard.press('Enter');
  await page.clock.runFor(1500);

  const dialog = page.getByRole('dialog', { name: 'Leave this run?' });
  const play = page.getByTestId('mg-play');
  const stay = async () => {
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep playing' }).press('Enter');
    await expect(dialog).toBeHidden();
    await expect(play).toBeVisible();
  };
  const header = page.getByRole('navigation', { name: 'Main' });
  await header.getByRole('link', { name: 'Interviews' }).click();
  await stay();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Editors' }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  await stay();
  await page.goBack();
  await stay();
  await page.goBack();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Leave' }).click();
  await page.clock.resume();
  await expect(page).toHaveURL(/\/quant\/practice\?view=games$/);
  await expect(play).toHaveCount(0);
  expect(backend.minigames.recorded).toEqual([]);
});

test('leaving by a link goes there, and Back then skips the ended run', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await page.goto('/quant/practice?view=games');
  await page.getByTestId('mg-card-digit-span').click();
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeEnabled();
  await pauseClock(page);
  await start.click();
  await page.clock.runFor(COUNTDOWN_MS + 3000);
  await page.keyboard.type('00');
  await page.keyboard.press('Enter');
  await page.clock.runFor(1500);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Interviews' })
    .click();
  await page.getByRole('button', { name: 'Leave' }).click();
  await page.clock.resume();
  await expect(page).toHaveURL(/\/interviews/);
  await page.goBack();
  await expect(page).toHaveURL(/\/games\/digit-span$/);
  await expect(start).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/view=games$/);
});

test('Back after a run leaves the game in one step', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await page.goto('/quant/practice?view=games');
  await page.getByTestId('mg-card-digit-span').click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByTestId('mg-stop').click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/view=games$/);
  await expect(page.getByTestId('mg-lobby')).toBeVisible();
});

test('Stop asks once in a long run with answers, and playing on takes it back', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page);
  await begin(page, 'digit-span', 3);
  await answerOne(page, 3);
  const confirm = page.getByTestId('mg-stop-confirm');
  await page.keyboard.press('Escape');
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toHaveCount(0);
  await page.getByTestId('mg-stop').click();
  await page.clock.runFor(4000);
  await page.keyboard.type('00');
  await expect(confirm).toHaveCount(0);
  await page.keyboard.press('Enter');
  await page.clock.runFor(500);
  await expect(page.getByTestId('mg-play')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await finished(page);
  await expect.poll(() => backend.minigames.recorded.length).toBe(1);

  await begin(page, 'sequences', 5, 'standard');
  await page.keyboard.press('1');
  await page.getByTestId('mg-stop').click();
  await expect(page.getByTestId('seq-confirm')).toBeVisible();
  await page.getByTestId('seq-finish-confirm').click();
  await finished(page);
});

test('a run opens again from the history, at an address of its own', async ({ page }) => {
  await setup(page);
  await page.goto(gamePath('digit-span'));
  const row = page.getByTestId('mg-runs').getByRole('listitem').first();
  await row.getByRole('link').click();
  await expect(page).toHaveURL(/digit-span\?run=[0-9a-f-]{36}$/);
  await expect(resultScore(page)).toHaveText('7');
  await expect(page.getByTestId('mg-review')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('mg-review')).toBeVisible();
  await page.goBack();
  await expect(row).toBeVisible();
  await page.goto(`${gamePath('digit-span')}?run=00000000-0000-4000-8000-000000000000`);
  await expect(page.getByText('That run is not among your latest')).toBeVisible();

  await page.goto('/quant/practice/drill');
  await page.getByTestId('drill-runs').getByRole('link').first().click();
  await expect(page.getByTestId('drill-categories').getByRole('row')).toHaveCount(7);
  await page.getByRole('button', { name: 'Play this setup' }).click();
  await expect(page.getByTestId('drill-clock')).toBeVisible();
  await expect(page).toHaveURL(/\/drill$/);
});

test('a tile says what was played even when its best is elsewhere or its scores failed', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ipp:drill-setup',
      JSON.stringify({ durationSec: 300, level: 'hard', categories: ['multiply'] }),
    ),
  );
  const backend = await setup(page);
  await page.goto('/quant/practice?view=games');
  await expect(page.getByTestId('mg-card-drill')).toContainText('4 runs');
  await expect(page.getByTestId('mg-card-drill')).toContainText('Best 31 at 2 min · Standard');
  backend.fail(/GET \/api\/minigames$/, 500, SIGNED_OUT, 3);
  await page.reload();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page.getByTestId('mg-card-digit-span')).not.toContainText('Not played yet');
});

test('Fire and Go answer as the pointer goes down, and once', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await begin(page, 'intercept', 4);
  const stage = page.getByTestId('intercept-stage');
  while ((await stage.getAttribute('data-phase')) !== 'moving') await page.clock.runFor(50);
  await page.clock.runFor(100);
  await page.getByTestId('intercept-fire').hover();
  await page.mouse.down();
  await expect(stage).toHaveAttribute('data-fired', 'true');
  await page.mouse.up();
  await expect(stage).toHaveAttribute('data-ball', '0');
  await expect(results(page)).toHaveCount(0);
});

test('an Arrows row is drawn on time, so its response is not inflated', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await begin(page, 'flanker', 4);
  const stage = page.getByTestId('flanker-stage');
  while ((await stage.getAttribute('data-phase')) !== 'row') await page.clock.runFor(1);
  await page.clock.runFor(200);
  await page.keyboard.press('ArrowLeft');
  const text = (await page.getByTestId('flanker-mark').textContent()) ?? '';
  const ms = Number(text.match(/(\d+) ms/)?.[1]);
  expect(ms).toBeGreaterThan(180);
  expect(ms).toBeLessThanOrEqual(205);
});
