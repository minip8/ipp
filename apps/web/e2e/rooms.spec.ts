import { expect, type Page, test } from '@playwright/test';
import {
  aiKeyStatus,
  GUEST_MEMBER,
  HOST_MEMBER,
  iso,
  makeRoomDetail,
  ROOM_PAD_ID,
  ROOM_TOKEN,
  roomMessages,
  USER,
} from './fixtures';
import { expectLockedWhileOpening, setup } from './helpers';
import type { MockBackend } from './mock-api';

async function editorReady(page: Page) {
  await expect(page.locator('.view-lines')).toContainText('class Solution', { timeout: 20_000 });
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible();
}

async function openAsHost(
  page: Page,
  opts: { alone?: boolean; configure?: (b: MockBackend) => void } = {},
) {
  const backend = await setup(page, (b) => {
    b.pads.set(
      ROOM_PAD_ID,
      makeRoomDetail({
        members: opts.alone ? [HOST_MEMBER] : [HOST_MEMBER, GUEST_MEMBER],
        messages: opts.alone ? [] : roomMessages(),
      }),
    );
    opts.configure?.(b);
  });
  await page.goto(`/pads/${ROOM_PAD_ID}`);
  await editorReady(page);
  return backend;
}

function candidateRoom(b: MockBackend, pad: Parameters<typeof makeRoomDetail>[0] = {}) {
  b.pads.set(ROOM_PAD_ID, makeRoomDetail({ as: 'candidate', ...pad }));
  b.tokens.set(ROOM_TOKEN, ROOM_PAD_ID);
}

test.describe('hosting', () => {
  test('creates a room for a problem from the dashboard', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/dashboard');
    await page.getByRole('radio', { name: 'Interview someone' }).click();
    await expect(page).toHaveURL(/\/software\/interviews\?mode=host$/);
    await expect(page.getByRole('heading', { name: 'Host an interview' })).toBeVisible();
    await expect(page.getByText('You are the interviewer')).toBeVisible();
    await expect(page.getByLabel('AI interviewer')).toHaveCount(0);
    const create = page.getByRole('button', { name: 'Create room' });
    await expect(create).toBeDisabled();
    await page.getByRole('button', { name: /^LRU Cache/ }).click();
    await page.getByRole('radio', { name: 'Python' }).click();
    await create.click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    const sent = backend.requests.find((r) => r.method === 'POST' && r.path === '/api/pads');
    expect(sent?.body).toEqual({
      kind: 'room',
      problemSlug: 'lru-cache',
      language: 'python',
      durationMin: 45,
    });
    await expect(page.getByTestId('room-role')).toHaveText('· you are hosting');
    await expect(page.getByTestId('invite-banner')).toContainText('Nobody has joined yet');
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(page.getByText('Invite your candidate')).toBeVisible();
    await expect(page.getByLabel('Share link')).toHaveValue(/\/join\/room_[0-9a-f]{8}$/);
  });

  test('Create room stays locked until the room opens, and an error frees it', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/software/interviews?mode=host');
    await page.getByRole('button', { name: /^LRU Cache/ }).click();
    const create = page.getByRole('button', { name: 'Create room' });
    backend.fail(/^POST \/api\/pads$/, 500, {
      error: { code: 'internal', message: 'Something broke' },
    });
    await create.click();
    await expect(page.getByText('Something broke')).toBeVisible();
    await expect(create).toBeEnabled();
    await expectLockedWhileOpening(page, create, backend, {
      post: /^\/api\/pads$/,
      opens: /\/pads\/[0-9a-f-]{36}$/,
    });
  });

  test('or with a blank editor, where code only runs as a program', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/software/interviews?mode=host');
    await page.getByRole('button', { name: /^LRU Cache/ }).click();
    await expect(page.getByTestId('selected-problem')).toHaveText('LRU Cache');
    await page.getByRole('button', { name: 'Blank editor', exact: true }).click();
    await expect(page.getByTestId('selected-problem')).toHaveText('Blank editor');
    await page.screenshot({ path: 'e2e/.screens/room-setup-1440.png' });
    await page.getByRole('button', { name: 'Create room' }).click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    const sent = backend.requests.find((r) => r.method === 'POST' && r.path === '/api/pads');
    expect(sent?.body).toMatchObject({ kind: 'room', blank: true });
    expect(sent?.body).not.toHaveProperty('problemSlug');
    await expect(page.getByRole('heading', { name: 'Blank editor' })).toBeVisible();
    await expect(page.getByTestId('run-file')).toBeVisible();
    await expect(page.getByTestId('run-tests')).toHaveCount(0);
    await expect(page.getByTestId('submit')).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /Custom tests/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Interview room');
  });

  test('switching back to practice restores the interview builder', async ({ page }) => {
    await setup(page);
    await page.goto('/software/interviews?mode=host');
    await page.getByRole('radio', { name: 'Practise with the AI' }).click();
    await expect(page).toHaveURL(/\/software\/interviews$/);
    await expect(page.getByRole('heading', { name: 'New interview' })).toBeAttached();
    await expect(page.getByRole('radiogroup', { name: 'Presets' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start the interview' })).toBeVisible();
  });
});

test.describe('joining by the invite link', () => {
  test('a candidate without an account types a name and is in', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.signedIn = false;
      candidateRoom(b);
    });
    await page.goto(`/join/${ROOM_TOKEN}`);
    await expect(
      page.getByRole('heading', { name: 'Grace Hopper invited you to an interview' }),
    ).toBeVisible();
    const join = page.getByRole('button', { name: 'Join the interview' });
    await expect(join).toBeDisabled();
    await page.getByLabel('Your name').fill('  Casey   Jones ');
    await join.click();
    await expect(page).toHaveURL(new RegExp(`/pads/${ROOM_PAD_ID}$`));
    const sent = backend.requests.find((r) => r.path === '/api/pads/join-guest');
    expect(sent?.body).toEqual({ shareToken: ROOM_TOKEN, name: 'Casey Jones' });
    await editorReady(page);

    await expect(page.getByTestId('room-role')).toHaveText('· interview with Grace Hopper');
    await expect(page.getByTestId('room-people')).toHaveText('Grace Hopper is away');
    for (const name of ['Invite', 'End interview', 'Change'])
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    for (const name of ['Guide', 'My notes', 'Second opinion'])
      await expect(page.getByRole('tab', { name })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Shared notes' })).toBeVisible();
    await expect(page.getByTestId('invite-banner')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Back to interviews' })).toHaveCount(0);
    expect(backend.requests.some((r) => r.path.endsWith('/host'))).toBe(false);

    await page.getByPlaceholder('Message your interviewer…').fill('Hi, ready when you are.');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Hi, ready when you are.')).toBeVisible();
    expect(backend.received.at(-1)).toMatchObject({ type: 'chat.send' });
    backend.push({
      type: 'message.created',
      message: {
        id: '00000000-0000-4000-8000-00000000aa01',
        padId: ROOM_PAD_ID,
        role: 'interviewer',
        kind: 'chat',
        intent: null,
        text: 'Great, start with the brute force.',
        via: 'text',
        userId: 'user_grace',
        createdAt: new Date().toISOString(),
      },
    });
    await expect(page.getByText('Great, start with the brute force.')).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Chat' }).getByText('Grace Hopper', { exact: true }),
    ).toBeVisible();
  });

  test('someone with an account joins under their own name', async ({ page }) => {
    const backend = await setup(page, (b) => candidateRoom(b));
    await page.goto(`/join/${ROOM_TOKEN}`);
    await expect(page.getByText("You'll join as Ada Lovelace")).toBeVisible();
    await expect(page.getByLabel('Your name')).toHaveCount(0);
    await page.getByRole('button', { name: 'Join the interview' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${ROOM_PAD_ID}$`));
    const sent = backend.requests.find((r) => r.path === '/api/pads/join');
    expect(sent?.body).toEqual({ shareToken: ROOM_TOKEN });
    expect(backend.requests.some((r) => r.path === '/api/pads/join-guest')).toBe(false);
  });

  test('an ended room and a broken link say so', async ({ page }) => {
    await setup(page, (b) => {
      b.signedIn = false;
      candidateRoom(b, { pad: { status: 'ended', endedAt: iso(-60) } });
    });
    await page.goto(`/join/${ROOM_TOKEN}`);
    await expect(page.getByRole('heading', { name: 'This interview has ended' })).toBeVisible();
    await expect(page.getByLabel('Your name')).toHaveCount(0);
    await page.goto('/join/not-a-link');
    await expect(
      page.getByRole('heading', { name: 'This invite link does not work' }),
    ).toBeVisible();
  });

  test('a guest is asked to sign in for anything but the room', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.signedIn = false;
      candidateRoom(b);
    });
    await page.goto(`/join/${ROOM_TOKEN}`);
    await page.getByLabel('Your name').fill('Casey');
    await page.getByRole('button', { name: 'Join the interview' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${ROOM_PAD_ID}$`));
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard$/);
    expect(backend.requests.filter((r) => r.path.startsWith('/api/ai-key'))).toEqual([]);
  });
});

test.describe('the host in the room', () => {
  test('sees who joined and talks with them', async ({ page }) => {
    const backend = await openAsHost(page, { alone: true });
    await expect(page.getByTestId('invite-banner')).toBeVisible();
    await expect(page.getByTestId('room-people')).toHaveCount(0);
    backend.push({ type: 'member.joined', member: GUEST_MEMBER });
    await expect(page.getByTestId('invite-banner')).toHaveCount(0);

    await page.getByPlaceholder('Message your candidate…').fill('Welcome, Casey!');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Welcome, Casey!')).toBeVisible();
    await expect(page.getByText('Sending…')).toHaveCount(0);
    await expect(page.getByTestId('interviewer-thinking')).toHaveCount(0);

    await page.getByRole('tab', { name: 'My notes' }).click();
    backend.push({
      type: 'message.created',
      message: {
        id: '00000000-0000-4000-8000-00000000aa02',
        padId: ROOM_PAD_ID,
        role: 'candidate',
        kind: 'chat',
        intent: null,
        text: 'Can I assume one solution?',
        via: 'text',
        userId: GUEST_MEMBER.userId,
        createdAt: new Date().toISOString(),
      },
    });
    await expect(page.getByTestId('chat-unread')).toHaveText('1 new');
    await page.getByRole('tab', { name: /Chat/ }).click();
    await expect(page.getByTestId('chat-unread')).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'Chat' }).getByText('Casey Jones', { exact: true }),
    ).toBeVisible();
  });

  test('has the interviewer notes and solution, and private notes that save', async ({ page }) => {
    const backend = await openAsHost(page);
    await page.getByRole('tab', { name: 'Guide' }).click();
    await expect(page.getByText('Only you see this tab.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Interviewer notes' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Reference solution' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Solution language' })).toBeVisible();

    await page.getByRole('tab', { name: 'My notes' }).click();
    const notes = page.getByLabel('Your private notes');
    await notes.fill('Clear approach. Missed the duplicate case.');
    await expect(page.getByTestId('host-notes-status')).toHaveText('Saved');
    const saved = backend.requests.filter((r) => r.path.endsWith('/host/notes')).at(-1);
    expect(saved?.body).toMatchObject({ notes: 'Clear approach. Missed the duplicate case.' });
    await page.getByRole('tab', { name: /Chat/ }).click();
    await page.getByRole('tab', { name: 'My notes' }).click();
    await expect(notes).toHaveValue('Clear approach. Missed the duplicate case.');
    expect(backend.received.filter((e) => e.type === 'telemetry')).toEqual([]);
  });

  test('asks the AI for a second opinion on the code', async ({ page }) => {
    const backend = await openAsHost(page);
    await page.getByRole('tab', { name: 'Second opinion' }).click();
    await page.getByTestId('review-button').click();
    const review = page.getByTestId('review');
    await expect(review).toHaveAttribute('data-verdict', 'incorrect');
    await expect(review).toContainText('Has a problem');
    await expect(review).toContainText('for nums = [3, 2, 4] and target = 6');
    await expect(review).toContainText('You could ask');
    expect(backend.reviews).toEqual([undefined]);

    await page.getByLabel('Something specific to check').fill('Is the loop bound right?');
    await expect(page.getByTestId('review-button')).toHaveText(/Ask about the code/);
    await page.getByTestId('review-button').click();
    await expect(page.getByTestId('review')).toHaveCount(2);
    await expect(page.getByTestId('review').first()).toContainText(
      'Yes: the loop visits every index once',
    );
    expect(backend.reviews).toEqual([undefined, 'Is the loop bound right?']);
    await page.getByRole('tab', { name: /Chat/ }).click();
    await expect(page.getByRole('region', { name: 'Chat' })).not.toContainText('Has a problem');

    await page.getByRole('tab', { name: 'Second opinion' }).click();
    await page.getByRole('button', { name: 'Add to my notes' }).last().click();
    await expect(page.getByRole('button', { name: 'In your notes' })).toBeVisible();
    const detail = makeRoomDetail({ pad: { problemSlug: 'lru-cache' } });
    backend.push({ type: 'pad.problem', pad: detail.pad, problem: detail.problem });
    await expect(page.getByTestId('review').first()).toBeHidden();
    await page.getByText('Earlier problems (2)').click();
    await expect(page.getByTestId('review').first()).toContainText('Two Sum');
    await page.screenshot({ path: 'e2e/.screens/room-reviews-1440.png' });
    await page.getByRole('tab', { name: 'My notes' }).click();
    await expect(page.getByLabel('Your private notes')).toHaveValue(/AI review of Two Sum/);
  });

  test('the second opinion needs the host’s own key', async ({ page }) => {
    const backend = await openAsHost(page, {
      configure: (b) => {
        b.aiKey = aiKeyStatus('missing');
      },
    });
    await page.getByRole('tab', { name: 'Second opinion' }).click();
    await expect(page.getByTestId('review-key-prompt')).toContainText('your own API key');
    await expect(page.getByTestId('review-button')).toBeDisabled();
    expect(backend.reviews).toEqual([]);
  });

  test('changes the problem, and can go to a blank editor', async ({ page }) => {
    const backend = await openAsHost(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Two Sum');
    await page.getByTestId('change-problem').click();
    const dialog = page.getByRole('dialog', { name: 'Change the problem' });
    const confirm = dialog.getByRole('button', { name: 'Change problem' });
    await expect(confirm).toBeDisabled();
    await page.screenshot({ path: 'e2e/.screens/room-change-1440.png' });
    await dialog.getByLabel('Search problems').press('ArrowDown');
    const rows = dialog.getByRole('radio');
    const focused = () =>
      rows.evaluateAll((all) => all.indexOf(document.activeElement as HTMLElement));
    const start = await focused();
    expect(start).toBeGreaterThan(0);
    await page.keyboard.press('ArrowDown');
    expect(await focused()).toBe(start + 1);
    await expect(rows.nth(start + 1)).toBeChecked();
    await page.keyboard.press('Home');
    await expect(rows.first()).toBeChecked();
    await page.keyboard.press('Tab');
    expect(await focused()).toBe(-1);

    await dialog.getByLabel('Search problems').fill('lru');
    await dialog.getByRole('radio', { name: /LRU Cache/ }).click();
    await expect(dialog.getByRole('region', { name: 'Preview' })).toContainText('LRU');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: 'e2e/.screens/room-change-390.png' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await confirm.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('LRU Cache');
    expect(backend.requests.find((r) => r.path.endsWith('/problem'))?.body).toEqual({
      problemSlug: 'lru-cache',
    });
    await page.getByRole('tab', { name: 'Guide' }).click();
    await expect(page.getByRole('heading', { name: 'Interviewer notes' })).toBeVisible();
    expect(backend.requests.filter((r) => r.path.endsWith('/host')).length).toBeGreaterThan(0);

    await page.getByRole('tab', { name: 'Problem' }).click();
    await page.getByTestId('change-problem').click();
    await dialog.getByRole('radio', { name: /Blank editor/ }).click();
    await confirm.click();
    await expect(page.getByRole('heading', { name: 'Blank editor' })).toBeVisible();
    await expect(page.getByTestId('run-tests')).toHaveCount(0);
    await expect(page.getByTestId('change-problem')).toHaveText(/Choose a problem/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Two Sum');
  });

  test('the candidate follows a change of problem', async ({ page }) => {
    const backend = await setup(page, (b) => {
      candidateRoom(b, {
        members: [
          { userId: 'user_grace', name: 'Grace Hopper', role: 'owner', guest: false },
          { userId: USER.id, name: USER.name, role: 'collaborator', guest: false },
        ],
      });
    });
    await page.goto(`/pads/${ROOM_PAD_ID}`);
    await editorReady(page);
    await expect(page.getByRole('button', { name: 'Show topics' })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Shared notes' }).click();
    const change = (problemSlug: string) => {
      const detail = makeRoomDetail({ as: 'candidate', pad: { problemSlug } });
      backend.push({ type: 'pad.problem', pad: detail.pad, problem: detail.problem });
    };
    change('lru-cache');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('LRU Cache');
    await expect(page.getByRole('heading', { level: 2, name: 'LRU Cache' })).toBeVisible();
    await expect(page.getByText('Grace Hopper changed the problem to LRU Cache')).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: 'Code' }).click();
    change('two-sum');
    await expect(page.getByRole('heading', { level: 2, name: 'Two Sum' })).toBeVisible();
    await expect(page.getByText('Grace Hopper changed the problem to Two Sum')).toBeVisible();
    await page.screenshot({ path: 'e2e/.screens/room-problem-news-390.png' });

    const { pad } = makeRoomDetail({ as: 'candidate', pad: { language: 'java' } });
    backend.push({ type: 'pad.updated', pad, by: 'user_grace' });
    await expect(page.getByText(/^Grace Hopper switched to/)).toBeVisible();
  });
});

test.describe('the clock', () => {
  test('waits for the candidate, and the host can give more time', async ({ page }) => {
    const backend = await openAsHost(page, {
      alone: true,
      configure: (b) => {
        const d = makeRoomDetail({
          pad: { durationMin: 45, startedAt: iso(-600), clockWaiting: true },
        });
        b.pads.set(ROOM_PAD_ID, d);
      },
    });
    const timer = page.getByTestId('timer');
    await expect(timer).toHaveText('45:00');
    await page.waitForTimeout(1500);
    await expect(timer).toHaveText('45:00');
    const d = backend.pads.get(ROOM_PAD_ID);
    if (!d) throw new Error('no room');
    d.pad = { ...d.pad, clockWaiting: false, startedAt: new Date().toISOString() };
    backend.push({ type: 'pad.updated', pad: { ...d.pad, shareToken: null } });
    await expect(timer).toHaveText(/^44:5\d$/);
    await timer.click();
    await page.getByRole('menuitem', { name: '15 more minutes' }).click();
    await expect(timer).toHaveText(/^59:\d\d$/);
    await expect(page.getByRole('button', { name: 'Copy invite link' })).toBeVisible();
  });

  test('says when time is nearly up and when it is', async ({ page }) => {
    await page.clock.install();
    await openAsHost(page, {
      configure: (b) => {
        const d = b.pads.get(ROOM_PAD_ID);
        if (d) d.pad = { ...d.pad, durationMin: 6, startedAt: new Date().toISOString() };
      },
    });
    const says = (text: string) =>
      expect
        .poll(
          async () => {
            await page.clock.runFor(3000);
            return page.getByText(text).isVisible();
          },
          { intervals: [50], timeout: 25_000 },
        )
        .toBe(true);
    await says('5 minutes left');
    await page.clock.fastForward('04:30');
    await says('Time is up');
  });
});

test('a room can be named, and named again from its report', async ({ page }) => {
  const backend = await openAsHost(page);
  await page.getByRole('button', { name: 'Name the room' }).click();
  await page.getByLabel('Room name').fill('Casey, round 2');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Casey, round 2');
  const d = backend.pads.get(ROOM_PAD_ID);
  if (d) d.pad = { ...d.pad, status: 'ended', endedAt: iso(0) };
  await page.goto(`/pads/${ROOM_PAD_ID}/report`);
  await expect(page.getByTestId('room-note')).toHaveText('Casey, round 2 · with Casey Jones');
});

test.describe('private notes', () => {
  const openNotes = async (page: Page) => {
    await page.getByRole('tab', { name: 'My notes' }).click();
    const notes = page.getByLabel('Your private notes');
    await expect(notes).toBeEnabled();
    return notes;
  };

  test('survive a refresh right after typing', async ({ page }) => {
    const backend = await openAsHost(page);
    page.on('dialog', (d) => void d.accept());
    // Nothing leaves this page any more, not even its last request.
    backend.fail(/PUT .*\/host\/notes$/, 502, {}, 100);
    await (await openNotes(page)).fill('Typed just now');
    await page.reload();
    backend.failures = [];
    await editorReady(page);
    await expect(await openNotes(page)).toHaveValue('Typed just now');
    await expect(page.getByTestId('host-notes-status')).toHaveText('Saved');
    expect(backend.hostNotes.get(ROOM_PAD_ID)).toBe('Typed just now');
  });

  test('a failed save shows from the chat too, and is tried again', async ({ page }) => {
    const backend = await openAsHost(page);
    const notes = await openNotes(page);
    backend.fail(/PUT .*\/host\/notes$/, 502, {}, 2);
    await notes.fill('Good questions');
    await page.getByRole('tab', { name: /Chat/ }).click();
    await expect(page.getByTestId('notes-failed')).toBeVisible();
    await expect(page.getByTestId('notes-failed')).toHaveCount(0, { timeout: 15_000 });
    expect(backend.hostNotes.get(ROOM_PAD_ID)).toBe('Good questions');
  });

  test('keep what another device wrote', async ({ page }) => {
    const backend = await openAsHost(page);
    const notes = await openNotes(page);
    await notes.fill('Laptop');
    await expect(page.getByTestId('host-notes-status')).toHaveText('Saved');
    backend.saveNotes(ROOM_PAD_ID, { notes: 'Laptop\nFrom the tablet' });
    await notes.fill('Laptop, more');
    await expect(notes).toHaveValue('Laptop, more\nFrom the tablet');
    await expect(page.getByTestId('host-notes-status')).toContainText('another device');
    expect(backend.hostNotes.get(ROOM_PAD_ID)).toBe('Laptop, more\nFrom the tablet');
  });
});

test.describe('who is in the room', () => {
  test('arrivals and lost connections are said, and the host can remove someone', async ({
    page,
    browser,
  }) => {
    const backend = await openAsHost(page);
    await expect(page.getByTestId('people')).toHaveAccessibleName('People: Casey Jones away');
    // Whoever is there in the first seconds was there already, which is no news.
    await page.waitForTimeout(3500);
    const theirs = await browser.newContext();
    const other = await theirs.newPage();
    await setup(other, (b) => {
      b.me = { ...GUEST_MEMBER, id: GUEST_MEMBER.userId, email: 'x@guest.invalid' };
      candidateRoom(b, { members: [HOST_MEMBER, GUEST_MEMBER] });
    });
    await other.goto(`/pads/${ROOM_PAD_ID}`);
    await expect(page.getByText('Casey Jones is back')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('people')).toHaveAccessibleName('People: Casey Jones here');
    await expect(other.getByTestId('room-people')).toHaveText('with Ada Lovelace');
    await theirs.close();
    await expect(page.getByText('Casey Jones disconnected')).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('people').click();
    await expect(
      page.getByRole('list', { name: 'People in this room' }).getByRole('listitem'),
    ).toHaveCount(2);
    await page.getByRole('button', { name: 'Remove Casey Jones from the room' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByTestId('people')).toHaveCount(0);
    await expect(page.getByTestId('invite-banner')).toBeVisible();
    expect(backend.requests.some((r) => r.method === 'DELETE')).toBe(true);
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(page.getByLabel('Share link')).toHaveValue(/\/join\/room_new1$/);
    await page.getByRole('button', { name: 'New link' }).click();
    await page.getByRole('button', { name: 'Replace the link' }).click();
    await expect(page.getByLabel('Share link')).toHaveValue(/\/join\/room_new2$/);
  });

  test('a link that cannot be copied is shown to copy by hand', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
    });
    await openAsHost(page, { alone: true });
    await page.getByRole('button', { name: 'Copy invite link' }).click();
    const dialog = page.getByRole('dialog', { name: 'Invite your candidate' });
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(dialog.getByLabel('Share link')).toBeFocused();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toContain(ROOM_TOKEN);
  });
});

test.describe('the invite link of a room one is in already', () => {
  const me = { userId: USER.id, name: USER.name, role: 'collaborator', guest: false } as const;
  const owner = {
    userId: 'user_grace',
    name: 'Grace Hopper',
    role: 'owner',
    guest: false,
  } as const;

  test('leads back in, during the interview and after', async ({ page }) => {
    const backend = await setup(page, (b) => candidateRoom(b, { members: [owner, me] }));
    await page.goto(`/join/${ROOM_TOKEN}`);
    await page.getByRole('link', { name: 'Rejoin' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${ROOM_PAD_ID}$`));
    candidateRoom(backend, {
      members: [owner, me],
      pad: { status: 'ended', endedAt: iso(-60) },
    });
    await page.goto(`/join/${ROOM_TOKEN}`);
    await expect(page.getByRole('heading', { name: 'This interview has ended' })).toBeVisible();
    await expect(page.getByRole('link', { name: /report/i })).toHaveCount(0);
    await page.getByRole('link', { name: 'Open your pad' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${ROOM_PAD_ID}$`));
  });

  test('is recognised as the host’s own', async ({ page }) => {
    await setup(page, (b) => void b.pads.set(ROOM_PAD_ID, makeRoomDetail()));
    await page.goto(`/join/${ROOM_TOKEN}`);
    await expect(page.getByRole('heading', { name: 'This is your room' })).toBeVisible();
    await page.getByRole('link', { name: 'Open the room' }).click();
    await expect(page.getByTestId('room-role')).toHaveText('· you are hosting');
  });

  test('a full room says whom to ask', async ({ page }) => {
    const backend = await setup(page, (b) => candidateRoom(b));
    backend.fail(/POST \/api\/pads\/join$/, 409, {
      error: { code: 'pad_full', message: 'This interview is full' },
    });
    await page.goto(`/join/${ROOM_TOKEN}`);
    await page.getByRole('button', { name: 'Join the interview' }).click();
    await expect(page.getByText('Ask Grace Hopper to make room for you')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page).toHaveURL(new RegExp(`/pads/${ROOM_PAD_ID}$`));
  });
});

test.describe('after the interview', () => {
  const ended = { status: 'ended', endedAt: iso(-60), startedAt: iso(-2700) } as const;

  test('the host gets the report with their notes, and an AI assessment on request', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.pads.set(
        ROOM_PAD_ID,
        makeRoomDetail({
          pad: ended,
          members: [HOST_MEMBER, GUEST_MEMBER],
          messages: roomMessages(),
        }),
      );
    });
    await page.goto(`/pads/${ROOM_PAD_ID}/report`);
    await expect(page.getByRole('heading', { name: 'Your notes' })).toBeVisible();
    await expect(page.getByLabel('Your private notes')).toBeVisible();
    await expect(page.getByText('Want a second opinion on this interview?')).toBeVisible();
    expect(backend.requests.some((r) => r.path.endsWith('/report/assessment'))).toBe(false);
    await page.getByTestId('request-assessment').click();
    await expect(page.getByText('Writing your assessment…')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Assessment' })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('the host sends feedback, and only then the candidate can read it', async ({ page }) => {
    const members = [HOST_MEMBER, GUEST_MEMBER];
    const backend = await setup(page, (b) => {
      b.pads.set(ROOM_PAD_ID, makeRoomDetail({ pad: ended, members }));
    });
    await page.goto(`/pads/${ROOM_PAD_ID}/report`);
    const box = page.getByRole('textbox', { name: 'Feedback for Casey Jones' });
    await expect(box).toHaveValue('');
    const send = page.getByRole('button', { name: 'Send', exact: true });
    await expect(send).toBeDisabled();
    await box.fill('Clear thinking.');
    await page.reload();
    await expect(box).toHaveValue('Clear thinking.');
    await send.click();
    await expect(page.getByRole('button', { name: 'Send again' })).toBeDisabled();
    const feedback = backend.pads.get(ROOM_PAD_ID)?.feedback;
    expect(feedback?.text).toBe('Clear thinking.');

    backend.me = { ...GUEST_MEMBER, id: GUEST_MEMBER.userId, email: 'x@guest.invalid' };
    candidateRoom(backend, { pad: ended, members });
    await page.goto(`/pads/${ROOM_PAD_ID}`);
    await expect(
      page.getByRole('link', { name: 'Create an account to keep this code' }),
    ).toHaveAttribute('href', `/sign-up?next=${encodeURIComponent(`/pads/${ROOM_PAD_ID}`)}`);
    const read = page.getByRole('button', { name: 'Read your feedback' });
    await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible();
    await expect(read).toHaveCount(0);
    if (feedback) backend.push({ type: 'pad.feedback', feedback });
    await read.click();
    await expect(page.getByRole('dialog')).toContainText('Clear thinking.');
  });

  test('the candidate keeps the read-only pad but not the report', async ({ page }) => {
    await setup(page, (b) => {
      candidateRoom(b, {
        pad: ended,
        members: [
          { userId: 'user_grace', name: 'Grace Hopper', role: 'owner', guest: false },
          { userId: USER.id, name: USER.name, role: 'collaborator', guest: false },
        ],
      });
    });
    await page.goto(`/pads/${ROOM_PAD_ID}`);
    await expect(page.getByText('This interview has ended. The pad is read-only.')).toBeVisible();
    await expect(page.getByRole('link', { name: /report/i })).toHaveCount(0);
    await page.goto(`/pads/${ROOM_PAD_ID}/report`);
    await expect(page.getByText('This report is for the interviewer')).toBeVisible();
  });
});

test.describe('taking turns', () => {
  const ended = { status: 'ended', endedAt: iso(-60), startedAt: iso(-2700) } as const;
  const GRACE = {
    userId: 'user_grace',
    name: 'Grace Hopper',
    role: 'owner' as const,
    guest: false,
  };
  const ME = { userId: USER.id, name: USER.name, role: 'collaborator' as const, guest: false };

  test('the candidate sets up the next room with the roles swapped', async ({ page }) => {
    const backend = await setup(page, (b) =>
      candidateRoom(b, { pad: ended, members: [GRACE, ME] }),
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/pads/${ROOM_PAD_ID}`);
    const swap = page.getByTestId('swap-roles');
    await expect(swap).toContainText('Interview Grace Hopper next');
    await page.screenshot({ path: 'e2e/.screens/room-swap-390.png' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await swap.click();
    await expect(page.getByTestId('follow-note')).toContainText('Grace Hopper gets a button');
    await page.getByRole('button', { name: 'Start with a blank editor' }).click();
    await page.screenshot({ path: 'e2e/.screens/room-follow-1440.png' });
    await page.getByRole('button', { name: 'Create room' }).click();
    await expect
      .poll(() => backend.requests.find((r) => r.method === 'POST' && r.path === '/api/pads')?.body)
      .toMatchObject({ kind: 'room', follows: ROOM_PAD_ID });
  });

  test('the host is asked in from the old room', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.pads.set(ROOM_PAD_ID, makeRoomDetail({ pad: ended, members: [HOST_MEMBER, GUEST_MEMBER] }));
    });
    await page.goto(`/pads/${ROOM_PAD_ID}`);
    await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible();
    await expect(page.getByTestId('swap-roles')).toHaveCount(0);
    backend.push({
      type: 'pad.next',
      next: { hostName: 'Casey Jones', mine: false, shareToken: 'room_next' },
    });
    const offer = page.getByTestId('next-room');
    await expect(offer).toContainText('Casey Jones is ready to interview you.');
    await expect(offer.getByRole('link', { name: 'Join' })).toHaveAttribute(
      'href',
      '/join/room_next',
    );
    await page.screenshot({ path: 'e2e/.screens/room-next-1440.png' });
  });
});

test.describe('observers', () => {
  test('the host invites one with a link of its own', async ({ page }) => {
    await openAsHost(page);
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await page.getByRole('button', { name: 'Get an observer link' }).click();
    await expect(page.getByLabel('Observer link')).toHaveValue(/\/join\/room_watch$/);
    await expect(page.getByLabel('Share link')).toHaveValue(new RegExp(`/join/${ROOM_TOKEN}$`));
    await page.screenshot({ path: 'e2e/.screens/room-observer-invite-1440.png' });
  });

  test('one watches and chats, and is not measured', async ({ page }) => {
    const backend = await setup(page, (b) => {
      candidateRoom(b, {
        members: [
          { userId: 'user_grace', name: 'Grace Hopper', role: 'owner', guest: false },
          GUEST_MEMBER,
          { userId: USER.id, name: USER.name, role: 'collaborator', observer: true, guest: false },
        ],
      });
      const room = b.pads.get(ROOM_PAD_ID);
      if (room) room.observer = true;
    });
    await page.goto(`/pads/${ROOM_PAD_ID}`);
    await editorReady(page);
    await expect(page.getByTestId('room-role')).toHaveText('· you are watching');
    await expect(page.getByTestId('submit')).toBeDisabled();
    const lines = page.locator('.view-lines');
    await lines.click();
    await page.keyboard.type('observer types');
    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
    });
    await page.getByPlaceholder('Message the room…').fill('Hello');
    await page.keyboard.press('Enter');
    await expect.poll(() => backend.received.some((e) => e.type === 'chat.send')).toBe(true);
    await expect(lines).not.toContainText('observer types');
    await page.screenshot({ path: 'e2e/.screens/room-observer-1440.png' });

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('room-role')).toHaveText('You are watching');
    await page.screenshot({ path: 'e2e/.screens/room-observer-390.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: 'Code' }).click();
    await page.screenshot({ path: 'e2e/.screens/room-observer-390.png' });
    expect(backend.received.filter((e) => e.type === 'telemetry')).toEqual([]);
  });
});
