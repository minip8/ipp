import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID } from './fixtures';
import { setup, shoot } from './helpers';

const SHOOT = Boolean(process.env.SCREENS);

const history = async (page: Page) => {
  await page.goto('/software/interviews?view=history');
  return page
    .getByRole('table', { name: 'Finished interviews' })
    .getByRole('button', { name: /^Delete/ });
};

test('a closed dialog gives the focus back, and to the list when the row is gone', async ({
  page,
}) => {
  await setup(page);
  const remove = await history(page);
  const first = remove.first();
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();

  const before = await remove.count();
  await page.keyboard.press('Enter');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Delete/ })
    .click();
  await expect(remove).toHaveCount(before - 1);
  await expect(page.getByRole('heading', { name: 'Finished interviews' })).toBeFocused();
});

test('a dialog opened from a menu gives the focus back to the menu’s button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Editor settings' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
});

test('a button keeps the focus while it works and while it waits', async ({ page }) => {
  const backend = await setup(page);
  await page.goto('/software/practice?topic=operating-systems');
  backend.fail(/POST \/api\/quiz\/attempts$/, 429, {
    error: { code: 'rate_limited', message: 'Too many requests', retryAfter: 2 },
  });
  const start = page.getByRole('button', { name: 'Start quiz' });
  await start.focus();
  await page.keyboard.press('Enter');
  const waiting = page.getByRole('button', { name: 'Try again in' });
  await expect(waiting).toBeFocused();
  await page.keyboard.press('Enter');
  const sent = () => backend.requests.filter((r) => /\/quiz\/attempts$/.test(r.path)).length;
  const once = sent();
  await expect(start).toBeEnabled({ timeout: 5000 });
  await expect(start).toBeFocused();
  expect(sent()).toBe(once);
});

test('a wrong password puts the focus in its field, which names the error', async ({ page }) => {
  await setup(page, (b) => {
    b.signedIn = false;
  });
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('nope');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Password')).toBeFocused();
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription(
    /Invalid email or password/,
  );
});

test('the first Tab offers to skip the header', async ({ page }) => {
  await setup(page);
  await page.goto('/software/practice');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

for (const width of [320, 340, 360, 390]) {
  test(`nothing in the header overlaps, and no page scrolls sideways, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await setup(page);
    for (const path of [
      '/software/interviews',
      '/software/practice',
      '/software/roadmap',
      '/quant/practice',
      '/quiz/topics/operating-systems',
      '/progress',
    ]) {
      await page.goto(path);
      const tab = await page.getByRole('link', { name: 'Roadmap', exact: true }).boundingBox();
      const account = await page.getByRole('button', { name: 'Account menu' }).boundingBox();
      if (!tab || !account) throw new Error('no header');
      expect(tab.x + tab.width, path).toBeLessThanOrEqual(account.x);
      await expect(page.locator('main [aria-busy=true]')).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        path,
      ).toBeLessThanOrEqual(0);
    }
  });
}

test('a toast on a phone leaves the pad’s tabs free', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const backend = await setup(page);
  backend.fail(/POST .*\/runs$/, 429, {
    error: { code: 'rate_limited', message: 'Too many runs.', retryAfter: 42 },
  });
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await page.getByTestId('pane-tab-code').click();
  await page.getByTestId('submit').click();
  const toast = page.locator('[data-sonner-toast]');
  await expect(toast).toBeVisible();
  if (SHOOT) await shoot(page, 'sitewide-toast');
  await page.getByTestId('pane-tab-problem').click();
  await toast.getByRole('button', { name: /close/i }).click();
  await expect(toast).toHaveCount(0);
});
