import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { Slug } from '@ipp/contracts';
import { sweepRunDirs } from '@ipp/practice/runner/run-dirs';
import type { LogLevel } from '@ipp/practice/session';
import { siteOrigin } from '@ipp/practice/site/client';
import { App } from './app';
import { openWindow } from './open';
import { type Asset, serveWindow } from './server';

/** A reload takes less. */
const CLOSED_MS = 5000;
declare const VERSION: string;
const HELP = `interview++ in a window beside your editor. Everything is chosen in the window.

  interviewpp [problem]   problem: open this one, by its name on the website, such as two-sum

  --no-open      only print the link; do not open the window or Zed
  --site <url>   the website your account is on, default: https://ipp.minip8.com
  --version
`;

const root = resolve(__dirname, '..');

function storageDir(): string {
  if (process.platform === 'win32')
    return join(process.env.LOCALAPPDATA ?? homedir(), 'interviewpp');
  if (process.platform === 'darwin')
    return join(homedir(), 'Library', 'Application Support', 'interviewpp');
  return join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'interviewpp');
}

function assets(): Record<string, Asset> {
  const file = (name: string, type: string): Asset => ({
    type,
    body: readFileSync(join(root, 'dist', 'window', name), 'utf8'),
  });
  return {
    '/': file('index.html', 'text/html'),
    '/panel.js': file('panel.js', 'text/javascript'),
    '/shim.js': file('shim.js', 'text/javascript'),
    '/panel.css': file('panel.css', 'text/css'),
    '/window.css': file('window.css', 'text/css'),
  };
}

async function main(): Promise<void> {
  const {
    values: o,
    positionals: [problem],
  } = parseArgs({
    allowPositionals: true,
    options: {
      site: { type: 'string', default: 'https://ipp.minip8.com' },
      'no-open': { type: 'boolean', default: false },
      version: { type: 'boolean', short: 'v', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (o.help) {
    console.log(HELP);
    return;
  }
  if (o.version) {
    console.log(VERSION);
    return;
  }
  if (problem !== undefined && !Slug.safeParse(problem).success)
    throw new Error(`"${problem}" is not the name of a problem. An example is two-sum.`);
  const storage = storageDir();
  mkdirSync(storage, { recursive: true, mode: 0o700 });
  const logFile = join(storage, 'log.txt');
  writeFileSync(logFile, '', { mode: 0o600 });
  const log = (level: LogLevel, line: string) =>
    appendFileSync(logFile, `${new Date().toISOString()} ${level}: ${line}\n`);
  sweepRunDirs();

  let closing: NodeJS.Timeout | undefined;
  let windows = 0;
  const server = await serveWindow({
    assets: assets(),
    onMessage: (m) => {
      app.receive(m).catch((err: Error) => {
        log('error', String(err.stack));
        server.send({ type: 'notice', text: err.message });
      });
    },
    onAsk: async (name, question) => {
      try {
        return await app.ask(name, question);
      } catch (err) {
        log('error', `${name}: ${String((err as Error).stack)}`);
        throw err;
      }
    },
    onWindows: (count) => {
      windows = count;
      clearTimeout(closing);
      log('info', `windows: ${count}`);
      if (count > 0) return;
      app.dropQuestions();
      closing = setTimeout(() => void windowClosed(), CLOSED_MS);
    },
  });
  const app = new App({
    site: siteOrigin(o.site),
    root,
    version: VERSION,
    problem: problem ?? null,
    storage,
    logFile,
    send: (m) => server.send(m),
    log,
    opens: !o['no-open'],
  });

  async function windowClosed(): Promise<void> {
    await app.settled();
    if (windows > 0) return; // opened again meanwhile
    console.log('The window was closed.');
    await stop();
  }
  let stopping = false;
  async function stop(): Promise<void> {
    if (stopping) return;
    stopping = true;
    await app.stop();
    server.close();
    process.exit(0);
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop);

  console.log(
    [
      'interview++ is running. Close its window or press Ctrl+C to stop; interviews are kept.',
      `If no window opens, open this link. It works once:  ${server.link}`,
    ].join('\n'),
  );
  if (!o['no-open'])
    openWindow(server.link, (why) => console.log(`The window could not be opened: ${why}`));
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
