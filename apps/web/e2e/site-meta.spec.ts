import { expect, type Page, test } from '@playwright/test';
import {
  ACTIVE_PAD_ID,
  ENDED_PAD_ID,
  iso,
  makeRoomDetail,
  QUIZ_ATTEMPT_ID,
  ROOM_PAD_ID,
} from './fixtures';
import { setup } from './helpers';

const meta = (page: Page, key: string) =>
  page.locator(`meta[property="${key}"], meta[name="${key}"]`).first().getAttribute('content');

for (const path of ['/', '/join/abc'])
  test(`${path} has a link preview with an image that can be fetched`, async ({ page }) => {
    await setup(page);
    await page.goto(path);
    const image = (await meta(page, 'og:image')) ?? '';
    expect(image).toMatch(/^https?:\/\//);
    const res = await page.request.get(new URL(image).pathname);
    expect(res.headers()['content-type']).toBe('image/png');
    expect(await meta(page, 'og:description')).toBe(await meta(page, 'description'));
  });

test('invites, pads and the app stay out of search results, the public pages do not', async ({
  page,
}) => {
  await setup(page);
  for (const path of ['/join/abc', `/pads/${ACTIVE_PAD_ID}`, '/software/practice']) {
    await page.goto(path);
    expect(await meta(page, 'robots'), path).toContain('noindex');
  }
  for (const path of ['/', '/try', '/privacy']) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]'), path).toHaveCount(0);
  }
  expect((await page.request.get('/robots.txt')).ok()).toBe(true);
});

test('the privacy page is found from the home page and from sign-up, without an account', async ({
  page,
}) => {
  await setup(page, (b) => {
    b.signedIn = false;
  });
  for (const [path, link] of [
    ['/', 'Privacy'],
    ['/sign-up', 'What we store and how to delete it'],
  ] as const) {
    await page.goto(path);
    await page.getByRole('link', { name: link }).click();
    await expect(page.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
  }
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('a tab is named after its page, also after going from one to the next', async ({ page }) => {
  await setup(page);
  await page.goto('/software/practice?view=problems');
  await expect(page).toHaveTitle('Problems · interview++');
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page).toHaveTitle('Practice history · interview++');
  await page.getByRole('tab', { name: 'Quizzes' }).click();
  await expect(page).toHaveTitle('Practice · interview++');
  await page.goto('/software/practice/problems/two-sum');
  await expect(page).toHaveTitle('Two Sum · interview++');
  await page.getByRole('link', { name: 'Problems', exact: true }).first().click();
  await expect(page).toHaveTitle('Problems · interview++');
  await page.goBack();
  await expect(page).toHaveTitle('Two Sum · interview++');
  await page.getByRole('link', { name: 'Interviews', exact: true }).first().click();
  await expect(page).toHaveTitle('Interviews · interview++');
  await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
  await expect(page).toHaveTitle(/^Quiz: .*C\+\+/);
  await page.goto(`/pads/${ENDED_PAD_ID}/report`);
  await expect(page).toHaveTitle('LRU Cache report · interview++');
});

test('a report’s tab names no problem to a candidate, nor during the interview', async ({
  page,
}) => {
  await setup(page, (b) => {
    b.pads.set(
      ROOM_PAD_ID,
      makeRoomDetail({ as: 'candidate', pad: { status: 'ended', endedAt: iso(0) } }),
    );
  });
  await page.goto(`/pads/${ROOM_PAD_ID}/report`);
  await expect(page.getByText('This report is for the interviewer')).toBeVisible();
  await expect(page).toHaveTitle('Report · interview++');
  await page.goto(`/pads/${ACTIVE_PAD_ID}/report`);
  await expect(page.getByText('This interview is still in progress')).toBeVisible();
  await expect(page).toHaveTitle('Report · interview++');
});
