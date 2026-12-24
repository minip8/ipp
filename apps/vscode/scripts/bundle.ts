import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import { build } from 'esbuild';
import { withoutSolutions } from '../src/problem';
import { copyDrivers } from './drivers';

const PROBLEM = 'top-k-frequent-words';
const root = join(__dirname, '..');
const dist = join(root, 'dist');

async function main() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist);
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
  copyDrivers(join(dist, 'drivers'));
  writeFileSync(join(dist, 'problem.json'), JSON.stringify(withoutSolutions(loadProblem(PROBLEM))));
}

void main();
