import { DRILL_CATEGORIES, type Minigame } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { setup } from './helpers';
import { COUNTDOWN_MS, finished, gamePath, MODES_KEY, pauseClock } from './minigame-helpers';

const WITH_PRACTICE: [Minigame, string][] = [
  ['shape-code', '1'],
  ['flanker', 'ArrowLeft'],
  ['task-switch', 'ArrowLeft'],
  ['likelihood', 's'],
  ['order-book', 'x'],
];

test('practice waits for each answer, explains it and records nothing', async ({ page }) => {
  const backend = await setup(page);
  for (const [game, key] of WITH_PRACTICE) {
    await page.goto(gamePath(game));
    await page.getByRole('button', { name: 'Try it first' }).click();
    const practice = page.getByTestId('mg-practice');
    const mark = page.getByTestId('mg-practice-mark');
    for (const item of [1, 2, 3]) {
      await expect(practice).toContainText(`${item} of 3`);
      await expect(mark).toHaveCount(0);
      await page.keyboard.press(key);
      await expect(mark).toBeVisible();
      if (item < 3) await page.keyboard.press('Enter');
    }
    await page.getByRole('button', { name: 'Back to setup' }).click();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Try it first' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mg-practice')).toHaveCount(0);
  expect(backend.minigames.recorded).toEqual([]);
});

async function startSet(page: Page) {
  await page.goto('/quant/practice?view=games');
  await page.getByTestId('mg-mixed-set').click();
  await expect(page.getByTestId('mg-set-games').getByRole('listitem')).toHaveCount(5);
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeEnabled();
  await pauseClock(page);
  await start.click();
  await page.clock.runFor(COUNTDOWN_MS + 100);
}

test('a mixed set saves each run as it ends, and one left between games is not lost', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => {
    b.minigames.failNextRecord = 500;
  });
  await startSet(page);
  // The first is Arithmetic sprint: one answer, then Stop.
  await page.keyboard.press('1');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  const pause = page.getByTestId('mg-set-pause');
  await expect(pause).toContainText('Next, 2 of 5');
  await page.keyboard.press('Enter');
  await expect(pause).toBeVisible();
  await page.clock.resume();
  // The first try to save it failed: it goes out again from wherever the player is.
  await page.getByRole('main').getByRole('link', { name: 'Games' }).click();
  await expect
    .poll(() => backend.minigames.recorded.map((r) => r.game))
    .toEqual(['arithmetic-sprint']);

  // Now Number sequences.
  await page.evaluate((k) => localStorage.setItem(k, '{"sequences":"sprint"}'), MODES_KEY);
  await startSet(page);
  await page.keyboard.press('Escape');
  await expect(pause).toContainText('nothing recorded');
  await page.clock.resume();
  await page.getByRole('button', { name: 'End the set' }).click();
  const rows = page.getByTestId('mg-set-results').getByRole('listitem');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('Not played');
  expect(backend.minigames.recorded).toHaveLength(1);
});

test('a category drilled from the results leaves the setup as it was', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await page.goto('/quant/practice/drill?seed=8');
  const boxes = page.getByRole('checkbox', { checked: true });
  await expect(boxes).toHaveCount(DRILL_CATEGORIES.length);
  await pauseClock(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(COUNTDOWN_MS + 500);
  for (let i = 0; i < 8; i++) await page.keyboard.press('Shift+Enter');
  await page.getByRole('button', { name: 'Stop' }).click();
  await page
    .getByRole('button', { name: /^Drill this/ })
    .first()
    .click();
  await page.clock.runFor(COUNTDOWN_MS + 500);
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.press('Shift+Enter');
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.clock.resume();
  await expect(page.getByTestId('drill-categories').getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Drill this/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Change setup' }).click();
  await expect(boxes).toHaveCount(DRILL_CATEGORIES.length);
});

test('the first answers do not show during the countdown', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  for (const [game, options] of [
    ['sequences', 'seq-options'],
    ['shape-code', 'sc-options'],
  ] as const) {
    await page.goto(gamePath(game, 5));
    const start = page.getByRole('button', { name: 'Start' });
    await expect(start).toBeEnabled();
    await pauseClock(page);
    await start.click();
    await page.clock.runFor(500);
    const words = () =>
      page
        .getByTestId(options)
        .getByRole('button')
        .evaluateAll((all) =>
          all.map(
            (b) =>
              `${b.firstChild?.nodeType === 3 ? b.firstChild.textContent : ''}|${b.ariaLabel ?? ''}`,
          ),
        );
    for (const w of await words()) expect(w).toMatch(/^\|(Option|Candidate) \d$/);
    await page.clock.runFor(COUNTDOWN_MS);
    for (const w of await words()) expect(w).toMatch(/\d/);
    await page.clock.resume();
  }
});

for (const signedIn of [false, true])
  test(`the public test runs ${signedIn ? 'for a member' : 'without an account'} and sends nothing`, async ({
    page,
  }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => {
      b.signedIn = signedIn;
    });
    await page.goto(signedIn ? '/try' : '/');
    if (!signedIn) await page.getByRole('link', { name: 'Try a one-minute test' }).click();
    const start = page.getByRole('button', { name: 'Start' });
    await expect(start).toBeVisible();
    await pauseClock(page);
    await start.click();
    await page.clock.runFor(COUNTDOWN_MS + 100);
    for (let i = 0; i < 10; i++) await page.keyboard.press('1');
    await finished(page);
    await expect(
      page
        .getByRole('link', { name: signedIn ? 'Play the full test' : 'Create an account to keep' })
        .first(),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/try$/);
    const asked = new Set(backend.requests.map((r) => r.path));
    asked.delete('/api/me');
    // The member's own header.
    if (signedIn) asked.delete('/api/ai-key');
    expect([...asked]).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage).join())).not.toContain('unsaved');
  });

test('with a phone keyboard open the question, field and mark of a typed game all fit', async ({
  page,
}) => {
  await page.clock.install();
  await setup(page);
  await page.setViewportSize({ width: 390, height: 390 });
  for (const [game, field, bottom] of [
    ['intervals', 'iv-lo', 'iv-submit'],
    ['quick-estimates', 'qe-answer', 'qe-submit'],
    ['fair-stake', 'stake-answer', 'stake-skip'],
  ] as const) {
    await page.goto(gamePath(game, 7));
    const start = page.getByRole('button', { name: 'Start' });
    await expect(start).toBeEnabled();
    await pauseClock(page);
    await start.click();
    await page.clock.runFor(COUNTDOWN_MS + 100);
    for (let i = 0; i < 6; i++) {
      await expect(page.getByTestId(field)).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId(bottom)).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId('mg-clock')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await page.keyboard.press('Shift+Enter');
      await page.clock.runFor(3000);
    }
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
    await page.clock.resume();
  }
  await page.getByTestId('mg-stop').click();
  if (await page.getByTestId('mg-stop-confirm').isVisible())
    await page.getByTestId('mg-stop-confirm').click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
