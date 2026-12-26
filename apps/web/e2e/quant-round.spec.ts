import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID, aiKeyStatus, ENDED_PAD_ID, uuid } from './fixtures';
import { LINES, QUANT_ENDED_PAD_ID, QUANT_PAD_ID, ROUND_BANK } from './fixtures-quant-round';
import { setup } from './helpers';
import type { MockBackend } from './mock-api';

const heading = (page: Page) => page.getByTestId('round-heading');
const message = (page: Page) => page.getByLabel('Message', { exact: true });

async function say(page: Page, text: string) {
  await message(page).fill(text);
  await message(page).press('Enter');
}

async function openQuantPad(page: Page, configure?: (b: MockBackend) => void, id = QUANT_PAD_ID) {
  const b = await setup(page, configure);
  await page.goto(`/pads/${id}`);
  await expect(page.getByTestId('quant-workspace')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible();
  return b;
}

const quantStarts = (b: MockBackend) =>
  b.requests.filter((r) => r.method === 'POST' && r.path === '/api/pads/quant');
const interviewStarts = (b: MockBackend) =>
  b.requests.filter((r) => r.method === 'POST' && r.path === '/api/interviews');

const katexLoaded = (page: Page) =>
  page.evaluate(async () => {
    const css = [...document.styleSheets].some((s) => {
      try {
        return [...s.cssRules].some((r) => r.cssText.includes('KaTeX_Main'));
      } catch {
        return false;
      }
    });
    const scripts = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => n.includes('/_next/') && n.endsWith('.js'));
    const texts = await Promise.all(scripts.map((s) => fetch(s).then((r) => r.text())));
    return { css, js: texts.some((t) => t.includes('KaTeX parse error')) };
  });

const PROMPT_1 = ROUND_BANK['prob-dice-eight']?.prompt ?? '';

test.describe('starting a round', () => {
  test('a questions stage opens its pad, where the interviewer greets and asks', async ({
    page,
  }) => {
    const b = await setup(page, (x) => {
      x.quant.autoStart = false;
    });
    await page.goto('/quant/interviews?preset=researcher');
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId('round-pending')).toContainText(
      'The interviewer is about to start',
    );
    b.quant.start(new URL(page.url()).pathname.split('/').at(-1) as string);
    await expect(page.getByTestId('proactive-message').first()).toContainText(LINES.greeting);
    await expect(heading(page)).toHaveText('Question 1 of 4');
    await expect(page.getByTestId('question-message')).toContainText(PROMPT_1.slice(0, 20));
    await expect(page.getByTestId('question-topic')).toHaveText('Probability');
    await expect(page.getByTestId('quant-badge')).toHaveText('Quant');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probability, Statistics');
    await page.goto('/quant/interviews');
    await expect(
      page.getByRole('radiogroup', { name: 'Presets' }).getByRole('radio', { name: /^Researcher/ }),
    ).toBeChecked();
    expect(interviewStarts(b)).toHaveLength(1);
    expect(quantStarts(b)).toHaveLength(0);
  });
});

test.describe('the quant pad', () => {
  test('at 1440: question, conversation and scratchpad; no editor, runs or language', async ({
    page,
  }) => {
    const monaco: string[] = [];
    page.on('request', (r) => r.url().includes('/monaco/') && monaco.push(r.url()));
    const b = await openQuantPad(page);
    await expect(heading(page)).toHaveText('Question 1 of 4');
    const prompt = page.getByTestId('question-prompt');
    await expect(prompt.locator('.katex').first()).toBeVisible();
    await expect(page.getByTestId('question-timer').first()).toHaveText(/\d+:\d\d/);
    await expect(page.getByTestId('quant-badge')).toHaveText('Quant');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trader quant round');
    const q = await page.getByTestId('question-panel').boundingBox();
    const chat = await page.getByRole('region', { name: 'Interviewer chat' }).boundingBox();
    const scratch = await page.getByRole('textbox', { name: 'Scratchpad' }).boundingBox();
    expect(q && chat && scratch && q.x < chat.x && chat.x < scratch.x).toBe(true);
    await expect(page.getByTestId('question-message')).toHaveCount(1);
    await expect(page.getByTestId('question-topic')).toHaveText('Probability');
    expect(b.requests.filter((r) => r.path === '/api/quiz/topics')).toEqual([]);
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveCount(0);
    await expect(page.getByTestId('run-file')).toHaveCount(0);
    await expect(page.getByTestId('submit')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Editor settings' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Keyboard shortcuts' })).toHaveCount(0);
    await expect(page.locator('.monaco-editor')).toHaveCount(0);
    await page.getByRole('button', { name: 'Interviewer options' }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Often' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /Turn the interviewer off/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Whiteboard' }).click();
    await expect(page.getByRole('tab', { name: 'Whiteboard' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.getByRole('tab', { name: 'Scratchpad' }).click();
    await page.getByRole('textbox', { name: 'Scratchpad' }).fill('36 outcomes, 5 good');
    expect(monaco).toEqual([]);
    expect(b.received.some((e) => e.type === 'language')).toBe(false);
  });

  test('a scratchpad dragged shut comes back from the top bar', async ({ page }) => {
    await openQuantPad(page);
    const pad = page.getByRole('textbox', { name: 'Scratchpad' });
    await expect(pad).toBeInViewport();
    const box = await page.getByRole('separator').last().boundingBox();
    if (!box) throw new Error('no handle');
    await page.mouse.move(box.x, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 700, box.y + 200, { steps: 8 });
    await page.mouse.up();
    await expect(pad).not.toBeInViewport();
    const toggle = page.getByRole('button', { name: 'Scratchpad panel' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(pad).toBeInViewport({ ratio: 1 });
  });

  test('at 390: question, scratchpad and chat panes, the question kept above the chat', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const b = await openQuantPad(page);
    const tabs = page.getByRole('tablist', { name: 'Pad sections' });
    await expect(tabs.getByRole('tab')).toHaveText(['Question', 'Scratchpad', 'Chat']);
    await expect(tabs.getByRole('tab', { name: 'Chat' })).toHaveAttribute('aria-selected', 'true');
    const strip = page.getByTestId('question-strip');
    await expect(strip).toContainText('Question 1 of 4');
    await expect(strip.locator('.katex').first()).toBeVisible();
    await strip.click();
    await expect(tabs.getByRole('tab', { name: 'Question' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByTestId('question-prompt')).toBeVisible();
    await tabs.getByRole('tab', { name: 'Scratchpad' }).click();
    await expect(page.getByRole('textbox', { name: 'Scratchpad' })).toBeVisible();
    await b.quant.close(QUANT_PAD_ID);
    await expect(page.getByTestId('question-unread')).toBeVisible();
    await expect(page.getByTestId('chat-tab-unread')).toHaveText('2');
    await tabs.getByRole('tab', { name: 'Question' }).click();
    await expect(heading(page)).toHaveText('Question 2 of 4');
    await expect(page.getByTestId('question-unread')).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  });

  test('a round played through: hint, close, timeout, the round finishing, the report', async ({
    page,
  }) => {
    const b = await setup(page);
    await page.goto('/quant/interviews?preset=quant-round');
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await expect(heading(page)).toHaveText('Question 1 of 4', { timeout: 20_000 });
    const id = new URL(page.url()).pathname.split('/')[2] ?? '';
    await expect(page.getByTestId('proactive-message').first()).toContainText('thanks for joining');

    await say(page, 'hint: I am not sure where to start');
    await expect(page.getByTestId('hints-given')).toHaveText('1 hint so far');
    const hint = page.getByTestId('interviewer-message').last();
    await expect(hint).toContainText('count the outcomes rather than the sums');
    await expect(hint.locator('.katex').first()).toBeVisible();
    await say(page, 'So 36 outcomes in all.');
    await expect(page.getByTestId('interviewer-message').last()).toContainText('conditioning on');
    await expect(heading(page)).toHaveText('Question 1 of 4');

    await say(page, 'answer: 5/36');
    await expect(heading(page)).toHaveText('Question 2 of 4');
    await expect(page.getByTestId('question-message')).toHaveCount(2);
    await expect(page.getByTestId('question-message').last()).toContainText('Question 2');
    await expect(page.getByTestId('question-message').last()).toContainText('two ropes');
    await expect(page.getByTestId('hints-given')).toHaveCount(0);
    const earlier = page.getByTestId('earlier-questions');
    await expect(earlier.locator('details')).toHaveCount(1);
    await expect(earlier.getByText('Two fair six-sided dice')).toBeHidden();
    await earlier.getByText('Question 1').click();
    await expect(earlier.getByText('Two fair six-sided dice')).toBeVisible();

    await b.quant.nudge(id);
    const timer = page.getByTestId('question-timer').first();
    await expect(timer).toHaveAttribute('data-over', 'true');
    await expect(timer).toContainText('over time');
    await b.quant.timeout(id);
    await expect(heading(page)).toHaveText('Question 3 of 4');
    await expect(page.getByTestId('proactive-message').last()).toContainText(LINES.timeout);
    await expect(earlier.locator('details')).toHaveCount(2);
    await expect(earlier.getByTestId('question-closed-by')).toHaveText(['Timed out']);
    await expect(
      earlier.locator('details').first().getByTestId('question-closed-by'),
    ).toBeVisible();
    await say(page, 'follow me: E = 7?');
    await expect(page.getByTestId('interviewer-message').last()).toContainText('weighted');

    await b.quant.finish(id);
    await expect(heading(page)).toHaveText('Round finished');
    await expect(page.getByTestId('proactive-message').last()).toContainText(
      "That's the last question",
    );
    await expect(page.getByTestId('question-timer')).toHaveCount(0);
    await page.getByRole('button', { name: 'End and see the report' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${id}/report$`));
    const reviews = page.getByTestId('question-review');
    await expect(reviews).toHaveCount(4);
    await expect(reviews.getByTestId('review-status')).toHaveText([
      'Answered',
      'Timed out',
      'Answered',
      'Answered',
    ]);
    await expect(reviews.first().getByTestId('review-hints')).toHaveText('1 of 2 hints');
    await expect(page.getByTestId('quant-stats')).toContainText('3 of 4');
    expect(b.quant.log.filter((l) => !l.ok)).toEqual([]);
  });

  test('on a phone: a hint and moving on are one tap away, and the end follows in the chat', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const b = await openQuantPad(page);
    const sent = () => b.received.flatMap((e) => (e.type === 'chat.send' ? [e.text] : []));
    const quick = page.getByTestId('quick-replies');
    await quick.getByRole('button', { name: 'Hint' }).click();
    await expect.poll(sent).toEqual(['Could I have a hint?']);
    await expect(quick.getByRole('button', { name: 'Move on' })).toBeEnabled();
    await page.screenshot({ path: 'e2e/.screens/quant-quick-390.png' });
    await quick.getByRole('button', { name: 'Move on' }).click();
    await expect.poll(sent).toHaveLength(2);
    await b.quant.finish(QUANT_PAD_ID);
    await expect(quick).toHaveCount(0);
    const strip = page.getByTestId('question-strip');
    await expect(strip).toContainText('Round finished');
    await page.screenshot({ path: 'e2e/.screens/quant-finished-390.png' });
    await strip.getByRole('button', { name: 'End and see the report' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${QUANT_PAD_ID}/report$`));
  });

  test('ending mid-round leaves the open question unfinished and the rest not reached', async ({
    page,
  }) => {
    await openQuantPad(page);
    await page.getByRole('button', { name: 'End interview' }).click();
    const dialog = page.getByRole('dialog', { name: 'End the interview?' });
    await expect(dialog).toContainText('Questions done');
    await expect(dialog).toContainText('0 of 4');
    await expect(dialog.getByTestId('end-round-note')).toContainText(
      'Question 1 is still open: ending now leaves it unfinished and the rest unasked.',
    );
    await expect(dialog).not.toContainText('Submissions');
    await dialog.getByRole('button', { name: 'End and see report' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${QUANT_PAD_ID}/report$`));
    await expect(page.getByTestId('question-review').getByTestId('review-status')).toHaveText([
      'Unfinished',
      'Not reached',
      'Not reached',
      'Not reached',
    ]);
  });

  test('math is typeset in the question panel and in chat; candidate text stays as typed', async ({
    page,
  }) => {
    await openQuantPad(page);
    await expect(page.getByTestId('question-prompt').locator('.katex')).toHaveCount(1);
    await expect(page.getByTestId('question-message').locator('.katex')).toHaveCount(1);
    await say(page, 'Is it $5/36$ then?');
    await expect(page.getByTestId('interviewer-message').last().locator('.katex')).toHaveCount(1);
    await expect(page.getByText('Is it $5/36$ then?')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.fonts].some((f) => f.family === 'KaTeX_Main' && f.status === 'loaded'),
        ),
      )
      .toBe(true);
  });

  test('a reconnect brings the current question and the messages missed meanwhile', async ({
    page,
  }) => {
    const b = await openQuantPad(page);
    await expect(heading(page)).toHaveText('Question 1 of 4');
    b.quant.muted = true;
    await b.quant.close(QUANT_PAD_ID);
    await page.waitForTimeout(300);
    await expect(heading(page)).toHaveText('Question 1 of 4');
    b.quant.muted = false;
    for (const ws of b.sockets) await ws.close({ code: 4000, reason: 'dropped' });
    await expect(heading(page)).toHaveText('Question 2 of 4', { timeout: 15_000 });
    await expect(page.getByTestId('question-prompt')).toContainText('two ropes');
    await expect(page.getByTestId('question-message')).toHaveCount(2);
  });

  for (const order of ['after', 'before'] as const) {
    test(`round.updated ${order} its messages ends in the same place`, async ({ page }) => {
      const b = await openQuantPad(page, (x) => {
        x.quant.roundFirst = order === 'before';
      });
      await b.quant.close(QUANT_PAD_ID);
      await expect(heading(page)).toHaveText('Question 2 of 4');
      await expect(page.getByTestId('question-message')).toHaveCount(2);
      await expect(page.getByTestId('question-message').last()).toContainText('Question 2');
      await expect(page.getByTestId('earlier-questions').locator('details')).toHaveCount(1);
    });
  }

  test('an older round.updated arriving late is ignored', async ({ page }) => {
    const b = await openQuantPad(page);
    const before = b.quant.view(QUANT_PAD_ID);
    await b.quant.close(QUANT_PAD_ID);
    await expect(heading(page)).toHaveText('Question 2 of 4');
    if (!before) throw new Error('no round');
    b.push({ type: 'round.updated', round: before });
    await page.waitForTimeout(400);
    await expect(heading(page)).toHaveText('Question 2 of 4');
    await expect(page.getByTestId('earlier-questions').locator('details')).toHaveCount(1);
  });

  test('voice says where the question is instead of reading its LaTeX', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__spoken = [];
      w.SpeechRecognition = class {
        continuous = false;
        interimResults = true;
        lang = 'en';
        onresult = null;
        onend = null;
        onerror = null;
        onstart = null;
        onspeechstart = null;
        start() {}
        stop() {}
        abort() {}
      };
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          speaking: false,
          getVoices: () => [],
          cancel() {},
          speak(u: { text: string; onstart?: () => void; onend?: () => void }) {
            (w.__spoken as string[]).push(u.text);
            u.onstart?.();
            setTimeout(() => u.onend?.(), 20);
          },
        },
      });
    });
    const id = uuid(1301);
    const b = await openQuantPad(
      page,
      (b) => {
        b.quant.seed({
          id,
          path: 'trader',
          durationMin: 20,
          startedAt: new Date().toISOString(),
          script: [],
          voice: true,
        });
      },
      id,
    );
    await expect(page.getByTestId('voice-bar')).toBeVisible();
    await expect(heading(page)).toHaveText('Question 1 of 3');
    const spoken = () =>
      page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
    await expect.poll(spoken).toEqual([LINES.greeting, 'Question 1 is on your screen.']);
    await b.quant.hint(id, 'Try $P(A \\mid B) = \\frac{1}{6}$ first; **each** win pays \\$10.');
    await expect
      .poll(spoken)
      .toEqual([
        LINES.greeting,
        'Question 1 is on your screen.',
        'Try the probability of A given B equals 1 over 6 first; each win pays 10 dollars.',
      ]);
    await expect(page.getByTestId('proactive-message').last().locator('.katex')).toHaveCount(1);

    const dropped = uuid(1302);
    await b.quant.streamDeltas(dropped, 'Let me think about');
    await expect(page.getByTestId('streaming-message')).toContainText('Let me think about');
    b.quant.discard(dropped);
    await expect(page.getByTestId('streaming-message')).toHaveCount(0);
    const posted = uuid(1303);
    await b.quant.streamDeltas(posted, 'Good. Is that $\\frac{1}{6}$ final?');
    await b.quant.hint(id, 'Good. Is that $\\frac{1}{6}$ final?', posted);
    await expect.poll(async () => (await spoken()).length).toBe(4);
    await page.waitForTimeout(300);
    expect((await spoken()).slice(3)).toEqual(['Good. Is that 1 over 6 final?']);
  });

  test('a streamed message appears as it is written, half-written math held back, and the posted one replaces it', async ({
    page,
  }) => {
    const b = await openQuantPad(page);
    const streaming = page.getByTestId('streaming-message');
    const id = uuid(1310);
    await b.quant.streamDeltas(id, 'Think about $\\frac{5}{');
    await expect(streaming).toContainText('Think about');
    await expect(streaming).not.toContainText('frac');
    await expect(streaming.locator('.katex, .katex-error')).toHaveCount(0);
    await b.quant.streamDeltas(id, '36}$ first, then');
    await expect(streaming.locator('.katex')).toHaveCount(1);
    await expect(streaming).toContainText('first, then');
    const text = 'Think about $\\frac{5}{36}$ first, then the complement.';
    await b.quant.hint(QUANT_PAD_ID, text, id);
    await expect(streaming).toHaveCount(0);
    const posted = page.getByTestId('proactive-message').filter({ hasText: 'the complement' });
    await expect(posted).toHaveCount(1);
    await expect(posted.locator('.katex')).toHaveCount(1);
    await expect(page.getByText(/Think about/)).toHaveCount(1);
  });

  test('a streamed message that is discarded disappears, and a reply streams in its place', async ({
    page,
  }) => {
    const b = await openQuantPad(page);
    const streaming = page.getByTestId('streaming-message');
    const id = uuid(1320);
    await b.quant.streamDeltas(id, 'Before you answer, what is');
    await expect(streaming).toContainText('Before you answer');
    b.quant.discard(id);
    await expect(streaming).toHaveCount(0);
    await expect(page.getByText('Before you answer')).toHaveCount(0);

    b.quant.streamMessages = true;
    b.quant.streamChunkMs = 60;
    await say(page, 'hint please');
    await expect(streaming).toBeVisible();
    await expect(streaming).toHaveCount(0, { timeout: 10_000 });
    await expect(
      page
        .getByTestId('interviewer-message')
        .filter({ hasText: 'count the outcomes rather than the sums' }),
    ).toHaveCount(1);
  });

  test('runs and language changes are refused for a quant pad', async ({ page }) => {
    await openQuantPad(page);
    const status = (path: string, body: unknown, method = 'POST') =>
      page.evaluate(
        async ([p, b, m]) =>
          (
            await fetch(p as string, {
              method: m as string,
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(b),
            })
          ).json(),
        [path, body, method] as const,
      );
    expect(
      await status(`/api/pads/${QUANT_PAD_ID}/runs`, {
        mode: 'file',
        language: 'python',
        source: 'print(1)',
      }),
    ).toMatchObject({ error: { code: 'wrong_format' } });
    expect(await status(`/api/pads/${QUANT_PAD_ID}`, { language: 'cpp' }, 'PATCH')).toMatchObject({
      error: { code: 'wrong_format' },
    });
  });
});

test.describe('the quant report', () => {
  test('scores the round and reviews every question, with its status and solution', async ({
    page,
  }) => {
    const b = await setup(page);
    await page.goto(`/pads/${QUANT_ENDED_PAD_ID}/report`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trader quant round');
    await expect(page.getByTestId('quant-badge')).toHaveText('Quant');
    const header = page.locator('header').filter({ hasText: 'Quant round report' });
    await expect(header).not.toContainText('Python');

    const stats = page.getByTestId('quant-stats');
    await expect(stats).toContainText('Answered');
    await expect(stats).toContainText('1 of 4');
    await expect(stats).toContainText('3 asked · 1 timed out · 1 not reached');
    await expect(stats).toContainText('Mean score');
    await expect(stats).toContainText('Hints used');
    for (const label of ['Runs', 'Submissions', 'Result'])
      await expect(page.getByText(label, { exact: true })).toHaveCount(0);

    const assessment = page.getByRole('region', { name: 'Assessment' });
    await expect(assessment.locator('meter')).toHaveCount(5);
    await expect(assessment.locator('li .text-sm.font-medium')).toHaveText([
      'Structuring',
      'Correctness',
      'Communication',
      'Speed',
      'Independence',
    ]);
    await expect(assessment.locator('.katex').first()).toBeVisible();
    for (const text of ['The one finished answer', 'Counts outcomes', 'Say the answer']) {
      const item = page.locator('li', { hasText: text });
      await expect(item.locator('.katex')).toHaveCount(1);
      await expect(item).not.toContainText('$');
    }

    const reviews = page.getByTestId('question-review');
    await expect(reviews.getByTestId('review-status')).toHaveText([
      'Answered',
      'Timed out',
      'Unfinished',
      'Not reached',
    ]);
    const [first, second, third, fourth] = [0, 1, 2, 3].map((i) => reviews.nth(i));
    if (!first || !second || !third || !fourth) throw new Error('four reviews');
    await expect(first.getByTestId('review-score')).toHaveText('85%');
    await expect(first.getByTestId('review-hints')).toHaveText('0 of 2 hints');
    await expect(first.getByTestId('review-time')).toHaveText('1:09 of 7:13');
    await expect(first.getByTestId('review-prompt').locator('.katex')).toHaveCount(1);
    await expect(first.getByTestId('review-solution').locator('.katex')).toHaveCount(1);
    await expect(first.getByTestId('review-verdict').locator('.katex').first()).toBeVisible();
    await expect(second.getByTestId('review-hints')).toHaveText('2 of 3 hints');
    await expect(second.getByTestId('review-time')).toContainText('(over time)');
    await expect(second).toContainText('Key points');
    await expect(third.getByTestId('review-score')).toHaveText('20%');
    await expect(third.getByTestId('review-solution')).toContainText('7 (dollars)');
    await expect(fourth).toContainText('The round ended before this one');
    await expect(fourth.getByText('Put-call parity')).toBeHidden();
    await fourth.getByText('Question 4').click();
    await expect(fourth.getByText(/Put-call parity/)).toBeVisible();
    await expect(fourth.getByTestId('source-link')).toHaveAttribute(
      'href',
      /^\/quiz\/topics\/[a-z-]+\?question=[a-z0-9-]+$/,
    );
    await expect(first.getByRole('link', { name: 'Question 1' })).toHaveAttribute(
      'href',
      /^\/quiz\/topics\/probability\?question=[a-z0-9-]+$/,
    );
    await expect(first).toContainText('· Probability');
    await expect(fourth).toContainText('· Options & finance');
    expect(b.requests.filter((r) => r.path === '/api/quiz/topics')).toEqual([]);

    const playback = page.getByRole('region', { name: 'Playback' });
    await expect(playback.getByRole('tablist', { name: 'Buffer' })).toHaveCount(0);
    await expect(playback.getByText('Follow active language')).toHaveCount(0);
    await expect(page.getByTestId('playback-code')).toContainText('Q1: pairs summing to 8');
    await expect(playback.getByTestId('question-event')).toHaveText([
      'Question 1 of 4',
      'Question 2 of 4',
      'Question 3 of 4',
    ]);
    await expect(playback.getByRole('list').locator('.katex').first()).toBeVisible();

    const said = first.getByTestId('review-said');
    await said.getByText('What you said').click();
    await expect(said.getByRole('listitem')).toHaveCount(1);
    await expect(said).toContainText('Five ordered pairs give 8 out of 36, so 5/36.');
    await expect(second.getByTestId('review-said')).toContainText('What you said2');
    await expect(fourth.getByTestId('review-said')).toHaveCount(0);
    await first.screenshot({ path: 'e2e/.screens/quant-said.png' });
    const code = page.getByTestId('playback-code');
    await said.getByRole('button', { name: 'Play from here' }).click();
    await expect(playback).toBeInViewport();
    await expect(code).not.toContainText('E = sum');
    await playback.getByRole('button', { name: 'Pause' }).click();
  });
});

test('a past quant pad links each earlier question to the bank', async ({ page }) => {
  await setup(page);
  await page.goto(`/pads/${QUANT_ENDED_PAD_ID}`);
  const earlier = page.getByTestId('earlier-questions').getByRole('listitem');
  await earlier.first().locator('summary').click();
  await expect(earlier.first().getByTestId('source-link')).toHaveAttribute(
    'href',
    /^\/quiz\/topics\/[a-z-]+\?question=[a-z0-9-]+$/,
  );
});

test.describe('formats kept apart', () => {
  test('a coding pad and its report load no KaTeX; a quant pad loads no Monaco', async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await setup(page);

    await page.goto(`/pads/${ACTIVE_PAD_ID}`);
    await expect(page.locator('.view-lines')).toContainText('class Solution', { timeout: 20_000 });
    expect(await katexLoaded(page)).toEqual({ css: false, js: false });
    expect(requests.some((u) => u.includes('/monaco/'))).toBe(true);

    await page.goto(`/pads/${ENDED_PAD_ID}/report`);
    await expect(page.getByText('Strengths')).toBeVisible();
    await expect(page.getByTestId('playback-code')).toContainText('LRUCache');
    expect(await katexLoaded(page)).toEqual({ css: false, js: false });

    requests.length = 0;
    await page.goto(`/pads/${QUANT_PAD_ID}`);
    await expect(page.getByTestId('question-prompt').locator('.katex')).toHaveCount(1);
    await page.getByRole('tab', { name: 'Whiteboard' }).click();
    await page.waitForTimeout(500);
    expect(await katexLoaded(page)).toEqual({ css: true, js: true });
    expect(requests.filter((u) => u.includes('/monaco/'))).toEqual([]);
    await expect(page.locator('.monaco-editor')).toHaveCount(0);

    await page.goto(`/pads/${QUANT_ENDED_PAD_ID}/report`);
    await expect(page.getByTestId('quant-review').locator('.katex').first()).toBeVisible();
  });

  test('Quant’s Interviews shows a quant pad as Quant with its path, never as a language', async ({
    page,
  }) => {
    await setup(page, (b) => b.quant.listOnDashboard());
    await page.goto('/quant/interviews');
    const active = page.getByRole('region', { name: 'In progress' });
    const row = active.getByRole('listitem').filter({ hasText: 'Trader quant round' });
    await expect(row.getByTestId('quant-badge')).toHaveText('Quant · Trader');
    await expect(row).not.toContainText('Python');
    await page.goto('/quant/interviews?view=history');
    const table = page.getByRole('table', { name: 'Finished interviews' });
    const ended = table.getByRole('row').filter({ hasText: 'Trader quant round' });
    await expect(ended.getByTestId('quant-badge')).toHaveText('Quant · Trader');
    await expect(ended).not.toContainText('Python');
    await expect(ended.getByTestId('recommendation')).toHaveText('Lean hire');
    await page.goto('/software/interviews?view=history');
    await expect(table.getByRole('row').filter({ hasText: 'LRU Cache' })).toContainText('Python');
    await expect(table.getByRole('row').filter({ hasText: 'Trader quant round' })).toHaveCount(0);
  });
});

const QUANT_WAITING_ID = '7c1f3a52-0000-4000-8000-00000000a001';

test.describe('the clock', () => {
  test('is the server’s, whatever the device says', async ({ page }) => {
    await page.addInitScript(() => {
      const real = Date.now.bind(Date);
      Date.now = () => real() + 8 * 60_000;
    });
    await openQuantPad(page);
    const timer = page.getByTestId('question-timer').first();
    await expect(timer).toHaveText(/^[3-7]:\d\d$/);
    await expect(page.getByTestId('timer')).toHaveText(/^2\d:\d\d$/);
  });

  for (const [name, width] of [
    ['a desktop', 1440],
    ['a phone', 390],
  ] as const)
    test(`stands still while the key is rejected, and says so, on ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const b = await openQuantPad(page);
      const timer = page.getByTestId('question-timer').first();
      b.quant.clock(QUANT_PAD_ID, 'pause');
      b.setKey(aiKeyStatus('rejected'));
      await expect(page.getByTestId('ai-key-prompt')).toContainText('The clock has stopped');
      // Each clock is drawn once a second.
      await page.waitForTimeout(1_200);
      const [question, round] = [
        await timer.textContent(),
        await page.getByTestId('timer').textContent(),
      ];
      await page.waitForTimeout(2_500);
      await expect(timer).toHaveText(question ?? '');
      await expect(page.getByTestId('timer')).toHaveText(round ?? '');
      if (width < 1024) await page.getByTestId('question-strip').click();
      const line = page.getByTestId('question-key-needed');
      await expect(line).toContainText('goes on by itself in 10 minutes');
      await expect(line.getByRole('button', { name: 'Update key' })).toBeVisible();
      await page.screenshot({ path: `e2e/.screens/quant-key-${width}.png` });

      b.quant.clock(QUANT_PAD_ID, 'resume');
      b.setKey(aiKeyStatus('missing'));
      await expect(line).toContainText('The clock keeps running');
      await expect(page.getByTestId('question-timer').first()).not.toHaveText(question ?? '');
    });

  test('a round that waits for a key says so, not that it is about to start', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const b = await setup(page, (x) => {
      x.quant.autoStart = false;
      x.setKey(aiKeyStatus('rejected'));
      x.quant.seed({
        id: QUANT_WAITING_ID,
        path: 'trader',
        durationMin: 30,
        startedAt: new Date(Date.now() - 100_000).toISOString(),
        script: [{ at: 2, step: { type: 'pause' } }],
      });
    });
    await page.goto(`/pads/${QUANT_WAITING_ID}`);
    await expect(page.getByTestId('timer')).toHaveText('29:58');
    await page.getByRole('tab', { name: 'Question' }).click();
    await expect(page.getByTestId('round-pending')).toContainText('cannot start yet');
    await expect(page.getByTestId('question-key-needed')).toContainText('with all its time');
    await page.screenshot({ path: 'e2e/.screens/quant-key-pending.png' });
    b.setKey(aiKeyStatus('active'));
    await expect(page.getByTestId('question-key-needed')).toHaveCount(0);
  });
});
