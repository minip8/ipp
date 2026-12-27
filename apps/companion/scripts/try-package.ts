/**
 * Installs interviewpp.tgz (`pnpm run package`) as a user would, and solves the bundled problem in its window.
 * `--window`: also starts it as a user would, and waits for the window it opens itself to connect.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { loadProblem } from '@ipp/content';
import { chromium } from 'playwright-core';

const WINDOWS = process.platform === 'win32';
const root = join(__dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'interviewpp-'));
const home = join(dir, 'home');
const { slug, referenceSolutions } = loadProblem('top-k-frequent-words');

/** With a home of its own, so that it neither sees nor changes the user's. */
const env = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  LOCALAPPDATA: join(home, 'local'),
  XDG_DATA_HOME: join(home, 'share'),
  XDG_CONFIG_HOME: join(home, '.config'),
};
/** Without the keychain in the account's own home macOS asks about it, over the window. A CI machine is ours. */
const OWN_HOME = process.platform === 'darwin' && process.env.CI !== undefined;
const storage =
  process.platform === 'darwin'
    ? join(OWN_HOME ? homedir() : home, 'Library', 'Application Support', 'interviewpp')
    : join(home, WINDOWS ? 'local' : 'share', 'interviewpp');

function start(args: string[], environment: NodeJS.ProcessEnv = env) {
  const main = join(dir, 'node_modules', 'interviewpp', 'dist', 'main.js');
  const child = spawn(process.execPath, [main, ...args], {
    env: environment,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exited = new Promise<number | null>((resolve) => child.on('exit', resolve));
  const link = new Promise<string>((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (d) => {
      out += d;
      const found = /(http:\S+#\S+)/.exec(out)?.[1];
      if (found) resolve(found);
    });
    void exited.then((code) => reject(new Error(`It ended with ${code}: ${out}`)));
  });
  return { child, exited, link };
}

async function solves(): Promise<void> {
  const { exited, link } = start(['--no-open', slug]);
  const browser = await chromium.launch(
    process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chrome' },
  );
  const page = await browser.newPage({ viewport: { width: 560, height: 1000 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(await link);
  await page.locator('#w-setup form').waitFor();
  await page.check('input[name=w-language][value=python]');
  await page.check('input[name=w-agent][value=none]');
  const folder = join(dir, 'my solutions');
  await page.fill('#w-setup .w-folder input[type=text]', folder);
  await page.click('#w-setup button[type=submit]');
  const file = join(folder, `${slug}.py`);
  await page.getByRole('button', { name: 'Run samples' }).click();
  await page.locator('#results .verdict').waitFor();
  writeFileSync(file, referenceSolutions.python as string);
  await page.locator('#saved-at', { hasText: 'Last saved' }).waitFor();
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.locator('#results .verdict', { hasText: 'Accepted' }).waitFor({ timeout: 60_000 });
  await browser.close();
  const code = await exited;
  if (code !== 0 || errors.length) throw new Error(`Ended with ${code}. ${errors.join('\n')}`);
  console.log('solves the bundled problem, and ends with its window');
}

/** A Chrome that was never used asks about itself first, and only then opens what it was given. */
function chromeWasUsed(): void {
  const h = OWN_HOME ? homedir() : home;
  for (const profile of ['.config/google-chrome', 'Library/Application Support/Google/Chrome']) {
    mkdirSync(join(h, profile), { recursive: true });
    writeFileSync(join(h, profile, 'First Run'), '');
  }
}

async function opens(): Promise<void> {
  chromeWasUsed();
  const { child, link } = start([], OWN_HOME ? process.env : env);
  await link;
  const log = () => readFileSync(join(storage, 'log.txt'), 'utf8');
  for (let i = 0; i < 120 && !log().includes('windows: 1'); i++) await sleep(500);
  if (!log().includes('windows: 1')) throw new Error(`No window opened. ${log()}`);
  child.kill();
  console.log('opens its window');
}

async function main() {
  mkdirSync(home, { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{}');
  // On Windows npm is a script.
  const npm = spawnSync(
    'npm',
    ['install', '--no-audit', '--no-fund', join(root, 'interviewpp.tgz')],
    {
      cwd: dir,
      stdio: 'inherit',
      shell: WINDOWS,
    },
  );
  if (npm.status !== 0) throw new Error('The package could not be installed.');
  await solves();
  if (process.argv.includes('--window')) await opens();
  // A browser that was started stays open.
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
