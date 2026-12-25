import type { Page, WebSocketRoute } from '@playwright/test';
import { MockBackend } from './mock-api';

export async function setup(page: Page, configure?: (b: MockBackend) => void) {
  const backend = new MockBackend();
  configure?.(backend);
  await backend.install(page);
  return backend;
}

/** Lets a test cut a page's link to the shared document and restore it. Call before `goto`. */
export async function collabLink(page: Page) {
  let down = false;
  const open = new Set<WebSocketRoute>();
  await page.routeWebSocket(/:\d+\/collab$/, (ws) => {
    if (down) return void ws.close({ code: 1011 });
    const server = ws.connectToServer();
    open.add(ws);
    ws.onMessage((m) => {
      if (!down) server.send(m);
    });
    server.onMessage((m) => {
      if (!down) ws.send(m);
    });
    ws.onClose(() => {
      open.delete(ws);
      void server.close();
    });
  });
  return {
    async cut() {
      down = true;
      for (const ws of open) await ws.close({ code: 1011 });
      open.clear();
    },
    restore() {
      down = false;
    },
  };
}

const SCREEN_DIR = 'e2e/.screens';

export async function shoot(page: Page, name: string, opts: { fullPage?: boolean } = {}) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.waitForTimeout(250);
    const vp = page.viewportSize();
    await page.screenshot({
      path: `${SCREEN_DIR}/${name}-${vp?.width}-${scheme}.png`,
      fullPage: opts.fullPage ?? false,
    });
  }
}

export async function toggleLibraryDisplay(page: Page, option: 'Topics' | 'Companies') {
  await page.getByRole('button', { name: 'Display options' }).click();
  await page.getByRole('menuitemcheckbox', { name: option }).click();
  await page.keyboard.press('Escape');
}
