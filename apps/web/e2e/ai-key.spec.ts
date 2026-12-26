import { aiLimitReason } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  ACTIVE_PAD_ID,
  aiKeyStatus,
  ENDED_PAD_ID,
  makePadDetail,
  QUIZ_ATTEMPT_ID,
  REPORT_READY,
} from './fixtures';
import { setup, shoot } from './helpers';
import type { MockBackend } from './mock-api';

const KEY = 'sk-ant-api03-e2eTESTkey-0123456789abcdefghijklmnop-Zk7Q';
const OPENAI_KEY = 'sk-proj-e2eOPENAIkey-0123456789abcdefghijklm-OpAi';
const REVOKED = 'sk-ant-api03-revoked-0123456789abcdefghijklmnopqr-AAAA';

async function openPad(page: Page, configure?: (b: MockBackend) => void) {
  const backend = await setup(page, configure);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  await expect(page.locator('.view-lines')).toContainText('class Solution', { timeout: 20_000 });
  await expect(page.getByRole('status', { name: 'Connected' })).toBeVisible();
  return backend;
}

async function addKeyInDialog(page: Page, submit = 'Save key') {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('textbox', { name: /API key/ });
  await expect(input).toHaveAttribute('type', 'password');
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await input.fill(KEY);
  await dialog.getByRole('button', { name: submit }).click();
  await expect(dialog).toBeHidden();
}

test.describe('key management', () => {
  test('reachable from the account menu; explains itself; save, show last four, remove', async ({
    page,
    context,
  }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/software/interviews');
    await page.getByRole('button', { name: 'Account menu' }).click();
    const item = page.getByRole('menuitem', { name: /AI key/ });
    await expect(item).toContainText('Not set');
    await item.click();
    await expect(page).toHaveURL(/\/settings\/ai-key$/);
    await expect(page.getByRole('heading', { name: 'AI key' })).toBeVisible();

    await expect(page.getByText(/never pays for model usage/)).toBeVisible();
    await expect(page.getByText(/Stored encrypted on our server/).first()).toBeVisible();
    await expect(page.getByText(/Deleted after a day without use/).first()).toBeVisible();
    await expect(page.getByText(/dedicated key with a spend limit/).first()).toBeVisible();
    const consoleLink = page.getByRole('link', { name: 'Anthropic Console' }).first();
    await expect(consoleLink).toHaveAttribute('href', /^https:\/\/console\.anthropic\.com\//);
    await expect(consoleLink).toHaveAttribute('target', '_blank');

    const input = page.getByRole('textbox', { name: 'Anthropic API key' });
    await expect(input).toHaveAttribute('type', 'password');
    await expect(input).toHaveAttribute('autocomplete', 'off');
    await expect(input).toHaveValue('');

    await page.getByRole('button', { name: 'Save key' }).click();
    await expect(page.locator('form [role=alert]')).toContainText('Paste your API key.');
    await input.fill('sk-proj-abcdefghijklmnopqrstuvwxyz0123');
    await page.getByRole('button', { name: 'Save key' }).click();
    await expect(page.locator('form [role=alert]')).toContainText(
      'looks like an OpenAI key, but Anthropic is selected',
    );
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(backend.savedKeys).toEqual([]);

    await input.fill(REVOKED);
    await page.getByRole('button', { name: 'Save key' }).click();
    await expect(page.locator('form [role=alert]')).toContainText(
      'Anthropic did not accept this key',
    );
    await expect(input).toHaveValue(REVOKED);

    await page.getByRole('button', { name: 'Show key' }).click();
    await expect(input).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide key' }).click();
    await expect(input).toHaveAttribute('type', 'password');

    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await input.fill('');
    await page.evaluate((k) => navigator.clipboard.writeText(`  ${k}\n`), KEY);
    await input.focus();
    await page.keyboard.press('ControlOrMeta+V');
    await expect(input).toHaveValue(KEY);
    await expect(page.locator('form [role=alert]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Save key' }).click();

    const saved = page.getByTestId('ai-key-saved');
    await expect(saved).toContainText('sk-ant-…Zk7Q');
    await expect(saved).toContainText(/Removed in 24 hours unless you use it/);
    await expect(page.getByRole('textbox', { name: 'Anthropic API key' })).toHaveCount(0);
    expect(backend.savedKeys.at(-1)).toBe(KEY);
    expect(await page.content()).not.toContain('e2eTESTkey');

    await page.reload();
    await expect(page.getByTestId('ai-key-saved')).toContainText('Zk7Q');
    await page.getByRole('button', { name: 'Replace' }).click();
    await expect(page.getByRole('textbox', { name: 'New Anthropic API key' })).toHaveValue('');
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('textbox', { name: 'Anthropic API key' })).toHaveValue('');
    expect(backend.aiKey.state).toBe('missing');
  });

  test('a key that expired is said to have, with its provider chosen; nothing of it is kept', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/settings/ai-key');
    await expect(page.getByTestId('ai-key-expired')).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Anthropic API key' }).fill(OPENAI_KEY);
    await page.getByRole('button', { name: 'Save key' }).click();
    await page.getByRole('button', { name: 'Use OpenAI' }).click();
    await page.getByRole('button', { name: 'Save key' }).click();
    await expect(page.getByTestId('ai-key-saved')).toBeVisible();
    const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(kept).toContain('openai');
    for (const part of [OPENAI_KEY, OPENAI_KEY.slice(-4), OPENAI_KEY.slice(8, 20)])
      expect(kept).not.toContain(part);

    backend.aiKey = aiKeyStatus('missing');
    await page.reload();
    // Too soon to have expired: it was removed somewhere else.
    await expect(page.getByRole('textbox', { name: /API key/ })).toBeVisible();
    await expect(page.getByTestId('ai-key-expired')).toHaveCount(0);

    await page.clock.setFixedTime(Date.now() + 25 * 3_600_000);
    await page.reload();
    await expect(page.getByTestId('ai-key-expired')).toContainText('Your OpenAI key');
    await expect(page.getByRole('combobox', { name: 'Provider' })).toContainText('OpenAI');
    await page.goto('/software/interviews');
    await expect(page.getByTestId('interview-key-prompt')).toContainText('Your OpenAI key');
    await shoot(page, 'key-expired');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(page.getByRole('menuitem', { name: /AI key/ })).toContainText('Expired');
    await shoot(page, 'account-menu');
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/');
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('openai');
  });

  test('without a key, the prompt leads to what works without one', async ({ page }) => {
    await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/quant/interviews');
    const without = page.getByTestId('without-key');
    await expect(without.getByRole('link', { name: 'Take a quiz' })).toHaveAttribute(
      'href',
      '/quant/practice',
    );
    await page.goto('/software/interviews');
    await without.getByRole('link', { name: 'Solve a problem on your own' }).click();
    await expect(page).toHaveURL(/\/software\/practice\?view=problems$/);
  });

  test('a rejected key says what happened', async ({ page }) => {
    await setup(page, (b) => {
      b.aiKey = aiKeyStatus('rejected', { last4: 'r3J9', problem: 'billing' });
    });
    await page.goto('/settings/ai-key');
    const notice = page.getByTestId('ai-key-rejected');
    await expect(notice).toContainText('Anthropic rejected sk-ant-…r3J9');
    await expect(notice).toContainText('ran out of credit');
    await expect(page.getByRole('textbox', { name: 'New Anthropic API key' })).toHaveValue('');
  });

  test('another provider: choose it, its key shape and console; a mismatch offers to switch', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/settings/ai-key');
    const input = page.getByRole('textbox', { name: 'Anthropic API key' });
    await input.fill(OPENAI_KEY);
    await page.getByRole('button', { name: 'Save key' }).click();
    const alert = page.locator('form [role=alert]');
    await expect(alert).toContainText('looks like an OpenAI key');
    await alert.getByRole('button', { name: 'Use OpenAI' }).click();
    await expect(page.getByRole('combobox', { name: 'Provider' })).toContainText('OpenAI');
    const openaiInput = page.getByRole('textbox', { name: 'OpenAI API key' });
    await expect(openaiInput).toHaveAttribute('placeholder', 'sk-…');
    await expect(
      page.locator('form').getByRole('link', { name: 'OpenAI Platform' }),
    ).toHaveAttribute('href', /^https:\/\/platform\.openai\.com\//);
    expect(backend.savedKeys).toEqual([]);
    await page.getByRole('button', { name: 'Save key' }).click();
    const saved = page.getByTestId('ai-key-saved');
    await expect(saved).toContainText('OpenAI key saved');
    await expect(saved).toContainText('sk-…OpAi');
    expect(backend.savedKeys).toEqual([OPENAI_KEY]);
    expect(backend.savedProviders).toEqual(['openai']);
    await expect(page.getByText('OpenAI default:')).toBeVisible();

    await page.getByRole('button', { name: 'Replace' }).click();
    await page.getByRole('combobox', { name: 'Provider' }).click();
    await page.getByRole('option', { name: 'Google Gemini' }).click();
    const gemini = page.getByRole('textbox', { name: 'New Google Gemini API key' });
    await gemini.fill('hello-not-a-key');
    await page.getByRole('button', { name: 'Save key' }).click();
    await expect(page.locator('form [role=alert]')).toContainText('start with “AIza” or “AQ.”');
  });

  test('the settings page lists the models of the saved key for new interviews', async ({
    page,
  }) => {
    await setup(page);
    await page.goto('/settings/ai-key');
    const picker = page.getByRole('combobox', { name: 'Model for new interviews' });
    await expect(picker).toContainText('Default: Claude Opus 5.5');
    await picker.click();
    await expect(page.getByRole('option', { name: 'Claude Fable 5.2' })).toBeVisible();
    await page.getByRole('option', { name: 'Claude Haiku 5.5' }).click();
    await expect(picker).toContainText('Claude Haiku 5.5');
    await page.goto('/software/interviews');
    await expect(page.getByRole('combobox', { name: 'Model' })).toContainText('Claude Haiku 5.5');
  });
});

test.describe('choosing the interviewer model', () => {
  test('the model picked when starting is sent with the interview and remembered', async ({
    page,
  }) => {
    const backend = await setup(page);
    await page.goto('/software/interviews');
    const picker = page.getByRole('combobox', { name: 'Model' });
    await expect(picker).toContainText('Default: Claude Opus 5.5');
    await picker.click();
    await page.getByRole('option', { name: 'Claude Sonnet 5.5' }).click();
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    const create = backend.requests.find(
      (r) => r.method === 'POST' && r.path === '/api/interviews',
    );
    expect(create?.body).toMatchObject({
      interviewer: { model: { provider: 'anthropic', id: 'claude-sonnet-5-5' } },
    });
    await page.goto('/software/interviews');
    await expect(page.getByRole('combobox', { name: 'Model' })).toContainText('Claude Sonnet 5.5');
  });

  test('a list that cannot be loaded never blocks starting', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.modelsFail = true;
    });
    await page.goto('/software/interviews');
    await expect(page.getByTestId('model-picker')).toContainText('Could not get the model list');
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    const create = backend.requests.find(
      (r) => r.method === 'POST' && r.path === '/api/interviews',
    );
    const body = create?.body as { interviewer?: { model?: unknown } } | undefined;
    expect(body?.interviewer).toBeTruthy();
    expect(body?.interviewer?.model ?? null).toBeNull();
  });

  test('without a key the picker is off and says why', async ({ page }) => {
    const noKey = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/software/interviews');
    await expect(page.getByRole('combobox', { name: 'Model' })).toBeDisabled();
    await expect(page.getByTestId('model-picker')).toContainText(
      'Add an API key to choose a model',
    );
    expect(noKey.modelListCalls).toBe(0);
  });

  test('the owner changes the model mid-interview from the interviewer options', async ({
    page,
  }) => {
    const backend = await openPad(page);
    const chat = page.getByRole('region', { name: 'Interviewer chat' });
    await chat.getByRole('button', { name: 'Interviewer options' }).click();
    const item = page.getByTestId('interviewer-model');
    await expect(item).toContainText('claude-opus-5-5');
    await item.click();
    const dialog = page.getByRole('dialog', { name: 'Interviewer model' });
    await expect(dialog).toContainText('Now: claude-opus-5-5');
    await dialog.getByRole('combobox', { name: 'Model' }).click();
    await page.getByRole('option', { name: 'Claude Fable 5.2' }).click();
    await expect(dialog).toContainText('Now: claude-fable-5-2');
    const patch = backend.requests.find((r) => r.method === 'PATCH');
    expect(patch?.body).toEqual({
      interviewer: { model: { provider: 'anthropic', id: 'claude-fable-5-2' } },
    });
  });
});

test.describe('starting an interview', () => {
  test('no key: a quiet prompt, and Start asks for one first (every stage runs on it)', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/software/interviews');
    await expect(page.getByTestId('interview-key-prompt')).toContainText(
      'The interview runs on your own AI API key',
    );
    await page.getByRole('button', { name: 'Start the interview' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add your API key to start' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: /without the interviewer/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(backend.requests.some((r) => r.method === 'POST' && r.path === '/api/interviews')).toBe(
      false,
    );
    await page.getByRole('radio', { name: 'Interview someone' }).click();
    await expect(page.getByTestId('interview-key-prompt')).toHaveCount(0);
    await page.getByRole('button', { name: /^Two Sum/ }).click();
    await page.getByRole('button', { name: 'Create room' }).click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
  });

  test('adding the key in the start dialog starts the interview with the interviewer', async ({
    page,
  }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto('/software/interviews');
    await page.getByRole('radio', { name: 'Tough' }).click();
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await addKeyInDialog(page, 'Save key and start');
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
    expect(backend.savedKeys).toEqual([KEY]);
    const create = backend.requests.find(
      (r) => r.method === 'POST' && r.path === '/api/interviews',
    );
    expect(create?.body).toMatchObject({ interviewer: { style: 'tough' } });
  });

  test('with a key there is no prompt and Start goes straight in', async ({ page }) => {
    await setup(page);
    await page.goto('/software/interviews');
    await expect(page.getByTestId('interview-key-prompt')).toHaveCount(0);
    await page.getByRole('button', { name: 'Start the interview' }).click();
    await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
  });
});

test.describe('pad interviewer panel', () => {
  test('owner without a key adds one in place; the interviewer joins without a reload', async ({
    page,
  }) => {
    const backend = await openPad(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    const chat = page.getByRole('region', { name: 'Interviewer chat' });
    const prompt = chat.getByTestId('ai-key-prompt');
    await expect(prompt).toContainText('The interviewer runs on your own AI API key');
    await expect(chat.getByText('needs a key')).toBeVisible();
    const composer = page.getByLabel('Message', { exact: true });
    await composer.fill('I think a hash map works here');

    await prompt.getByRole('button', { name: 'Add API key' }).click();
    await addKeyInDialog(page);
    await expect(chat.getByTestId('ai-key-prompt')).toHaveCount(0);
    await expect(composer).toHaveValue('I think a hash map works here');
    await expect(page.getByPlaceholder('Ask a question or explain your approach…')).toBeVisible();
    await expect(page.locator('.view-lines')).toContainText('class Solution');

    await composer.press('Enter');
    await expect(page.getByTestId('interviewer-message').last()).toContainText(
      'A hash map from value to index',
      { timeout: 10_000 },
    );
    expect(backend.savedKeys).toEqual([KEY]);
  });

  test('a key rejected mid-interview shows up live, with a way to update it', async ({ page }) => {
    const backend = await openPad(page);
    const chat = page.getByRole('region', { name: 'Interviewer chat' });
    await expect(chat.getByTestId('ai-key-prompt')).toHaveCount(0);
    backend.setKey(aiKeyStatus('rejected'));
    const prompt = chat.getByTestId('ai-key-prompt');
    await expect(prompt).toContainText('Anthropic rejected your API key');
    await expect(chat.getByText('key rejected')).toBeVisible();
    await prompt.getByRole('button', { name: 'Update key' }).click();
    await addKeyInDialog(page);
    await expect(chat.getByTestId('ai-key-prompt')).toHaveCount(0);
  });

  test('a collaborator is told the owner needs a key, with nothing to click', async ({ page }) => {
    await openPad(page, (b) => {
      b.pads.set(
        ACTIVE_PAD_ID,
        makePadDetail({
          pad: { id: ACTIVE_PAD_ID },
          role: 'collaborator',
          interviewerKey: 'missing',
        }),
      );
    });
    const prompt = page
      .getByRole('region', { name: 'Interviewer chat' })
      .getByTestId('ai-key-prompt');
    await expect(prompt).toContainText('joins once the pad owner adds their AI API key');
    await expect(prompt.getByRole('button')).toHaveCount(0);
  });
});

test.describe('report', () => {
  const url = `/pads/${ENDED_PAD_ID}/report`;

  test('no key: a prompt where the assessment would be; adding one writes it', async ({ page }) => {
    const backend = await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
      b.report = { ...REPORT_READY, assessment: null, assessmentUnavailable: 'no_key' };
    });
    await page.goto(url);
    const prompt = page.getByTestId('assessment-key-prompt');
    await expect(prompt).toContainText('Get a written assessment of this interview');
    await expect(page.getByText('Submissions')).toBeVisible();
    await prompt.getByRole('button', { name: 'Add API key' }).click();
    await addKeyInDialog(page);
    await expect(page.getByText('Writing your assessment…')).toBeVisible();
    await expect(page.getByRole('list', { name: /Recommendation scale/ })).toBeVisible({
      timeout: 10_000,
    });
    expect(
      backend.requests.some((r) => r.method === 'POST' && r.path.endsWith('/report/assessment')),
    ).toBe(true);
  });

  test('the daily limit is named as the reason, with the way to change it', async ({ page }) => {
    const limit = { ...REPORT_READY, assessment: null, assessmentUnavailable: 'failed' as const };
    const backend = await setup(page, (b) => {
      b.report = { ...limit, assessmentLimit: aiLimitReason('messages') };
    });
    await page.goto(url);
    const main = page.getByRole('main');
    await expect(main).toContainText('message limit for this account has been reached');
    await expect(main.getByRole('link', { name: 'Open the AI key settings' })).toHaveAttribute(
      'href',
      '/settings/ai-key',
    );
    await page.screenshot({ path: 'e2e/.screens/report-limit.png' });
    await main.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Writing your assessment…')).toBeVisible();
    expect(backend.requests.some((r) => r.path.endsWith('/report/assessment'))).toBe(true);
  });

  test('a collaborator sees why there is no assessment', async ({ page }) => {
    await setup(page, (b) => {
      b.report = { ...REPORT_READY, assessment: null, assessmentUnavailable: 'no_key' };
      const d = b.pads.get(ENDED_PAD_ID);
      if (d) b.pads.set(ENDED_PAD_ID, { ...d, role: 'collaborator' });
    });
    await page.goto(url);
    await expect(page.getByText(/runs on the pad owner’s own AI API key/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add API key' })).toHaveCount(0);
  });
});

test.describe('quiz short answers', () => {
  test('no key: a prompt on short answers only; adding a key keeps the answer and grades it with AI', async ({
    page,
  }) => {
    await setup(page, (b) => {
      b.aiKey = aiKeyStatus('missing');
    });
    await page.goto(`/quiz/${QUIZ_ATTEMPT_ID}`);
    await expect(page.getByTestId('quiz-key-prompt')).toHaveCount(0);
    await page.getByRole('button', { name: 'Question 4: Not answered' }).click();
    const prompt = page.getByTestId('quiz-key-prompt');
    await expect(prompt).toContainText('AI grading runs on your own AI API key');
    const answer = 'So the final ACK can be retransmitted if the peer resends its FIN.';
    await page.getByLabel('Your answer').fill(answer);
    await prompt.getByRole('button', { name: 'Add API key' }).click();
    await addKeyInDialog(page);
    await expect(page.getByTestId('quiz-key-prompt')).toHaveCount(0);
    await expect(page.getByLabel('Your answer')).toHaveValue(answer);
    await page.getByTestId('quiz-primary').click();
    await expect(page.getByRole('region', { name: 'Feedback' })).toContainText('Graded by the AI');
  });
});

test.describe('changing or removing the key where it is used', () => {
  test('from the interview setup: the saved key is named, and can be removed there', async ({
    page,
  }) => {
    const backend = await setup(page);
    await page.goto('/software/interviews');
    const line = page.getByTestId('saved-key-line');
    await expect(line).toContainText('Anthropic key');
    await line.getByRole('button', { name: 'Change or remove' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Your AI API key' })).toBeVisible();
    await expect(dialog.getByTestId('ai-key-saved')).toBeVisible();
    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(dialog).toHaveCount(0);
    expect(backend.aiKey.state).toBe('missing');
    await expect(page.getByTestId('saved-key-line')).toHaveCount(0);
    await expect(page.getByTestId('interview-key-prompt')).toBeVisible();
  });

  test('from the interview setup: replace with a key from another provider', async ({ page }) => {
    const backend = await setup(page);
    await page.goto('/software/interviews');
    await page.getByTestId('saved-key-line').getByRole('button').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Replace' }).click();
    await dialog.getByTestId('ai-key-provider').click();
    await page.getByRole('option', { name: 'OpenAI' }).click();
    await dialog.getByLabel(/API key/).fill('sk-proj-replacement0000000000000000000000WXYZ');
    await dialog.getByRole('button', { name: 'Save key' }).click();
    await expect(dialog).toHaveCount(0);
    expect(backend.savedKeys).toHaveLength(1);
    await expect(page.getByTestId('saved-key-line')).toContainText('OpenAI key');
    await expect(page.getByTestId('saved-key-line')).toContainText('WXYZ');
  });

  test('from a pad: the interviewer options open the same dialog for the owner', async ({
    page,
  }) => {
    await setup(page);
    await page.goto(`/pads/${ACTIVE_PAD_ID}`);
    await page.getByRole('button', { name: 'Interviewer options' }).click();
    await page.getByTestId('interviewer-key').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Your AI API key' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Replace' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('ai-key-prompt')).toBeVisible();
  });
});
