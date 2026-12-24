/**
 * Runs inside a real desktop VS Code (scripts/test-in-vscode.ts), whose extension host is Electron and
 * not Node: the extension loads, runs tests in each language, and can start an agent.
 */
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import * as vscode from 'vscode';
import { AcpModelClient, SignInRequired } from '../../src/interviewer/acp-model';
import { findBinary, launchSpec } from '../../src/interviewer/agents';
import { withoutSolutions } from '../../src/problem';
import { runTests } from '../../src/runner/run-tests';
import { starterCode } from '../../src/session';

// biome-ignore lint/suspicious/noExplicitAny: the bundled problem, whose shape the bundler checks
declare const PROBLEM: any;

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('minip8.interview-plus-plus-vscode');
  assert(extension);
  await extension.activate();
  const commands = await vscode.commands.getCommands(true);
  for (const { command } of extension.packageJSON.contributes.commands)
    assert(commands.includes(command), command);
  console.log('in VS Code: activated');

  const storage = mkdtempSync(join(tmpdir(), 'ipp-in-vscode-'));
  const problem = withoutSolutions(PROBLEM);
  for (const language of ['python', 'cpp', 'java'] as const) {
    const r = await runTests({
      problem,
      language,
      source: starterCode(problem, language),
      tests: problem.tests,
      python: '',
      cpp: '',
      javaHome: '',
      assets: join(extension.extensionPath, 'dist', 'drivers'),
      storage,
    });
    assert.equal(r.verdict, 'wrong_answer', `${language}: ${JSON.stringify(r).slice(0, 2000)}`);
    console.log(`in VS Code: ${language} runs`);
  }

  const paths = { extension: extension.extensionPath, storage };
  if (findBinary('claude', paths)) {
    await opensLink(storage);
    console.log('in VS Code: a link opens its problem');
  }
  for (const agent of ['claude', 'codex'] as const) {
    if (!findBinary(agent, paths)) {
      console.log(`in VS Code: ${agent} is not installed`);
      continue;
    }
    // Without the login of whoever runs this: getting as far as "not signed in" is the point.
    const launch = () => {
      const spec = launchSpec(agent, paths);
      const home = { HOME: storage, USERPROFILE: storage, CLAUDE_CONFIG_DIR: storage };
      return { ...spec, env: { ...spec.env, ...home } };
    };
    const log: string[] = [];
    const model = new AcpModelClient(agent, launch, (line) => log.push(line));
    const err = await model
      .call({
        purpose: 'reply',
        system: [{ type: 'text', text: 'Say hi.' }],
        messages: [{ role: 'user', content: 'hello' }],
        effort: 'low',
        maxTokens: 100,
        timeoutMs: 60_000,
      })
      .then(
        () => null,
        (e: Error) => e,
      );
    model.dispose();
    assert(err instanceof SignInRequired, `${agent}: ${err?.message}\n${log.join('\n')}`);
    console.log(`in VS Code: ${agent} starts`);
  }
}

/** Signed out, a link to the problem that comes with the extension needs no account. */
async function opensLink(storage: string): Promise<void> {
  // The interview this starts must not run on the login of whoever runs the test.
  Object.assign(process.env, { HOME: storage, USERPROFILE: storage, CLAUDE_CONFIG_DIR: storage });
  const opened = () =>
    vscode.window.visibleTextEditors.some((e) =>
      basename(e.document.fileName).startsWith(PROBLEM.slug),
    );
  const link = `${vscode.env.uriScheme}://minip8.interview-plus-plus-vscode/problem/${PROBLEM.slug}`;
  await vscode.commands.executeCommand('vscode.open', vscode.Uri.parse(link));
  // Takes the first language and the first interviewer, whenever each list appears.
  for (let i = 0; i < 60 && !opened(); i++) {
    await sleep(500);
    await vscode.commands.executeCommand('workbench.action.acceptSelectedQuickOpenItem');
  }
  assert(opened(), 'the link opened no solution');
  await vscode.commands.executeCommand('interviewpp.stopEverything');
}
