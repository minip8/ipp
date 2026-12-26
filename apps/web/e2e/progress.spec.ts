import { expect, test } from '@playwright/test';
import { QUIZ_ATTEMPT_ID } from './fixtures';
import { setup, shoot } from './helpers';

for (const width of [1440, 390])
  test(`the progress page, from the account menu, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page);
    await page.goto('/quant/practice');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Progress' }).click();
    await expect(page).toHaveURL('/progress');
    await expect(page.getByTestId('progress-week')).toContainText('31 last week');
    await expect(page.getByTestId('progress-day')).toContainText('Today');
    await expect(page.getByRole('link', { name: /Quiz: Operating systems/ })).toHaveAttribute(
      'href',
      `/quiz/${QUIZ_ATTEMPT_ID}`,
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await shoot(page, 'progress', { fullPage: true });
  });

test('says so when nothing was practised yet', async ({ page }) => {
  await setup(page, (m) => {
    const none = { solved: 0, questions: 0, interviews: 0, games: 0 };
    m.progress = { ...m.progress, days: [], recent: [], week: none, lastWeek: none };
  });
  await page.goto('/progress');
  await expect(page.getByText('Nothing practised yet')).toBeVisible();
  await expect(page.getByTestId('progress-day')).toHaveText('Today: nothing');
});
