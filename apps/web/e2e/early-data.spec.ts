import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID, ENDED_PAD_ID, GUEST, QUIZ_ATTEMPT_ID } from './fixtures';
import { setup } from './helpers';
import type { MockBackend } from './mock-api';

const lastSession = (page: Page, kind: 'account' | 'guest') =>
  page.addInitScript((k) => localStorage.setItem('ipp:session', JSON.stringify(k)), kind);

/** Keeps the session check waiting until the returned function is called. */
async function holdSession(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/me', async (route) => {
    await held;
    await route.fallback();
  });
  return release;
}

const sentFor = (b: MockBackend, except: string[] = ['/api/me']) =>
  b.requests
    .filter((r) => !except.includes(r.path))
    .map((r) => `${r.method} ${r.path}`)
    .sort();

const PAGES = [
  '/software/interviews',
  '/quant/interviews',
  '/software/practice',
  '/software/practice?view=problems',
  '/software/practice/problems/two-sum',
  '/software/practice?search=page',
  '/quant/practice',
  '/quant/practice?view=games',
  '/quant/roadmap',
  '/software/roadmap',
  '/quant/roadmap?view=maps',
  '/software/practice?view=history',
  '/quiz/topics/operating-systems',
  `/quiz/${QUIZ_ATTEMPT_ID}`,
  `/pads/${ENDED_PAD_ID}/report`,
  '/settings/account',
  '/settings/editors',
  '/progress',
];

/** What was asked for, once nothing new has come for a while. */
async function settled(b: MockBackend) {
  let count = -1;
  await expect
    .poll(
      () => {
        const before = count;
        count = b.requests.length;
        return count > 1 && count === before;
      },
      { intervals: [1000], timeout: 20_000 },
    )
    .toBe(true);
  // The track is remembered on the first visit only.
  return sentFor(b, ['/api/me', '/api/me/track']);
}

for (const path of PAGES)
  test(`${path} asks early only for what it would ask for anyway`, async ({ page }) => {
    const b = await setup(page);
    await page.goto(path);
    const usual = await settled(b);
    await lastSession(page, 'account');
    const release = await holdSession(page);
    b.requests = [];
    await page.goto(path);
    await expect.poll(() => sentFor(b).length).toBeGreaterThan(1);
    release();
    expect(await settled(b)).toEqual(usual);
  });

for (const kind of ['account', 'guest'] as const)
  test(`a pad and its tickets do not wait for the session (${kind})`, async ({ page }) => {
    const b = await setup(page, (m) => {
      if (kind === 'guest') m.me = { ...GUEST, guest: true };
    });
    await lastSession(page, kind);
    const release = await holdSession(page);
    await page.goto(`/pads/${ACTIVE_PAD_ID}`);
    await expect
      .poll(() => sentFor(b))
      .toEqual([`GET /api/pads/${ACTIVE_PAD_ID}`, 'POST /api/ws-ticket', 'POST /api/ws-ticket']);
    release();
    await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(`/pads/${ACTIVE_PAD_ID}`);
  });

test('nothing an account may read is asked for on behalf of a guest', async ({ page }) => {
  const b = await setup(page, (m) => {
    m.me = { ...GUEST, guest: true };
  });
  await lastSession(page, 'guest');
  await page.goto('/software/practice');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  expect(sentFor(b, ['/api/me', '/api/config'])).toEqual([]);
});

for (const path of ['/software/practice', `/pads/${ACTIVE_PAD_ID}`])
  test(`a session that ended redirects once, and signing in comes back: ${path}`, async ({
    page,
  }) => {
    const b = await setup(page, (m) => {
      m.signedIn = false;
    });
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) localStorage.setItem('ipp:session', '"account"');
      sessionStorage.setItem('seeded', '1');
    });
    const visits: string[] = [];
    page.on('framenavigated', (f) => {
      const url = new URL(f.url());
      if (url.pathname === '/sign-in') visits.push(url.search);
    });
    await page.goto(path);
    await expect(page.getByLabel('Password')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(visits).toEqual([`?next=${encodeURIComponent(path)}`]);
    expect(sentFor(b).length).toBeGreaterThan(1);
    await expect(page.getByTestId('signed-out')).toHaveCount(0);

    await page.getByLabel('Email').fill('grace@example.com');
    await page.getByLabel('Password').fill('correct-horse');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByTestId('signed-out')).toHaveCount(0);
    expect(visits).toHaveLength(1);
  });
