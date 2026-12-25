import { expect, type Page, test } from '@playwright/test';
import { ENDED_PAD_ID, QUIZ_ATTEMPT_ID, REPORT_READY } from './fixtures';
import { QROOM_GUEST, QROOM_HOST, QROOM_PAD_ID, QROOM_TOKEN } from './fixtures-quant-room';
import { setup } from './helpers';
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
