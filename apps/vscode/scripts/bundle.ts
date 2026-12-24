import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadProblem } from '@ipp/content';
import { build } from 'esbuild';
import { withoutSolutions } from '../src/problem';
import { bundleAgents, notices } from './agents';
import { copyDrivers } from './drivers';

const RELEASE = process.argv.includes('--release');
const PROBLEM = 'top-k-frequent-words';
const root = join(__dirname, '..');
const dist = join(root, 'dist');

async function main() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist);
  const [host, panel, agents] = await Promise.all([
    build({
      entryPoints: [join(root, 'src/extension.ts')],
      outfile: join(dist, 'extension.js'),
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node22',
      external: ['vscode'],
      minify: RELEASE,
      sourcemap: !RELEASE,
      metafile: true,
    }),
    build({
      entryPoints: [join(root, 'src/webview/main.ts')],
      outfile: join(dist, 'webview.js'),
      bundle: true,
      platform: 'browser',
      format: 'iife',
      target: 'chrome128',
      minify: RELEASE,
      metafile: true,
    }),
    bundleAgents(join(dist, 'agents')),
  ]);
  copyFileSync(join(root, 'src/webview/style.css'), join(dist, 'webview.css'));
  const own = [host, panel].flatMap((r) => Object.keys(r.metafile.inputs)).map((f) => resolve(f));
  writeFileSync(join(dist, 'THIRD-PARTY-NOTICES.txt'), notices([...own, ...agents]));
  copyFileSync(join(root, '../../LICENSE'), join(root, 'LICENSE'));
  copyDrivers(join(dist, 'drivers'));
  writeFileSync(join(dist, 'problem.json'), JSON.stringify(withoutSolutions(loadProblem(PROBLEM))));
}

void main();
