import { expect, type Page, test } from '@playwright/test';
import { ENDED_PAD_ID, iso, makeRoomDetail, REPORT_READY, ROOM_PAD_ID } from './fixtures';
import { QROOM_ENDED_PAD_ID } from './fixtures-quant-room';
import { QUANT_ENDED_PAD_ID } from './fixtures-quant-round';
import { setup, shoot } from './helpers';

const SHOOT = Boolean(process.env.SCREENS);
const look = async (page: Page, name: string) => {
  if (SHOOT) await shoot(page, name, { fullPage: true });
};
const url = `/pads/${ENDED_PAD_ID}/report`;

test('the playback’s keys: Space on the timeline, and arrows that stay in a group', async ({
  page,
}) => {
  await setup(page);
  await page.goto(url);
  const player = page.getByRole('region', { name: 'Playback' });
  const time = player.getByTestId('playback-time');
  const slider = player.getByRole('slider', { name: 'Playback position' });
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(time).toHaveText(/^0:00 /);
  await page.keyboard.press('Space');
  await expect(player.getByRole('button', { name: 'Pause playback' })).toBeVisible();
  await expect(time).not.toHaveText(/^0:00 /);
  await page.keyboard.press('Space');
  await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

  await page.keyboard.press('Home');
  await player.getByRole('radio', { name: '16×' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(player.getByRole('radio', { name: '64×' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(time).toHaveText(/^0:00 /);

  await player.getByRole('radio', { name: 'Python' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(player.getByRole('radio', { name: 'Python' })).not.toBeFocused();
  await expect(time).toHaveText(/^0:00 /);
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(time).not.toHaveText(/^0:00 /);
});

test('code in the evidence and the lists is set as code', async ({ page }) => {
  await setup(page, (b) => {
    const a = REPORT_READY.assessment;
    if (a) b.report = { ...REPORT_READY, assessment: { ...a, improvements: ['Test `put` first'] } };
  });
  await page.goto(url);
  const main = page.getByRole('main');
  await expect(main.getByText('One bug in').locator('code')).toHaveText('put');
  await expect(
    main.getByRole('listitem').filter({ hasText: 'Test put first' }).locator('code'),
  ).toHaveText('put');
});

test('a room that used several problems shows each one’s result', async ({ page }) => {
  await setup(page, (b) => {
    b.pads.set(
      ROOM_PAD_ID,
      makeRoomDetail({ pad: { status: 'ended', endedAt: iso(-60), startedAt: iso(-2700) } }),
    );
    b.report = {
      ...REPORT_READY,
      stats: { ...REPORT_READY.stats, accepted: false },
      problems: [
        { slug: 'two-sum', title: 'Two Sum', solved: true },
        { slug: 'lru-cache', title: 'LRU Cache', solved: false },
      ],
    };
  });
  await page.goto(`/pads/${ROOM_PAD_ID}/report`);
  const used = page.getByTestId('problems-used').getByRole('listitem');
  await expect(used).toHaveText([/Two Sum.*Solved/, /LRU Cache.*Not solved/]);
  await expect(page.getByRole('main')).toContainText('of the last problem');
  await look(page, 'report-room');
});

test('what to practise next: the problem again until solved, then two unsolved ones like it', async ({
  page,
}) => {
  await setup(page, (b) => {
    b.report = { ...REPORT_READY, stats: { ...REPORT_READY.stats, accepted: false } };
  });
  await page.goto(url);
  const next = page.getByTestId('practise-next');
  await expect(next.getByRole('link').first()).toHaveAttribute('href', /problems\/lru-cache$/);
  await expect(next.getByRole('link')).toHaveCount(2);
  await expect(next).toContainText('Key-Value Store with Transactions');
  await look(page, 'report-next');

  await page.goto(`/pads/${QUANT_ENDED_PAD_ID}/report`);
  await expect(next.getByRole('link').first()).toHaveAttribute(
    'href',
    /^\/quiz\/topics\/[a-z-]+\?.*subtopic=/,
  );
  await look(page, 'report-next-quant');
});

test('the host copies a report without the private notes unless they are ticked', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await setup(page, (b) => {
    b.pads.set(
      ROOM_PAD_ID,
      makeRoomDetail({ pad: { status: 'ended', endedAt: iso(-60), startedAt: iso(-2700) } }),
    );
    b.report = REPORT_READY;
    b.roomAssessed = true;
    b.hostNotes.set(ROOM_PAD_ID, 'Private: lean hire');
  });
  await page.goto(`/pads/${ROOM_PAD_ID}/report`);
  await expect(page.getByTestId('practise-next')).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy as Markdown' }).click();
  const copy = async () => {
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    return page.evaluate(() => navigator.clipboard.readText());
  };
  const plain = await copy();
  expect(plain).toContain('## To work on');
  expect(plain).not.toContain('lean hire');
  await expect(page.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Include my private notes' }).click();
  expect(await copy()).toContain('Private: lean hire');
});

test('printed: everything said and written, without the site, the controls and the notes', async ({
  page,
}) => {
  await setup(page);
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.goto(url);
  const code = page.getByTestId('playback-code');
  await expect(code).toContainText('LRUCache');
  for (const box of [code, page.getByRole('list', { name: 'Transcript' })])
    expect(await box.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
  await expect(page.getByRole('slider', { name: 'Playback position' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open pad' })).toBeHidden();
  const ink = await page
    .getByRole('heading', { level: 1 })
    .evaluate((el) => getComputedStyle(el).color);
  expect(Number(/^lab\(([\d.]+)/.exec(ink)?.[1])).toBeLessThan(30);
  if (SHOOT) await page.screenshot({ path: 'e2e/.screens/report-print.png', fullPage: true });

  await page.goto(`/pads/${QROOM_ENDED_PAD_ID}/report`);
  await expect(page.getByTestId('question-review').first()).toBeVisible();
  await expect(page.getByText('Your notes', { exact: true })).toBeHidden();
  await expect(page.getByText('Solution', { exact: true }).first()).toBeHidden();
});
