/** Opens the window, and files in Zed. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, sep } from 'node:path';

const WSL = process.platform === 'linux' && process.env.WSL_DISTRO_NAME !== undefined;
const SIZE = '--window-size=560,1000';

function onPath(...names: string[]): string | null {
  for (const dir of (process.env.PATH ?? '').split(delimiter))
    for (const name of names) if (dir && existsSync(join(dir, name))) return join(dir, name);
  return null;
}
const firstOf = (...paths: string[]) => paths.find((p) => existsSync(p)) ?? null;

/** Only browsers made from Chromium can show a page in a window without tabs and an address bar. */
function appBrowser(): string | null {
  const windows = (root: string) => [
    join(root, 'Program Files/Google/Chrome/Application/chrome.exe'),
    join(root, 'Program Files (x86)/Google/Chrome/Application/chrome.exe'),
    join(root, 'Program Files (x86)/Microsoft/Edge/Application/msedge.exe'),
    join(root, 'Program Files/Microsoft/Edge/Application/msedge.exe'),
  ];
  if (process.platform === 'win32')
    return firstOf(...windows(`${process.env.SystemDrive ?? 'C:'}\\`));
  if (process.platform === 'darwin')
    return firstOf(
      ...['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium'].flatMap((app) =>
        ['/Applications', join(homedir(), 'Applications')].map((dir) =>
          join(dir, `${app}.app/Contents/MacOS/${app}`),
        ),
      ),
    );
  return (
    (WSL ? firstOf(...windows('/mnt/c')) : null) ??
    onPath(
      'google-chrome',
      'google-chrome-stable',
      'microsoft-edge',
      'brave-browser',
      'chromium',
      'chromium-browser',
    )
  );
}

function run(command: string, args: string[], failed: (why: string) => void): void {
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.on('error', (err) => failed(err.message));
  child.unref();
}

/** What the system may be asked to open: it would start a program or a file just as readily. */
export function webAddress(text: string): string | null {
  const url = URL.canParse(text) ? new URL(text) : null;
  return url && ['https:', 'http:'].includes(url.protocol) ? url.href : null;
}

/**
 * In the user's own browser, as a link in any program: a tab where they have it open. From the page itself
 * it would be a new window of the browser that shows the page, which need not be theirs.
 */
export function openPage(url: string, failed: (why: string) => void): void {
  // Not explorer.exe, which opens a folder for some addresses with a query.
  const windows = firstOf('/mnt/c/Windows/System32/rundll32.exe') ?? 'rundll32.exe';
  if (process.platform === 'win32' || WSL)
    run(windows, ['url.dll,FileProtocolHandler', url], failed);
  else run(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], failed);
}

export function openWindow(url: string, failed: (why: string) => void): void {
  const browser = appBrowser();
  if (browser) run(browser, [`--app=${url}`, SIZE], failed);
  else openPage(url, failed);
}

const lookForZed = (): string | null =>
  process.platform === 'win32'
    ? (onPath('zed.exe') ??
      firstOf(join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Zed', 'bin', 'zed.exe')))
    : (onPath('zed', 'zeditor') ??
      firstOf('/usr/local/bin/zed', join(homedir(), '.local/bin/zed')));

let zedPath: string | null = null;
/** Looked for once: in WSL the PATH has the folders of Windows, which are slow to search. */
export function findZed(): string | null {
  zedPath ??= lookForZed();
  return zedPath;
}

/**
 * With the folder it is in, so that Zed opens that and takes the folder's settings. Not to go to a line: Zed
 * finds the window that has the file, and in WSL each path costs it another start of `wsl.exe`.
 */
export function openInZed(
  zed: string,
  folder: string | null,
  file: string,
  at: { line: number; column: number } | null,
  failed: (why: string) => void,
): void {
  if (at) {
    run(zed, [`${file}:${at.line}:${at.column}`], failed);
    return;
  }
  const inside = folder !== null && file.startsWith(join(folder, sep));
  run(zed, [...(inside ? [folder] : []), file], failed);
}
