import { chmodSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadProblem } from '@ipp/content';
import { bundleAgents, notices } from '@ipp/practice/build/agents';
import { copyDrivers } from '@ipp/practice/build/drivers';
import { PANEL_SCRIPT, PANEL_STYLE } from '@ipp/practice/build/panel';
import { PANEL_BODY } from '@ipp/practice/panel-body';
import { withoutSolutions } from '@ipp/practice/problem';
import { build } from 'esbuild';
import { version } from '../package.json';

const RELEASE = process.argv.includes('--release');
const PROBLEM = 'top-k-frequent-words';
const root = join(__dirname, '..');
const dist = join(root, 'dist');
const page = join(dist, 'window');

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>interview++</title>
<link rel="stylesheet" href="/panel.css">
<link rel="stylesheet" href="/window.css">
</head>
<body data-view="home">
<header id="w-top">
<b>interview++</b>
<button id="w-to-practice" class="quiet" hidden>Back to the interview</button>
<button id="w-to-home" class="quiet">Problems</button>
<button id="w-to-settings" class="quiet">Settings</button>
</header>
<div id="notice" role="status" hidden></div>
<div id="w-home" class="w-view"></div>
<div id="w-setup" class="w-view"></div>
<div id="w-settings" class="w-view"></div>
${PANEL_BODY}
<footer id="save-line"><span>Tests and the interviewer use your saved code.</span><span id="saved-at"></span></footer>
<script src="/shim.js"></script>
<script src="/panel.js"></script>
</body>
</html>
`;

async function main() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(page, { recursive: true });
  const browser = (from: string, to: string) =>
    build({
      entryPoints: [from],
      outfile: join(page, to),
      bundle: true,
      platform: 'browser',
      format: 'iife',
      target: 'chrome128',
      minify: RELEASE,
      metafile: true,
    });
  const [host, shim, panel, agents] = await Promise.all([
    build({
      entryPoints: [join(root, 'src/main.ts')],
      outfile: join(dist, 'main.js'),
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node22',
      banner: { js: '#!/usr/bin/env node' },
      define: { VERSION: JSON.stringify(version) },
      minify: RELEASE,
      metafile: true,
    }),
    browser(join(root, 'src/window/shim.ts'), 'shim.js'),
    browser(PANEL_SCRIPT, 'panel.js'),
    bundleAgents(join(dist, 'agents')),
  ]);
  const own = [host, shim, panel].flatMap((r) => Object.keys(r.metafile.inputs));
  writeFileSync(
    join(dist, 'THIRD-PARTY-NOTICES.txt'),
    notices([...own.map((f) => resolve(f)), ...agents]),
  );
  copyFileSync(join(root, '../../LICENSE'), join(root, 'LICENSE'));
  chmodSync(join(dist, 'main.js'), 0o755);
  copyFileSync(PANEL_STYLE, join(page, 'panel.css'));
  copyFileSync(join(root, 'src/window/window.css'), join(page, 'window.css'));
  writeFileSync(join(page, 'index.html'), PAGE);
  copyDrivers(join(dist, 'drivers'));
  writeFileSync(join(dist, 'problem.json'), JSON.stringify(withoutSolutions(loadProblem(PROBLEM))));
}

void main();
