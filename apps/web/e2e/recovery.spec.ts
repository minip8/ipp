import { expect, type Page, test } from '@playwright/test';
import {
  ACTIVE_PAD_ID,
  ENDED_PAD_ID,
  makeMessage,
  QUIZ_ATTEMPT_ID,
  REPORT_READY,
} from './fixtures';
import { QROOM_GUEST, QROOM_HOST, QROOM_PAD_ID, QROOM_TOKEN } from './fixtures-quant-room';
import { collabLink, setup } from './helpers';
import type { MockBackend } from './mock-api';

const DOWN = { error: { code: 'bad_gateway', message: 'The server is not reachable right now.' } };
const requestsTo = (b: MockBackend, path: string) => b.requests.filter((r) => r.path === path);

/** What a deploy looks like from a page left open: a reconnect whose refetches all fail. */
async function comeBackToAFailingApi(page: Page, backend: MockBackend, paths: string[]) {
  const before = paths.map((p) => requestsTo(backend, p).length);
  for (const p of paths) backend.fail(new RegExp(`GET ${p}$`), 502, DOWN, 3);
  await page.context().setOffline(true);
  await page.clock.runFor(1000);
  await page.context().setOffline(false);
  await expect
    .poll(async () => {
      await page.clock.runFor(2000);
      return paths.every((p, i) => requestsTo(backend, p).length >= (before[i] ?? 0) + 3);
    })
    .toBe(true);
  await page.clock.runFor(2000);
}

test('a failed background refetch keeps the page and an answer not sent yet', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page);
  await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
  const choice = page.getByRole('radio', { name: /page fault/ });
  await choice.click();
  // Past the five minutes for which the session is taken as known.
  await page.clock.fastForward('06:00');
  await comeBackToAFailingApi(page, backend, ['/api/me', `/api/quiz/attempts/${QUIZ_ATTEMPT_ID}`]);
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await expect(choice).toHaveAttribute('aria-checked', 'true');
});

test('the host keeps the desk when refreshing it fails', async ({ page }) => {
  const backend = await setup(page, (b) => {
    b.useRoomBank();
    b.quantRooms.seed({
      id: QROOM_PAD_ID,
      token: QROOM_TOKEN,
      members: [QROOM_HOST, QROOM_GUEST],
      script: [{ at: 0, pose: 'rb-prob-dice-eight' }],
    });
  });
  await page.goto(`/pads/${QROOM_PAD_ID}`);
  const desk = page.getByTestId('host-desk');
  await expect(desk.getByTestId('open-question')).toBeVisible();
  backend.fail(/GET .*\/host$/, 502, DOWN, 3);
  // The server refuses a step made on an old version, and the desk is fetched again.
  backend.fail(/POST .*\/host\/round\//, 409, {
    error: { code: 'stale', message: 'The round moved on.' },
  });
  await desk.getByTestId('record-hint').first().click();
  await expect(desk.getByText('Could not refresh your desk.')).toBeVisible({ timeout: 15_000 });
  await expect(desk.getByTestId('open-question')).toBeVisible();
  await desk.getByRole('button', { name: 'Try again' }).click();
  await expect(desk.getByText('Could not refresh your desk.')).toHaveCount(0);
});

test('a failed assessment can be written again', async ({ page }) => {
  await setup(page, (b) => {
    b.report = {
      ...REPORT_READY,
      status: 'failed',
      assessment: null,
      assessmentUnavailable: 'failed',
    };
  });
  await page.goto(`/pads/${ENDED_PAD_ID}/report`);
  await expect(page.getByText('The assessment could not be generated')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Writing your assessment…')).toBeVisible();
  await expect(page.getByRole('list', { name: /Recommendation scale/ })).toBeVisible({
    timeout: 10_000,
  });
});

test.describe('a pad whose connection drops', () => {
  const connected = (page: Page) =>
    expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 40_000 });
  const missed = () => makeMessage({ role: 'interviewer', text: 'Said while you were away.' });

  test('shows what happened meanwhile, and that the interview ended', async ({ page }) => {
    const backend = await setup(page);
    await page.goto(`/pads/${ACTIVE_PAD_ID}`);
    await connected(page);
    const d = backend.pads.get(ACTIVE_PAD_ID);
    if (!d) throw new Error('no pad');
    backend.pads.set(ACTIVE_PAD_ID, {
      ...d,
      messages: [...d.messages, missed()],
      pad: { ...d.pad, status: 'ended', endedAt: new Date().toISOString() },
    });
    for (const ws of backend.sockets) await ws.close({ code: 1006 });
    await expect(page.getByText('Said while you were away.').first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('footer')).toContainText('Read-only');
    await expect(page.getByTestId('submit')).toBeDisabled();
  });

  test('says when a chat message did not arrive, and sends it again', async ({ page }) => {
    const backend = await setup(page);
    await page.goto(`/pads/${ACTIVE_PAD_ID}`);
    await connected(page);
    backend.deaf = true;
    const box = page.getByRole('textbox', { name: /message/i });
    await box.fill('Can you hear me?');
    await box.press('Enter');
    await expect(page.getByText('Sending…')).toBeVisible();
    for (const ws of backend.sockets) await ws.close({ code: 1006 });
    await expect(page.getByText('Not sent')).toBeVisible({ timeout: 15_000 });
    backend.deaf = false;
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(page.getByText('Not sent')).toHaveCount(0);
    await expect(page.getByText('Sending…')).toHaveCount(0);
    await expect(page.getByText('Can you hear me?')).toHaveCount(1);
  });

  test('gets its editor back although a ticket request failed', async ({ page }) => {
    const link = await collabLink(page);
    const backend = await setup(page);
    await page.goto(`/pads/${ACTIVE_PAD_ID}`);
    await connected(page);
    await link.cut();
    await page.locator('.view-lines').click();
    await page.keyboard.type('x');
    backend.fail(/POST .*\/ws-ticket$/, 503, DOWN, 2);
    link.restore();
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved', {
      timeout: 40_000,
    });
    await connected(page);
  });
});

test('a pad opened again from inside the site is fetched again', async ({ page }) => {
  const backend = await setup(page);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
  await page.goto('/software/interviews');
  await page.locator(`a[href="/pads/${ACTIVE_PAD_ID}"]`).first().click();
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
  await page.locator('header a[href*="/interviews"], header a[href="/"]').first().click();
  await expect(page).not.toHaveURL(/pads/);
  // Nobody is connected, so only a new request can tell.
  backend.store(makeMessage({ role: 'interviewer', text: 'Said while you were away.' }));
  backend.failSockets = true;
  await page.goBack();
  await expect(page.getByText('Said while you were away.').first()).toBeVisible();
});

const SIGNED_OUT = { error: { code: 'unauthorized', message: 'Sign in required' } };
const comeBackToTheTab = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));

test('answering offline says so at once, and works when the connection is back', async ({
  page,
}) => {
  await setup(page);
  await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
  await page.getByRole('radio', { name: /page fault/ }).click();
  await page.context().setOffline(true);
  await page.route(/\/answers$/, (r) => r.abort('internetdisconnected'));
  await expect(page.getByText(/^You are offline/)).toBeVisible();
  await page.getByTestId('quiz-primary').click();
  await expect(page.getByText(/^Could not reach the server/)).toBeVisible();
  await page.unroute(/\/answers$/);
  await page.context().setOffline(false);
  await expect(page.getByText(/^You are offline/)).toHaveCount(0);
  await page.getByTestId('quiz-primary').click();
  await expect(page.getByRole('region', { name: 'Feedback' })).toContainText('Correct');
});

test('a save refused because the session ended keeps the page until it is back', async ({
  page,
}) => {
  const backend = await setup(page);
  await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
  const choice = page.getByRole('radio', { name: /page fault/ });
  await choice.click();
  backend.fail(/POST .*\/answers$/, 401, SIGNED_OUT);
  await page.getByTestId('quiz-primary').click();
  const notice = page.getByTestId('signed-out');
  await expect(notice.getByRole('link', { name: 'Sign in' })).toHaveAttribute('target', '_blank');
  await expect(choice).toHaveAttribute('aria-checked', 'true');

  // Still signed out.
  backend.fail(/GET \/api\/me$/, 401, SIGNED_OUT);
  await comeBackToTheTab(page);
  await expect.poll(() => backend.failures.every((f) => f.times === 0)).toBe(true);
  await expect(notice).toBeVisible();
  await expect(choice).toBeVisible();

  await comeBackToTheTab(page);
  await expect(notice).toHaveCount(0);
  await page.getByTestId('quiz-primary').click();
  await expect(page.getByRole('region', { name: 'Feedback' })).toContainText('Correct');
});

test('a pad says that the user was signed out, and reconnects once they are back', async ({
  page,
}) => {
  const backend = await setup(page);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
  backend.fail(/POST .*\/ws-ticket$/, 401, SIGNED_OUT);
  for (const ws of backend.sockets) await ws.close({ code: 1006 });
  await expect(page.getByRole('button', { name: /^Signed out/ })).toBeVisible();
  await expect(page.getByTestId('signed-out')).toBeVisible();
  await comeBackToTheTab(page);
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
});
