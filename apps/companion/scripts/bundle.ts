import { chmodSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import { build } from 'esbuild';
import { bundleAgents } from '../../vscode/scripts/agents';
import { copyDrivers } from '../../vscode/scripts/drivers';
import { PANEL_BODY } from '../../vscode/src/panel-body';
import { withoutSolutions } from '../../vscode/src/problem';

const PROBLEM = 'top-k-frequent-words';
const root = join(__dirname, '..');
const panel = join(root, '../vscode/src/webview');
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
<body>
${PANEL_BODY}
<footer id="save-line"><span>Tests and the interviewer use your saved code.</span><span id="saved-at"></span></footer>
<div id="notice" role="status" hidden></div>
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
    });
  await Promise.all([
    build({
      entryPoints: [join(root, 'src/main.ts')],
      outfile: join(dist, 'main.js'),
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node22',
      banner: { js: '#!/usr/bin/env node' },
    }),
    browser(join(root, 'src/window/shim.ts'), 'shim.js'),
    browser(join(panel, 'main.ts'), 'panel.js'),
    bundleAgents(join(dist, 'agents')),
  ]);
  chmodSync(join(dist, 'main.js'), 0o755);
  copyFileSync(join(panel, 'style.css'), join(page, 'panel.css'));
  copyFileSync(join(root, 'src/window/window.css'), join(page, 'window.css'));
  writeFileSync(join(page, 'index.html'), PAGE);
  copyDrivers(join(dist, 'drivers'));
  writeFileSync(join(dist, 'problem.json'), JSON.stringify(withoutSolutions(loadProblem(PROBLEM))));
}

void main();
