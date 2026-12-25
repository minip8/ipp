/** Installs the package (`pnpm run package`) in a desktop VS Code and runs test/in-vscode there. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import {
  downloadAndUnzipVSCode,
  resolveCliArgsFromVSCodeExecutablePath,
  runTests,
} from '@vscode/test-electron';
import { build } from 'esbuild';

async function main() {
  const root = join(__dirname, '..');
  // Short: on macOS a socket path inside it may not pass 103 characters.
  const temp = mkdtempSync(join(process.platform === 'win32' ? tmpdir() : '/tmp', 'ipp-'));
  const suite = join(temp, 'suite.js');
  await build({
    entryPoints: [join(root, 'test/in-vscode/suite.ts')],
    outfile: suite,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['vscode'],
    define: {
      PROBLEM: JSON.stringify(loadProblem('top-k-frequent-words')),
      STORAGE: JSON.stringify(
        join(temp, 'data', 'User', 'globalStorage', 'minip8.interview-plus-plus-vscode'),
      ),
    },
  });
  const vscode = await downloadAndUnzipVSCode();
  const folders = ['--user-data-dir', join(temp, 'data'), '--extensions-dir', join(temp, 'ext')];
  const [cli, ...args] = resolveCliArgsFromVSCodeExecutablePath(vscode, {
    reuseMachineInstall: true,
  });
  const installed = spawnSync(
    cli as string,
    [...args, ...folders, '--install-extension', join(root, 'interview-plus-plus.vsix')],
    // On Windows it is a script.
    {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: { ...process.env, DONT_PROMPT_WSL_INSTALL: '1' },
    },
  );
  if (installed.status !== 0) throw new Error('The package could not be installed.');
  // Otherwise VS Code asks whether the extension may open a link, which nobody here can answer.
  const user = join(temp, 'data', 'User');
  mkdirSync(user, { recursive: true });
  writeFileSync(
    join(user, 'settings.json'),
    JSON.stringify({
      'extensions.confirmedUriHandlerExtensionIds': ['minip8.interview-plus-plus-vscode'],
      'interviewpp.solutionsFolder': join(temp, 'solutions'),
      // As if neither were installed: the test practises without an interviewer.
      'interviewpp.claudePath': join(temp, 'none'),
      'interviewpp.codexPath': join(temp, 'none'),
    }),
  );
  // Tests have to belong to an extension under development, so there is an empty one.
  const empty = join(temp, 'empty');
  mkdirSync(empty);
  writeFileSync(
    join(empty, 'package.json'),
    JSON.stringify({ name: 'empty', publisher: 'x', version: '0.0.1', engines: { vscode: '*' } }),
  );
  await runTests({
    vscodeExecutablePath: vscode,
    extensionDevelopmentPath: empty,
    extensionTestsPath: suite,
    launchArgs: folders,
  });
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
