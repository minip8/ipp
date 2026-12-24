import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import { runTests } from '@vscode/test-electron';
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
    define: { PROBLEM: JSON.stringify(loadProblem('top-k-frequent-words')) },
  });
  await runTests({
    extensionDevelopmentPath: root,
    extensionTestsPath: suite,
    launchArgs: ['--disable-extensions', '--user-data-dir', join(temp, 'data')],
  });
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
