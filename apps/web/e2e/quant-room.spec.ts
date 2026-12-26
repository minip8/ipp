import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import { aiKeyStatus, GUEST, USER, uuid } from './fixtures';
import {
  QROOM_EMPTY_PAD_ID,
  QROOM_ENDED_PAD_ID,
  QROOM_GUEST,
  QROOM_HOST,
  QROOM_OTHER_HOST,
  QROOM_PAD_ID,
  QROOM_TOKEN,
} from './fixtures-quant-room';
import { expectLockedWhileOpening, setup } from './helpers';
import type { MockBackend } from './mock-api';
import type { RoomScriptLine } from './mock-quant-room';

const HOST_ONLY = [
  '5}{36} \\\\approx',
  'five add up to',
  'Light rope A at both ends',
  'List the pairs that add up to',
  'Why is it the most likely sum',
  'When the first rope burns out',
  'How would you measure',
  'Lighting both ends halves the time',
  'largest eigenvalue',
  'Counted the pairs without help',
  'Roughly two hundred',
  'rb-prob-dice-eight',
  'rb-la-eigen-symmetric',
  '"queue"',
  '"verdict"',
  '"hintRungs"',
];

const connected = (page: Page) =>
  expect(page.getByRole('status', { name: 'Connected' })).toBeVisible({ timeout: 20_000 });

async function openAsHost(
  page: Page,
  o: {
    queue?: string[];
    script?: RoomScriptLine[];
    alone?: boolean;
    configure?: (b: MockBackend) => void;
  } = {},
) {
  const backend = await setup(page, (b) => {
    b.useRoomBank();
    b.quantRooms.seed({
      id: QROOM_PAD_ID,
      token: QROOM_TOKEN,
      members: o.alone ? [QROOM_HOST] : [QROOM_HOST, QROOM_GUEST],
      queue: o.queue,
      script: o.script,
    });
    o.configure?.(b);
  });
  await page.goto(`/pads/${QROOM_PAD_ID}`);
  await connected(page);
  await expect(page.getByTestId('host-desk')).toBeVisible();
  return backend;
}

async function openAsCandidate(page: Page, script: RoomScriptLine[] = []) {
  const backend = await setup(page, (b) => {
    b.useRoomBank();
    b.quantRooms.seed({
      id: QROOM_PAD_ID,
      as: 'candidate',
      owner: QROOM_OTHER_HOST,
      members: [
        QROOM_OTHER_HOST,
        { userId: USER.id, name: USER.name, role: 'collaborator', guest: false },
      ],
      script,
    });
  });
  return backend;
}

async function twoPeople(browser: Browser, queue: string[]) {
  const contexts: BrowserContext[] = [];
  const hostCtx = await browser.newContext();
  contexts.push(hostCtx);
  const hostPage = await hostCtx.newPage();
  const host = await setup(hostPage, (b) => {
    b.useRoomBank();
    b.quantRooms.seed({ id: QROOM_PAD_ID, token: QROOM_TOKEN, members: [QROOM_HOST], queue });
  });
  const candCtx = await browser.newContext();
  contexts.push(candCtx);
  const candPage = await candCtx.newPage();
  const cand = await setup(candPage, (b) => {
    b.signedIn = false;
  });
  host.quantRooms.share(cand, QROOM_PAD_ID, QROOM_TOKEN);
  cand.quantRooms = host.quantRooms;
  const received: string[] = [];
  const push = cand.push.bind(cand);
  cand.push = (e) => {
    received.push(JSON.stringify(e));
    push(e);
  };
  candPage.on('response', async (r) => {
    if (!r.url().includes('/api/')) return;
    try {
      received.push(await r.text());
    } catch {}
  });
  return {
    host,
    hostPage,
    cand,
    candPage,
    received,
    close: async () => {
      for (const c of contexts) await c.close();
    },
  };
}

test.describe('creating a quant room', () => {
  test('from the Quant tab, lines questions up from the bank: filtered, searched, reordered and removed', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.useRoomBank();
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/quant/interviews');
    await page.getByRole('radio', { name: 'Interview someone' }).click();
    await expect(page).toHaveURL(/\/quant\/interviews\?mode=host$/);
    const setupPanel = page.getByTestId('quant-room-setup');
    await expect(setupPanel.getByTestId('setup-queue-empty')).toContainText('Nothing lined up');
    await expect(page.getByTestId('create-quant-room')).toHaveText('Create an empty room');
    await expect(page.getByTestId('create-quant-room')).toBeEnabled();

    const rows = page.getByTestId('bank-row');
    const track = page.getByRole('radiogroup', { name: 'Track' });
    const page1 = page.getByTestId('bank-page');
    await expect(track.getByRole('radio', { checked: true })).toHaveText('Quant');
    await expect(page1).toHaveText('1–9 of 9');
    await expect(rows.first()).toHaveAttribute('data-question', 'rb-prob-dice-eight');
    await expect(rows.last()).toHaveAttribute('data-question', 'rb-py-default-list');
    await track.getByRole('radio', { name: 'Software' }).click();
    await expect(page1).toHaveText('1–3 of 3');
    await expect
      .poll(() => rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-question'))))
      .toEqual(['rb-cpp-vector-reserve', 'rb-py-default-list', 'rb-os-fork-child']);
    await track.getByRole('radio', { name: 'All' }).click();
    await expect(rows.first()).toHaveAttribute('data-question', 'rb-prob-dice-eight');
    await expect(page1).toHaveText('1–11 of 11');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Program output' }).click();
    await expect(rows).toHaveCount(2);
    await page.getByRole('button', { name: 'Queue rb-py-default-list' }).click();
    await rows
      .filter({ hasText: 'What does this program print?' })
      .first()
      .locator('summary')
      .click();
    await expect(rows.first().locator('pre').first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await page.getByLabel('Search the bank').fill('ropes');
    await expect(rows).toHaveCount(1);
    await page.getByRole('button', { name: 'Queue rb-teaser-ropes' }).click();
    await page.getByLabel('Search the bank').fill('');
    await track.getByRole('radio', { name: 'Quant' }).click();
    await page.getByRole('combobox', { name: 'Topic' }).click();
    await expect(page.getByRole('option')).toHaveText([
      'All topics',
      /^Probability/,
      /^Brainteasers/,
      /^Betting/,
      /^Options/,
      /^Statistics/,
      /^Linear algebra/,
      /^Python/,
    ]);
    await page.getByRole('option', { name: /^Probability/ }).click();
    await expect(rows).toHaveCount(3);
    await page.getByRole('combobox', { name: 'Subtopic' }).click();
    await page.getByRole('option', { name: 'Dice and counting' }).click();
    await expect(rows).toHaveCount(1);
    await page.getByRole('button', { name: 'Queue rb-prob-dice-eight' }).click();
    await expect(
      page.getByRole('button', { name: 'Remove rb-prob-dice-eight from the queue' }),
    ).toBeVisible();

    const items = page.getByTestId('setup-queue-item');
    await expect(items).toHaveCount(3);
    await page.getByRole('button', { name: 'Move question 3 up' }).click();
    await page.getByRole('button', { name: 'Move question 2 up' }).click();
    await page.getByRole('button', { name: 'Remove question 3' }).click();
    await expect(items).toHaveCount(2);
    await expect(page.getByTestId('create-quant-room')).toHaveText('Create room');
    await expect(page.getByTestId('create-quant-room-note')).toHaveText(
      '2 questions lined up. Nobody sees them until you ask.',
    );
    await page.getByTestId('create-quant-room').click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    const sent = backend.requests.find((r) => r.method === 'POST' && r.path === '/api/pads');
    expect(sent?.body).toEqual({
      kind: 'room',
      format: 'quant',
      durationMin: 45,
      queue: ['rb-prob-dice-eight', 'rb-py-default-list'],
    });
    await connected(page);
    await expect(page.getByTestId('room-role')).toHaveText('· you are hosting');
    await expect(page.getByTestId('invite-banner')).toContainText('Nobody has joined yet');
    await expect(page.getByTestId('up-next')).toContainText('Two fair six-sided dice');
    await page.getByRole('tab', { name: /^Queue/ }).click();
    await expect(page.getByTestId('queue-item')).toHaveCount(2);
  });

  test('or an empty room, with nothing to pick', async ({ page }) => {
    const backend = await setup(page, (b) => b.useRoomBank());
    await page.goto('/quant/interviews?mode=host');
    await page.getByTestId('create-quant-room').click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    const sent = backend.requests.find((r) => r.method === 'POST' && r.path === '/api/pads');
    expect(sent?.body).toEqual({ kind: 'room', format: 'quant', durationMin: 45 });
    await connected(page);
    await expect(page.getByTestId('desk-idle')).toContainText('No question asked yet');
    await expect(page.getByTestId('open-bank-idle')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quant interview');
  });

  test('what is lined up survives another page and a refresh, until the room exists', async ({
    page,
  }) => {
    await setup(page, (b) => b.useRoomBank());
    await page.goto('/quant/interviews?mode=host');
    await page.getByRole('button', { name: 'Queue rb-teaser-ropes' }).click();
    await page.getByRole('button', { name: 'Queue rb-prob-dice-eight' }).click();
    await page.getByRole('radio', { name: '60 min' }).click();
    await page.getByRole('radio', { name: 'Practise with the AI' }).click();
    await expect(page.getByTestId('quant-room-setup')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Interview someone' }).click();
    const items = page.getByTestId('setup-queue-item');
    const lined = () => items.evaluateAll((els) => els.map((e) => e.getAttribute('data-question')));
    await expect.poll(lined).toEqual(['rb-teaser-ropes', 'rb-prob-dice-eight']);
    // One of them leaves the bank meanwhile.
    await page.evaluate(() => {
      const key = 'ipp-quant-room-setup';
      const kept = JSON.parse(sessionStorage.getItem(key) ?? '{}');
      sessionStorage.setItem(key, JSON.stringify({ ...kept, ids: [...kept.ids, 'rb-gone'] }));
    });
    await page.reload();
    await expect.poll(lined).toEqual(['rb-teaser-ropes', 'rb-prob-dice-eight']);
    await expect(page.getByTestId('setup-queue-gone')).toContainText('1 question left out');
    await expect(page.getByRole('radio', { name: '60 min' })).toBeChecked();
    await page.getByTestId('create-quant-room').click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    await page.goto('/quant/interviews?mode=host');
    await expect(page.getByTestId('setup-queue-empty')).toBeVisible();
  });

  test('one click makes one room, however long it takes to open', async ({ page }) => {
    const backend = await setup(page, (b) => b.useRoomBank());
    await page.goto('/quant/interviews?mode=host');
    await expectLockedWhileOpening(page, page.getByTestId('create-quant-room'), backend, {
      post: /^\/api\/pads$/,
      opens: /\/pads\/[0-9a-f-]{36}$/,
    });
  });

  test('switching to practise is the builder, with the switch where it was', async ({ page }) => {
    await setup(page, (b) => b.useRoomBank());
    await page.goto('/quant/interviews?mode=host');
    await expect(page.getByTestId('quant-room-setup')).toBeVisible();
    const kind = page.getByRole('radiogroup', { name: 'Kind of interview' });
    const before = await kind.boundingBox();
    await kind.getByRole('radio', { name: 'Practise with the AI' }).click();
    await expect(page).toHaveURL(/\/quant\/interviews$/);
    await expect(page.getByRole('button', { name: 'Start the interview' })).toBeVisible();
    await expect(page.getByTestId('quant-room-setup')).toHaveCount(0);
    expect(await kind.boundingBox()).toEqual(before);
    await kind.getByRole('radio', { name: 'Interview someone' }).click();
    await expect(page).toHaveURL(/\/quant\/interviews\?mode=host$/);
    await expect(page.getByTestId('quant-room-setup')).toBeVisible();
    expect(await kind.boundingBox()).toEqual(before);
  });

  test('is offered in Quant only: Software hosts a coding room', async ({ page }) => {
    await setup(page, (b) => b.useRoomBank());
    await page.goto('/software/interviews?mode=host');
    await expect(page.getByRole('heading', { name: 'Host an interview' })).toBeAttached();
    await expect(page.getByRole('radiogroup', { name: 'Kind of interview' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Quant questions' })).toHaveCount(0);
    await expect(page.getByTestId('quant-room-setup')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Create room' })).toBeDisabled();
  });

  for (const from of ['/dashboard', '/new'])
    test(`the old link ${from}?mode=host&format=quant opens it in Quant`, async ({ page }) => {
      await setup(page, (b) => {
        b.useRoomBank();
        b.track = 'software';
      });
      await page.goto(`${from}?mode=host&format=quant`);
      await expect(page).toHaveURL(/\/quant\/interviews\?mode=host$/);
      await expect(page.getByTestId('quant-room-setup')).toBeVisible();
      await expect(
        page.getByRole('radiogroup', { name: 'Kind of interview' }).getByRole('radio', {
          checked: true,
        }),
      ).toHaveText('Interview someone');
    });
});

test.describe('the host and a guest candidate in one room', () => {
  test.setTimeout(150_000);

  test('the whole interview: join, questions of each kind, hints, follow-up, verdicts, the end', async ({
    browser,
  }) => {
    const room = await twoPeople(browser, [
      'rb-prob-dice-eight',
      'rb-teaser-ropes',
      'rb-la-eigen-symmetric',
    ]);
    const { host, hostPage: h, candPage: c } = room;

    await c.goto(`/join/${QROOM_TOKEN}`);
    await expect(c.getByText(/share a scratchpad, a whiteboard and a chat/)).toBeVisible();
    await c.getByLabel('Your name').fill('Casey Jones');
    await c.getByRole('button', { name: 'Join the interview' }).click();
    await expect(c).toHaveURL(new RegExp(`/pads/${QROOM_PAD_ID}$`));
    await connected(c);
    await expect(c.getByTestId('round-waiting')).toContainText(
      'Your interviewer will post a question here',
    );
    await expect(c.getByTestId('room-role')).toHaveText('· interview with Ada Lovelace');
    for (const id of ['question-timer', 'interviewer-thinking', 'voice-bar', 'ai-key-prompt'])
      await expect(c.getByTestId(id)).toHaveCount(0);
    await expect(c.getByTestId('host-desk')).toHaveCount(0);

    await h.goto(`/pads/${QROOM_PAD_ID}`);
    await connected(h);
    await expect(h.getByTestId('invite-banner')).toHaveCount(0);

    await h.getByTestId('ask-next').click();
    const open = h.getByTestId('open-question');
    await expect(open).toContainText('Question 1');
    await expect(open.getByTestId('host-answer')).toContainText('5');
    await expect(c.getByTestId('round-heading')).toHaveText('Question 1');
    await expect(c.getByTestId('question-prompt')).toContainText('Two fair six-sided dice');
    await expect(c.getByTestId('question-timer')).toHaveCount(0);
    await expect(c.getByTestId('question-message')).toHaveCount(1);

    // Work on the tab that is not showing leaves a mark on it, until it is opened.
    await c.getByRole('textbox', { name: 'Scratchpad' }).fill('36 pairs');
    await expect(h.getByRole('textbox', { name: 'Scratchpad' })).toHaveValue('36 pairs');
    await expect(h.getByTestId('scratch-unseen')).toHaveCount(0);
    await h.getByRole('tab', { name: 'Whiteboard' }).click();
    await c.getByRole('textbox', { name: 'Scratchpad' }).fill('36 pairs, 5 good');
    await expect(h.getByTestId('scratch-unseen')).toBeVisible();
    await expect(c.getByTestId('scratch-unseen')).toHaveCount(0);
    await h.getByRole('tab', { name: /^Scratchpad/ }).click();
    await expect(h.getByTestId('scratch-unseen')).toHaveCount(0);

    const rungs = open.getByTestId('hint-rung');
    await expect(rungs.nth(0)).toHaveAttribute('data-state', 'next');
    await open.getByTestId('record-hint').click();
    await expect(rungs.nth(0)).toHaveAttribute('data-state', 'given');
    await expect(rungs.nth(1)).toHaveAttribute('data-state', 'next');
    await open.getByTestId('record-own-hint').click();
    await expect(open.getByTestId('hints-recorded')).toHaveText('2 hints given');
    await expect(open.getByTestId('own-hints')).toHaveText('1 hint of your own');
    await expect(c.getByTestId('hints-given')).toHaveText('2 hints so far');
    await open.getByTestId('record-follow-up').click();
    await expect(open.getByTestId('follow-up-asked')).toBeVisible();
    await expect(c.getByRole('region', { name: 'Chat' })).not.toContainText('List the pairs');

    await open.getByRole('radio', { name: 'Good' }).click();
    await open
      .getByLabel('Your note on the answer (optional)')
      .fill('Counted the pairs without help');
    await expect(open.getByTestId('close-question')).toHaveText('Close with 75%');
    await open.getByTestId('close-question').click();
    await expect(h.getByTestId('desk-idle')).toContainText('No question is open');
    await expect(c.getByTestId('round-waiting')).toContainText('Waiting for the next question');
    await expect(c.getByTestId('earlier-questions')).toContainText('Question 1');

    await h.getByTestId('open-bank').click();
    const sheet = h.getByTestId('bank-sheet');
    await expect(sheet.getByTestId('bank-row').first()).toBeVisible();
    await expect(sheet.locator('[data-question="rb-prob-dice-eight"]')).toHaveAttribute(
      'data-status',
      'posed',
    );
    await expect(sheet.locator('[data-question="rb-teaser-ropes"]')).toHaveAttribute(
      'data-status',
      'queued',
    );
    await expect(sheet.getByLabel('Search the bank')).toBeFocused();
    await expect(sheet.getByTestId('bank-missed')).toHaveCount(0);
    await c.getByLabel('Message', { exact: true }).fill('I am stuck');
    await c.getByLabel('Message', { exact: true }).press('Enter');
    await expect(sheet.getByTestId('bank-missed')).toContainText('I am stuck');
    await h.screenshot({ path: 'e2e/.screens/quant-bank-missed.png' });
    await sheet.getByTestId('bank-missed').click();
    await expect(sheet).toHaveCount(0);
    await expect(h.getByLabel('Message', { exact: true })).toBeFocused();
    await h.getByTestId('open-bank').click();
    await expect(sheet.getByTestId('bank-missed')).toHaveCount(0);
    const reserve = sheet.locator('[data-question="rb-cpp-vector-reserve"]');
    await reserve.locator('summary').first().click();
    await expect(reserve.getByTestId('host-answer')).toContainText('It prints');
    await expect(h.getByTestId('host-desk')).toBeVisible();
    await sheet.getByRole('button', { name: 'Ask rb-cpp-vector-reserve now' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(open).toContainText('Question 2');
    await expect(c.getByTestId('round-heading')).toHaveText('Question 2');
    await expect(c.getByTestId('question-prompt').locator('pre')).toContainText('v.reserve(10);');
    await expect(c.getByTestId('question-prompt')).toContainText('C++, C++20.');

    await h.getByTestId('open-bank').click();
    await sheet.getByRole('button', { name: 'Ask rb-opt-parity-holds now' }).click();
    await expect(h.getByRole('dialog', { name: 'Question 2 is still open' })).toBeVisible();
    await h.getByTestId('confirm-pose').click();
    await expect(open).toContainText('Question 3');
    await expect(c.getByTestId('round-heading')).toHaveText('Question 3');
    await expect(c.getByTestId('question-prompt').getByRole('listitem')).toHaveCount(4);
    await expect(c.getByTestId('question-prompt')).toContainText(
      'Choose every option that applies.',
    );

    // A question of the host's own: begun, kept while the bank is closed, and asked.
    await h.getByTestId('open-bank').click();
    await sheet.getByTestId('write-own').click();
    const own = sheet.getByTestId('own-question');
    await expect(own.getByRole('button', { name: 'Ask it now' })).toBeDisabled();
    await own
      .getByLabel('Your question')
      .fill('How many piano tuners, for $n = 9$ million people?');
    await own.getByLabel('The answer (optional)').fill('Roughly two hundred');
    await expect(own.getByTestId('own-preview').locator('.katex')).toHaveCount(1);
    await sheet.getByRole('button', { name: 'Close the bank' }).click();
    await h.getByTestId('open-bank').click();
    await expect(own.getByLabel('The answer (optional)')).toHaveValue('Roughly two hundred');
    await h.screenshot({ path: 'e2e/.screens/quant-own.png' });
    await own.getByRole('button', { name: 'Ask it now' }).click();
    await h.getByTestId('confirm-pose').click();
    await expect(open).toContainText('Question 4');
    await expect(open).toContainText('Your own question');
    await expect(open.getByTestId('host-answer')).toContainText('Roughly two hundred');
    await expect(c.getByTestId('round-heading')).toHaveText('Question 4');
    await expect(c.getByTestId('question-prompt').locator('.katex')).toHaveCount(1);
    await expect(c.getByTestId('current-question')).not.toContainText('Medium');
    await h.screenshot({ path: 'e2e/.screens/quant-own-desk.png' });

    await open.getByTestId('close-question').click();
    await expect(open).toHaveCount(0);
    await h.getByRole('tab', { name: /^Asked/ }).click();
    const asked = h.getByTestId('asked-item');
    await expect(asked).toHaveCount(4);
    await expect(asked.nth(3).getByTestId('asked-score')).toHaveText('75%');
    await expect(asked.nth(1).getByTestId('asked-score')).toHaveText('No verdict');
    await asked.nth(1).locator('summary').first().click();
    await asked.nth(1).getByRole('radio', { name: '50%' }).click();
    await asked.nth(1).getByTestId('save-verdict').click();
    await expect(asked.nth(1).getByTestId('asked-score')).toHaveText('50%');
    const put = host.requests.filter((r) => r.path.endsWith('/host/round/verdict')).at(-1);
    expect(put?.body).toEqual({ index: 2, verdict: { score: 0.5, summary: '' } });
    await h.getByRole('tab', { name: /^Queue/ }).click();
    await expect(h.getByTestId('queue-item')).toHaveCount(2);

    await h.getByRole('button', { name: 'End interview' }).click();
    await expect(h.getByTestId('end-round-note')).toContainText('4 questions asked');
    await h.getByRole('button', { name: 'End and see report' }).click();
    await expect(h).toHaveURL(new RegExp(`/pads/${QROOM_PAD_ID}/report$`));
    await expect(c.getByText('This interview has ended. The pad is read-only.')).toBeVisible();
    await expect(c.getByTestId('round-waiting')).toContainText('The interview has ended');
    await expect(c.getByRole('link', { name: /report/i })).toHaveCount(0);

    const all = room.received.join('\n');
    for (const secret of HOST_ONLY) expect(all, secret).not.toContain(secret);
    const text = (await c.locator('body').textContent()) ?? '';
    for (const secret of [
      'Light rope A',
      'List the pairs',
      'largest eigenvalue',
      'Counted the pairs',
    ])
      expect(text).not.toContain(secret);
    expect(room.cand.requests.some((r) => r.path.includes('/host'))).toBe(false);
    await room.close();
  });
});

test.describe('the candidate', () => {
  test('reads each kind of question as posed', async ({ page }) => {
    const backend = await openAsCandidate(page);
    await page.goto(`/pads/${QROOM_PAD_ID}`);
    await connected(page);
    await expect(page.getByTestId('round-waiting')).toContainText(
      'Your interviewer will post a question here',
    );
    const prompt = page.getByTestId('question-prompt');
    backend.quantRooms.pose(QROOM_PAD_ID, 'rb-prob-two-children');
    await expect(page.getByTestId('round-heading')).toHaveText('Question 1');
    await expect(prompt.getByRole('listitem')).toHaveCount(4);
    await expect(prompt).toContainText('(a)');
    await expect(prompt).toContainText('Choose one.');
    backend.quantRooms.pose(QROOM_PAD_ID, 'rb-py-default-list');
    await expect(page.getByTestId('round-heading')).toHaveText('Question 2');
    await expect(prompt.locator('pre')).toContainText('xs.append(x)');
    await expect(prompt).toContainText('Python, Python 3.12.');
    backend.quantRooms.pose(QROOM_PAD_ID, 'rb-teaser-ropes');
    await expect(prompt).toContainText('measure exactly');
    backend.quantRooms.pose(QROOM_PAD_ID, 'rb-mm-capped-doubling');
    await expect(page.getByTestId('question-unit')).toHaveText('Answer in dollars');
    await expect(page.getByTestId('earlier-questions').getByRole('listitem')).toHaveCount(3);
    await expect(page.getByTestId('question-message')).toHaveCount(4);
    await expect(page.getByTestId('question-message').last()).toContainText('Question 4');
    await expect(page.getByText(/of \d+/)).toHaveCount(0);
    await expect(page.getByPlaceholder('Message your interviewer…')).toBeVisible();
  });

  test('a candidate with an account sees the quiz explain why answers are hidden', async ({
    page,
  }) => {
    await openAsCandidate(page);
    await page.goto('/quiz/topics/operating-systems?question=rb-os-fork-child');
    await page.getByRole('radio', { name: /child's PID/ }).click();
    await page.getByTestId('bank-primary').click();
    await expect(page.getByTestId('quant-interview-guard')).toContainText(
      'Answers are hidden during your interview',
    );
    await page.goto(`/quiz/${uuid(9001)}`);
    await expect(page.getByTestId('quant-interview-guard')).toContainText(
      'Answers are hidden during your interview',
    );
  });
});

test.describe('the host’s desk', () => {
  test('the second opinion: a verdict to use, and its states', async ({ page }) => {
    const backend = await openAsHost(page, { script: [{ at: 30, pose: 'rb-prob-dice-eight' }] });
    await page.getByRole('tab', { name: 'Second opinion' }).click();
    await page.getByLabel('Something specific to check').fill('Is (4,4) counted once?');
    await page.getByTestId('review-button').click();
    const card = page.getByTestId('quant-opinion');
    await expect(card).toHaveAttribute('data-verdict', 'partly_correct');
    await expect(card).toContainText('Partly correct');
    await expect(card).toContainText('Counted ordered pairs');
    await expect(card).toContainText('You could ask');
    await expect(card).toContainText('is a single outcome');
    await expect(card.getByTestId('opinion-score')).toContainText('55%');
    expect(backend.quantRooms.opinions.at(-1)).toEqual({
      index: 0,
      question: 'Is (4,4) counted once?',
    });
    await card.getByTestId('use-opinion-score').click();
    await expect(page.getByTestId('close-question')).toHaveText('Close with 50%');
    await page.getByRole('tab', { name: /Chat/ }).click();
    await expect(page.getByRole('region', { name: 'Chat' })).not.toContainText('Partly correct');

    await page.getByRole('tab', { name: 'Second opinion' }).click();
    backend.quantRooms.opinion = 'budget';
    await page.getByTestId('review-button').click();
    const panel = page.getByTestId('quant-second-opinion');
    await expect(panel.getByRole('alert')).toContainText('AI allowance');
    backend.quantRooms.opinion = 'failed';
    await page.getByTestId('review-button').click();
    await expect(panel.getByRole('alert')).toContainText('could not look at the question');
  });

  test('the second opinion needs the host’s own key, and a question asked', async ({ page }) => {
    const backend = await openAsHost(page, {
      configure: (b) => {
        b.aiKey = aiKeyStatus('missing');
      },
    });
    await page.getByRole('tab', { name: 'Second opinion' }).click();
    await expect(page.getByTestId('review-key-prompt')).toContainText('your own API key');
    await expect(page.getByTestId('review-button')).toBeDisabled();
    await expect(page.getByTestId('review-button')).toHaveText('No question asked yet');
    expect(backend.quantRooms.opinions).toEqual([]);
  });

  test('reorders, removes and asks from the queue; a hint ladder runs out', async ({ page }) => {
    const backend = await openAsHost(page, {
      queue: ['rb-prob-wait-six', 'rb-stats-n-minus-one', 'rb-la-eigen-symmetric'],
    });
    await page.getByRole('tab', { name: /^Queue/ }).click();
    const items = page.getByTestId('queue-item');
    await expect(items).toHaveCount(3);
    const views = () => backend.requests.filter((r) => /\/pads\/[^/]+\/host$/.test(r.path)).length;
    const before = views();
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
    await expect.poll(views).toBeGreaterThan(before);
    await page.getByRole('button', { name: 'Move queued question 3 up' }).click();
    await expect(items.nth(1)).toHaveAttribute('data-question', 'rb-la-eigen-symmetric');
    await page.getByRole('button', { name: 'Remove queued question 1' }).click();
    await expect(items).toHaveCount(2);
    const puts = backend.requests.filter((r) => r.path.endsWith('/host/round/queue'));
    expect(puts.map((r) => r.body)).toMatchObject([
      { questionIds: ['rb-prob-wait-six', 'rb-la-eigen-symmetric', 'rb-stats-n-minus-one'] },
      { questionIds: ['rb-la-eigen-symmetric', 'rb-stats-n-minus-one'] },
    ]);
    await items.nth(1).locator('summary').first().click();
    await expect(items.nth(1).getByTestId('host-answer')).toContainText('Deviations are measured');
    await page.getByRole('button', { name: 'Ask queued question 2 now' }).click();
    const open = page.getByTestId('open-question');
    await expect(open).toContainText('Question 1');
    await expect(items).toHaveCount(1);
    await open.getByTestId('record-hint').click();
    await expect(open.getByTestId('record-hint')).toHaveCount(0);
    await open.getByTestId('record-own-hint').click();
    await expect(open.getByTestId('hints-recorded')).toHaveText('2 hints given');
    const hints = backend.requests.filter((r) => r.path.endsWith('/host/round/hint'));
    expect(hints.map((r) => r.body)).toEqual([
      { index: 0, rung: 1 },
      { index: 0, rung: 0 },
    ]);
    await open.getByRole('button', { name: 'Undo the last hint' }).click();
    await expect(open.getByTestId('hints-recorded')).toHaveText('1 hint given');
    await open.getByRole('button', { name: 'Undo the last hint' }).click();
    await expect(open.getByTestId('record-hint')).toBeVisible();
    await expect(open.getByRole('button', { name: 'Undo the last hint' })).toHaveCount(0);
    await open.getByTestId('record-follow-up').click();
    await open.getByRole('button', { name: 'Undo the follow-up' }).click();
    await expect(open.getByTestId('follow-up-asked')).toHaveCount(0);
    backend.fail(/\/host\/round\/follow-up$/, 409, {
      error: { code: 'pad_ended', message: 'This interview has ended' },
    });
    await open.getByTestId('record-follow-up').click();
    await expect(page.getByText('Could not record the follow-up')).toBeVisible();
  });
});

test.describe('the host’s verdict is never lost', () => {
  const OPEN = { script: [{ at: 30, pose: 'rb-prob-dice-eight' }] };
  const note = (page: Page) =>
    page.getByTestId('open-question').getByLabel('Your note on the answer (optional)');
  const score = (page: Page, name: string) =>
    page.getByTestId('open-question').getByRole('radio', { name });
  const writes = (b: MockBackend) =>
    b.requests
      .filter((r) => r.method !== 'GET' && /\/(host\/|end$)/.test(r.path))
      .map((r) => [r.path.replace(/^\/api\/pads\/[^/]+/, ''), r.body]);

  test('ending with a scored question open closes it with the verdict first', async ({ page }) => {
    const backend = await openAsHost(page, OPEN);
    await score(page, 'Good').click();
    await note(page).fill('Counted them all');
    await page.getByRole('button', { name: 'End interview' }).click();
    await expect(page.getByTestId('end-round-note')).toContainText('75%');
    await page.getByRole('button', { name: 'End and see report' }).click();
    await expect(page).toHaveURL(/\/report$/);
    expect(writes(backend)).toEqual([
      ['/host/round/close', { index: 0, verdict: { score: 0.75, summary: 'Counted them all' } }],
      ['/end', null],
    ]);
  });

  test('when that close fails the interview goes on, and the verdict is still there', async ({
    page,
  }) => {
    const backend = await openAsHost(page, OPEN);
    await score(page, 'Good').click();
    await note(page).fill('Counted them all');
    backend.fail(/\/host\/round\/close$/, 500, {
      error: { code: 'internal', message: 'The database is away' },
    });
    await page.getByRole('button', { name: 'End interview' }).click();
    await page.getByRole('button', { name: 'End and see report' }).click();
    await expect(page.getByText('The database is away')).toBeVisible();
    expect(writes(backend).some(([path]) => path === '/end')).toBe(false);
    await page.getByRole('button', { name: 'Keep going' }).click();
    await expect(note(page)).toHaveValue('Counted them all');
    await page.getByRole('button', { name: 'End interview' }).click();
    await page.getByRole('button', { name: 'End and see report' }).click();
    await expect(page).toHaveURL(/\/report$/);
  });

  test('a refresh keeps the draft until the question closes, for that question alone', async ({
    page,
  }) => {
    await openAsHost(page, { ...OPEN, queue: ['rb-teaser-ropes'] });
    await note(page).fill('Tries small cases');
    await score(page, 'Partly').click();
    await page.reload();
    await connected(page);
    await expect(note(page)).toHaveValue('Tries small cases');
    await expect(page.getByTestId('close-question')).toHaveText('Close with 50%');
    await page.getByTestId('close-question').click();
    await page.getByTestId('ask-next').click();
    await expect(page.getByTestId('open-question')).toContainText('Question 2');
    await expect(note(page)).toHaveValue('');
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
      'Tries small cases',
    );
  });

  test('an edited verdict in Asked survives a look at the queue', async ({ page }) => {
    await openAsHost(page, {
      script: [
        { at: 30, pose: 'rb-prob-dice-eight' },
        { at: 60, close: { score: 0.5, summary: 'Half of it' } },
      ],
    });
    await page.getByRole('tab', { name: /^Asked/ }).click();
    const row = page.getByTestId('asked-item');
    await row.locator('summary').first().click();
    const field = row.getByLabel('Your note on the answer (optional)');
    await field.fill('Half of it, then all of it');
    await page.getByRole('tab', { name: /^Queue/ }).click();
    await page.getByRole('tab', { name: /^Asked/ }).click();
    await expect(row.getByTestId('asked-unsaved')).toBeVisible();
    await row.locator('summary').first().click();
    await expect(field).toHaveValue('Half of it, then all of it');
    await row.getByTestId('save-verdict').click();
    await expect(row.getByTestId('asked-unsaved')).toHaveCount(0);
    await expect(field).toHaveValue('Half of it, then all of it');
  });

  for (const way of ['close', 'pose', 'end'] as const) {
    const start = async (page: Page) => {
      const backend = await openAsHost(page, { ...OPEN, queue: ['rb-teaser-ropes'] });
      backend.hostNotes.set(QROOM_PAD_ID, 'Joined late');
      await page.reload();
      await connected(page);
      await note(page).fill('Asked good questions');
      if (way === 'close') await page.getByTestId('close-question').click();
      if (way === 'pose') await page.getByTestId('ask-queued').click();
      if (way === 'end') await page.getByRole('button', { name: 'End interview' }).click();
      return backend;
    };
    const confirm = async (page: Page) => {
      const id = { close: 'confirm-close', pose: 'confirm-pose' };
      if (way === 'end') {
        await page.getByRole('button', { name: 'End and see report' }).click();
        await expect(page).toHaveURL(/\/report$/);
      } else {
        await page.getByTestId(id[way]).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
    };

    test(`a note without a score goes to My notes on ${way}`, async ({ page }) => {
      const backend = await start(page);
      await confirm(page);
      const sent = writes(backend);
      expect(sent[0]).toEqual([
        '/host/notes',
        { notes: 'Joined late\n\nQuestion 1: Asked good questions', baseVersion: 0 },
      ]);
      expect(sent[1]).toEqual(['/host/round/close', { index: 0, verdict: null }]);
      if (way !== 'end') {
        await page.getByRole('tab', { name: 'My notes' }).click();
        await expect(page.getByLabel('Your private notes')).toHaveValue(
          'Joined late\n\nQuestion 1: Asked good questions',
        );
      }
    });

    test(`or is saved with a score chosen there, on ${way}`, async ({ page }) => {
      const backend = await start(page);
      await page.getByRole('dialog').getByRole('radio', { name: 'Full' }).click();
      await confirm(page);
      const sent = writes(backend);
      expect(sent[0]).toEqual([
        '/host/round/close',
        { index: 0, verdict: { score: 1, summary: 'Asked good questions' } },
      ]);
      expect(sent.some(([path]) => path === '/host/notes')).toBe(false);
    });
  }

  test('when My notes cannot be saved, the question stays open with its note', async ({ page }) => {
    const backend = await openAsHost(page, OPEN);
    await note(page).fill('Asked good questions');
    backend.fail(/\/host\/notes$/, 500, { error: { code: 'internal', message: 'Away' } });
    await page.getByTestId('close-question').click();
    await page.getByTestId('confirm-close').click();
    await expect(page.getByText('Could not close the question')).toBeVisible();
    expect(writes(backend).some(([path]) => path === '/host/round/close')).toBe(false);
    await page.getByTestId('confirm-close').click();
    await expect(page.getByTestId('desk-idle')).toBeVisible();
    expect(backend.hostNotes.get(QROOM_PAD_ID)).toBe('Question 1: Asked good questions');
  });
});

test.describe('the report', () => {
  test('the questions asked with their solutions, times, hints and the host’s verdicts', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => b.useRoomBank());
    await page.goto(`/pads/${QROOM_ENDED_PAD_ID}/report`);
    await expect(page.getByText('Quant interview report')).toBeVisible();
    const stats = page.getByTestId('quant-stats');
    await expect(stats).toContainText('Asked');
    await expect(stats).toContainText('2 closed · 1 open at the end');
    await expect(stats).toContainText('3 candidate · 1 you');
    await expect(page.getByText(/ of \d+:\d\d/)).toHaveCount(0);
    const reviews = page.getByTestId('question-review');
    await expect(reviews).toHaveCount(3);
    const first = reviews.nth(0);
    await expect(first.getByTestId('review-status')).toHaveText('Closed');
    await expect(first.getByTestId('review-score')).toHaveText('100%');
    await expect(first.getByTestId('review-time')).toHaveText('1:50 open');
    await expect(first.getByTestId('review-follow-up')).toBeVisible();
    await expect(first.getByTestId('review-said')).toContainText('What the candidate said');
    await expect(first.getByTestId('review-verdict')).toContainText('Your verdict');
    await expect(first.getByTestId('review-solution')).toContainText('0.139');
    const second = reviews.nth(1);
    await expect(second.getByTestId('review-hints')).toHaveText(
      '3 hints: rungs 1 and 2, and one in your own words',
    );
    await expect(second).toContainText('Lighting both ends halves the time');
    await expect(reviews.nth(2).getByTestId('review-status')).toHaveText('Open at the end');
    const give = second.getByTestId('give-verdict');
    await give.getByRole('radio', { name: 'Good' }).click();
    await give.getByTestId('save-report-verdict').click();
    await expect(second.getByTestId('review-score')).toHaveText('75%');
    expect(backend.requests.find((r) => r.path.endsWith('/host/round/verdict'))?.body).toEqual({
      index: 1,
      verdict: { score: 0.75, summary: '' },
    });

    await page.getByTestId('request-assessment').click();
    await expect(page.getByText('Writing your assessment…')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Assessment' })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('its questions can be lined up for the next candidate, and changed from there', async ({
    page,
  }) => {
    await setup(page, (b) => b.useRoomBank());
    await page.goto(`/pads/${QROOM_ENDED_PAD_ID}/report`);
    const asked = await page.getByTestId('quant-question').count();
    await page.getByRole('link', { name: 'Interview again with these questions' }).click();
    await expect(page).toHaveURL(/\/quant\/interviews\?mode=host$/);
    const items = page.getByTestId('setup-queue-item');
    await expect(items.first()).toBeVisible();
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(Math.max(1, asked));
    await page.getByRole('button', { name: 'Remove question 1', exact: true }).click();
    await page.reload();
    await expect(items).toHaveCount(count - 1);
  });

  test('an empty room has nothing to assess', async ({ page }) => {
    await setup(page, (b) => b.useRoomBank());
    await page.goto(`/pads/${QROOM_EMPTY_PAD_ID}/report`);
    await expect(page.getByTestId('quant-review-empty')).toContainText('No question was asked');
    await expect(page.getByTestId('quant-stats')).toContainText('no question was asked');
    await page.getByTestId('request-assessment').click();
    await expect(page.getByText('Nothing to assess')).toBeVisible();
    await expect(page.getByText('Could not start the assessment')).toHaveCount(0);
  });

  test("Quant's history lists a quant room as one, without coding things; Software's does not", async ({
    page,
  }) => {
    await setup(page, (b) => {
      b.useRoomBank();
      b.quantRooms.listOnDashboard();
    });
    await page.goto('/quant/interviews?view=history');
    const row = page.getByRole('row', { name: /Quant interview with Casey/ });
    await expect(row.getByTestId('quant-badge')).toHaveText('Quant questions');
    await expect(row).toContainText('Hosting');
    await expect(row).toContainText('Your verdicts in the report');
    await expect(row).not.toContainText('Solved');
    await expect(row).not.toContainText('Python');
    await page.goto('/software/interviews?view=history');
    await expect(page.getByRole('row', { name: /Quant interview with Casey/ })).toHaveCount(0);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the host opens on the desk; the candidate on the chat, with the question above it', async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const h = await hostCtx.newPage();
    const host = await setup(h, (b) => {
      b.useRoomBank();
      b.quantRooms.seed({
        id: QROOM_PAD_ID,
        token: QROOM_TOKEN,
        members: [QROOM_HOST, { ...QROOM_GUEST, userId: GUEST.id }],
        queue: ['rb-teaser-ropes'],
      });
    });
    await h.goto(`/pads/${QROOM_PAD_ID}`);
    await connected(h);
    await expect(h.getByRole('tab', { name: 'Desk' })).toHaveAttribute('aria-selected', 'true');
    await h.getByTestId('ask-next').click();
    const open = h.getByTestId('open-question');
    await expect(open.getByTestId('host-answer')).toBeVisible();
    await expect(open.getByTestId('record-hint')).toBeInViewport();
    await expect(open.getByTestId('close-question')).toBeVisible();
    await h.getByRole('tab', { name: 'Chat & notes' }).click();
    await expect(h.getByRole('tab', { name: 'Second opinion' })).toBeVisible();

    const candCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const c = await candCtx.newPage();
    const cand = await setup(c, (b) => {
      b.me = { ...GUEST, guest: true };
    });
    host.quantRooms.share(cand, QROOM_PAD_ID, QROOM_TOKEN);
    cand.quantRooms = host.quantRooms;
    await c.goto(`/pads/${QROOM_PAD_ID}`);
    await connected(c);
    await expect(c.getByRole('tab', { name: 'Chat' })).toHaveAttribute('aria-selected', 'true');
    const strip = c.getByTestId('question-strip');
    await expect(strip).toContainText('Question 1');
    await expect(strip.getByTestId('question-timer')).toHaveCount(0);
    await strip.click();
    await expect(c.getByTestId('question-prompt')).toContainText('measure exactly');
    await c.getByRole('tab', { name: 'Chat' }).click();
    await h.getByRole('tab', { name: 'Desk' }).click();
    await open.getByTestId('close-question').click();
    await expect(strip).toContainText('Waiting for the next question');
    await h.getByRole('tab', { name: 'Scratchpad' }).last().click();
    await h.getByRole('textbox', { name: 'Scratchpad' }).fill('look here');
    await expect(c.getByTestId('scratch-unread')).toBeVisible();
    await c.screenshot({ path: 'e2e/.screens/quant-strip-waiting.png' });
    await h.getByRole('tab', { name: 'Desk' }).click();
    await h.getByTestId('open-bank-idle').click();
    await expect(h.getByTestId('bank-sheet')).toBeVisible();
    await h.screenshot({ path: 'e2e/.screens/quant-bank-390.png' });
    for (const p of [h, c])
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await hostCtx.close();
    await candCtx.close();
  });
});
