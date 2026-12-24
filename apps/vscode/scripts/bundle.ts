import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import { build } from 'esbuild';
import { withoutSolutions } from '../src/problem';

const PROBLEM = 'top-k-frequent-words';
const root = join(__dirname, '..');
const dist = join(root, 'dist');

async function main() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(join(dist, 'python'), { recursive: true });
  await Promise.all([
    build({
      entryPoints: [join(root, 'src/extension.ts')],
      outfile: join(dist, 'extension.js'),
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node22',
      external: ['vscode'],
      sourcemap: true,
    }),
    build({
      entryPoints: [join(root, 'src/webview/main.ts')],
      outfile: join(dist, 'webview.js'),
      bundle: true,
      platform: 'browser',
      format: 'iife',
      target: 'chrome128',
    }),
  ]);
  copyFileSync(join(root, 'src/webview/style.css'), join(dist, 'webview.css'));
  copyFileSync(join(root, 'python/launcher.py'), join(dist, 'python/launcher.py'));
  copyFileSync(join(root, '../../infra/sandbox/python/driver.py'), join(dist, 'python/driver.py'));
  writeFileSync(join(dist, 'problem.json'), JSON.stringify(withoutSolutions(loadProblem(PROBLEM))));
}

void main();
