/** The chat box, the replies in it, and what the browser tab says of them. */
import { REPLY_FAILED } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID } from './fixtures';
import { setup, shoot } from './helpers';

const PHONE = { width: 390, height: 844 };
const box = (page: Page) => page.getByLabel('Message', { exact: true });

async function openPad(page: Page) {
  const backend = await setup(page);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
  return backend;
}

const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (h ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('an unsent message survives a refresh, and is gone once sent', async ({ page }) => {
  await openPad(page);
  await box(page).fill('My idea is a hash map, because');
  await page.reload();
  await expect(box(page)).toHaveValue('My idea is a hash map, because', { timeout: 20_000 });
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
  await box(page).press('Enter');
  await expect(box(page)).toHaveValue('');
  await page.reload();
  await expect(box(page)).toHaveValue('', { timeout: 20_000 });
});

test('code in a reply can be copied, and a failed reply answered with one tap', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const backend = await openPad(page);
  const code = 'for (int i = 0; i < n; ++i) {\n  total += values[i];\n}';
  await backend.streamReply(`Compare it with this loop:\n\n\`\`\`cpp\n${code}\n\`\`\``);
  const block = page.locator('.code-block').last();
  await expect(block.locator('.shiki')).toBeVisible();
  await block.hover();
  await page.getByRole('button', { name: 'Copy code' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await shoot(page, 'chat-code');

  backend.replyText = REPLY_FAILED;
  await box(page).fill('Is this linear?');
  await box(page).press('Enter');
  const again = page.getByRole('button', { name: 'Send again' });
  await expect(again).toBeVisible();
  backend.replyText = 'Yes, one pass.';
  await again.click();
  await expect(page.getByText('Yes, one pass.')).toBeVisible();
  await expect(again).toHaveCount(0);
  expect(backend.received.filter((e) => e.type === 'chat.send').map((e) => e.text)).toEqual([
    'Is this linear?',
    'Is this linear?',
  ]);
});

test('the tab is named after the problem and counts what was said meanwhile', async ({ page }) => {
  const backend = await openPad(page);
  await expect(page).toHaveTitle('Two Sum · interview++');
  await setHidden(page, true);
  await backend.streamReply('How is it going?');
  await expect(page).toHaveTitle('(1) Two Sum · interview++');
  await setHidden(page, false);
  await expect(page).toHaveTitle('Two Sum · interview++');
  await page.getByRole('link', { name: /^Back to/ }).click();
  await expect(page).toHaveTitle(/^Interviews/, { timeout: 20_000 });
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });
  test('the message box fits its text the first time the pane opens', async ({ page }) => {
    await openPad(page);
    await page.getByTestId('pane-tab-chat').click();
    await expect(box(page)).toBeVisible();
    await expect
      .poll(() => box(page).evaluate((el) => el.clientHeight - el.scrollHeight))
      .toBeGreaterThanOrEqual(0);
    await shoot(page, 'chat-phone');
  });
});
