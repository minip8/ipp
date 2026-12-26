import { QUANT_PATH_INFO } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { PROBLEMS } from './fixtures';
import { setup, shoot } from './helpers';
import type { MockBackend } from './mock-api';

function complete(b: MockBackend, slugs?: readonly string[]) {
  b.quizTopics = b.quizTopics.map((t) =>
    !slugs || slugs.includes(t.slug) ? { ...t, answered: t.questionCount, accuracy: 0.95 } : t,
  );
}

const done = (page: Page) => page.locator('dl', { hasText: 'Topics done' }).locator('dd').first();

test('the quant path is remembered, a link still wins, and its own steps are counted', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/quant/roadmap');
  await expect(page.getByRole('radio', { name: 'Trader' })).toBeChecked();
  await page.getByRole('radio', { name: 'Researcher' }).click();
  await expect(page).toHaveURL(/path=researcher/);
  await expect(done(page)).toContainText(`/${QUANT_PATH_INFO.researcher.topics.length}`);
  await page.goBack();
  await expect(page.getByRole('radio', { name: 'Trader' })).toBeChecked();
  await page.goForward();
  await expect(page.getByRole('radio', { name: 'Researcher' })).toBeChecked();
  await page.getByRole('tab', { name: 'Topic maps' }).click();
  await expect(done(page)).toContainText('/7');

  await page.goto('/quant/practice');
  await page.getByRole('banner').getByRole('link', { name: 'Roadmap' }).click();
  await expect(page).toHaveURL(/\/quant\/roadmap$/);
  await expect(page.getByRole('radio', { name: 'Researcher' })).toBeChecked();
  await page.goto('/quant/roadmap?path=trader');
  await expect(page.getByRole('radio', { name: 'Trader' })).toBeChecked();
  await page.goto('/quant/roadmap');
  await page.getByRole('radio', { name: 'Trader' }).click();
  await expect(page.getByRole('radio', { name: 'Trader' })).toBeChecked();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Trader' })).toBeChecked();
});

test('a finished quant path leads on to the other one', async ({ page }) => {
  await setup(page, (b) => complete(b, QUANT_PATH_INFO.trader.topics));
  await page.goto('/quant/roadmap');
  const card = page.getByTestId('path-done');
  await expect(card.getByRole('link', { name: 'Interview on these topics' })).toHaveAttribute(
    'href',
    /\/quant\/interviews\?topics=/,
  );
  await shoot(page, 'path-done');
  await card.getByRole('button', { name: 'Go on to the Researcher path' }).click();
  await expect(page.getByRole('radio', { name: 'Researcher' })).toBeChecked();
  await expect(card).toHaveCount(0);
});

test('the software path has the coding groups, which open the library easiest first', async ({
  page,
}) => {
  await setup(page, (b) => complete(b));
  await page.goto('/software/roadmap');
  const steps = page.getByTestId('coding-steps').getByRole('link');
  await expect(steps.filter({ hasText: 'Next up' })).toHaveCount(1);
  // Every topic is complete, the coding is not.
  await expect(page.getByTestId('path-done')).toHaveCount(0);
  await steps.filter({ hasText: 'Graphs' }).click();
  await expect(page).toHaveURL(/group=graphs&sort=difficulty/);
  const library = page.getByRole('region', { name: 'Problem library' });
  await expect(library.getByRole('combobox', { name: 'Topic', exact: true })).toHaveText('Graphs');
  await expect(library.getByRole('listitem').getByRole('link').last()).toContainText('Hard');
});

test('the software path is complete once the coding is done as well', async ({ page }) => {
  await setup(page, (b) => {
    complete(b);
    b.problemProgress = PROBLEMS.map((p) => ({
      slug: p.slug,
      status: 'solved' as const,
      lastActivityAt: new Date().toISOString(),
    }));
  });
  await page.goto('/software/roadmap');
  await expect(page.getByTestId('path-done')).toBeVisible();
});

for (const [name, width, height] of [
  ['desktop', 1440, 900],
  ['phone', 390, 844],
] as const)
  test(`software path pictures: ${name}`, async ({ page }) => {
    test.skip(!process.env.SCREENS, 'pictures only');
    await page.setViewportSize({ width, height });
    await setup(page);
    await page.goto('/software/roadmap');
    await expect(page.getByTestId('coding-steps')).toContainText('Solved');
    await shoot(page, `software-path-${name}`, { fullPage: true });
  });
