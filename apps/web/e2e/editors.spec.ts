import type { LocalRunDetail } from '@ipp/contracts';
import { expect, test } from '@playwright/test';
import { ENDED_PAD_ID, uuid } from './fixtures';
import { setup, shoot } from './helpers';

const CODE = 'BCDF-2345';

test('approving an editor: the code is shown, and the outcome survives coming back', async ({
  page,
}) => {
  const b = await setup(page, (b) => {
    b.editorCode = CODE;
  });
  await page.goto(`/connect?code=${CODE}`);
  await expect(page.getByTestId('connect-code')).toHaveText(CODE);
  await shoot(page, 'connect-editor');
  await page.getByRole('button', { name: /connect$/ }).click();
  await expect(page.getByText('Your editor is connected')).toBeVisible();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('Your editor is connected')).toBeVisible();
  expect(b.editorDecisions).toEqual([true]);
  await page.reload();
  await expect(page.getByText('This link no longer works')).toBeVisible();
});

test('refusing an editor', async ({ page }) => {
  const b = await setup(page, (b) => {
    b.editorCode = CODE;
  });
  await page.goto(`/connect?code=${CODE}`);
  await page.getByRole('button', { name: 'Refuse' }).click();
  await expect(page.getByText('Not connected')).toBeVisible();
  expect(b.editorDecisions).toEqual([false]);
});

test('the wrong account: sign out, and come back to the same code', async ({ page }) => {
  const b = await setup(page, (b) => {
    b.editorCode = CODE;
  });
  await page.goto(`/connect?code=${CODE}`);
  await page.getByRole('button', { name: 'Use another account' }).click();
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(`/connect?code=${CODE}`)}`);
  expect(b.signedIn).toBe(false);
  await page.getByLabel('Email').fill('grace@example.com');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('connect-code')).toHaveText(CODE);
  expect(b.editorDecisions).toEqual([]);
});

test('disconnecting an editor', async ({ page }) => {
  await setup(page, (b) => {
    const at = new Date().toISOString();
    b.editors = [
      {
        id: '6d8e3c1e-6f0e-4b43-9a53-0d6f0a0f3a11',
        label: 'Visual Studio Code (WSL)',
        createdAt: at,
        lastUsedAt: at,
      },
    ];
  });
  await page.goto('/settings/editors');
  await shoot(page, 'connected-editors');
  await page.getByRole('button', { name: 'Disconnect Visual Studio Code (WSL)' }).click();
  await expect(page.getByText('No editor is connected')).toBeVisible();
  await shoot(page, 'no-editor');
});

const RUN: LocalRunDetail = {
  id: '0b0f7a52-3a60-4a0c-8a2e-6b1f0f7a1c01',
  problemSlug: 'two-sum',
  mode: 'submit',
  language: 'python',
  verdict: 'accepted',
  passed: 12,
  total: 12,
  timeMs: 3,
  ranAt: new Date().toISOString(),
  source: 'class Solution:\n    marker = 1\n',
};

test('runs from the editor on the problem page: open the code, delete one', async ({ page }) => {
  await setup(page, (b) => {
    b.localRuns = [RUN];
  });
  await page.goto('/software/practice/problems/two-sum');
  const card = page.getByTestId('local-runs');
  await expect(card).toContainText('Accepted, 12 of 12');
  await shoot(page, 'local-runs');
  await card.getByRole('button', { name: /^Accepted/ }).click();
  await expect(page.getByRole('dialog')).toContainText('marker = 1');
  await shoot(page, 'local-run-code');
  await page.keyboard.press('Escape');
  await card.getByRole('button', { name: /^Delete run/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete run' }).click();
  await expect(card).toHaveCount(0);
});

test('a run from the editor continues in one new pad, without its code being sent', async ({
  page,
}) => {
  const b = await setup(page, (b) => {
    b.localRuns = [RUN];
  });
  await page.goto('/software/practice/problems/two-sum');
  await page
    .getByTestId('local-runs')
    .getByRole('button', { name: /^Accepted/ })
    .click();
  await page.getByRole('button', { name: 'Continue here' }).dblclick({ delay: 60 });
  await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
  const sent = b.requests.filter((r) => r.path.endsWith('/continue'));
  expect(sent).toEqual([
    { method: 'POST', path: `/api/local-runs/${RUN.id}/continue`, body: null },
  ]);
});

test('runs from the editor are in the practice history', async ({ page }) => {
  await setup(page, (b) => {
    for (const p of b.summaries) if (p.id === ENDED_PAD_ID) p.solo = true;
    b.localRuns = [
      RUN,
      { ...RUN, id: uuid(9001), problemSlug: 'lru-cache', verdict: 'wrong_answer', passed: 3 },
    ];
  });
  await page.goto('/software/practice?view=history');
  const list = page.getByRole('table', { name: 'Problems on your own' });
  const row = list.getByRole('row').filter({ hasText: 'In your editor' });
  await expect(row).toHaveCount(2);
  await expect(row.filter({ hasText: 'Two Sum' })).toContainText('Solved');
  await expect(row.getByRole('button')).toHaveCount(0);
  await shoot(page, 'history-editor-runs');
  await page.setViewportSize({ width: 390, height: 844 });
  await shoot(page, 'history-editor-runs');
  await page.getByRole('link', { name: 'Two Sum' }).first().click();
  await expect(page).toHaveURL('/software/practice/problems/two-sum');
});

test('the finished pads stay when the runs from the editor cannot be loaded', async ({ page }) => {
  const b = await setup(page, (b) => {
    b.failures.push({ match: /local-runs\/days/, status: 500, body: {}, times: 1 });
    for (const p of b.summaries) if (p.id === ENDED_PAD_ID) p.solo = true;
    b.localRuns = [RUN];
  });
  await page.goto('/software/practice?view=history');
  const list = page.getByRole('table', { name: 'Problems on your own' });
  await expect(page.getByTestId('load-error')).toBeVisible();
  await expect(list.getByRole('row').nth(1)).toBeVisible();
  await page.getByTestId('load-error').getByRole('button').click();
  await expect(list.getByRole('row').filter({ hasText: 'In your editor' })).toHaveCount(1);
  expect(b.requests.filter((r) => r.path === '/api/local-runs/days')).toHaveLength(2);
});

test('the problem page opens the problem in an editor', async ({ page }) => {
  await setup(page);
  await page.goto('/software/practice/problems/two-sum');
  const card = page.getByTestId('open-in-editor');
  const path = '://minip8.interview-plus-plus-vscode/problem/two-sum';
  await expect(card.getByRole('link', { name: 'Open in VS Code' })).toHaveAttribute(
    'href',
    `vscode${path}`,
  );
  await card.getByRole('button', { name: 'Open in another editor' }).click();
  await expect(page.getByRole('menuitem', { name: 'Antigravity IDE' })).toHaveAttribute(
    'href',
    `antigravity-ide${path}`,
  );
  await shoot(page, 'open-in-editor');
});

test('for Zed there is a command, with the problem in it where there is one', async ({ page }) => {
  await setup(page);
  await page.goto('/software/practice/problems/two-sum');
  const other = page.getByRole('button', { name: 'Open in another editor' });
  await other.click();
  await page.getByRole('menuitem', { name: 'Zed' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('npx interviewpp@latest two-sum', { exact: true })).toBeVisible();
  await shoot(page, 'open-in-zed');
  await page.keyboard.press('Escape');
  await expect(other).toBeFocused();
  await page.goto('/settings/editors');
  await page.getByRole('button', { name: 'For Zed' }).click();
  await expect(dialog.getByText('npx interviewpp@latest', { exact: true })).toBeVisible();
});
