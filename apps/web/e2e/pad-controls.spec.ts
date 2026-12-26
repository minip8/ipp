/** What the user can take back, stop, prolong or get back in a practice pad. */
import type { PadDetail } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID, RUNS } from './fixtures';
import { setup, shoot } from './helpers';
import type { MockBackend } from './mock-api';

const PHONE = { width: 390, height: 844 };
const code = (page: Page) => page.locator('.view-lines');

async function openPad(page: Page, configure?: (b: MockBackend) => void) {
  const backend = await setup(page, configure);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });
  if ((page.viewportSize()?.width ?? 0) < 1024) await page.getByTestId('pane-tab-code').click();
  await expect(code(page)).toContainText('class Solution', { timeout: 20_000 });
  return backend;
}

async function type(page: Page, text: string) {
  await code(page).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(text);
  await expect(code(page)).toContainText(text);
}

const patchPad = (b: MockBackend, over: Partial<PadDetail['pad']>) => {
  const d = b.pads.get(ACTIVE_PAD_ID);
  if (d) b.pads.set(ACTIVE_PAD_ID, { ...d, pad: { ...d.pad, ...over } });
};

async function drag(page: Page, handle: 'first' | 'last', by: number) {
  const box = await page.getByRole('separator')[handle]().boundingBox();
  if (!box) throw new Error('no handle');
  await page.mouse.move(box.x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + by, box.y + 200, { steps: 8 });
  await page.mouse.up();
}

async function resetCode(page: Page) {
  await page.getByRole('button', { name: 'Reset to starter code' }).click();
  await page.getByRole('button', { name: 'Reset code' }).click();
}

test('a reset can be undone with the keyboard at once, and after a language switch', async ({
  page,
}) => {
  await openPad(page);
  const mark = `kept_${Date.now()}`;
  await type(page, mark);
  await resetCode(page);
  await expect(code(page)).not.toContainText(mark);
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(code(page)).toContainText(mark);

  await resetCode(page);
  await expect(code(page)).not.toContainText(mark);
  for (const name of ['Python', 'C++']) {
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name }).click();
    await expect(page.getByRole('combobox', { name: 'Language' })).toContainText(name);
  }
  await expect(code(page)).toContainText('class Solution {');
  await code(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(code(page)).toContainText(mark);
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });
  test('a reset is undone from the notice', async ({ page }) => {
    await openPad(page);
    const mark = `kept_${Date.now()}`;
    await type(page, mark);
    await resetCode(page);
    await expect(code(page)).not.toContainText(mark);
    await shoot(page, 'pad-reset');
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(code(page)).toContainText(mark);
  });

  test('a refused run says why where it was started', async ({ page }) => {
    const backend = await openPad(page);
    backend.fail(/POST .*\/runs$/, 429, {
      error: { code: 'rate_limited', message: 'Too many runs.', retryAfter: 42 },
    });
    await page.getByTestId('submit').click();
    await expect(page.locator('[data-sonner-toast]')).toContainText('again in 42s.');
    await expect(page.getByTestId('pane-tab-code')).toHaveAttribute('aria-selected', 'true');
  });
});

for (const viewport of [{ width: 1440, height: 900 }, PHONE])
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test('a run can be stopped, and another started at once', async ({ page }) => {
      const backend = await openPad(page, (b) => {
        b.runDelayMs = 20_000;
      });
      await page.getByTestId('run-file').click();
      await expect(page.getByTestId('run-progress')).toBeVisible();
      await shoot(page, 'pad-stop');
      await page.getByTestId('stop-run').click();
      const result = page.getByTestId('run-result');
      await expect(result).toContainText('Stopped');
      await shoot(page, 'pad-stopped');
      backend.runDelayMs = 100;
      if (viewport.width < 1024) await page.getByTestId('pane-tab-code').click();
      await page.getByTestId('run-tests').click();
      await expect(result).toContainText('Accepted');
    });

    test('time that is up is said once, and ten more minutes can be had', async ({ page }) => {
      await openPad(page, (b) =>
        patchPad(b, { startedAt: new Date(Date.now() - 45 * 60_000 + 6000).toISOString() }),
      );
      const notice = page.getByTestId('time-is-up');
      await expect(notice).toBeVisible({ timeout: 20_000 });
      await shoot(page, 'pad-time-up');
      await notice.getByRole('button', { name: '10 more minutes' }).click();
      await expect(notice).toHaveCount(0);
      const timer = page.getByTestId('timer');
      await expect(timer).toHaveText(/^9:\d\d$/);
      await timer.click();
      await page.getByRole('menuitem', { name: '10 more minutes' }).click();
      await expect(timer).toHaveText(/^19:\d\d$/);
    });

    test('an interviewer stopped by the daily limit says so until it is raised', async ({
      page,
    }) => {
      const backend = await openPad(page);
      if (viewport.width < 1024) await page.getByTestId('pane-tab-chat').click();
      backend.pauseInterviewer({ resetsAt: new Date(Date.now() + 3_600_000).toISOString() });
      const paused = page.getByTestId('interviewer-paused');
      await expect(paused).toContainText('daily AI limit reached');
      await shoot(page, 'pad-paused');
      await paused.getByRole('button', { name: 'Change the limit' }).click();
      await expect(page.getByRole('dialog', { name: 'Your daily AI limit' })).toBeVisible();
      await shoot(page, 'pad-paused-dialog');
      backend.pauseInterviewer(null);
      await expect(paused).toHaveCount(0);
    });

    test('ending says when the code changed since the submission, and submits it', async ({
      page,
    }) => {
      const backend = await openPad(page);
      const end = async () => {
        if (viewport.width < 1024) {
          await page.getByRole('button', { name: 'More actions' }).click();
          await page.getByRole('menuitem', { name: 'End interview' }).click();
        } else await page.getByRole('button', { name: 'End interview' }).click();
        return page.getByRole('dialog', { name: 'End the interview?' });
      };
      const keepGoing = () => page.getByRole('button', { name: 'Keep going' }).click();
      const submitFirst = page.getByRole('button', { name: 'Submit first' });
      await resetCode(page);
      await end();
      await expect(submitFirst).toHaveCount(0);
      await keepGoing();
      backend.nextRun = (id) => RUNS.submitPartial(id);
      await page.getByTestId('submit').click();
      await expect(page.getByTestId('run-result')).toContainText('Wrong answer');
      if (viewport.width < 1024) await page.getByTestId('pane-tab-code').click();
      await end();
      await expect(page.getByTestId('code-changed')).toHaveCount(0);
      await keepGoing();
      await type(page, '// fixed');
      await end();
      await expect(page.getByTestId('code-changed')).toBeVisible();
      await shoot(page, 'pad-end-changed');
      backend.nextRun = (id) => RUNS.submitAccepted(id);
      await submitFirst.click();
      await expect(page.getByTestId('run-result')).toContainText('Accepted');
      await end();
      await expect(page.getByTestId('code-changed')).toHaveCount(0);
    });

    test('custom tests: errors by type once a field was left, then judged and kept', async ({
      page,
    }) => {
      const backend = await openPad(page);
      if (viewport.width < 1024) await page.getByTestId('pane-tab-console').click();
      const inputTab = page.getByRole('tab', { name: /Input/ });
      await inputTab.click();
      await page.getByLabel(/Standard input/).fill('4\n2 7');
      await page.getByRole('tab', { name: /Custom tests/ }).click();
      await page.getByRole('button', { name: 'Add test' }).click();
      const wrong = page.locator('[aria-invalid="true"]');
      await expect(wrong).toHaveCount(0);
      await page.getByLabel('nums').fill('["3", 3]');
      await expect(wrong).toHaveCount(0);
      await page.getByLabel('target').focus();
      await expect(page.getByText('nums must be int[], for example [1,2,3]')).toBeVisible();
      await page.getByLabel('nums').fill('[3, 3]');
      const run = page.getByRole('button', { name: 'Run custom tests' });
      await run.click();
      await expect(page.getByLabel('target')).toBeFocused();
      await expect(wrong).toHaveCount(1);
      await shoot(page, 'pad-custom');
      await page.getByLabel('target').fill('6');
      await page.getByLabel('Expected').fill('[0, 1]');

      backend.fail(/POST .*\/runs$/, 503, {
        error: { code: 'queue_full', message: 'The judge is busy; try again shortly' },
      });
      await run.click();
      await expect(page.getByTestId('run-refused')).toContainText('The judge is busy');
      await expect(page.getByLabel('Expected')).toBeVisible();
      await shoot(page, 'pad-refused');

      backend.nextRun = (id) => {
        const ran = RUNS.customRan(id);
        return {
          ...ran,
          verdict: 'wrong_answer',
          tests: ran.tests.map((t) => ({ ...t, verdict: 'fail' as const })),
        };
      };
      await run.click();
      const result = page.getByTestId('run-result');
      await expect(result).toContainText('Not as expected');
      await expect(page.getByTestId('run-refused')).toHaveCount(0);
      await expect(result).toContainText('[0,1]');
      await shoot(page, 'pad-custom-result');
      expect(backend.requests.findLast((r) => r.path.endsWith('/runs'))?.body).toMatchObject({
        customTests: [{ calls: [{ method: 'twoSum', args: [[3, 3], 6] }], expected: [[0, 1]] }],
      });

      await page.reload();
      if (viewport.width < 1024) await page.getByTestId('pane-tab-console').click();
      await expect(result).toContainText('nums = [3,3]', { timeout: 20_000 });
      await inputTab.click();
      await expect(page.getByLabel(/Standard input/)).toHaveValue('4\n2 7');
    });
  });

test('panels dragged shut have a button that brings them back, with the unread chat on it', async ({
  page,
}) => {
  const backend = await openPad(page);
  const problem = page.getByRole('button', { name: /^Problem panel/ });
  const chat = page.getByRole('button', { name: /^Chat panel/ });
  await expect(chat).toHaveAttribute('aria-pressed', 'true');
  await shoot(page, 'pad-panels-open');
  await drag(page, 'first', -700);
  await drag(page, 'last', 700);
  await expect(problem).toHaveAttribute('aria-pressed', 'false');
  await expect(chat).toHaveAttribute('aria-pressed', 'false');
  await backend.streamReply('Still there?', { kind: 'proactive', intent: 'nudge' });
  await expect(page.getByTestId('hidden-chat-unread')).toHaveText('1');
  await shoot(page, 'pad-panels-shut');

  await page.reload();
  await expect(chat).toHaveAttribute('aria-pressed', 'false', { timeout: 20_000 });
  await problem.click();
  await chat.click();
  await expect(page.getByLabel('Message', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('heading', { name: 'Two Sum' }).last()).toBeInViewport();
  await expect(page.getByTestId('hidden-chat-unread')).toHaveCount(0);

  await page.keyboard.press('ControlOrMeta+J');
  const customTests = page.getByRole('button', { name: 'Add test' });
  await page.getByRole('tab', { name: /Custom tests/ }).click();
  await expect(customTests).toBeInViewport({ ratio: 1 });
});

test('a drawing can be changed after it is drawn, and the board stays as it was left', async ({
  page,
}) => {
  await openPad(page);
  const tab = (name: RegExp) => page.getByRole('tab', { name });
  await tab(/Whiteboard/).click();
  const board = page.getByRole('img', { name: /^Whiteboard with/ });
  await expect(page.getByText('cannot see drawings')).toBeVisible();
  // The letters work at once, without a click on the board.
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: 'Rectangle' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const at = await board.boundingBox();
  if (!at) throw new Error('no board');
  const [x, y] = [at.x + 200, at.y + 160];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y + 80, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('v');
  await page.mouse.click(x, y + 40);
  await page.getByRole('radio', { name: 'Red' }).click();
  const rect = board.locator('g rect[rx="4"]').first();
  await expect(rect).toHaveAttribute('stroke', 'var(--bad)');

  await page.keyboard.press('t');
  await page.mouse.click(x + 200, y);
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('lft');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Select and move' }).click();
  await page.mouse.dblclick(x + 206, y);
  await expect(page.getByRole('textbox', { name: 'Text', exact: true })).toHaveValue('lft');
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('left');
  await shoot(page, 'board-edit');
  await page.keyboard.press('Enter');
  await expect(board.getByText('left', { exact: true })).toBeVisible();
  await expect(board).toHaveAccessibleName('Whiteboard with 2 shapes');

  const kept = await board.evaluate((el) => {
    const e = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, cancelable: true });
    el.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(kept).toBe(true);
  await expect(page.getByRole('button', { name: 'Reset zoom' })).toHaveText('110%');
  await tab(/main\.cpp/).click();
  await tab(/Whiteboard/).click();
  await expect(page.getByRole('button', { name: 'Reset zoom' })).toHaveText('110%');
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(board.getByText('lft', { exact: true })).toBeVisible();
});

test.describe('with a phone keyboard open', () => {
  test.use({ viewport: PHONE, hasTouch: true });
  test('a row of keys indents, types brackets and undoes', async ({ page }) => {
    await openPad(page);
    await code(page).click();
    await page.keyboard.press('ControlOrMeta+End');
    await expect(page.getByRole('toolbar', { name: 'Run' })).toBeVisible();
    await page.evaluate(() => {
      const vv = window.visualViewport;
      if (!vv) throw new Error('no visual viewport');
      Object.defineProperty(vv, 'height', { configurable: true, value: 500 });
      vv.dispatchEvent(new Event('resize'));
    });
    const keys = page.getByRole('toolbar', { name: 'Editor keys' });
    await expect(keys).toBeVisible();
    await expect(page.getByRole('toolbar', { name: 'Run' })).toHaveCount(0);
    const mark = `keys_${Date.now()}`;
    await page.keyboard.press('Enter');
    await keys.getByRole('button', { name: 'Tab' }).tap();
    await page.keyboard.type(mark);
    await keys.getByRole('button', { name: '[', exact: true }).tap();
    await page.keyboard.type('0');
    await expect(code(page)).toContainText(new RegExp(`\\s{4}${mark}\\[0\\]`));
    await shoot(page, 'editor-keys');
    for (let i = 0; i < 6; i++) await keys.getByRole('button', { name: 'Undo' }).tap();
    await expect(code(page)).not.toContainText(mark);
  });
});
