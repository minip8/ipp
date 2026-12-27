import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadProblem } from '@ipp/content';
import { bundleAgents, notices } from '@ipp/practice/build/agents';
import { copyDrivers } from '@ipp/practice/build/drivers';
import { PANEL_SCRIPT, PANEL_STYLE } from '@ipp/practice/build/panel';
import { withoutSolutions } from '@ipp/practice/problem';
import { build } from 'esbuild';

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
      entryPoints: [PANEL_SCRIPT],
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
  copyFileSync(PANEL_STYLE, join(dist, 'webview.css'));
  const own = [host, panel].flatMap((r) => Object.keys(r.metafile.inputs)).map((f) => resolve(f));
  writeFileSync(join(dist, 'THIRD-PARTY-NOTICES.txt'), notices([...own, ...agents]));
  copyFileSync(join(root, '../../LICENSE'), join(root, 'LICENSE'));
  copyDrivers(join(dist, 'drivers'));
  writeFileSync(join(dist, 'problem.json'), JSON.stringify(withoutSolutions(loadProblem(PROBLEM))));
}

void main();
