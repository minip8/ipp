import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { JudgeResult } from '@ipp/contracts';
import MarkdownIt from 'markdown-it';
import * as vscode from 'vscode';
import { AcpModelClient } from './interviewer/acp-model';
import {
  AGENTS,
  type AgentId,
  type AgentLaunch,
  type AgentPaths,
  agentEnv,
  findBinary,
  launchSpec,
} from './interviewer/agents';
import type { FromPanel, ToPanel } from './messages';
import type { BundledProblem } from './problem';
import { sweepRunDirs } from './runner/run-dirs';
import { RunCancelled, runTests } from './runner/run-tests';
import { PracticeSession, starterCode } from './session';

const PASTE_CHARS = 100;
const markdown = new MarkdownIt({ html: false, linkify: false });
let practice: Practice | null = null;
let output: vscode.LogOutputChannel;

const setting = (name: string) =>
  vscode.workspace.getConfiguration('interviewpp').get<string>(name)?.trim() ?? '';

function paths(context: vscode.ExtensionContext): AgentPaths {
  return {
    extension: context.extensionPath,
    storage: context.globalStorageUri.fsPath,
    claude: setting('claudePath'),
    codex: setting('codexPath'),
  };
}

export function activate(context: vscode.ExtensionContext): void {
  output = vscode.window.createOutputChannel('interview++', { log: true });
  mkdirSync(context.globalStorageUri.fsPath, { recursive: true });
  try {
    if (process.platform === 'linux') {
      const n = sweepRunDirs();
      if (n) output.info(`Removed ${n} run folder(s) left by a crash.`);
    }
  } catch (err) {
    output.warn(`Clean-up failed: ${String(err)}`);
  }
  const command = (id: string, run: () => unknown) =>
    vscode.commands.registerCommand(id, async () => {
      try {
        await run();
      } catch (err) {
        output.error(err as Error);
        void vscode.window.showErrorMessage(`interview++: ${(err as Error).message}`);
      }
    });
  context.subscriptions.push(
    output,
    command('interviewpp.start', () => start(context)),
    command('interviewpp.stopEverything', () => practice?.dispose()),
    command('interviewpp.signInAgent', async () => {
      const agent = await pickAgent();
      if (agent) signIn(agent, context);
    }),
  );
}

export function deactivate(): void {
  practice?.dispose();
}

async function pickAgent(): Promise<AgentId | undefined> {
  const picked = await vscode.window.showQuickPick(
    [
      { label: 'Claude', description: 'through Claude Code', id: 'claude' as const },
      { label: 'ChatGPT', description: 'through Codex', id: 'codex' as const },
    ],
    { title: 'Who interviews you?', placeHolder: 'Uses your own subscription' },
  );
  return picked?.id;
}

/** The agent's own login, in a terminal: interview++ never sees the credentials. */
function signIn(agent: AgentId, context: vscode.ExtensionContext): void {
  const p = paths(context);
  const binary = findBinary(agent, p);
  if (!binary) throw new Error(AGENTS[agent].install);
  const env = agentEnv(agent, p);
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

async function solutionsFolder(): Promise<string | undefined> {
  const saved = setting('solutionsFolder');
  if (saved) return saved;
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

async function start(context: vscode.ExtensionContext): Promise<void> {
  if (practice) {
    await practice.reveal();
    return;
  }
  const agent = await pickAgent();
  if (!agent) return;
  if (!findBinary(agent, paths(context))) throw new Error(AGENTS[agent].install);
  const folder = await solutionsFolder();
  if (!folder) return;
  const problem: BundledProblem = JSON.parse(
    readFileSync(join(context.extensionPath, 'dist', 'problem.json'), 'utf8'),
  );
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `${problem.slug}.py`);
  // `wx`: an earlier solution is opened as it was left, never replaced.
  if (!existsSync(file)) writeFileSync(file, starterCode(problem), { flag: 'wx' });
  const solution = vscode.Uri.file(file);
  await vscode.window.showTextDocument(solution, { viewColumn: vscode.ViewColumn.One });
  practice = new Practice(context, agent, problem, solution);
}

class Practice {
  private readonly panel: vscode.WebviewPanel;
  private readonly model: AcpModelClient;
  private readonly subscriptions: vscode.Disposable[] = [];
  private session: PracticeSession | null = null;
  private running: AbortController | null = null;
  private lastRun: JudgeResult | null = null;
  private disposed = false;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly agent: AgentId,
    private readonly problem: BundledProblem,
    private readonly solution: vscode.Uri,
  ) {
    const dist = vscode.Uri.joinPath(context.extensionUri, 'dist');
    this.panel = vscode.window.createWebviewPanel(
      'interviewpp',
      problem.title,
      { viewColumn: vscode.ViewColumn.Two, preserveFocus: true },
      { enableScripts: true, localResourceRoots: [dist], retainContextWhenHidden: true },
    );
    // Launched afresh for each session, so a changed setting applies.
    this.model = new AcpModelClient(
      AGENTS[agent].label,
      () => launch(agent, context),
      (line) => output.info(`agent: ${line}`),
    );
    this.subscriptions.push(
      this.panel.onDidDispose(() => this.dispose()),
      this.panel.webview.onDidReceiveMessage((m: FromPanel) => void this.receive(m)),
      vscode.workspace.onDidChangeTextDocument((e) => this.edited(e)),
    );
    this.panel.webview.html = page(this.panel.webview, dist);
  }

  async reveal(): Promise<void> {
    this.panel.reveal(undefined, true);
    // With the solution closed, the panel has moved to the first column: do not cover it.
    const alone = this.panel.viewColumn === vscode.ViewColumn.One;
    await vscode.window.showTextDocument(this.solution, {
      viewColumn: alone ? vscode.ViewColumn.Beside : vscode.ViewColumn.One,
    });
  }

  /** Looked up each time: closing the tab ends a document, and reopening makes another. */
  private document(): vscode.TextDocument | undefined {
    const uri = this.solution.toString();
    return vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri);
  }

  private readCode(): string {
    const open = this.document();
    if (open) return open.getText();
    if (existsSync(this.solution.fsPath)) return readFileSync(this.solution.fsPath, 'utf8');
    throw new Error(`Your solution file is gone: ${this.solution.fsPath}`);
  }

  private post(m: ToPanel): void {
    if (!this.disposed) void this.panel.webview.postMessage(m);
  }

  private async receive(m: FromPanel): Promise<void> {
    switch (m.type) {
      case 'ready':
        this.post({
          type: 'init',
          title: this.problem.title,
          difficulty: this.problem.difficulty,
          statementHtml: markdown.render(this.problem.statement),
          agent: AGENTS[this.agent].label,
        });
        this.session ??= this.open();
        break;
      case 'say':
        this.session?.say(m.text);
        break;
      case 'run':
        await this.run(m.mode);
        break;
      case 'stop':
        this.running?.abort();
        break;
      case 'reveal':
        this.revealTest(m.id);
        break;
      case 'signIn':
        signIn(this.agent, this.context);
        break;
      case 'finish': {
        const session = this.session;
        if (!session) break;
        this.session = null;
        this.post({ type: 'finishing' });
        this.post({ type: 'feedback', assessment: await session.finish() });
        break;
      }
    }
  }

  private open(): PracticeSession {
    return new PracticeSession({
      problem: this.problem,
      model: this.model,
      provider: AGENTS[this.agent].provider,
      readCode: () => this.readCode(),
      log: (line) => output.debug(line),
      onEvent: (e) => {
        if (e.type === 'message') {
          const { id, role, text } = e.message;
          this.post({ type: 'message', message: { id, role, text }, html: markdown.render(text) });
        } else if (e.type === 'problem')
          this.post({
            type: 'notice',
            text: e.text,
            signIn: /not signed in|log ?in|auth|401/i.test(e.text),
          });
        else this.post(e);
      },
    });
  }

  private edited(e: vscode.TextDocumentChangeEvent): void {
    if (e.document !== this.document() || e.contentChanges.length === 0) return;
    this.session?.codeChanged();
    if (e.reason !== undefined) return; // undo and redo bring back text, they do not paste it
    const added = Math.max(...e.contentChanges.map((c) => c.text.length - c.rangeLength));
    if (added >= PASTE_CHARS) this.session?.pasted(added);
  }

  private async run(mode: 'samples' | 'submit'): Promise<void> {
    if (this.running) return;
    const tests = this.problem.tests.filter((t) => mode === 'submit' || !t.hidden);
    this.running = new AbortController();
    this.post({ type: 'running', done: 0, total: tests.length });
    try {
      await this.document()?.save();
      const result = await runTests({
        problem: this.problem,
        source: this.readCode(),
        tests,
        python: setting('pythonPath') || 'python3',
        assets: join(this.context.extensionPath, 'dist', 'python'),
        signal: this.running.signal,
        onProgress: (done, total) => this.post({ type: 'running', done, total }),
      });
      this.lastRun = result;
      if (this.session) this.post({ type: 'run', run: this.session.runFinished(result, mode) });
      else
        this.post({
          type: 'runFailed',
          text: 'The interview is over. Start a new one to run tests.',
        });
    } catch (err) {
      if (!(err instanceof RunCancelled)) output.error(err as Error);
      this.post({ type: 'runFailed', text: (err as Error).message });
    } finally {
      this.running = null;
    }
  }

  private revealTest(id: string): void {
    const test = this.problem.tests.find((t) => t.id === id);
    const got = this.lastRun?.tests.find((t) => t.id === id);
    if (!test || !got) return;
    const clip = (v: unknown) => {
      const s = JSON.stringify(v);
      return s.length > 2000 ? `${s.slice(0, 2000)}… (${s.length} characters)` : s;
    };
    this.post({
      type: 'revealed',
      test: {
        id,
        input: clip(test.calls.map((c) => c.args)),
        expected: clip(test.expected),
        got: got.actual ? clip(got.actual) : got.message,
      },
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (practice === this) practice = null;
    this.running?.abort();
    this.session?.dispose();
    this.model.dispose();
    for (const s of this.subscriptions) s.dispose();
    this.panel.dispose();
  }
}

function launch(agent: AgentId, context: vscode.ExtensionContext): AgentLaunch {
  return launchSpec(agent, paths(context));
}

function page(webview: vscode.Webview, dist: vscode.Uri): string {
  const nonce = randomBytes(16).toString('hex');
  const file = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(dist, name));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
<link rel="stylesheet" href="${file('webview.css')}">
<title>interview++</title>
</head>
<body>
<main>
<section><h1 id="title"></h1><span id="difficulty" class="difficulty"></span><div id="statement"></div></section>
<section id="tests">
<div class="bar"><button id="samples">Run samples</button><button id="submit">Submit</button><button id="stop" class="quiet" hidden>Stop</button><button id="finish" class="quiet">Finish and get feedback</button></div>
<div id="results" aria-live="polite"></div>
</section>
<section id="chat">
<div id="log" aria-live="polite"></div>
<div id="thinking" class="bar" hidden></div>
<form id="form"><textarea id="input" rows="2" aria-label="Message to the interviewer" placeholder="Talk to the interviewer"></textarea><button>Send</button></form>
</section>
</main>
<script nonce="${nonce}" src="${file('webview.js')}"></script>
</body>
</html>`;
}
