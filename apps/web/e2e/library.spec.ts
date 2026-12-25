import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID, ENDED_PAD_ID, PROBLEMS } from './fixtures';
import { setup, shoot } from './helpers';

const LIBRARY = '/software/practice?view=problems';
const library = (page: Page) => page.getByRole('region', { name: 'Problem library' });
const search = (page: Page) => library(page).getByRole('searchbox', { name: 'Search problems' });
const card = (page: Page) => page.getByTestId('problem-card');
const titles = (page: Page) =>
  library(page)
    .getByRole('listitem')
    .getByRole('link')
    .evaluateAll((links) => links.map((a) => a.querySelector('.font-medium')?.textContent));

test('filters, order and search survive Back, a reload and the way back from a problem', async ({
  page,
}) => {
  await setup(page);
  await page.goto(LIBRARY);
  await library(page).getByRole('radio', { name: 'Medium' }).click();
  await library(page)
    .getByRole('radio', { name: /^Attempted/ })
    .click();
  await library(page).getByRole('button', { name: 'Display options' }).click();
  await page.getByRole('menuitemradio', { name: 'Last worked on' }).click();
  await page.keyboard.press('Escape');
  await search(page).pressSequentially('of number', { delay: 5 });
  await expect(search(page)).toHaveValue('of number');
  await expect.poll(() => titles(page)).toEqual(['Number of Islands']);
  const params = () => Object.fromEntries(new URL(page.url()).searchParams);
  const filters = { difficulty: 'medium', status: 'attempted', sort: 'recent', q: 'of number' };
  await expect.poll(params).toEqual({ view: 'problems', ...filters });

  await library(page)
    .getByRole('link', { name: /^Number of Islands/ })
    .click();
  await card(page).getByRole('link', { name: 'Read the full problem' }).click();
  await expect(page).toHaveURL(/\/problems\/number-of-islands$/);
  const chosen = { view: 'problems', problem: 'number-of-islands', ...filters };
  await page.goBack();
  await expect(search(page)).toHaveValue('of number');
  expect(params()).toEqual(chosen);
  await page.reload();
  await expect(search(page)).toHaveValue('of number');
  await expect.poll(() => titles(page)).toEqual(['Number of Islands']);

  await card(page).getByRole('link', { name: 'Read the full problem' }).click();
  await page.getByRole('link', { name: 'Problems', exact: true }).click();
  await expect.poll(params).toEqual(chosen);
  await expect(search(page)).toHaveValue('of number');

  await search(page).fill('nothing like it');
  await library(page).getByRole('button', { name: 'Clear filters' }).click();
  await expect.poll(() => titles(page)).toHaveLength(PROBLEMS.length);
  expect(params()).toEqual({ view: 'problems', problem: 'number-of-islands', sort: 'recent' });
});

test('a link with a problem brings its row into view', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 500 });
  const last = PROBLEMS.map((p) => p.title).at(-1) ?? '';
  const slug = PROBLEMS.at(-1)?.slug;
  await page.goto(`${LIBRARY}&problem=${slug}`);
  const row = library(page).getByRole('link', { name: new RegExp(`^${last}`) });
  await expect(row).toHaveAttribute('aria-current', 'true');
  await expect(row).toBeInViewport();
});

test('a row opens in a new tab with a modifier; the keyboard reaches the card and comes back', async ({
  page,
}) => {
  await setup(page);
  await page.goto(LIBRARY);
  const row = library(page).getByRole('link', { name: /^LRU Cache/ });
  const popup = page.context().waitForEvent('page');
  await row.click({ modifiers: ['ControlOrMeta'] });
  expect((await popup).url()).toMatch(/\/software\/practice\/problems\/lru-cache$/);
  await (await popup).close();
  await expect(card(page)).toContainText('No problem selected');

  await row.focus();
  await page.keyboard.press('Enter');
  await expect(card(page).getByTestId('selected-problem')).toHaveText('LRU Cache');
  await expect(page).toHaveURL(/problem=lru-cache/);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Go to the chosen problem' })).toBeFocused();
  await shoot(page, 'library-skip-link');
  await page.keyboard.press('Enter');
  await expect(card(page).getByTestId('selected-problem')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(row).toBeFocused();
});

test('a search for a topic gives nothing away and offers the topic filter', async ({ page }) => {
  await setup(page);
  await page.goto(LIBRARY);
  await search(page).fill('graph');
  const offer = library(page).getByRole('button', { name: 'Show the topic Graphs' });
  await expect(offer).toBeVisible();
  await shoot(page, 'library-topic-search');
  await offer.click();
  await expect.poll(() => titles(page)).toContain('Word Ladder');
  await expect(page).toHaveURL(/group=graphs/);
  await expect(search(page)).toHaveValue('');
});

test('picks an unsolved problem from the list', async ({ page }) => {
  await setup(page);
  await page.goto(`${LIBRARY}&difficulty=medium&category=data-structure`);
  await card(page).getByRole('button', { name: 'Pick for me' }).click();
  // The other one, LRU Cache, is solved.
  await expect(card(page).getByTestId('selected-problem')).toHaveText('Unique Pointer');
});

test('the next problem of the list, on the page of a problem', async ({ page }) => {
  await setup(page);
  await page.goto('/software/practice/problems/lru-cache');
  await expect(page.getByRole('link', { name: 'Next: Unique Pointer' })).toBeVisible();
  await page.goto(`${LIBRARY}&difficulty=hard&problem=word-ladder`);
  await card(page).getByRole('link', { name: 'Read the full problem' }).click();
  await page.getByRole('link', { name: /^Next: / }).click();
  await expect(page).not.toHaveURL(/word-ladder/);
  const slug = new URL(page.url()).pathname.split('/').at(-1);
  expect(PROBLEMS.find((p) => p.slug === slug)?.difficulty).toBe('hard');
});

test('on a phone the action stays in reach until its card is on screen', async ({ page }) => {
  const backend = await setup(page);
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/software/practice/problems/valid-parentheses');
  const bar = page.getByTestId('solve-bar');
  await expect(bar.getByRole('button', { name: 'Solve' })).toBeEnabled();
  await shoot(page, 'problem-phone-bar');
  await page.getByRole('radio', { name: '45 min' }).scrollIntoViewIfNeeded();
  await expect(bar).toHaveCount(0);
  await page.getByRole('radio', { name: '45 min' }).click();
  await shoot(page, 'problem-phone-actions');
  await page.evaluate(() => window.scrollTo(0, 0));
  await bar.getByRole('button', { name: 'Solve in 45 min' }).click();
  await expect(page).toHaveURL(/\/pads\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId('timer')).toContainText('44:5');
  const create = backend.requests.find((r) => r.method === 'POST' && r.path === '/api/pads');
  expect(create?.body).toMatchObject({ durationMin: 45, interviewer: { enabled: false } });
  await page.goto('/software/practice/problems/two-sum');
  await expect(page.getByRole('radio', { name: '45 min' })).toHaveAttribute('data-state', 'on');
});

test('on a phone an unfinished attempt is resumed from the bar', async ({ page }) => {
  await setup(page, (b) => {
    const lru = b.summaries.find((p) => p.id === ENDED_PAD_ID);
    if (!lru) throw new Error('no LRU Cache pad');
    b.summaries.unshift({ ...lru, id: ACTIVE_PAD_ID, status: 'active', endedAt: null, solo: true });
  });
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/software/practice/problems/lru-cache');
  await page.getByTestId('solve-bar').getByRole('link', { name: 'Resume' }).click();
  await expect(page).toHaveURL(new RegExp(`/pads/${ACTIVE_PAD_ID}$`));
});

for (const [name, width, height] of [
  ['desktop', 1440, 900],
  ['phone', 390, 844],
] as const)
  test(`library pictures: ${name}`, async ({ page }) => {
    test.skip(!process.env.SCREENS, 'pictures only');
    await setup(page);
    await page.setViewportSize({ width, height });
    await page.goto(LIBRARY);
    await expect(library(page).getByRole('link').first()).toBeVisible();
    await shoot(page, `library-${name}`);
    await library(page).getByRole('button', { name: 'Display options' }).click();
    await shoot(page, `library-${name}-menu`);
    await page.keyboard.press('Escape');
    await library(page)
      .getByRole('link', { name: /^LRU Cache/ })
      .click();
    await expect(card(page).getByRole('radio', { name: 'No clock' })).toBeVisible();
    await shoot(page, `library-${name}-chosen`, { fullPage: true });
    await page.goto('/software/practice/problems/lru-cache');
    await expect(page.getByRole('link', { name: /^Next/ })).toBeVisible();
    await shoot(page, `problem-${name}`);
  });
