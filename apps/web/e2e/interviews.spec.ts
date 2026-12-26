import type { InterviewStage } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { ENDED_PAD_ID } from './fixtures';
import { setup, shoot } from './helpers';
import type { MockBackend } from './mock-api';

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const coding: InterviewStage = { kind: 'coding', language: 'python', durationMin: 45 };
const questions: InterviewStage = { kind: 'questions', topics: ['probability'], durationMin: 20 };

const table = (page: Page) => page.getByRole('table', { name: 'Finished interviews' });
const SHOOT = Boolean(process.env.SCREENS);
const look = async (page: Page, name: string) => {
  if (SHOOT) await shoot(page, name, { fullPage: true });
};

function seedMany(b: MockBackend, n: number) {
  for (let i = n; i > 0; i--)
    b.interviews.seed({
      track: 'software',
      title: `Loop ${i}`,
      stages: [coding, questions],
      started: 2,
      ended: true,
      startedAt: ago(20 + i),
    });
}

test('the history is paged and filtered, and Back from a report returns to the same list', async ({
  page,
}) => {
  await setup(page, (b) => {
    seedMany(b, 30);
    b.interviews.seed({
      track: 'software',
      title: 'A name chosen to be as long as a saved interview can have it',
      stages: [coding, questions, coding],
      started: 1,
      ended: true,
      startedAt: ago(1),
    });
  });
  await page.goto('/software/interviews?view=history');
  const rows = table(page).locator('tbody tr');
  await expect(rows).toHaveCount(25);
  await expect(page.getByText('35 completed')).toBeVisible();
  await look(page, 'history');
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(rows).toHaveCount(35);
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);

  await page.getByRole('searchbox', { name: 'Search interviews' }).fill('loop 2');
  await expect(page.getByText('12 found')).toBeVisible();
  await page.getByRole('combobox', { name: 'Kind of interview' }).click();
  await page.getByRole('option', { name: 'Several stages' }).click();
  await expect(page).toHaveURL(/view=history&q=loop\+2&kind=staged$/);
  await rows.first().getByRole('link', { name: 'Loop 2', exact: true }).click();
  await expect(page).toHaveURL(/\/interviews\/[0-9a-f-]{36}$/);
  await page.goBack();
  await expect(page.getByRole('searchbox', { name: 'Search interviews' })).toHaveValue('loop 2');
  await expect(rows).toHaveCount(12);

  await page.getByRole('searchbox', { name: 'Search interviews' }).fill('nothing like this');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  // Every row that was loaded before, not the first page again.
  await expect(rows).toHaveCount(35);
  await expect(page).toHaveURL(/\?view=history$/);
});

test('a long name leaves the row’s actions in view on a tablet and a phone', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await setup(page, (b) => {
    b.interviews.seed({
      track: 'software',
      title: 'A name chosen to be as long as a saved interview can have it',
      stages: [coding, questions, coding],
      started: 1,
      ended: true,
      startedAt: ago(1),
    });
  });
  await page.goto('/software/interviews?view=history');
  const row = table(page).getByTestId('history-interview');
  await expect(row).toBeVisible();
  const box = await row.boundingBox();
  expect(box && box.x + box.width).toBeLessThanOrEqual(800);
  await look(page, 'history-tablet');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('list', { name: 'Finished interviews' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await look(page, 'history-phone');
});

test('a partial overall result says so, and the history follows the reports', async ({ page }) => {
  const b = await setup(page, (m) => {
    m.interviews.seed({
      track: 'software',
      title: 'Partial',
      stages: [coding, questions, coding],
      started: 2,
      ended: true,
      startedAt: ago(1),
    });
    m.interviews.setReport(1, 'pending');
  });
  await page.goto('/software/interviews?view=history');
  const row = table(page).getByTestId('history-interview');
  await expect(row.getByTestId('partial')).toHaveText('1 of 3 stages');
  await expect(row).toContainText('A report is still being written');
  b.interviews.setReport(1, 'ready');
  await expect(row.getByTestId('partial')).toHaveText('2 of 3 stages', { timeout: 12_000 });
  await expect(row).not.toContainText('A report is still being written');

  b.interviews.setReport(1, 'pending');
  await row.getByRole('link', { name: 'Partial', exact: true }).click();
  await expect(page.getByTestId('overall-partial')).toHaveText(
    'From 1 of 3 stages. One report is still being written; this may change.',
  );
  await look(page, 'interview-partial');
});

test('the scores of the latest reports stand above the history', async ({ page }) => {
  const b = await setup(page, (m) => seedMany(m, 3));
  const padOf = (i: number) => b.interviews.list[i]?.padIds[0] ?? '';
  for (let i = 0; i < 3; i++) b.interviews.scores.set(padOf(i), [4, 3, 1, 3, 3]);
  b.interviews.scores.set(ENDED_PAD_ID, [3, 3, 1, 4, 3]);
  await page.goto('/software/interviews?view=history');
  const trend = page.getByTestId('score-trend-coding');
  await expect(trend.getByTestId('lowest-lately')).toContainText('Communication');
  await expect(page.getByTestId('score-trend-quant')).toBeVisible();
  await look(page, 'trend');
});

test('unfinished interviews do not bury the page, and one can be ended with its report', async ({
  page,
}) => {
  const b = await setup(page, (m) => {
    for (let i = 8; i > 0; i--)
      m.interviews.seed({
        track: 'software',
        title: `Open ${i}`,
        stages: [coding, questions, coding],
        started: 1,
        activeLast: i % 2 === 0,
        startedAt: ago(i),
      });
  });
  await page.goto('/software/interviews');
  const list = page.getByRole('region', { name: 'In progress' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await look(page, 'active');
  await list.getByRole('button', { name: 'Show 7 more' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(9);

  const row = list.getByTestId('active-interview').filter({ hasText: 'Open 2' });
  await row.getByRole('button', { name: 'End and keep the report: Open 2' }).click();
  const dialog = page.getByRole('dialog', { name: 'End “Open 2”?' });
  await expect(dialog).toContainText('The 2 stages not started are skipped.');
  await dialog.getByRole('button', { name: 'End interview' }).click();
  await expect(dialog).toBeHidden();
  await expect(list.getByRole('listitem')).toHaveCount(8);
  expect(b.interviews.list.find((x) => x.title === 'Open 2')?.ended).toBe(true);
});

test('a stage left open for weeks has its date, and no total of the days', async ({ page }) => {
  const b = await setup(page, (m) => {
    m.interviews.seed({
      track: 'software',
      title: 'Left',
      stages: [coding, questions],
      started: 1,
      activeLast: true,
      startedAt: ago(24),
    });
  });
  await page.goto(`/interviews/${b.interviews.list[0]?.id}`);
  await expect(page.getByTestId('interview-meta')).toContainText('stage 1 past its 45 min');
  await expect(page.getByTestId('interview-meta')).not.toContainText('spent');
  await expect(page.getByTestId('interview-stage').first()).toContainText(/since .*20\d\d.*past/);
});

const FAILURE = { error: { code: 'internal', message: 'Something broke' } };

test('lists that fail to load say so where they would be', async ({ page }) => {
  const b = await setup(page, (m) => {
    m.interviews.addTemplate({ name: 'Mine', track: 'software', stages: [questions] });
    m.fail(/^GET \/api\/interviews\/overview/, 500, FAILURE, 100);
    m.fail(/^GET \/api\/interview-templates/, 500, FAILURE, 100);
    m.fail(/^GET \/api\/pads$/, 500, FAILURE, 100);
  });
  await page.goto('/software/interviews');
  const errors = page.getByTestId('load-error');
  await expect(errors).toHaveCount(2, { timeout: 20_000 });
  await look(page, 'load-errors');
  b.failures = [];
  await errors.filter({ hasText: 'in progress' }).getByRole('button').click();
  await expect(page.getByTestId('active-pad')).toHaveCount(1);
  await errors.getByRole('button').click();
  await expect(page.getByRole('radio', { name: /^Mine/ })).toBeVisible();
  await expect(errors).toHaveCount(0);

  b.fail(/^GET \/api\/pads$/, 500, FAILURE, 100);
  await page.goto('/software/practice/problems/lru-cache');
  await expect(errors).toContainText('Could not check for an unfinished attempt', {
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: 'Solve on your own' })).toBeEnabled();
});

test('the header’s Interviews leaves "Interview someone", and Back returns to it', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/software/interviews');
  await page.getByRole('radio', { name: 'Interview someone' }).click();
  await expect(page).toHaveURL(/\?mode=host$/);
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Interviews', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/software\/interviews$/);
  await expect(page.getByTestId('builder')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Host an interview' })).toBeAttached();
});

test('on a phone the switch comes first, and changing it starts at the top', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, (b) => b.useRoomBank());
  await page.goto('/quant/interviews');
  const kind = page.getByRole('radiogroup', { name: 'Kind of interview' });
  await expect(kind).toHaveCount(1);
  const above = await kind.boundingBox();
  const presets = await page.getByRole('radiogroup', { name: 'Presets' }).boundingBox();
  expect(above && presets && above.y < presets.y).toBe(true);
  await look(page, 'phone-builder');
  await page.evaluate(() => window.scrollTo(0, 900));
  await kind.getByRole('radio', { name: 'Interview someone' }).evaluate((el: HTMLElement) => {
    el.click();
  });
  await expect(page.getByTestId('quant-room-setup')).toBeVisible();
  await expect(kind).toBeInViewport();
});

test.describe('the builder keeps what was chosen', () => {
  const presets = (page: Page) => page.getByRole('radiogroup', { name: 'Presets' });
  const stages = (page: Page) => page.getByTestId('plan').getByTestId('plan-stage');

  test('the interviewer’s options, before the interview starts', async ({ page }) => {
    await setup(page);
    await page.goto('/software/interviews');
    await page.getByRole('radio', { name: 'Tough' }).click();
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Tough' })).toBeChecked();
  });

  test('a custom plan, whatever another tab does', async ({ page, context }) => {
    await setup(page);
    const other = await context.newPage();
    await setup(other);
    await page.goto('/software/interviews');
    await other.goto('/software/interviews');
    await page.getByRole('button', { name: 'Add market-making game' }).click();
    await expect(stages(page)).toHaveCount(2);
    await expect(presets(other).getByRole('radio', { name: /^Custom/ })).toContainText('2 stages');
    await presets(other)
      .getByRole('radio', { name: /^Onsite loop/ })
      .click();
    await page.reload();
    await presets(page)
      .getByRole('radio', { name: /^Custom/ })
      .click();
    await expect(stages(page)).toHaveCount(2);

    await other.getByRole('button', { name: 'Remove stage 3' }).click();
    await expect(other.getByTestId('replace-draft')).toBeVisible();
  });

  test('a custom plan, saved before an edit replaces it', async ({ page }) => {
    const b = await setup(page);
    await page.goto('/software/interviews');
    await page.getByRole('button', { name: 'Add market-making game' }).click();
    await presets(page)
      .getByRole('radio', { name: /^Onsite loop/ })
      .click();
    await page.getByRole('button', { name: 'Move stage 1 down' }).click();
    const ask = page.getByTestId('replace-draft');
    await expect(ask).toContainText('Your 2-stage plan (60 min)');
    await look(page, 'replace-draft');
    await ask.getByRole('button', { name: 'Save it first' }).click();
    await page.getByTestId('save-dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('save-dialog')).toBeHidden();
    await expect(ask).toBeHidden();
    expect(b.interviews.templates.map((t) => t.stages.length)).toEqual([2]);
    await expect(presets(page).getByRole('radio', { name: /^Custom/ })).toBeChecked();
    await expect(stages(page)).toHaveCount(3);
    await expect(stages(page).first()).toHaveAccessibleName(/^Stage 1: .*questions/i);
  });

  test('a stage moved by keyboard keeps the focus, and a removed one comes back', async ({
    page,
  }) => {
    await setup(page);
    await page.goto('/software/interviews?preset=onsite-loop');
    await page.getByRole('button', { name: 'Move stage 1 down' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('plan-said')).toHaveText('Stage moved to 2 of 3');
    await expect(page.getByRole('button', { name: 'Move stage 2 down' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Move stage 3 up' })).toBeFocused();

    const summaries = () => page.getByTestId('stage-summary').allTextContents();
    const before = await summaries();
    await page.getByRole('button', { name: 'Remove stage 3' }).click();
    await expect(stages(page)).toHaveCount(2);
    await expect(stages(page).nth(1).getByRole('button').first()).toBeFocused();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(stages(page)).toHaveCount(3);
    expect(await summaries()).toEqual(before);

    await page.getByRole('button', { name: 'Remove stage 3' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await page.getByRole('button', { name: 'Add market-making game' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  });
});

test('an earlier interview’s plan is used again, from its results and from its row', async ({
  page,
}) => {
  const b = await setup(page, (b) => {
    b.interviews.seed({
      track: 'software',
      title: 'My loop',
      stages: [coding, { ...questions, topics: ['operating-systems'] }],
      started: 2,
      ended: true,
      startedAt: ago(1),
    });
  });
  const id = b.interviews.list[0]?.id;
  await page.goto(`/interviews/${id}`);
  await look(page, 'results-again');
  await page.getByRole('link', { name: 'Use this plan again' }).click();
  await expect(page).toHaveURL(new RegExp(`/software/interviews\\?again=${id}$`));
  await expect(page.getByTestId('plan-stage')).toHaveCount(2);
  await expect(page.getByTestId('preset-link')).toContainText('My loop');
  await look(page, 'builder-again');
  await page.getByRole('button', { name: 'Start the interview' }).click();
  await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
  expect(b.interviews.list[0]).toMatchObject({ title: 'My loop', stages: [coding, {}] });

  await page.goto('/software/interviews?view=history');
  await page.getByRole('link', { name: 'Use this plan again: My loop' }).first().click();
  await expect(page.getByTestId('preset-link')).toContainText('My loop');
  await page.getByRole('button', { name: 'Remove stage 2' }).click();
  await expect(page).toHaveURL(/\/software\/interviews$/);
  await expect(page.getByTestId('plan-stage')).toHaveCount(1);
});

test('a stage whose problem is gone says so, and Start waits for another', async ({ page }) => {
  await setup(page);
  await page.goto('/software/interviews?problem=no-such-problem');
  const gone = page.getByTestId('stage-withdrawn');
  await expect(gone).toContainText('no longer available');
  const start = page.getByRole('button', { name: 'Start the interview' });
  await expect(start).toBeDisabled();
  await look(page, 'builder-withdrawn');
  await gone.getByRole('button', { name: 'Choose another' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Two Sum/ })
    .first()
    .click();
  await expect(gone).toHaveCount(0);
  await expect(page.getByTestId('stage-summary')).toContainText('Two Sum');
  await expect(start).toBeEnabled();
});

test('many saved plans leave the plan in sight, in the order of their numbers', async ({
  page,
}) => {
  await setup(page, (b) => {
    for (let i = 30; i > 0; i--)
      b.interviews.addTemplate({ name: `Plan ${i}`, track: 'software', stages: [coding, coding] });
  });
  await page.goto('/software/interviews');
  const plans = page.getByTestId('saved-plan');
  await expect(plans).toHaveCount(6);
  await expect(plans.nth(1)).toContainText('Plan 2');
  await look(page, 'builder-many');
  await page.getByRole('button', { name: 'Show all 30' }).click();
  await page.getByRole('radio', { name: /^Plan 30/ }).click();
  await page.getByRole('button', { name: 'Show fewer' }).click();
  await expect(plans).toHaveCount(6);
  await expect(plans.last()).toContainText('Plan 30');
});
