/** What the window asks for: the start screen, starting an interview, settings and the account. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Language, Run } from '@ipp/contracts';
import { readJson, writeJson } from '@ipp/practice/files';
import { Interview, type InterviewHost, type InterviewStart } from '@ipp/practice/interview';
import {
  AGENTS,
  type AgentId,
  agentEnv,
  agentMissing,
  findBinary,
  launchSpec,
  withWhom,
} from '@ipp/practice/interviewer/agents';
import { LANGUAGE, runsHere } from '@ipp/practice/languages';
import { ago, entries } from '@ipp/practice/library';
import type { MissingTool } from '@ipp/practice/missing';
import type { BundledProblem } from '@ipp/practice/problem';
import { findMissing } from '@ipp/practice/runner/toolchain';
import { SavedSessions, type SessionState, withoutGap } from '@ipp/practice/saved-sessions';
import { fromWebsite, type LogLevel, starterCode, type Terms } from '@ipp/practice/session';
import { SiteError } from '@ipp/practice/site/client';
import { localRun, type Secrets, Site, type SyncState } from '@ipp/practice/site/site';
import { Solutions, sameCode } from '@ipp/practice/solutions';
import { z } from 'zod';
import * as folders from './folders';
import type { Asks, FromWindow, Home, How, Setup, ToWindow } from './messages';
import { findZed, openInZed, openPage, webAddress } from './open';
import { WindowPlace } from './place';
import { defaultFolder, fullPath, Settings, SettingsFile, TOOLS, wrongPath } from './settings';

const SEND_EVERY_MS = 5 * 60_000;
const SHOWN = 5;

export interface AppOptions {
  site: string;
  /** This program's own folder. */
  root: string;
  version: string;
  /** To begin with, by its slug. */
  problem: string | null;
  storage: string;
  logFile: string;
  send: (m: ToWindow) => void;
  log: (level: LogLevel, line: string) => void;
  /** False with `--no-open`: start neither Zed nor a browser. */
  opens: boolean;
}

/** No keychain to be had from here: as the agents do on Linux, in a file only the user can read. */
function fileSecrets(dir: string): Secrets {
  const file = (key: string) => join(dir, `${key}.json`);
  return {
    get: async (key) => readJson(file(key), z.string()) ?? undefined,
    store: async (key, value) => writeJson(file(key), value),
    delete: async (key) => rmSync(file(key), { force: true }),
  };
}

const ASKS = [
  'home',
  'library',
  'setup',
  'start',
  'open',
  'folder',
  'settings',
  'saveSettings',
  'signIn',
  'cancelSignIn',
  'signOut',
] as const satisfies (keyof Asks)[];

type Handlers = { [K in keyof Asks]: (question: Asks[K][0]) => Promise<Asks[K][1]> };

export class App implements InterviewHost, Handlers {
  readonly sessions: SavedSessions;
  readonly storage: string;
  readonly drivers: string;
  private readonly solutions: Solutions;
  private readonly settingsFile: SettingsFile;
  private readonly website: Site;
  private readonly sample: BundledProblem;
  private opened: { interview: Interview; place: WindowPlace } | null = null;
  private starting = false;
  private signing: { code: string; url: string; stop: AbortController } | null = null;
  private readonly questions = new Map<number, (yes: boolean) => void>();
  private asked = 0;
  private readonly timer: NodeJS.Timeout;
  private first: string | null;

  constructor(private readonly o: AppOptions) {
    const { storage, root } = o;
    this.storage = storage;
    this.first = o.problem;
    this.drivers = join(root, 'dist', 'drivers');
    this.sessions = new SavedSessions(join(storage, 'sessions'));
    this.solutions = new Solutions(join(storage, 'solutions'));
    this.settingsFile = new SettingsFile(join(storage, 'settings.json'));
    this.website = new Site({
      origin: () => o.site,
      secrets: fileSecrets(join(storage, 'secrets')),
      storage,
      log: (line) => o.log('info', line),
    });
    this.sample = JSON.parse(readFileSync(join(root, 'dist', 'problem.json'), 'utf8'));
    this.timer = setInterval(() => void this.sendRuns(), SEND_EVERY_MS);
  }

  /** From the panel, or an answer to `confirm`. */
  async receive(m: FromWindow): Promise<void> {
    if (m.type === 'answer') {
      this.questions.get(m.id)?.(m.yes);
      return;
    }
    if (m.type === 'link') {
      this.openLink(m.url);
      return;
    }
    await this.opened?.interview.receive(m);
    if (m.type !== 'ready') return;
    this.opened?.place.showSaved();
    const slug = this.first;
    this.first = null;
    if (slug) this.o.send({ type: 'choose', slug });
  }

  /** Only what is meant to be asked: `name` comes from the window. */
  async ask(name: string, question: unknown): Promise<unknown> {
    const known = ASKS.find((a) => a === name);
    if (!known) throw new Error('This version does not know that.');
    return this[known](question as never);
  }

  /** The window that was asked is gone. */
  dropQuestions(): void {
    for (const answer of this.questions.values()) answer(false);
  }

  private confirm(text: string): Promise<boolean> {
    const id = ++this.asked;
    return new Promise<boolean>((resolve) => {
      this.questions.set(id, resolve);
      this.o.send({ type: 'confirm', id, text });
    }).finally(() => this.questions.delete(id));
  }

  /** Lets feedback that is being written be finished: `Past interviews` has it then. */
  async settled(): Promise<void> {
    await this.opened?.interview.settled();
  }

  async stop(): Promise<void> {
    clearInterval(this.timer);
    this.signing?.stop.abort();
    await this.leave();
  }

  private async leave(): Promise<void> {
    const open = this.opened;
    if (!open) return;
    this.opened = null;
    open.place.close();
    this.website.forgetUnclaimed();
    await open.interview.stop();
  }

  // --- The start screen

  async home(): Promise<Home> {
    const account = await this.website.account();
    const { library, saved } = await this.website.known();
    const current = this.opened?.interview;
    const all = this.sessions.all().filter((s) => s.pad.id !== current?.id);
    const { slug, title, difficulty } = this.sample;
    return {
      account: account && { name: account.user.name, signedIn: account.token !== null },
      signingIn: this.signing?.code ? { code: this.signing.code, url: this.signing.url } : null,
      rows: library && this.rows(library, saved),
      sample: { slug, title, difficulty },
      current: current ? { title: current.problem.title } : null,
      unfinished: all
        .filter((s) => s.pad.status === 'active')
        .slice(0, SHOWN)
        .map((s) => this.past(s, ago(s.savedAt))),
      past: all
        .filter((s) => s.pad.status === 'ended')
        .map((s) =>
          this.past(
            s,
            ago(Date.parse(s.pad.endedAt ?? '') || s.savedAt),
            s.assessment?.recommendation.replaceAll('_', ' ') ?? 'no feedback yet',
          ),
        ),
    };
  }

  private past = ({ pad, agent }: SessionState, ...more: string[]) => ({
    id: pad.id,
    title: pad.title,
    description: [LANGUAGE[pad.language].label, withWhom(agent), ...more].join(' · '),
  });

  private rows = (...from: Parameters<typeof entries>) =>
    entries(...from).map((e) => ({ ...e, here: runsHere(e.slug) }));

  async library() {
    const library = await this.website.library();
    const { saved } = await this.website.known();
    return { rows: this.rows(library, saved), stale: library.stale };
  }

  // --- Starting

  private async problem(slug: string): Promise<BundledProblem> {
    const account = await this.website.account();
    if (!account && slug === this.sample.slug) return this.sample;
    try {
      return await this.website.problem(slug);
    } catch (err) {
      const signedOut = err instanceof SiteError && err.kind === 'unauthorized';
      if (signedOut && slug === this.sample.slug) return this.sample;
      throw err;
    }
  }

  async setup({ slug }: { slug: string }): Promise<Setup> {
    const [problem, attempts] = await Promise.all([
      this.problem(slug),
      this.website.attempts(slug),
    ]);
    if (!runsHere(slug))
      throw new Error(
        `The tests of ${problem.title} only work on Linux. Solve it on the website${
          process.platform === 'win32' ? ' or in WSL' : ''
        }.`,
      );
    const settings = this.settingsFile.read();
    const languages = await Promise.all(
      problem.languages.map(async (id) => {
        const website = attempts.find((a) => a.language === id);
        const missing = await findMissing(id, this.tools());
        return {
          id,
          label: LANGUAGE[id].label,
          ways: this.ways(slug, id, website, settings.folder),
          missing: missing && { what: missing.what, help: missing.help },
        };
      }),
    );
    const wanted = settings.language === 'ask' ? settings.last.language : settings.language;
    const agent = settings.agent === 'ask' ? settings.last.agent : settings.agent;
    const usable = (['claude', 'codex'] as const).filter((a) => this.installed(a));
    return {
      slug,
      title: problem.title,
      difficulty: problem.difficulty,
      languages,
      language: problem.languages.find((l) => l === wanted) ?? (problem.languages[0] as Language),
      agents: [
        ...(['claude', 'codex'] as const).map((id) => ({
          id,
          label: AGENTS[id].label,
          description: this.installed(id)
            ? `on your own subscription, through ${AGENTS[id].program}`
            : `${AGENTS[id].program} is not installed`,
          help: this.installed(id) ? null : AGENTS[id].help,
        })),
        {
          id: 'none' as const,
          label: 'No interviewer',
          description: 'just the problem and its tests',
          help: null,
        },
      ],
      agent: agent && (agent === 'none' || this.installed(agent)) ? agent : (usable[0] ?? 'none'),
      folder: settings.folder === null ? defaultFolder() : null,
    };
  }

  private earlier(slug: string, language: Language): SessionState | undefined {
    return this.sessions
      .unfinished()
      .find((s) => s.pad.problemSlug === slug && s.pad.language === language);
  }

  private ways(
    slug: string,
    language: Language,
    website: { source: string; editedAt: string } | undefined,
    folder: string | null,
  ): Setup['languages'][number]['ways'] {
    const earlier = this.earlier(slug, language);
    const mine = this.solutions.current(slug, language);
    const unknown = !mine && folder ? this.solutions.unknownFile(folder, slug, language) : null;
    const offered = website && !(mine && sameCode(mine, fromWebsite(website.source)));
    const ways: { how: How; label: string; description: string }[] = [];
    if (earlier)
      ways.push({
        how: 'continue',
        label: 'Continue where you left off',
        description: `${withWhom(earlier.agent)} · ${ago(earlier.savedAt)}`,
      });
    if (mine)
      ways.push({ how: 'keep', label: 'Start again, with the code you have', description: mine });
    if (offered)
      ways.push({
        how: 'website',
        label: 'Start from your website attempt',
        description: `in a new file · ${ago(Date.parse(website.editedAt))}`,
      });
    ways.push({
      how: 'fresh',
      label: ways.length ? 'Start again, in a new file' : 'Start from the beginning',
      description: mine ? 'your earlier file is kept' : '',
    });
    if (unknown)
      ways.push({
        how: 'adopt',
        label: 'Use the file that is already there',
        description: unknown,
      });
    return ways;
  }

  async start({ slug, language, how, agent, folder }: Asks['start'][0]): Promise<null> {
    await this.oneAtATime(async () => {
      const earlier = how === 'continue' ? this.earlier(slug, language) : undefined;
      if (earlier) {
        await this.openSaved(earlier.pad.id);
        return;
      }
      if (agent !== 'none' && !this.installed(agent)) throw agentMissing(agent);
      const problem = await this.problem(slug);
      const code =
        how === 'website'
          ? (await this.website.attempts(slug)).find((a) => a.language === language)?.source
          : undefined;
      if (how === 'website' && code === undefined)
        throw new Error('Your website attempt could not be loaded. Try again.');
      if (!(await this.mayLeave())) return;
      if (folder) this.settingsFile.change({ folder: folders.use(folder) });
      this.settingsFile.change({ last: { language, agent } });
      const file = this.file(problem, language, how, code && fromWebsite(code));
      await this.show({ problem, language, agent, file });
    });
    return null;
  }

  private file(problem: BundledProblem, language: Language, how: How, code?: string): string {
    const { slug } = problem;
    const known = this.solutions.current(slug, language);
    if (how === 'keep' && known) return known;
    const { folder } = this.settingsFile.read();
    if (!folder) throw new Error('Choose a folder for your solutions first.');
    const unknown = how === 'adopt' ? this.solutions.unknownFile(folder, slug, language) : null;
    if (unknown) {
      this.solutions.use(slug, language, unknown);
      return unknown;
    }
    return this.solutions.create(folder, slug, language, code ?? starterCode(problem, language));
  }

  async open({ id }: { id: string }): Promise<null> {
    await this.oneAtATime(() => this.openSaved(id));
    return null;
  }

  private async openSaved(id: string): Promise<void> {
    if (!(await this.mayLeave())) return;
    const saved = this.sessions.load(id);
    if (!saved) throw new Error('That interview could not be read.');
    const { problem, state } = saved;
    const restore = state.pad.status === 'active' ? withoutGap(state) : state;
    const { language } = restore.pad;
    const file =
      existsSync(restore.file) || restore.pad.status === 'ended'
        ? restore.file
        : this.file(problem, language, 'keep');
    await this.show({ problem, language, agent: restore.agent, file, restore });
  }

  /** Two quick clicks would otherwise start two interviews and lose track of one. */
  private async oneAtATime(run: () => Promise<void>): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    try {
      await run();
    } finally {
      this.starting = false;
    }
  }

  private async mayLeave(): Promise<boolean> {
    const open = this.opened?.interview;
    if (!open?.writingFeedback) return true;
    return this.confirm(
      `Leave while your feedback on ${open.problem.title} is being written?\n\nIt stops. You can ask for it again under "Past interviews".`,
    );
  }

  private async show(start: InterviewStart): Promise<void> {
    await this.leave();
    const place = new WindowPlace(start.file, {
      send: this.o.send,
      confirm: (text) => this.confirm(text),
      goTo: (file, line, column) => this.inEditor(file, { line, column }),
      codeChanged: () => interview.codeChanged(),
    });
    const interview = new Interview(this, place, start);
    this.opened = { interview, place };
    await this.receive({ type: 'ready' });
    if (existsSync(start.file)) this.inEditor(start.file, null);
  }

  private inEditor(file: string, at: { line: number; column: number } | null): void {
    if (!this.o.opens) return;
    const { zed: set, folder } = this.settingsFile.read();
    const failed = (why: string) => {
      this.o.log('warn', `Zed: ${why}`);
      this.notice(`Zed could not be opened. The file is ${file}${at ? `, line ${at.line}` : ''}.`);
    };
    const zed = set ? fullPath(set) : findZed();
    if (zed) openInZed(zed, folder, file, at, failed);
    else failed('not found');
  }

  private openLink(link: string): void {
    const url = webAddress(link);
    if (!url) return;
    if (this.o.opens) openPage(url, (why) => this.notice(`Open ${url} in your browser (${why}).`));
    else this.o.send({ type: 'openPage', url });
  }

  private notice(text: string): void {
    this.o.send({ type: 'notice', text });
  }

  // --- Settings

  async folder({ path }: { path: string }) {
    return folders.look(path);
  }

  async settings(): Promise<Asks['settings'][1]> {
    const { last: _, folder, ...form } = this.settingsFile.read();
    return { form, folder: folder ?? defaultFolder(), version: this.o.version };
  }

  async saveSettings({ form, folder }: Asks['saveSettings'][0]): Promise<Asks['saveSettings'][1]> {
    const wrong: Asks['saveSettings'][1] = {};
    for (const tool of TOOLS) {
      const why = wrongPath(form[tool]);
      if (why) wrong[tool] = why;
    }
    if (!Number.isInteger(form.minutes) || form.minutes < 0 || form.minutes > 180)
      wrong.minutes = 'A whole number of minutes, up to 180.';
    if (folder) {
      try {
        folders.look(folder.path);
      } catch (err) {
        wrong.folder = (err as Error).message;
      }
    }
    if (Object.keys(wrong).length) return wrong;
    const { last: _, folder: __, ...clean } = Settings.parse({ ...form });
    this.settingsFile.change({ ...clean, ...(folder ? { folder: folders.use(folder) } : {}) });
    return {};
  }

  // --- The account

  async signIn(): Promise<null> {
    if (this.signing) {
      if (this.signing.url) this.openLink(this.signing.url);
      return null;
    }
    const stop = new AbortController();
    const signing = { code: '', url: '', stop };
    this.signing = signing;
    const changed = () => this.o.send({ type: 'homeChanged' });
    // Not waited for: it takes until the user has answered in the browser.
    void this.website
      .signIn(
        'Zed',
        (code, url) => {
          if (stop.signal.aborted) return;
          Object.assign(signing, { code, url });
          this.openLink(url);
          changed();
        },
        stop.signal,
      )
      .then(async (user) => {
        this.notice(`Signed in as ${user.name}.`);
        this.opened?.interview.synced(await this.website.send());
      })
      .catch((err: Error) => {
        if (!stop.signal.aborted) this.notice(err.message);
      })
      .finally(() => {
        if (this.signing === signing) this.signing = null;
        changed();
      });
    return null;
  }

  async cancelSignIn(): Promise<null> {
    this.signing?.stop.abort();
    this.signing = null;
    return null;
  }

  async signOut(): Promise<null> {
    const account = await this.website.account();
    if (!account) return null;
    await this.website.send();
    const waiting = await this.website.waiting();
    if (
      waiting &&
      !(await this.confirm(
        `${waiting === 1 ? '1 run is' : `${waiting} runs are`} not saved to your account yet. Sign out?\n\nThey stay on this machine and are sent when ${account.user.name} signs in here again.`,
      ))
    )
      return null;
    await this.website.signOut().catch(() => {
      this.notice(
        'Signed out here, but the website could not be told. You can disconnect this editor there, under Editors.',
      );
    });
    return null;
  }

  private async sendRuns(): Promise<void> {
    try {
      if ((await this.website.waiting()) > 0)
        this.opened?.interview.synced(await this.website.send());
    } catch (err) {
      this.o.log('warn', `Runs were not sent: ${String(err)}`);
    }
  }

  // --- For the interview

  private paths() {
    const { claude, codex } = this.settingsFile.read();
    const set = (path: string) => (path ? fullPath(path) : '');
    return {
      extension: this.o.root,
      storage: this.storage,
      claude: set(claude),
      codex: set(codex),
    };
  }

  tools() {
    const { python, cpp, javaHome } = this.settingsFile.read();
    const set = (path: string) => (path ? fullPath(path) : '');
    return { python: set(python), cpp: set(cpp), javaHome: set(javaHome) };
  }

  terms(): Terms {
    const { style, proactivity, minutes } = this.settingsFile.read();
    return { style, proactivity, durationMin: minutes || null };
  }

  installed(agent: AgentId): boolean {
    return findBinary(agent, this.paths()) !== null;
  }

  launch(agent: AgentId) {
    return launchSpec(agent, this.paths());
  }

  /** The agent's own login, in the terminal this runs in: the credentials are never seen here. */
  signInAgent(agent: AgentId): void {
    const binary = findBinary(agent, this.paths());
    if (!binary) throw agentMissing(agent);
    const { CODEX_HOME } = agentEnv(agent, this.paths());
    if (CODEX_HOME) mkdirSync(CODEX_HOME, { recursive: true, mode: 0o700 });
    const { label } = AGENTS[agent];
    this.notice(`Sign in to ${label} in the terminal that interview++ runs in.`);
    const child = spawn(binary, agent === 'claude' ? ['auth', 'login'] : ['login'], {
      stdio: 'inherit',
      env: { ...process.env, ...(CODEX_HOME ? { CODEX_HOME } : {}) },
    });
    child.on('error', (err) => this.notice(`${label} could not be started: ${err.message}`));
    child.on('exit', () => {
      this.opened?.interview
        .agentLoginClosed(agent)
        .catch((err) => this.o.log('error', String(err)));
    });
  }

  async signInSite(): Promise<void> {
    await this.signIn();
    this.o.send({ type: 'show', view: 'home' });
  }

  async fix(missing: MissingTool, how: 'install' | 'settings'): Promise<void> {
    if (how === 'install') this.openLink(missing.help);
    else this.o.send({ type: 'show', view: 'settings' });
  }

  async next(what: 'choose' | 'again' | 'site', slug: string): Promise<void> {
    if (what === 'choose') this.o.send({ type: 'show', view: 'home' });
    else if (what === 'site') this.openLink(`${this.o.site}/software/practice/problems/${slug}`);
    else
      await this.oneAtATime(async () => {
        const open = this.opened?.interview;
        if (!open || !(await this.mayLeave())) return;
        const { problem, language, interviewer: agent } = open;
        await this.show({ problem, language, agent, file: this.file(problem, language, 'fresh') });
      });
  }

  async record(run: Run, source: string): Promise<SyncState> {
    const local = localRun(run, source);
    if (!local) return { state: 'refused', reason: 'this kind of run is not kept' };
    try {
      return await this.website.record(local);
    } catch (err) {
      this.o.log('error', String(err));
      return { state: 'refused', reason: (err as Error).message };
    }
  }

  log(level: LogLevel, line: string): void {
    this.o.log(level, line);
  }

  showLog(): void {
    this.inEditor(this.o.logFile, null);
  }
}
