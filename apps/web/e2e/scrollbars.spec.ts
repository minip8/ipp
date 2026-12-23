import { expect, type Page, test } from '@playwright/test';
import { ACTIVE_PAD_ID } from './fixtures';
import { setup } from './helpers';

// Headless Chromium hides scrollbars by default, and with them every shift they cause.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

/** Width left for content in each visible panel, with its content cut to nothing and overflowing. */
function panelWidths(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.stable-gutter')]
      .filter((el) => el.clientWidth > 0 && getComputedStyle(el).overflowY === 'auto')
      .map((el) => {
        const kids = [...el.children] as HTMLElement[];
        const before = kids.map((k) => k.style.display);
        for (const k of kids) k.style.display = 'none';
        const short = el.clientWidth;
        const filler = document.createElement('div');
        filler.style.height = '5000px';
        el.append(filler);
        const long = el.clientWidth;
        const scrolls = el.scrollHeight > el.clientHeight;
        filler.remove();
        kids.forEach((k, i) => {
          k.style.display = before[i] ?? '';
        });
        return { short, long, scrolls, bar: el.offsetWidth - long };
      }),
  );
}

for (const [name, path, ready] of [
  ['pad', `/pads/${ACTIVE_PAD_ID}`, '#chat-input'],
  ['interview builder', '/software/interviews', '[data-testid="builder-setup"]'],
  ['room setup', '/software/interviews?mode=host', '#interview-setup'],
] as const) {
  test(`${name}: a panel's scrollbar does not change the width of its content`, async ({
    page,
  }) => {
    await setup(page);
    await page.goto(path);
    await expect(page.locator(ready)).toBeVisible({ timeout: 20_000 });
    const panels = await panelWidths(page);
    expect(panels.length).toBeGreaterThan(0);
    for (const p of panels) {
      expect(p.scrolls).toBe(true);
      expect(p.bar).toBeGreaterThan(2);
      expect(p.long).toBe(p.short);
    }
  });
}

test('the chat box grows to exactly fit its text and scrolls only at its limit', async ({
  page,
}) => {
  await setup(page);
  await page.goto(`/pads/${ACTIVE_PAD_ID}`);
  const input = page.locator('#chat-input');
  await expect(input).toBeVisible({ timeout: 20_000 });
  const box = () =>
    input.evaluate((el) => {
      const bar = (el as HTMLElement).offsetWidth - el.clientWidth;
      const height = el.clientHeight;
      const { cssText } = (el as HTMLElement).style;
      (el as HTMLElement).style.cssText = 'height: 0; min-height: 0; overflow: hidden';
      const text = el.scrollHeight;
      (el as HTMLElement).style.cssText = cssText;
      return { extra: height - text, bar };
    });
  // One character at a time across several wraps: every width the last line can have.
  let text = '';
  for (let i = 0; i < 100; i++) {
    text += i % 6 === 5 ? ' ' : 'm';
    await input.fill(text);
    expect(await box()).toEqual({ extra: 0, bar: 0 });
  }
  await input.fill('line\n'.repeat(40));
  expect((await box()).bar).toBeGreaterThan(0);
});
