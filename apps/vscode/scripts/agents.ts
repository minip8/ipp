import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';

const root = join(__dirname, '..');
const ADAPTERS = { claude: 'claude-agent-acp', codex: 'codex-acp' };

/** Each adapter in one file, so that the extension needs no node_modules. Returns what went in. */
export async function bundleAgents(to: string): Promise<string[]> {
  const inputs: string[] = [];
  for (const [agent, pkg] of Object.entries(ADAPTERS)) {
    const result = await build({
      entryPoints: [join(root, 'node_modules/@agentclientprotocol', pkg, 'dist/index.js')],
      outfile: join(to, `${agent}.mjs`),
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      minify: true,
      metafile: true,
      absWorkingDir: root,
      // Some of what is bundled is CommonJS and calls it.
      banner: {
        js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
      },
    });
    inputs.push(...Object.keys(result.metafile.inputs).map((f) => join(root, f)));
  }
  return inputs;
}

/** The licence of every package that has a file among `inputs`. */
export function notices(inputs: string[]): string {
  const packages = new Map<string, string>();
  for (const input of inputs) {
    if (!input.includes('node_modules') || !existsSync(input)) continue;
    let dir = dirname(realpathSync(input));
    // Up to the folder with the name: packages have further package.json files inside.
    while (dir !== dirname(dir)) {
      const file = join(dir, 'package.json');
      const pkg = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
      if (pkg?.name && pkg.version) {
        const text = readdirSync(dir)
          .filter((f) => /^(licen[cs]e|notice|copying)/i.test(f))
          .map((f) => readFileSync(join(dir, f), 'utf8').trim())
          .join('\n\n');
        packages.set(`${pkg.name} ${pkg.version} (${pkg.license ?? 'see below'})`, text);
        break;
      }
      dir = dirname(dir);
    }
  }
  return [...packages]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, text]) => `${name}\n\n${text || 'No licence file in the package.'}\n`)
    .join(`\n${'-'.repeat(80)}\n\n`);
}
