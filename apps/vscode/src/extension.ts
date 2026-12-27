import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import {
  groupTags,
  InterviewerSettings,
  LANGUAGES,
  type Language,
  type Run,
  TOPIC_GROUPS,
} from '@ipp/contracts';
import * as vscode from 'vscode';
import {
  AGENTS,
  type AgentId,
  type AgentPaths,
  agentEnv,
  agentMissing,
  findBinary,
  launchSpec,
} from './interviewer/agents';
import { LANGUAGE, runsHere } from './languages';
import { ago, entries } from './library';
import { problemInLink } from './link';
import { MissingTool } from './missing';
import { FIRST_VIEW, type Picked, problemList } from './pick-problem';
import { type Host, type Interviewer, Practice, type PracticeStart, VIEW } from './practice';
import type { BundledProblem } from './problem';
import { sweepRunDirs } from './runner/run-dirs';
import { findMissing, removeToolchain } from './runner/toolchain';
import { SavedSessions, type SessionState, withoutGap } from './saved-sessions';
import { fromWebsite, starterCode, type Terms } from './session';
import { Sidebar } from './sidebar';
import { SiteError, siteOrigin } from './site/client';
import { Site, type SyncState } from './site/site';
import { folderFrom, movedPath, Solutions } from './solutions';
import {
  type Ask,
  alone,
  andThen,
  from,
  giveUp,
  type Item,
  inSteps,
  type Show,
  type Step,
} from './steps';
import { Suggestions } from './suggestions';

const LAST_AGENT = 'lastAgent';
const LAST_LANGUAGE = 'lastLanguage';
const SEND_EVERY_MS = 5 * 60_000;
const REFRESH_EVERY_MS = 5 * 60_000;

const setting = (name: string) =>
  vscode.workspace.getConfiguration('interviewpp').get<string>(name)?.trim() ?? '';

export function activate(context: vscode.ExtensionContext): void {
  const app = new App(context);
  current = app;
  app.register();
}

export function deactivate(): Promise<void> | undefined {
  current?.practice?.stop();
  return current?.settled();
}
let current: App | null = null;

type How = 'continue' | 'keep' | 'fresh' | 'website';
type Chosen = { problem: BundledProblem } | { session: string };

async function choose<T>(
  items: Item<T>[],
  options: { title: string; placeHolder?: string; ignoreFocusOut?: boolean },
): Promise<T | undefined> {
  const picked = await vscode.window.showQuickPick(items, {
    ...options,
    matchOnDescription: true,
    matchOnDetail: true,
  });
  return picked?.value;
}

class App implements Host {
  practice: Practice | null = null;
  readonly output = vscode.window.createOutputChannel('interview++', { log: true });
  readonly problems = vscode.languages.createDiagnosticCollection('interview++');
  readonly extensionUri: vscode.Uri;
  readonly storage: string;
  readonly sessions: SavedSessions;
  private readonly solutions: Solutions;
  private readonly site: Site;
  private readonly suggestions: Suggestions;
  /** One change of the user's settings after the other. */
  private settling: Promise<void> = Promise.resolve();
  /** The interview that suggestions were asked about or are off for. */
  private quietFor: string | null = null;
  private starting = false;
  /** Brings back the message about a sign-in that waits for the browser. */
  private signingIn: { url: string; show: () => void } | null = null;
  private readonly view = { ...FIRST_VIEW };
  private readonly sidebar = new Sidebar(() => this.sidebarData());
  private refreshed = 0;
  private readonly tree = vscode.window.createTreeView('interviewpp.practice', {
    treeDataProvider: this.sidebar,
    showCollapseAll: true,
  });
  private readonly status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
  private logins = new Map<vscode.Terminal, AgentId>();

  constructor(private readonly context: vscode.ExtensionContext) {
    this.extensionUri = context.extensionUri;
    const storage = context.globalStorageUri.fsPath;
    this.storage = storage;
    mkdirSync(storage, { recursive: true });
    this.sessions = new SavedSessions(join(storage, 'sessions'));
    this.solutions = new Solutions(join(storage, 'solutions'));
    const inline = () => vscode.workspace.getConfiguration('editor.inlineSuggest');
    this.suggestions = new Suggestions(join(storage, 'suggestions.json'), {
      read: () => inline().inspect<boolean>('enabled')?.globalValue,
      write: (value) => inline().update('enabled', value, vscode.ConfigurationTarget.Global),
    });
    this.site = new Site({
      origin: () => siteOrigin(setting('site')),
      secrets: context.secrets,
      storage,
      log: (line) => this.output.info(line),
    });
  }

  register(): void {
    try {
      const n = sweepRunDirs();
      if (n) this.output.info(`Removed ${n} run folder(s) left by a crash.`);
    } catch (err) {
      this.output.warn(`Clean-up failed: ${String(err)}`);
    }
    const guarded = async (run: () => unknown): Promise<void> => {
      try {
        await run();
      } catch (err) {
        this.output.error(err as Error);
        const message = `interview++: ${(err as Error).message}`;
        if (!(err instanceof MissingTool)) {
          void vscode.window.showErrorMessage(message);
          return;
        }
        const how = { install: 'How to install', settings: 'Open settings', again: 'Try again' };
        void vscode.window.showErrorMessage(message, ...Object.values(how)).then((picked) => {
          if (picked === how.again) void guarded(run);
          if (picked === how.install) void this.fix(err, 'install');
          if (picked === how.settings) void this.fix(err, 'settings');
        });
      }
    };
    const command = (id: string, run: () => unknown) =>
      vscode.commands.registerCommand(id, () => guarded(run));
    const timer = setInterval(() => void this.send(), SEND_EVERY_MS);
    this.context.subscriptions.push(
      this.output,
      this.problems,
      this.status,
      command('interviewpp.back', () => this.opened().reveal()),
      command('interviewpp.start', () => this.start()),
      command('interviewpp.chooseProblem', () => this.oneAtATime(() => this.chooseProblem())),
      command('interviewpp.startOver', () => this.oneAtATime(() => this.startOver())),
      command('interviewpp.pastInterviews', () => this.oneAtATime(() => this.pastInterviews())),
      command('interviewpp.runSamples', () => this.opened().run('samples')),
      command('interviewpp.submit', () => this.opened().run('submit')),
      command('interviewpp.stopRun', () => this.practice?.stopRun()),
      command('interviewpp.talk', () => this.opened().talk()),
      command('interviewpp.stopEverything', () => this.practice?.dispose()),
      command('interviewpp.signInAgent', async () => {
        const step = alone('Which one do you want to sign in to?');
        const agent = await this.pickInterviewer(['claude', 'codex'])(step);
        if (agent === 'claude' || agent === 'codex') this.signInAgent(agent);
      }),
      command('interviewpp.signIn', () => this.signInSite()),
      command('interviewpp.signInAgain', () => this.signingIn && this.openPage(this.signingIn.url)),
      command(
        'interviewpp.copySignInLink',
        () => this.signingIn && vscode.env.clipboard.writeText(this.signingIn.url),
      ),
      command('interviewpp.refresh', () => this.refreshLibrary(true)),
      vscode.commands.registerCommand('interviewpp.openProblem', (slug: string) =>
        guarded(() => this.oneAtATime(() => this.openProblem(slug))),
      ),
      vscode.commands.registerCommand('interviewpp.openInterview', (id: string) =>
        guarded(() => this.oneAtATime(() => this.openPast(id))),
      ),
      this.tree,
      this.tree.onDidChangeVisibility(({ visible }) => {
        if (visible) this.refreshLibrary(false).catch((err) => this.output.info(String(err)));
      }),
      this.context.secrets.onDidChange(() => this.accountChanged()),
      command('interviewpp.signOut', () => this.signOutSite()),
      command('interviewpp.saveOffline', () => this.saveOffline()),
      command('interviewpp.clearCache', () => this.clearCache()),
      command('interviewpp.removeData', () => this.oneAtATime(() => this.removeData())),
      vscode.window.registerUriHandler({
        handleUri: (uri) => guarded(() => this.openLink(uri.path)),
      }),
      vscode.window.registerWebviewPanelSerializer(VIEW, {
        deserializeWebviewPanel: async (panel, state) => this.revive(panel, state),
      }),
      vscode.workspace.onDidRenameFiles(({ files }) => {
        for (const { oldUri, newUri } of files) this.moved(oldUri.fsPath, newUri.fsPath);
      }),
      vscode.window.onDidCloseTerminal((terminal) => {
        const agent = this.logins.get(terminal);
        this.logins.delete(terminal);
        if (agent) void guarded(() => this.practice?.agentLoginClosed(agent));
      }),
      new vscode.Disposable(() => clearInterval(timer)),
    );
    this.accountChanged();
    this.status.name = 'interview++';
    this.status.command = 'interviewpp.back';
    // A panel that comes back after a reload does so first.
    setTimeout(() => {
      if (!this.quietFor) this.settle(() => this.suggestions.restore());
    }, 5000);
    void this.send();
  }

  // --- Host

  tools() {
    const path = (name: string) => {
      const value = setting(name);
      return value.startsWith('~') ? folderFrom(value, homedir()) : value;
    };
    return {
      python: path('pythonPath'),
      cpp: path('cppCompiler'),
      javaHome: path('javaHome'),
    };
  }

  terms(): Terms {
    const config = vscode.workspace.getConfiguration('interviewpp');
    const { style, proactivity } = InterviewerSettings.shape;
    const minutes = Number(config.get('durationMinutes'));
    return {
      style: style.catch('neutral').parse(config.get('interviewer.style')),
      proactivity: proactivity.catch('normal').parse(config.get('interviewer.proactivity')),
      durationMin: minutes >= 1 ? Math.min(Math.round(minutes), 180) : null,
    };
  }

  private paths(): AgentPaths {
    return {
      extension: this.context.extensionPath,
      storage: this.context.globalStorageUri.fsPath,
      claude: setting('claudePath'),
      codex: setting('codexPath'),
    };
  }

  launch(agent: AgentId) {
    return launchSpec(agent, this.paths());
  }

  closed(practice: Practice): void {
    if (this.practice !== practice) return;
    this.practice = null;
    this.site.forgetUnclaimed();
    this.changed();
  }

  settled(): Promise<void> {
    return this.settling;
  }
  private settle(run: () => Promise<void>): void {
    this.settling = this.settling
      .then(run)
      .catch((err) => this.output.warn(`Inline suggestions: ${String(err)}`));
  }

  /** Copilot and the like would write the solution to a well-known problem. */
  private async quieten(practice: Practice): Promise<void> {
    // The interview before this one may still be giving them back.
    await this.settled();
    const shown = () =>
      vscode.workspace
        .getConfiguration('editor.inlineSuggest', vscode.Uri.file(practice.file))
        .get<boolean>('enabled') === true;
    const still = () => this.practice === practice && !practice.ended;
    const config = vscode.workspace.getConfiguration('interviewpp');
    const wanted = config.get<string>('inlineSuggestions');
    if (wanted === 'leave' || !shown()) return;
    if (wanted !== 'turnOff') {
      const [once, always, never] = ['Turn off', 'Always turn off', 'Do not ask again'];
      const picked = await vscode.window.showInformationMessage(
        "interview++: inline suggestions, such as Copilot's, can write the solution for you. Turn them off while you practise? They come back afterwards.",
        once as string,
        always as string,
        never as string,
      );
      if (picked === always || picked === never)
        await config.update(
          'inlineSuggestions',
          picked === always ? 'turnOff' : 'leave',
          vscode.ConfigurationTarget.Global,
        );
      if (picked !== once && picked !== always) return;
    }
    this.settle(async () => {
      if (!still()) return;
      await this.suggestions.off();
      if (shown())
        void vscode.window.showWarningMessage(
          'interview++: inline suggestions are still on, because the settings of this folder or language say so.',
        );
    });
  }

  /** What the `when` clauses in package.json look at. */
  changed(): void {
    const { practice } = this;
    const open = practice && !practice.ended ? practice : null;
    if (this.quietFor && this.quietFor !== open?.id) this.settle(() => this.suggestions.restore());
    if (open && this.quietFor !== open.id)
      void this.quieten(open).catch((err) => this.output.warn(String(err)));
    if (this.quietFor !== (open?.id ?? null)) this.sidebar.refresh();
    this.quietFor = open?.id ?? null;
    const context = {
      open: practice !== null,
      running: practice?.busy ?? false,
      talking: practice?.talking ?? false,
      solutionFiles: practice ? [vscode.Uri.file(practice.file).fsPath] : [],
    };
    for (const [key, value] of Object.entries(context))
      void vscode.commands.executeCommand('setContext', `interviewpp.${key}`, value);
    if (!practice) {
      this.status.hide();
      return;
    }
    const { unseen, problem } = practice;
    this.status.text = `$(comment-discussion) ${problem.title}${unseen ? `: ${unseen} new` : ''}`;
    this.status.tooltip = unseen
      ? 'The interviewer wrote to you. Back to the interview'
      : 'interview++: back to the problem and your solution';
    this.status.backgroundColor = unseen
      ? new vscode.ThemeColor('statusBarItem.warningBackground')
      : undefined;
    this.status.show();
  }

  installed(agent: AgentId): boolean {
    return findBinary(agent, this.paths()) !== null;
  }

  async fix(missing: MissingTool, how: 'install' | 'settings'): Promise<void> {
    if (how === 'install') await this.openPage(missing.help);
    else
      await vscode.commands.executeCommand(
        'workbench.action.openSettings',
        `interviewpp.${missing.setting}`,
      );
  }

  async next(what: 'choose' | 'again' | 'site', slug: string): Promise<void> {
    if (what === 'site')
      await this.openPage(`${siteOrigin(setting('site'))}/software/practice/problems/${slug}`);
    else
      await vscode.commands.executeCommand(
        what === 'choose' ? 'interviewpp.chooseProblem' : 'interviewpp.startOver',
      );
  }

  cutShort(id: string, title: string): void {
    const open = 'Open it again';
    void vscode.window
      .showInformationMessage(
        `interview++: the feedback on ${title} was still being written, and has stopped.`,
        open,
      )
      .then((picked) => {
        if (picked === open)
          void this.oneAtATime(() => this.openPast(id)).catch((err) => this.output.error(err));
      });
  }

  private opened(): Practice {
    if (!this.practice) throw new Error('Start a problem first.');
    return this.practice;
  }

  /** The agent's own login, in a terminal: interview++ never sees the credentials. */
  signInAgent(agent: AgentId): void {
    const binary = findBinary(agent, this.paths());
    if (!binary) throw agentMissing(agent);
    const env = agentEnv(agent, this.paths());
    if (env.CODEX_HOME) mkdirSync(env.CODEX_HOME, { recursive: true, mode: 0o700 });
    const terminal = vscode.window.createTerminal({
      name: `Sign in to ${AGENTS[agent].label}`,
      shellPath: binary,
      shellArgs: agent === 'claude' ? ['auth', 'login'] : ['login'],
      env: env.CODEX_HOME ? { CODEX_HOME: env.CODEX_HOME } : {},
    });
    this.logins.set(terminal, agent);
    terminal.show();
  }

  async record(run: Run, source: string): Promise<SyncState> {
    if (!run.problemSlug || !run.verdict || (run.mode !== 'samples' && run.mode !== 'submit'))
      return { state: 'refused', reason: 'this kind of run is not kept' };
    try {
      const sent = await this.site.record({
        id: run.id,
        problemSlug: run.problemSlug,
        mode: run.mode,
        language: run.language,
        verdict: run.verdict,
        passed: run.passed,
        total: run.total,
        timeMs: Math.max(0, ...run.tests.map((t) => t.timeMs)),
        ranAt: run.createdAt,
        source,
      });
      if (sent.state === 'saved' && run.mode === 'submit' && run.verdict === 'accepted')
        this.refreshLibrary(true).catch((err) => this.output.info(String(err)));
      return sent;
    } catch (err) {
      this.output.error(err as Error);
      return { state: 'refused', reason: (err as Error).message };
    }
  }

  // --- The website

  private async send(): Promise<void> {
    try {
      if ((await this.site.waiting()) === 0) return;
      this.practice?.synced(await this.site.send());
    } catch (err) {
      this.output.warn(`Runs were not sent: ${String(err)}`);
    }
  }

  async signInSite(): Promise<void> {
    if (this.signingIn) {
      this.signingIn.show();
      return;
    }
    const signingIn = { url: '', show: () => {} };
    this.signingIn = signingIn;
    const stop = new AbortController();
    try {
      // Not the machine's name: the website has no need of it.
      const where = vscode.env.remoteName ? ` (${vscode.env.remoteName})` : '';
      const label = `${vscode.env.appName}${where}`.slice(0, 80);
      let code = '';
      let say = () => {};
      const work = this.site.signIn(
        label,
        (userCode, url) => {
          if (stop.signal.aborted) return;
          code = userCode;
          signingIn.url = url;
          say();
          void vscode.env.openExternal(vscode.Uri.parse(url, true));
        },
        stop.signal,
      );
      // A notification that was closed or buried cannot be brought back, only made again.
      const shown = () =>
        vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: 'interview++: signing in',
            cancellable: true,
          },
          (progress, token) => {
            token.onCancellationRequested(() => stop.abort());
            say = () => {
              if (code)
                progress.report({
                  message: `check that the website shows ${code}. [Open it again](command:interviewpp.signInAgain) or [copy the link](command:interviewpp.copySignInLink)`,
                });
            };
            say();
            const again = new Promise<'again'>((resolve) => {
              signingIn.show = () => resolve('again');
            });
            return Promise.race([work, again]);
          },
        );
      let user = await shown();
      while (user === 'again') user = await shown();
      this.accountChanged();
      void vscode.window.showInformationMessage(`interview++: signed in as ${user.name}.`);
      this.practice?.synced(await this.site.send());
    } catch (err) {
      if (!stop.signal.aborted) throw err;
    } finally {
      this.signingIn = null;
    }
  }

  // --- The view in the activity bar

  private unfinished() {
    return this.sessions
      .unfinished()
      .filter((s) => s.pad.id !== this.practice?.id)
      .slice(0, 5)
      .map((s) => ({
        id: s.pad.id,
        title: s.pad.title,
        description: [
          LANGUAGE[s.pad.language].label,
          ...(s.agent === 'none' ? [] : [withWhom(s.agent)]),
          ago(s.savedAt),
        ].join(' · '),
      }));
  }

  private async sidebarData() {
    const { library, saved } = await this.site.known();
    return { unfinished: this.unfinished(), problems: library && entries(library, saved) };
  }

  /** `now`: whether or not it was just done. */
  private async refreshLibrary(now: boolean): Promise<void> {
    if (!now && Date.now() - this.refreshed < REFRESH_EVERY_MS) return;
    if (!(await this.site.account())?.token) return;
    this.refreshed = Date.now();
    await this.site.library();
    this.sidebar.refresh();
  }

  private accountChanged(): void {
    void this.site.account().then((account) => {
      const signedIn = Boolean(account?.token);
      void vscode.commands.executeCommand('setContext', 'interviewpp.signedIn', signedIn);
      this.tree.description = signedIn ? account?.user.name : undefined;
      this.sidebar.refresh();
      if (this.tree.visible)
        this.refreshLibrary(true).catch((err) => this.output.info(String(err)));
    });
  }

  private async openPage(url: string): Promise<void> {
    if (await vscode.env.openExternal(vscode.Uri.parse(url, true))) return;
    const copy = 'Copy link';
    // Not waited for: whoever refused to open it may never answer, and the start would hang with it.
    void vscode.window
      .showInformationMessage('interview++: open this link in your browser.', copy)
      .then((picked) => {
        if (picked === copy) void vscode.env.clipboard.writeText(url);
      });
  }

  private async signOutSite(): Promise<void> {
    const account = await this.site.account();
    if (!account) {
      void vscode.window.showInformationMessage('interview++: you are not signed in.');
      return;
    }
    await this.site.send();
    const waiting = await this.site.waiting();
    if (waiting) {
      const out = 'Sign out';
      const picked = await vscode.window.showWarningMessage(
        `${waiting === 1 ? '1 run is' : `${waiting} runs are`} not saved to your account yet.`,
        {
          modal: true,
          detail: `They stay on this machine and are sent when ${account.user.name} signs in here again.`,
        },
        out,
      );
      if (picked !== out) return;
    }
    try {
      await this.site.signOut();
    } catch {
      void vscode.window.showWarningMessage(
        'interview++: signed out here, but the website could not be told. You can disconnect this editor on the website, under Editors.',
      );
      return;
    }
    void vscode.window.showInformationMessage('interview++: signed out.');
  }

  // --- What is kept on this machine

  private async saveOffline(): Promise<void> {
    if (!(await this.site.account())?.token) await this.signInSite();
    if (!(await this.site.account())?.token) return;
    const { problems, stale } = await this.site.library();
    if (stale) throw new Error(stale);
    const topics = TOPIC_GROUPS.map((g) => {
      const tags = groupTags(g);
      const slugs = problems.filter((p) => p.tags.some((t) => tags.includes(t))).map((p) => p.slug);
      return { label: g.label, slugs };
    }).filter((t) => t.slugs.length > 0);
    const items = [{ label: 'Everything', slugs: problems.map((p) => p.slug) }, ...topics].map(
      (t) => ({ ...t, description: `${t.slugs.length} problems` }),
    );
    const picked = await vscode.window.showQuickPick(items, {
      title: 'Save problems for offline use',
      placeHolder: 'Everything takes about 40 MB',
      canPickMany: true,
    });
    if (!picked?.length) return;
    const slugs = [...new Set(picked.flatMap((t) => t.slugs))];
    const { saved, failed } = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'interview++: saving problems',
        cancellable: true,
      },
      (progress, token) => {
        const stop = new AbortController();
        token.onCancellationRequested(() => stop.abort());
        let done = 0;
        return this.site.saveOffline(
          slugs,
          (what) => {
            const saved = what === 'saved' ? 1 : 0;
            done += saved;
            progress.report({
              message: `${done} of ${slugs.length}${saved ? '' : '. The website asked to wait a moment'}`,
              increment: (saved * 100) / slugs.length,
            });
          },
          stop.signal,
        );
      },
    );
    void vscode.window.showInformationMessage(
      `interview++: ${saved} of ${slugs.length} problems saved for offline use.${
        failed ? ` The website refused ${failed}.` : ''
      }`,
    );
  }

  private clearCache(): void {
    if (this.practice?.busy) throw new Error('Wait for the tests to finish first.');
    this.site.clearCache();
    removeToolchain(this.storage);
    this.sidebar.refresh();
    void vscode.window.showInformationMessage(
      'interview++: cache cleared. Your solutions, interviews and unsaved runs are kept.',
    );
  }

  private async removeData(): Promise<void> {
    if (await this.site.account()) await this.site.send();
    const waiting = await this.site.waiting();
    const remove = 'Remove';
    const picked = await vscode.window.showWarningMessage(
      'Sign out and remove everything interview++ keeps on this machine?',
      {
        modal: true,
        detail: [
          ...(waiting
            ? [
                `${waiting === 1 ? '1 run is' : `${waiting} runs are`} not saved to your account yet and will be lost.`,
              ]
            : []),
          'This removes downloaded problems, saved interviews and the ChatGPT sign-in made here.',
          'Your solution files stay where they are.',
        ].join('\n\n'),
      },
      remove,
    );
    if (picked !== remove) return;
    this.practice?.dispose();
    // Before the note of what the setting was goes with the rest.
    await this.settled();
    let told = true;
    await this.site.signOut().catch(() => {
      told = false;
    });
    await this.context.globalState.update(LAST_AGENT, undefined);
    await this.context.globalState.update(LAST_LANGUAGE, undefined);
    for (const name of readdirSync(this.storage))
      rmSync(join(this.storage, name), {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 100,
      });
    void vscode.window.showInformationMessage(
      told
        ? 'interview++: signed out, and local data removed.'
        : 'interview++: local data removed, but the website could not be told. You can disconnect this editor there, under Editors.',
    );
  }

  // --- Starting

  /** Two quick clicks would otherwise start two interviews and lose track of one. */
  private async oneAtATime(run: () => Promise<void>): Promise<void> {
    if (this.starting) {
      this.signingIn?.show();
      return;
    }
    this.starting = true;
    try {
      await run();
    } finally {
      this.starting = false;
    }
  }

  private start(): Promise<void> {
    return this.oneAtATime(async () => {
      if (this.practice && !this.practice.ended) await this.practice.reveal();
      else await this.chooseProblem();
    });
  }

  private async open(start: PracticeStart): Promise<void> {
    // The file of an interview that is over may be gone.
    if (!start.restore || existsSync(start.file))
      await vscode.window.showTextDocument(vscode.Uri.file(start.file), {
        viewColumn: vscode.ViewColumn.One,
        preview: false,
      });
    this.practice?.dispose();
    this.practice = new Practice(this, start);
    this.changed();
  }

  private revive(panel: vscode.WebviewPanel, state: unknown): void {
    const id = (state as { session?: unknown } | null)?.session;
    const saved = typeof id === 'string' && !this.practice ? this.sessions.load(id) : null;
    if (!saved) {
      panel.dispose();
      return;
    }
    const restore = withoutGap(saved.state);
    this.practice = new Practice(
      this,
      {
        problem: saved.problem,
        language: restore.pad.language,
        agent: restore.agent,
        file: restore.file,
        restore,
      },
      panel,
    );
    this.changed();
  }

  private moved(from: string, to: string): void {
    try {
      this.solutions.moved(from, to);
      this.sessions.moved(from, to, movedPath);
      this.practice?.moved(from, to);
    } catch (err) {
      this.output.error(err as Error);
    }
  }

  private bundled(): BundledProblem {
    return JSON.parse(
      readFileSync(join(this.context.extensionPath, 'dist', 'problem.json'), 'utf8'),
    );
  }

  private async chooseProblem(): Promise<void> {
    await this.practise((ask) => ask(this.setQuestions(), 'Choose a problem', this.pickProblem));
  }

  private async openProblem(slug: string): Promise<void> {
    if (this.practice && !this.practice.ended && this.practice.problem.slug === slug) {
      await this.practice.reveal();
      return;
    }
    const problem = await this.linkedProblem(slug);
    if (problem && (await this.mayStart(problem))) await this.practise(async () => ({ problem }));
  }

  /** Any website can open a link, so nothing here signs in, replaces or starts without a choice. */
  private async openLink(path: string): Promise<void> {
    const slug = problemInLink(path);
    if (!slug) throw new Error('This link does not lead to a problem.');
    if (this.starting || this.signingIn)
      throw new Error('Finish what you are choosing first, then open the link again.');
    await this.oneAtATime(async () => {
      if (this.practice && !this.practice.ended && this.practice.problem.slug === slug) {
        await this.practice.reveal();
        return;
      }
      const problem = await this.linkedProblem(slug);
      if (problem && (await this.mayStart(problem, true)))
        await this.practise(async () => ({ problem }));
    });
  }

  private async linkedProblem(slug: string): Promise<BundledProblem | undefined> {
    const account = await this.site.account();
    if (account?.token) {
      try {
        return await this.loadProblem(slug);
      } catch (err) {
        if (!(err instanceof SiteError && err.kind === 'unauthorized')) throw err;
      }
    }
    const sample = this.bundled();
    if (!account && sample.slug === slug) return sample;
    const signIn = 'Sign in';
    const picked = await vscode.window.showInformationMessage(
      'Sign in to interview++ to open this problem?',
      { modal: true, detail: slug },
      signIn,
    );
    if (picked !== signIn) return undefined;
    await this.signInSite();
    return (await this.site.account())?.token ? this.loadProblem(slug) : undefined;
  }

  /** `next`: the title of what a link opens, which nobody chose here. */
  private async mayLeave(next?: string): Promise<boolean> {
    const { practice } = this;
    if (!practice) return true;
    const { title } = practice.problem;
    const leave = 'Leave it';
    if (practice.writingFeedback) {
      const picked = await vscode.window.showWarningMessage(
        `Leave while your feedback on ${title} is being written?`,
        {
          modal: true,
          detail: 'It stops. You can ask for it again under "interview++: Past interviews".',
        },
        leave,
      );
      return picked === leave;
    }
    if (practice.ended || !next) return true;
    const picked = await vscode.window.showWarningMessage(
      `Leave ${title} to open ${next}?`,
      { modal: true, detail: `It is saved. Choose ${title} again to continue it.` },
      leave,
    );
    return picked === leave;
  }

  private async mayStart(problem: BundledProblem, askToLeave = false): Promise<boolean> {
    if (!runsHere(problem.slug))
      throw new Error(
        `The tests of ${problem.title} only work on Linux. Solve it on the website${
          process.platform === 'win32' ? ' or in WSL' : ''
        }.`,
      );
    return this.mayLeave(askToLeave ? problem.title : undefined);
  }

  /** From a problem to its interview. Nothing is made or changed before the last answer. */
  private async practise(first: (ask: Ask) => Promise<Chosen>): Promise<void> {
    const asked = new Map<string, ReturnType<Site['attempts']>>();
    const go = await inSteps<() => Promise<void>>(async (ask) => {
      const chosen = await first(ask);
      if ('session' in chosen) return () => this.openPast(chosen.session);
      const { problem } = chosen;
      const { slug } = problem;
      // Asked for before the language is chosen, so that it is seldom waited for.
      const attempts = asked.get(slug) ?? this.site.attempts(slug);
      asked.set(slug, attempts);
      const language = await this.askLanguage(ask, problem);
      const earlier = this.sessions
        .unfinished()
        .find(
          (s) =>
            s.pad.problemSlug === slug &&
            s.pad.language === language &&
            this.practice?.id !== s.pad.id,
        );
      const mine = this.solutions.current(slug, language);
      const hasCode = mine !== null;
      const website = (await attempts).find((a) => a.language === language);
      const websiteCode = website && fromWebsite(website.source);
      const offered = websiteCode && !(mine && sameCode(mine, websiteCode)) ? website : undefined;
      let how: How = 'keep';
      if (earlier || hasCode || offered)
        how = await ask(
          this.setAgent() ? 0 : 1,
          `${problem.title} in ${LANGUAGE[language].label}`,
          from<How>(
            [
              ...(earlier
                ? [
                    {
                      label: 'Continue where you left off',
                      description: `${withWhom(earlier.agent)} · ${ago(earlier.savedAt)}`,
                      value: 'continue' as const,
                    },
                  ]
                : []),
              ...(hasCode
                ? [{ label: 'Start again, with the code you have', value: 'keep' as const }]
                : []),
              ...(offered
                ? [
                    {
                      label: 'Start from your website attempt',
                      description: `in a new file · ${ago(Date.parse(offered.editedAt))}`,
                      value: 'website' as const,
                    },
                  ]
                : []),
              earlier || hasCode
                ? {
                    label: 'Start again, in a new file',
                    description: hasCode ? 'your earlier file is kept' : '',
                    value: 'fresh' as const,
                  }
                : { label: 'Start from the beginning', value: 'keep' as const },
            ],
            'You have worked on this before',
          ),
        );
      if (how === 'continue' && earlier) return () => this.resume(earlier);
      const agent =
        this.setAgent() ??
        (await ask(0, 'Who interviews you?', this.pickInterviewer(['claude', 'codex', 'none'])));
      const code = how === 'website' ? websiteCode : undefined;
      return () => this.begin(problem, language, how === 'fresh', agent, code);
    });
    await go?.();
  }

  private async resume(state: SessionState): Promise<void> {
    const saved = this.sessions.load(state.pad.id);
    if (!saved) throw new Error('That interview could not be read. Start a new one.');
    const { problem } = saved;
    const restore = withoutGap(saved.state);
    const file = existsSync(restore.file)
      ? restore.file
      : await this.solutionFile(problem, restore.pad.language, false);
    if (file)
      await this.open({
        problem,
        language: restore.pad.language,
        agent: restore.agent,
        file,
        restore,
      });
  }

  private async startOver(): Promise<void> {
    const { problem, language, interviewer } = this.opened();
    if (!(await this.mayLeave())) return;
    const agent = this.usable(interviewer)
      ? interviewer
      : await inSteps((ask) =>
          ask(0, 'Who interviews you?', this.pickInterviewer(['claude', 'codex', 'none'])),
        );
    if (agent) await this.begin(problem, language, true, agent);
  }

  private async pastInterviews(): Promise<void> {
    const past = this.sessions.all();
    if (past.length === 0) {
      void vscode.window.showInformationMessage('interview++: there are no interviews yet.');
      return;
    }
    const id = await choose(
      past.map((s) => ({
        label: s.pad.title,
        description: [
          LANGUAGE[s.pad.language].label,
          new Date(s.pad.endedAt ?? s.savedAt).toLocaleDateString(undefined, {
            dateStyle: 'medium',
          }),
          ...(s.agent === 'none' ? [withWhom(s.agent)] : []),
          ...(s.assessment
            ? [s.assessment.recommendation.replaceAll('_', ' ')]
            : s.pad.status === 'ended'
              ? ['no feedback yet']
              : ['not finished']),
        ].join(' · '),
        value: s.pad.id,
      })),
      { title: 'Past interviews' },
    );
    if (id) await this.openPast(id);
  }

  private async openPast(id: string): Promise<void> {
    if (this.practice?.id === id) {
      await this.practice.reveal();
      return;
    }
    if (!(await this.mayLeave())) return;
    const saved = this.sessions.load(id);
    if (!saved) throw new Error('That interview could not be read.');
    const { state, problem } = saved;
    if (state.pad.status === 'active') {
      await this.resume(state);
      return;
    }
    const { language } = state.pad;
    const file = existsSync(state.file)
      ? state.file
      : (this.solutions.current(problem.slug, language) ?? state.file);
    await this.open({ problem, language, agent: state.agent, file, restore: state });
  }

  private async begin(
    problem: BundledProblem,
    language: Language,
    fresh: boolean,
    agent: Interviewer,
    code?: string,
  ): Promise<void> {
    const file = await this.solutionFile(problem, language, fresh, code);
    if (file) await this.open({ problem, language, agent, file });
  }

  // --- What the user has set, or is asked

  private setAgent(): Interviewer | null {
    const set = ['claude', 'codex', 'none'].find((a) => a === setting('interviewer.agent'));
    return set && this.usable(set as Interviewer) ? (set as Interviewer) : null;
  }

  /** How many questions follow the choice of a problem. */
  private setQuestions(): number {
    const language = LANGUAGES.some((l) => l === setting('language'));
    return (language ? 0 : 1) + (this.setAgent() ? 0 : 1);
  }

  private async askLanguage(ask: Ask, problem: BundledProblem): Promise<Language> {
    const { languages } = problem;
    const set =
      languages.length === 1 ? languages[0] : languages.find((l) => l === setting('language'));
    if (set) return (await this.canRun(set)) ? set : giveUp();
    const last = this.context.globalState.get<Language>(LAST_LANGUAGE);
    const items = languages
      .map((l) => ({
        label: LANGUAGE[l].label,
        description: this.solutions.current(problem.slug, l) ? 'you have code' : '',
        value: l,
      }))
      .sort((a, b) => Number(b.value === last) - Number(a.value === last));
    const pick = andThen(
      from(items, 'Which language?', 'interviewpp.language'),
      async (language) => {
        if (!(await this.canRun(language))) return undefined;
        await this.context.globalState.update(LAST_LANGUAGE, language);
        return language;
      },
    );
    return ask(this.setAgent() ? 0 : 1, problem.title, pick);
  }

  private usable(agent: Interviewer): boolean {
    return agent === 'none' || this.installed(agent);
  }

  private pickInterviewer(choices: Interviewer[]): Show<Interviewer> {
    const last = this.context.globalState.get<Interviewer>(LAST_AGENT);
    const rank = (a: Interviewer) => (!this.usable(a) ? 2 : a === last ? 0 : 1);
    const items = [...choices]
      .sort((a, b) => rank(a) - rank(b))
      .map((a) =>
        a === 'none'
          ? { label: 'No interviewer', description: 'just the problem and its tests', value: a }
          : {
              label: AGENTS[a].label,
              description: `through ${AGENTS[a].program}${this.usable(a) ? '' : ' · not installed'}`,
              value: a,
            },
      );
    const list = from(
      items,
      'Claude and ChatGPT use your own subscription',
      ...(choices.includes('none') ? ['interviewpp.interviewer.agent'] : []),
    );
    return andThen(list, async (agent) => {
      if (agent !== 'none' && !this.usable(agent)) {
        await this.fix(agentMissing(agent), 'install');
        while (!this.usable(agent))
          if (!(await this.waitFor(agentMissing(agent)))) return undefined;
      }
      await this.context.globalState.update(LAST_AGENT, agent);
      return agent;
    });
  }

  /** Whether to go on. Without a compiler the first run would fail, in the middle of the interview. */
  private async canRun(language: Language): Promise<boolean> {
    for (;;) {
      const missing = await findMissing(language, this.tools());
      if (!missing) return true;
      const how = await this.waitFor(missing, 'Go on, although tests cannot run');
      if (how !== 'again') return how === 'anyway';
    }
  }

  /** Stays open while the user installs it somewhere else. */
  private async waitFor(
    missing: MissingTool,
    anyway?: string,
  ): Promise<'again' | 'anyway' | undefined> {
    for (;;) {
      const picked = await choose<'again' | 'install' | 'settings' | 'anyway'>(
        [
          { label: '$(refresh) Try again', detail: missing.how, value: 'again' },
          {
            label: '$(link-external) How to install',
            description: missing.help,
            value: 'install',
          },
          {
            label: '$(gear) Open settings',
            description: `interviewpp.${missing.setting}`,
            value: 'settings',
          },
          ...(anyway ? [{ label: anyway, value: 'anyway' as const }] : []),
        ],
        { title: missing.what, placeHolder: 'What do you want to do?', ignoreFocusOut: true },
      );
      if (picked !== 'install' && picked !== 'settings') return picked;
      await this.fix(missing, picked);
    }
  }

  private async solutionFile(
    problem: BundledProblem,
    language: Language,
    fresh: boolean,
    /** To start from, always in a new file. */
    code?: string,
  ): Promise<string | undefined> {
    const { slug } = problem;
    const makeNew = fresh || code !== undefined;
    const known = this.solutions.current(slug, language);
    if (known && !makeNew) return known;
    const folder = await this.solutionsFolder();
    if (!folder) return undefined;
    const unknown = makeNew ? null : this.solutions.unknownFile(folder, slug, language);
    if (unknown) {
      const picked = await choose<'use' | 'new'>(
        [
          {
            label: 'Make a new file',
            description: 'the existing one is not touched',
            value: 'new',
          },
          { label: 'Use the existing file', description: 'as your solution', value: 'use' },
        ],
        { title: `${basename(unknown)} already exists`, placeHolder: unknown },
      );
      if (!picked) return undefined;
      if (picked === 'use') {
        this.solutions.use(slug, language, unknown);
        return unknown;
      }
    }
    return this.solutions.create(folder, slug, language, code ?? starterCode(problem, language));
  }

  private async solutionsFolder(): Promise<string | undefined> {
    const saved = setting('solutionsFolder');
    if (saved) return folderFrom(saved, homedir());
    const [picked] =
      (await vscode.window.showOpenDialog({
        title: 'Where should your solutions be saved?',
        openLabel: 'Save solutions here',
        canSelectFiles: false,
        canSelectFolders: true,
        defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri ?? vscode.Uri.file(homedir()),
      })) ?? [];
    if (!picked) return undefined;
    await vscode.workspace
      .getConfiguration('interviewpp')
      .update('solutionsFolder', picked.fsPath, vscode.ConfigurationTarget.Global);
    return picked.fsPath;
  }

  /** Signed out, there is the one problem that comes with the extension. */
  private readonly pickProblem: Show<Chosen> = async (step) => {
    const chosen = andThen<Picked | 'signIn' | 'sample', Chosen>(
      () => this.pickAny(step),
      async (picked) => {
        if (picked === 'signIn') {
          await this.signInSite();
          return (await this.site.account())?.token ? this.pickProblem(step) : undefined;
        }
        if (picked !== 'sample' && 'session' in picked) return picked;
        const problem = picked === 'sample' ? this.bundled() : await this.loadProblem(picked.slug);
        return (await this.mayStart(problem)) ? { problem } : undefined;
      },
    );
    return chosen(step);
  };

  private async pickAny(step: Step) {
    const unfinished = this.unfinished();
    const account = await this.site.account();
    if (account) {
      try {
        const { library, saved } = await this.site.known();
        const fresh = this.site.library();
        const list = { view: this.view, known: library, fresh, saved, here: runsHere, unfinished };
        return await problemList(list)(step);
      } catch (err) {
        if (!(err instanceof SiteError && err.kind === 'unauthorized')) throw err;
      }
    }
    const sample = this.bundled();
    const items: Item<Picked | 'signIn' | 'sample'>[] = [
      {
        label: '$(sign-in) Sign in to interview++',
        description: 'all the problems, and your solves saved',
        value: 'signIn',
      },
      { label: sample.title, description: `${sample.difficulty} · no account`, value: 'sample' },
      ...unfinished.map((s) => ({
        label: `$(debug-continue) Continue: ${s.title}`,
        description: s.description,
        value: { session: s.id },
      })),
    ];
    const title = account ? 'You were signed out' : step.title;
    return from(items, 'What do you want to work on?')({ ...step, title });
  }

  private loadProblem(slug: string): Promise<BundledProblem> {
    return Promise.resolve(
      vscode.window.withProgress(
        { location: vscode.ProgressLocation.Window, title: 'interview++: loading the problem' },
        () => this.site.problem(slug),
      ),
    );
  }
}

const withWhom = (agent: Interviewer) =>
  agent === 'none' ? 'no interviewer' : `with ${AGENTS[agent].label}`;

/** Whether the file already holds this code, as after "Continue here" on the website. */
function sameCode(file: string, code: string): boolean {
  const plain = (s: string) =>
    s
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .trimEnd();
  try {
    return plain(readFileSync(file, 'utf8')) === plain(code);
  } catch {
    return false;
  }
}
