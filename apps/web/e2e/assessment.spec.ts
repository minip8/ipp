import { expect, type Page, test } from '@playwright/test';
import { makePadDetail, RUNS, uuid } from './fixtures';
import { setup, shoot } from './helpers';
import type { MockBackend } from './mock-api';

const problems = (page: Page) => page.getByTestId('assessment-problem');

/** An assessment of two problems, started `ago` minutes ago with an hour on the clock. */
function seed(b: MockBackend, ago: number) {
  const startedAt = new Date(Date.now() - ago * 60_000);
  const ids = ['two-sum', 'lru-cache'].map((problemSlug) => {
    const id = uuid();
    b.pads.set(
      id,
      makePadDetail({
        pad: {
          id,
          problemSlug,
          durationMin: 60,
          startedAt: startedAt.toISOString(),
          interviewer: { enabled: false, style: 'neutral', proactivity: 'normal', voice: false },
        },
        messages: [],
      }),
    );
    return id;
  });
  return { ...b.assessments.start(ids, startedAt, 60), ids };
}

test('starts from the Problems tab, and goes between the problems under one clock', async ({
  page,
}) => {
  const b = await setup(page);
  await page.goto('/software/practice?view=problems');
  await page.getByRole('link', { name: /^Mock assessment/ }).click();
  await page.getByLabel('Difficulty of problem 2').getByRole('radio', { name: 'Hard' }).click();
  await page.getByRole('radio', { name: '45 min' }).click();
  await shoot(page, 'assessment-setup');
  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(page).toHaveURL(/\/software\/practice\/assessment\/[0-9a-f-]{36}$/);
  const post = b.requests.find((r) => r.method === 'POST' && r.path === '/api/assessments');
  expect(post?.body).toMatchObject({ difficulties: ['easy', 'hard'], durationMin: 45 });
  await expect(problems(page)).toHaveCount(2);
  await expect(page.getByTestId('assessment-clock')).toContainText('44:5');

  const home = page.url();
  await problems(page).first().getByRole('link').click();
  await expect(page.getByTestId('timer')).toContainText('44:');
  await page.getByTestId('assessment-chip').click();
  await shoot(page, 'assessment-chip');
  await page.getByRole('link', { name: 'Trapping Rain Water' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trapping Rain Water');
  await expect(page.getByTestId('timer')).toContainText('44:');
  await expect(page.getByRole('button', { name: 'Turn on' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(home);
  await expect(page.getByTestId('assessment-clock')).toBeVisible();
  await expect(problems(page).getByRole('link', { name: /^Open/ })).toHaveCount(2);
  expect(b.requests.some((r) => r.path.endsWith('/end') && r.path.includes('assessments'))).toBe(
    false,
  );
});

for (const [name, width, height] of [
  ['desktop', 1440, 900],
  ['phone', 390, 844],
] as const)
  test(`past the time it waits to be finished, and then shows how it went: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    let a: ReturnType<typeof seed> | undefined;
    await setup(page, (b) => {
      a = seed(b, 63);
      const [one, two] = a.ids.map((id) => b.pads.get(id));
      if (!one || !two) throw new Error('two pads');
      one.runs = [
        {
          ...RUNS.samplesAccepted(uuid()),
          mode: 'submit' as const,
          createdAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        },
      ];
      two.runs = [
        {
          ...RUNS.samplesAccepted(uuid()),
          mode: 'submit' as const,
          createdAt: new Date().toISOString(),
        },
      ];
    });
    await page.goto(`/software/practice/assessment/${a?.id}`);
    await expect(page.getByTestId('assessment-clock')).toContainText('Time is up, 3:');
    await shoot(page, `assessment-over-${name}`);
    await page.getByRole('button', { name: 'Finish the assessment' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Finish' }).click();
    await expect(page.getByTestId('assessment-result')).toHaveText('1 of 2 solved in time');
    await expect(problems(page).nth(1)).toContainText('Solved after the time');
    await shoot(page, `assessment-done-${name}`);
    await page.getByRole('link', { name: 'Mock assessments' }).click();
    await expect(page.getByRole('link', { name: /Two Sum, LRU Cache/ })).toBeVisible();
    await shoot(page, `assessment-past-${name}`);
  });

test('one that is not there', async ({ page }) => {
  await setup(page);
  await page.goto(`/software/practice/assessment/${uuid()}`);
  await expect(page.getByText('There is no such assessment')).toBeVisible();
});
