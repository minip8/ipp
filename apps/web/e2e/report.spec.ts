import { expect, test } from '@playwright/test';
import { ENDED_PAD_ID, iso, makeRoomDetail, REPORT_READY, ROOM_PAD_ID } from './fixtures';
import { setup } from './helpers';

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
});
