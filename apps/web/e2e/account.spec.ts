import { expect, test } from '@playwright/test';
import { setup, shoot } from './helpers';

test('name, password and devices', async ({ page }) => {
  const backend = await setup(page);
  await page.goto('/settings');
  await expect(page).toHaveURL('/settings/account');
  await expect(page.getByRole('navigation', { name: 'Settings' })).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('  Ada   King ');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ada King');
  await shoot(page, 'account', { fullPage: true });

  await page.getByLabel('Current password').fill('nope');
  await page.getByLabel('New password').fill('staple-battery');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByLabel('Current password')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Current password').fill('correct-horse');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByLabel('Current password')).toHaveValue('');
  expect(
    backend.requests.findLast((r) => r.path === '/api/auth/change-password')?.body,
  ).toMatchObject({ revokeOtherSessions: true });

  await page.getByRole('button', { name: 'Sign out other devices' }).click();
  await expect
    .poll(() => backend.requests.some((r) => r.path === '/api/auth/revoke-other-sessions'))
    .toBe(true);

  await page.getByRole('link', { name: 'AI key' }).click();
  await expect(page).toHaveURL('/settings/ai-key');
  await expect(page.getByRole('link', { name: 'AI key' })).toHaveAttribute('aria-current', 'page');
});

test('deleting the account takes the phrase and the password, and signs out', async ({ page }) => {
  const backend = await setup(page);
  await page.goto('/settings/account');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: 'Delete account' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Password').fill('nope');
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/^Type/).fill('delete my account');
  await confirm.click();
  await expect(dialog.getByRole('alert')).toContainText('not your password');
  await shoot(page, 'delete-account');
  expect(backend.signedIn).toBe(true);
  await dialog.getByLabel('Password').fill('correct-horse');
  await confirm.click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('without a password, a sign-in too long ago is asked for again', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.signInMethods = ['google'];
  });
  backend.fail(/account\/delete/, 403, {
    error: { code: 'sign_in_again', message: 'Sign in again first, to show that it is you.' },
  });
  await page.goto('/settings/account');
  await expect(page.getByText('You sign in with Google.')).toBeVisible();
  await expect(page.getByLabel('Current password')).toHaveCount(0);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^Type/).fill('delete my account');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await dialog.getByRole('button', { name: 'Sign in again' }).click();
  await expect(page).toHaveURL('/sign-in?next=%2Fsettings%2Faccount');
});

test('an unknown address has a way back, and old ones lead on', async ({ page }) => {
  await setup(page);
  const res = await page.goto('/software/nope');
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle(/Page not found/);
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  await shoot(page, 'not-found');
  await page.getByRole('main').getByRole('link', { name: 'Interviews' }).click();
  await expect(page).toHaveURL('/software/interviews');
  for (const [from, to] of [
    ['/interviews', '/software/interviews'],
    ['/software/practice/problems', '/software/practice?view=problems'],
    ['/login?next=/quant/roadmap', '/quant/roadmap'],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  }
});

test('a part of a page that cannot be fetched leaves the header, and Try again fetches it', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/quant/interviews');
  await page.waitForLoadState('networkidle');
  let broken = true;
  await page.route('**/_next/static/chunks/**', (route) =>
    broken ? route.abort() : route.continue(),
  );
  await page.getByRole('radio', { name: 'Interview someone' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Part of this page did not load' });
  await expect(alert).toBeVisible();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  await shoot(page, 'page-error');
  broken = false;
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Interview someone' })).toBeVisible();
});
