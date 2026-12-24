import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import {
  type EditorLibrary,
  groupTags,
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
  findBinary,
  launchSpec,
} from './interviewer/agents';
import { LANGUAGE, runsHere } from './languages';
import { problemInLink } from './link';
import { type Host, Practice, type PracticeStart, VIEW } from './practice';
import type { BundledProblem } from './problem';
import { sweepRunDirs } from './runner/run-dirs';
import { removeToolchain } from './runner/toolchain';
import { SavedSessions, type SessionState, withoutGap } from './saved-sessions';
import { starterCode } from './session';
import { SiteError, siteOrigin } from './site/client';
import { Site, type SyncState } from './site/site';
import { folderFrom, movedPath, Solutions } from './solutions';

const LAST_AGENT = 'lastAgent';
const LAST_LANGUAGE = 'lastLanguage';
const SEND_EVERY_MS = 5 * 60_000;

const setting = (name: string) =>
  vscode.workspace.getConfiguration('interviewpp').get<string>(name)?.trim() ?? '';

export function activate(context: vscode.ExtensionContext): void {
  const app = new App(context);
  current = app;
  app.register();
}

export function deactivate(): void {
  current?.practice?.stop();
}
let current: App | null = null;

type How = 'continue' | 'keep' | 'fresh';
type Item<T> = vscode.QuickPickItem & { value?: T };

async function choose<T>(
  items: Item<T>[],
  options: { title: string; placeHolder?: string },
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
  readonly extensionUri: vscode.Uri;
  readonly storage: string;
  readonly sessions: SavedSessions;
  private readonly solutions: Solutions;
  private readonly site: Site;
  private starting = false;
  private signingIn = false;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.extensionUri = context.extensionUri;
    const storage = context.globalStorageUri.fsPath;
    this.storage = storage;
    mkdirSync(storage, { recursive: true });
    this.sessions = new SavedSessions(join(storage, 'sessions'));
    this.solutions = new Solutions(join(storage, 'solutions'));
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
    const guarded = async (run: () => unknown) => {
      try {
        await run();
      } catch (err) {
        this.output.error(err as Error);
        void vscode.window.showErrorMessage(`interview++: ${(err as Error).message}`);
      }
    };
    const command = (id: string, run: () => unknown) =>
      vscode.commands.registerCommand(id, () => guarded(run));
    const timer = setInterval(() => void this.send(), SEND_EVERY_MS);
    this.context.subscriptions.push(
      this.output,
      command('interviewpp.start', () => this.start()),
      command('interviewpp.chooseProblem', () => this.oneAtATime(() => this.chooseProblem())),
      command('interviewpp.startOver', () => this.oneAtATime(() => this.startOver())),
      command('interviewpp.stopEverything', () => this.practice?.dispose()),
      command('interviewpp.signInAgent', async () => {
        const agent = await this.pickAgent();
        if (agent) this.signInAgent(agent);
      }),
      command('interviewpp.signIn', () => this.signInSite()),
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
      new vscode.Disposable(() => clearInterval(timer)),
    );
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
    if (this.practice === practice) this.practice = null;
  }

  /** The agent's own login, in a terminal: interview++ never sees the credentials. */
  signInAgent(agent: AgentId): void {
    const binary = findBinary(agent, this.paths());
    if (!binary) throw new Error(AGENTS[agent].install);
    const env = agentEnv(agent, this.paths());
    if (env.CODEX_HOME) mkdirSync(env.CODEX_HOME, { recursive: true, mode: 0o700 });
    vscode.window
      .createTerminal({
        name: `Sign in to ${AGENTS[agent].label}`,
        shellPath: binary,
        shellArgs: agent === 'claude' ? ['auth', 'login'] : ['login'],
        env: env.CODEX_HOME ? { CODEX_HOME: env.CODEX_HOME } : {},
      })
      .show();
  }

  async record(run: Run, source: string): Promise<SyncState> {
    if (!run.problemSlug || !run.verdict || (run.mode !== 'samples' && run.mode !== 'submit'))
      return { state: 'refused', reason: 'this kind of run is not kept' };
    try {
      return await this.site.record({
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
    if (this.signingIn) return;
    this.signingIn = true;
    try {
      // Not the machine's name: the website has no need of it.
      const where = vscode.env.remoteName ? ` (${vscode.env.remoteName})` : '';
      const label = `${vscode.env.appName}${where}`.slice(0, 80);
      const user = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'interview++: signing in',
          cancellable: true,
        },
        async (progress, token) => {
          const stop = new AbortController();
          token.onCancellationRequested(() => stop.abort());
          try {
            return await this.site.signIn(
              label,
              (code, url) => {
                progress.report({ message: `check that the website shows ${code}` });
                void this.openPage(url);
              },
              stop.signal,
            );
          } catch (err) {
            if (stop.signal.aborted) return null;
            throw err;
          }
        },
      );
      if (!user) return;
      void vscode.window.showInformationMessage(`interview++: signed in as ${user.name}.`);
      this.practice?.synced(await this.site.send());
    } finally {
      this.signingIn = false;
    }
  }

  private async openPage(url: string): Promise<void> {
    if (await vscode.env.openExternal(vscode.Uri.parse(url, true))) return;
    const copy = 'Copy link';
    const picked = await vscode.window.showInformationMessage(
      'interview++: open the sign-in link in your browser.',
      copy,
    );
    if (picked === copy) await vscode.env.clipboard.writeText(url);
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
    if (this.starting) return;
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
    await vscode.window.showTextDocument(vscode.Uri.file(start.file), {
      viewColumn: vscode.ViewColumn.One,
      preview: false,
    });
    this.practice?.dispose();
    this.practice = new Practice(this, start);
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
    const problem = await this.pickProblem();
    if (problem) await this.practise(problem);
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
      if (problem) await this.practise(problem, true);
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

  private async mayLeave(next: BundledProblem): Promise<boolean> {
    if (!this.practice || this.practice.ended) return true;
    const leave = 'Leave it';
    const { title } = this.practice.problem;
    const picked = await vscode.window.showWarningMessage(
      `Leave your interview on ${title} to open ${next.title}?`,
      { modal: true, detail: `It is saved. Choose ${title} again to continue it.` },
      leave,
    );
    return picked === leave;
  }

  private async practise(problem: BundledProblem, askToLeave = false): Promise<void> {
    if (!runsHere(problem.slug))
      throw new Error(
        `The tests of ${problem.title} only work on Linux. Solve it on the website${
          process.platform === 'win32' ? ' or in WSL' : ''
        }.`,
      );
    if (askToLeave && !(await this.mayLeave(problem))) return;
    const language = await this.pickLanguage(problem);
    if (!language) return;

    const { slug } = problem;
    const title = `${problem.title} in ${LANGUAGE[language].label}`;
    const earlier = this.sessions
      .unfinished()
      .find(
        (s) =>
          s.pad.problemSlug === slug &&
          s.pad.language === language &&
          this.practice?.id !== s.pad.id,
      );
    const hasCode = this.solutions.current(slug, language) !== null;
    let how: How = 'keep';
    if (earlier || hasCode) {
      const picked = await choose<How>(
        [
          ...(earlier
            ? [{ label: 'Continue the interview you left', value: 'continue' as const }]
            : []),
          ...(hasCode
            ? [{ label: 'New interview, with the code you have', value: 'keep' as const }]
            : []),
          {
            label: 'New interview, in a new file',
            description: hasCode ? 'your earlier file is kept' : '',
            value: 'fresh' as const,
          },
        ],
        { title, placeHolder: 'You have worked on this before' },
      );
      if (!picked) return;
      how = picked;
    }
    if (how === 'continue' && earlier) await this.resume(earlier);
    else await this.begin(problem, language, how === 'fresh');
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
    if (!this.practice) throw new Error('Start a problem first.');
    await this.begin(this.practice.problem, this.practice.language, true);
  }

  private async begin(problem: BundledProblem, language: Language, fresh: boolean): Promise<void> {
    const agent = await this.pickAgent();
    if (!agent) return;
    if (!findBinary(agent, this.paths())) throw new Error(AGENTS[agent].install);
    const file = await this.solutionFile(problem, language, fresh);
    if (file) await this.open({ problem, language, agent, file });
  }

  private async pickLanguage(problem: BundledProblem): Promise<Language | undefined> {
    if (problem.languages.length === 1) return problem.languages[0];
    const last = this.context.globalState.get<Language>(LAST_LANGUAGE);
    const items = problem.languages
      .map((l) => ({
        label: LANGUAGE[l].label,
        description: this.solutions.current(problem.slug, l) ? 'you have code' : '',
        value: l,
      }))
      .sort((a, b) => Number(b.value === last) - Number(a.value === last));
    const language = await choose(items, { title: problem.title, placeHolder: 'Which language?' });
    if (language) await this.context.globalState.update(LAST_LANGUAGE, language);
    return language;
  }

  private async pickAgent(): Promise<AgentId | undefined> {
    const items: Item<AgentId>[] = [
      { label: 'Claude', description: 'through Claude Code', value: 'claude' },
      { label: 'ChatGPT', description: 'through Codex', value: 'codex' },
    ];
    const last = this.context.globalState.get<AgentId>(LAST_AGENT);
    items.sort((a, b) => Number(b.value === last) - Number(a.value === last));
    const agent = await choose(items, {
      title: 'Who interviews you?',
      placeHolder: 'Uses your own subscription',
    });
    if (agent) await this.context.globalState.update(LAST_AGENT, agent);
    return agent;
  }

  private async solutionFile(
    problem: BundledProblem,
    language: Language,
    fresh: boolean,
  ): Promise<string | undefined> {
    const { slug } = problem;
    const known = this.solutions.current(slug, language);
    if (known && !fresh) return known;
    const folder = await this.solutionsFolder();
    if (!folder) return undefined;
    const unknown = fresh ? null : this.solutions.unknownFile(folder, slug, language);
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
    return this.solutions.create(folder, slug, language, starterCode(problem, language));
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
  private async pickProblem(): Promise<BundledProblem | undefined> {
    const account = await this.site.account();
    if (account) {
      try {
        return await this.pickFromLibrary();
      } catch (err) {
        if (!(err instanceof SiteError && err.kind === 'unauthorized')) throw err;
      }
    }
    const sample = this.bundled();
    const picked = await choose<'signIn' | 'sample'>(
      [
        {
          label: '$(sign-in) Sign in to interview++',
          description: 'all the problems, and your solves saved',
          value: 'signIn',
        },
        { label: sample.title, description: `${sample.difficulty} · no account`, value: 'sample' },
      ],
      { title: account ? 'You were signed out' : 'Choose a problem' },
    );
    if (picked === 'sample') return sample;
    if (picked !== 'signIn') return undefined;
    await this.signInSite();
    return (await this.site.account())?.token ? this.pickFromLibrary() : undefined;
  }

  private async pickFromLibrary(): Promise<BundledProblem | undefined> {
    const library = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: 'interview++: loading problems' },
      () => this.site.library(),
    );
    const slug = await choose(problemItems(library), {
      title: library.stale
        ? 'Choose a problem (saved list, website not reached)'
        : 'Choose a problem',
      placeHolder: 'Search by name, difficulty or topic',
    });
    return slug ? this.loadProblem(slug) : undefined;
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

function problemItems({ problems, progress }: EditorLibrary): Item<string>[] {
  const status = new Map(progress.map((p) => [p.slug, p.status]));
  const icon = { solved: '$(pass-filled)', attempted: '$(circle-large-outline)', new: '$(blank)' };
  return problems.map((p) => {
    const s = status.get(p.slug) ?? 'new';
    return {
      label: `${icon[s]} ${p.title}`,
      description: [
        p.difficulty,
        ...(s === 'new' ? [] : [s]),
        ...(p.languages.length === 1 ? p.languages.map((l) => `${LANGUAGE[l].label} only`) : []),
      ].join(' · '),
      detail: p.tags.map((t) => t.replaceAll('-', ' ')).join(', '),
      value: p.slug,
    };
  });
}
