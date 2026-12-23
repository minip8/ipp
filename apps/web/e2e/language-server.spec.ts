import { LspClientMessage, type LspServerMessage } from '@ipp/contracts';
import { expect, test, type WebSocketRoute } from '@playwright/test';
import { ACTIVE_PAD_ID } from './fixtures';
import { setup } from './helpers';

test('the language server completes and underlines, once the editor is used', async ({ page }) => {
  const received: LspClientMessage[] = [];
  await setup(page, (b) => {
    b.languageServer = (ws: WebSocketRoute) => {
      const say = (m: LspServerMessage) => ws.send(JSON.stringify(m));
      const complain = (version: number) =>
        say({
          type: 'diagnostics',
          version,
          items: [
            {
              range: { start: { line: 0, character: 0 }, end: { line: 0, character: 8 } },
              severity: 'error',
              message: 'That is wrong',
            },
          ],
        });
      ws.onMessage((raw) => {
        const m = LspClientMessage.parse(JSON.parse(String(raw)));
        received.push(m);
        if (m.type === 'open') say({ type: 'ready' });
        if (m.type === 'open' || m.type === 'change') complain(m.version);
        else if (m.type === 'completion')
          say({
            type: 'result',
            of: 'completion',
            id: m.id,
            value: {
              incomplete: false,
              items: [
                {
                  label: 'push_back',
                  signature: '(const int &x)',
                  description: 'void',
                  kind: 2,
                  insertText: 'push_back($0)',
                  snippet: true,
                },
              ],
            },
          });
        else say({ type: 'result', of: m.type, id: m.id, value: null } as LspServerMessage);
      });
    };
  });
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await expect(page.locator('.view-lines')).toContainText('class Solution', { timeout: 20_000 });
  expect(received).toEqual([]);

  await page.locator('.view-lines').click();
  await expect(page.locator('.squiggly-error')).not.toHaveCount(0);
  await page.keyboard.press('Control+End');
  await page.keyboard.type('v.');
  await page.locator('.suggest-widget').getByText('push_back').click();
  await expect(page.locator('.view-lines')).toContainText('v.push_back()');
  expect(received).toContainEqual(expect.objectContaining({ type: 'completion', trigger: '.' }));
});
