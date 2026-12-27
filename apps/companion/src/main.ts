import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { Language } from '@ipp/contracts';
import { AGENTS, type AgentId, findBinary, launchSpec } from '../../vscode/src/interviewer/agents';
import { LANGUAGE } from '../../vscode/src/languages';
import type { BundledProblem } from '../../vscode/src/problem';
import { sweepRunDirs } from '../../vscode/src/runner/run-dirs';
import { SavedSessions, type SessionState, withoutGap } from '../../vscode/src/saved-sessions';
import { starterCode } from '../../vscode/src/session';
import { Solutions } from '../../vscode/src/solutions';
import { Interview, type InterviewStart } from './interview';
import { findZed, openInZed, openPage, openWindow } from './open';
import { type Asset, serveWindow } from './server';

const SITE = 'https://ipp.minip8.com';
/** A reload takes less. */
const CLOSED_MS = 5000;
const HELP = `interview++ in a window beside your editor

  --language python|cpp|java       default: python
  --interviewer claude|codex|none  default: the first of Claude Code and Codex that is installed
  --folder <path>                  where solutions go, default: ~/interviewpp
  --new                            start over instead of continuing the last interview
  --no-open                        only print the link; do not open the window or Zed
`;

type Agent = SessionState['agent'];
const root = resolve(__dirname, '..');
const dist = join(root, 'dist');

function storageDir(): string {
  if (process.platform === 'win32')
    return join(process.env.LOCALAPPDATA ?? homedir(), 'interviewpp');
  if (process.platform === 'darwin')
    return join(homedir(), 'Library', 'Application Support', 'interviewpp');
  return join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'interviewpp');
}

function options() {
  const { values } = parseArgs({
    options: {
      language: { type: 'string' },
      interviewer: { type: 'string' },
      folder: { type: 'string', default: join(homedir(), 'interviewpp') },
      new: { type: 'boolean', default: false },
      'no-open': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const language = values.language === undefined ? null : Language.safeParse(values.language).data;
  if (language === undefined) throw new Error('--language is python, cpp or java.');
  const { interviewer } = values;
  if (interviewer !== undefined && !['claude', 'codex', 'none'].includes(interviewer))
    throw new Error('--interviewer is claude, codex or none.');
  return { ...values, language, interviewer: (interviewer ?? null) as Agent | null };
}

/** Only into a folder made just now: any other may be a project with settings of its own. */
function makeFolder(folder: string): void {
  if (existsSync(folder)) return;
  mkdirSync(join(folder, '.zed'), { recursive: true });
  const settings = { show_edit_predictions: false };
  writeFileSync(join(folder, '.zed', 'settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
}

function assets(): Record<string, Asset> {
  const file = (name: string, type: string): Asset => ({
    type,
    body: readFileSync(join(dist, 'window', name), 'utf8'),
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
  const o = options();
  if (o.help) {
    console.log(HELP);
    return;
  }
  const storage = storageDir();
  mkdirSync(storage, { recursive: true, mode: 0o700 });
  const logFile = join(storage, 'log.txt');
  writeFileSync(logFile, '', { mode: 0o600 });
  const log = (line: string) =>
    appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`, { mode: 0o600 });
  sweepRunDirs();

  const folder = resolve(o.folder);
  const paths = { extension: root, storage };
  const installed = (agent: AgentId) => findBinary(agent, paths) !== null;
  if (o.interviewer && o.interviewer !== 'none' && !installed(o.interviewer))
    throw new Error(`${AGENTS[o.interviewer].program} is not installed.`);
  const sessions = new SavedSessions(join(storage, 'sessions'));
  const solutions = new Solutions(join(storage, 'solutions'));
  const problem: BundledProblem = JSON.parse(readFileSync(join(dist, 'problem.json'), 'utf8'));
  const zed = findZed();

  const fresh = (language: Language, agent: Agent): InterviewStart => {
    makeFolder(folder);
    const file = solutions.create(folder, problem.slug, language, starterCode(problem, language));
    return { problem, language, agent, file };
  };
  const unfinished = (): InterviewStart | null => {
    const last = sessions
      .unfinished()
      .find(
        (s) =>
          s.pad.problemSlug === problem.slug &&
          (!o.language || s.pad.language === o.language) &&
          (!o.interviewer || s.agent === o.interviewer) &&
          existsSync(s.file),
      );
    if (!last) return null;
    const { agent, file } = last;
    return { problem, language: last.pad.language, agent, file, restore: withoutGap(last) };
  };
  const agent: Agent =
    o.interviewer ?? (['claude', 'codex'] as const).find((a) => installed(a)) ?? 'none';
  const start = (o.new ? null : unfinished()) ?? fresh(o.language ?? 'python', agent);

  const notice = (text: string) => server.send({ type: 'notice', text });
  const inEditor = (file: string, at: { line: number; column: number } | null) => {
    const by = (why: string) => {
      log(`Zed: ${why}`);
      notice(`Zed could not be opened. The file is ${file}${at ? `, line ${at.line}` : ''}.`);
    };
    if (zed) openInZed(zed, folder, file, at, by);
    else by('not found');
  };
  const host = {
    sessions,
    storage,
    drivers: join(dist, 'drivers'),
    send: (m: Parameters<typeof server.send>[0]) => server.send(m),
    log,
    installed,
    launch: (a: AgentId) => launchSpec(a, paths),
    signInCommand: (a: AgentId) =>
      a === 'claude' ? 'claude auth login' : `CODEX_HOME="${join(storage, 'codex')}" codex login`,
    openPage: (url: string) => openPage(url, (why) => notice(`Open ${url} (${why})`)),
    goTo: (file: string, line: number, column: number) => inEditor(file, { line, column }),
    showLog: () => inEditor(logFile, null),
    next: (what: 'choose' | 'again' | 'site') => {
      if (what === 'choose') notice('This first version has only this problem.');
      else if (what === 'site') host.openPage(`${SITE}/software/practice/problems/${problem.slug}`);
      else void again();
    },
  };

  let closing: NodeJS.Timeout | undefined;
  let windows = 0;
  const server = await serveWindow({
    assets: assets(),
    onMessage: (m) => {
      interview.receive(m).catch((err: Error) => {
        log(String(err.stack));
        notice(err.message);
      });
    },
    onWindows: (count) => {
      windows = count;
      clearTimeout(closing);
      if (count === 0) closing = setTimeout(() => void windowClosed(), CLOSED_MS);
    },
  });
  let interview = new Interview(host, start);

  async function again(): Promise<void> {
    await interview.dispose();
    const { language, agent: same } = start;
    interview = new Interview(host, fresh(language, same));
    await interview.receive({ type: 'ready' });
    inEditor(interview.file, null);
  }
  async function windowClosed(): Promise<void> {
    const had = interview.feedback;
    await interview.settled();
    if (windows > 0) return; // opened again meanwhile
    if (interview.feedback && !had) console.log(`\n${interview.feedback}`);
    console.log('The window was closed.');
    await stop();
  }
  let stopping = false;
  async function stop(): Promise<void> {
    if (stopping) return;
    stopping = true;
    await interview.dispose();
    server.close();
    process.exit(0);
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop);

  const who = start.agent === 'none' ? 'no interviewer' : AGENTS[start.agent].label;
  console.log(
    [
      `${problem.title}, ${LANGUAGE[start.language].label}, ${who}${start.restore ? ' (continued)' : ''}`,
      `Your solution:  ${start.file}`,
      `If no window opens, open this link. It works once:  ${server.link}`,
      '',
      'Tests and the interviewer see your code when you save it. To save as you type, add this to your Zed settings:',
      '  "autosave": { "after_delay": { "milliseconds": 1000 } }',
      '',
      'Close the window or press Ctrl+C to stop. The next start continues where you were.',
    ].join('\n'),
  );
  if (o['no-open']) return;
  openWindow(server.link, (why) => console.log(`The window could not be opened: ${why}`));
  inEditor(start.file, null);
  if (!zed)
    console.log('Zed was not found on the PATH: open the solution in your editor yourself.');
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
