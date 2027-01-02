/**
 * Runs the reference solutions through the local runner:
 *   check-solutions.ts <python|cpp|java> [every nth problem] [how many at once] [slug ...]
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listProblemSlugs, loadProblem } from '@ipp/content';
import { Language } from '@ipp/contracts';
import { runsHere } from '../src/languages';
import { runTests } from '../src/runner/run-tests';
import { copyDrivers } from './drivers';

async function main() {
  const language = Language.parse(process.argv[2]);
  const nth = Number(process.argv[3] ?? 1);
  const atOnce = Number(process.argv[4] ?? 3);
  const only = process.argv.slice(5);
  const base = mkdtempSync(join(tmpdir(), 'ipp-solutions-'));
  copyDrivers(join(base, 'drivers'));
  const problems = (only.length ? only : listProblemSlugs())
    .map((slug) => loadProblem(slug))
    .filter((p) => p.referenceSolutions[language] !== undefined && runsHere(p.slug))
    .filter((_, i) => i % nth === 0);
  let passed = 0;
  const failed: string[] = [];
  const check = async (problem: (typeof problems)[number]) => {
    const say = (why: string) => failed.push(`${problem.slug}: ${why.slice(0, 1500)}`);
    try {
      const r = await runTests({
        problem,
        language,
        source: problem.referenceSolutions[language] as string,
        tests: problem.tests,
        python: '',
        cpp: '',
        javaHome: '',
        assets: join(base, 'drivers'),
        storage: base,
        overrides: { tempBase: base },
      });
      const bad = r.tests.find((t) => t.verdict !== 'pass');
      if (r.verdict === 'accepted') passed++;
      else say(`${r.verdict} ${r.compile?.output ?? ''} ${r.message ?? ''} ${bad?.message ?? ''}`);
    } catch (err) {
      say(String(err));
    }
  };
  const started = performance.now();
  // The first alone, so that it builds the driver.
  const queue = [...problems];
  const first = queue.shift();
  if (first) await check(first);
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) await check(p);
    }),
  );
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  for (const f of failed) console.log(f);
  const seconds = Math.round((performance.now() - started) / 1000);
  console.log(`${language}: ${passed} of ${problems.length} accepted in ${seconds} s`);
  if (failed.length) process.exitCode = 1;
}
void main();
