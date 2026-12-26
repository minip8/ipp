import { expect, test } from '@playwright/test';
import { setup, shoot } from './helpers';

test('signed-out visitors are sent to sign-in and come back after signing in', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.signedIn = false;
  });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard/);
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();

  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('nope');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Invalid email or password' }),
  ).toBeVisible();
  await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/software\/interviews$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Interviews' })).toBeVisible();
  expect(
    backend.requests.findLast((r) => r.path === '/api/auth/sign-in/email')?.body,
  ).toMatchObject({ email: 'ada@example.com', password: 'correct-horse' });
});

test('sign-in shows a countdown when rate limited', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.signedIn = false;
    b.githubAuth = false;
    b.googleAuth = false;
  });
  backend.fail(/sign-in\/email/, 429, {
    error: { code: 'rate_limited', message: 'Too many attempts.', retryAfter: 30 },
  });
  await page.goto('/sign-in');
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0);
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: /Try again in \d+s/ })).toBeDisabled();
});

test('sign-up creates the account and asks which track it is for', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.signedIn = false;
    b.track = null;
  });
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Ada Lovelace');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId('track-chooser')).toBeVisible();
  expect(backend.requests.find((r) => r.path === '/api/auth/sign-up/email')?.body).toMatchObject({
    name: 'Ada Lovelace',
  });
});

test('Google sign-in starts the provider flow, and a linking failure is explained', async ({
  page,
}) => {
  const backend = await setup(page, (b) => {
    b.signedIn = false;
  });
  await page.goto('/sign-in?error=account_not_linked');
  await expect(page.getByRole('alert').filter({ hasText: 'already exists' })).toBeVisible();

  await page.route('**/api/auth/sign-in/social', (route) =>
    route.fulfill({ json: { url: '/sign-in?provider-visited=1', redirect: true } }),
  );
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page).toHaveURL(/provider-visited=1/);
  void backend;
});

test('a social sign-in comes back to where it started, and is asked for once', async ({ page }) => {
  await setup(page, (b) => {
    b.signedIn = false;
  });
  let asked: { callbackURL: string; errorCallbackURL: string } | null = null;
  let answer = () => {};
  const held = new Promise<void>((r) => {
    answer = r;
  });
  await page.route('**/api/auth/sign-in/social', async (route) => {
    asked = route.request().postDataJSON();
    await held;
    await route.fulfill({ json: { url: `${asked?.errorCallbackURL}&error=access_denied` } });
  });
  await page.goto('/sign-up?next=%2Fconnect%3Fcode%3DBCDF-2345');
  const google = page.getByRole('button', { name: 'Continue with Google' });
  await google.click();
  await expect(google).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeDisabled();
  answer();
  await expect(page.getByRole('alert').filter({ hasText: 'cancelled' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/sign-up');
  expect(asked).toMatchObject({
    callbackURL: 'http://localhost:3100/connect?code=BCDF-2345',
    errorCallbackURL: 'http://localhost:3100/sign-up?next=%2Fconnect%3Fcode%3DBCDF-2345',
  });
  await expect(page.getByRole('main').getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/sign-in?next=%2Fconnect%3Fcode%3DBCDF-2345',
  );
});

test('the form stays put while the sign-in options load, and says so when they do not', async ({
  page,
}) => {
  await setup(page, (b) => {
    b.signedIn = false;
  });
  let answer = () => {};
  const held = new Promise<void>((r) => {
    answer = r;
  });
  await page.route('**/api/config', async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto('/sign-in');
  const email = page.getByLabel('Email');
  const before = await email.boundingBox();
  answer();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  expect((await email.boundingBox())?.y).toBe(before?.y);

  let broken = true;
  await page.route('**/api/config', (route) =>
    broken ? route.fulfill({ status: 502, body: '' }) : route.fallback(),
  );
  await page.goto('/sign-in');
  const failed = page.getByRole('alert').filter({ hasText: 'Could not check' });
  await expect(failed).toBeVisible({ timeout: 15_000 });
  broken = false;
  await failed.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('signing up with a known address offers to sign in with it; a blank name is refused', async ({
  page,
}) => {
  const backend = await setup(page, (b) => {
    b.signedIn = false;
  });
  backend.fail(/sign-up\/email/, 422, {
    code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
    message: 'User already exists. Use another email.',
  });
  await page.goto('/sign-up?next=%2Fquant%2Fpractice');
  await page.getByLabel('Name').fill('   ');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
  expect(backend.requests.some((r) => r.path === '/api/auth/sign-up/email')).toBe(false);

  await page.getByLabel('Name').fill('Ada');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Password')).not.toHaveAttribute('aria-invalid', 'true');
  await shoot(page, 'signup-exists');
  await page.getByRole('alert').getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/sign-in?next=%2Fquant%2Fpractice');
  await expect(page.getByLabel('Email')).toHaveValue('ada@example.com');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'If you signed up with Google or GitHub' }),
  ).toBeVisible();
  await shoot(page, 'signin-refused');
});

test('a forgotten password: ask for a link, use it, sign in', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.signedIn = false;
  });
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByLabel('Email')).toHaveValue('ada@example.com');
  await shoot(page, 'forgot');
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText('If that address has an account')).toBeVisible();
  expect(backend.requests.find((r) => r.path === '/api/auth/request-password-reset')?.body).toEqual(
    { email: 'ada@example.com' },
  );

  await page.goto('/reset-password?token=spent');
  await page.getByLabel('New password').fill('staple-battery');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('link', { name: 'Ask for a new one' })).toBeVisible();

  await page.goto('/reset-password?token=good-token');
  await page.getByLabel('New password').fill('staple-battery');
  await shoot(page, 'reset');
  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  backend.passwordReset = false;
  await page.goto('/sign-in');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveCount(0);
});

test('an old quiz link asks a new account for its track first', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.track = null;
  });
  await page.goto('/quiz?view=history');
  await page.getByTestId('choose-quant').click();
  await expect(page).toHaveURL(/\/quant\/practice\?view=history$/);
  expect(backend.trackSaves).toEqual(['quant']);
});

test('the home page is reachable when signed in and leads into the app', async ({ page }) => {
  await setup(page);
  await page.goto('/software/interviews');
  await page.getByRole('banner').getByRole('link', { name: 'interview++' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Quant questions' }),
  ).toHaveAttribute('href', '/quant/practice');
  await page.getByRole('link', { name: 'Start a coding interview' }).click();
  await expect(page).toHaveURL('/software/interviews');
  await expect(page.getByRole('radiogroup', { name: 'Presets' })).toBeVisible();
});

test('the account pages send a signed-in visitor on instead of asking again', async ({ page }) => {
  await setup(page);
  await page.goto('/sign-in');
  await expect(page).toHaveURL(/\/software\/interviews$/);
  await page.goto('/sign-up?next=/quiz');
  await expect(page).toHaveURL(/\/software\/practice$/);
});

test('a form with a password cannot be sent before the page is ready, nor ever in the address', async ({
  browser,
}) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  for (const path of ['/sign-in', '/sign-up']) {
    await page.goto(path);
    await expect(page.locator('form')).toHaveAttribute('method', 'post');
    await expect(page.locator('form button[type=submit]')).toBeDisabled();
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByLabel('Password').fill('correct-horse');
    await page.getByLabel('Password').press('Enter');
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
  await page.context().close();
});
