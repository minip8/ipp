import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadProblem } from '@ipp/content';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { copyDrivers } from '../build/drivers';
import { processesOf } from '../src/runner/processes';
import { createRunDir, sweepRunDirs } from '../src/runner/run-dirs';
import { RunCancelled, type RunRequest, runTests } from '../src/runner/run-tests';

const problem = loadProblem('top-k-frequent-words');
const base = mkdtempSync(join(tmpdir(), 'ipp-test-'));
const assets = join(base, 'assets');
const WINDOWS = process.platform === 'win32';
const runsDir = join(base, `interviewpp-${process.getuid?.() ?? 0}`);
const runs = () => readdirSync(runsDir);
const commandLines = () =>
  WINDOWS
    ? execFileSync('powershell', [
        '-NoProfile',
        '-Command',
        'Get-CimInstance Win32_Process | ForEach-Object { $_.CommandLine }',
      ]).toString()
    : execFileSync('ps', ['-axww', '-o', 'args']).toString();

beforeAll(() => {
  copyDrivers(assets);
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

const run = (source: string, more: Partial<RunRequest> = {}) =>
  runTests({
    problem,
    language: 'python',
    source,
    tests: problem.tests,
    python: '',
    cpp: '',
    javaHome: '',
    assets,
    storage: join(base, 'storage'),
    ...more,
    overrides: { tempBase: base, ...more.overrides },
  });
const solve = (body: string, top = '') =>
  `${top}\nclass Solution:\n    def topKFrequent(self, words, k):\n        ${body.replaceAll('\n', '\n        ')}\n`;
const RIGHT =
  'from collections import Counter\nc = Counter(words)\nreturn sorted(c, key=lambda w: (-c[w], w))[:k]';

describe('verdicts', () => {
  it('accepts the reference solution, and one with a harness', async () => {
    expect((await run(problem.referenceSolutions.python as string)).verdict).toBe('accepted');
    const other = loadProblem('local-minimum');
    const r = await run(other.referenceSolutions.python as string, {
      problem: other,
      tests: other.tests,
    });
    expect(r.verdict).toBe('accepted');
  });

  it('has room for 16 threads', async () => {
    const threaded = loadProblem('blocking-queue');
    const r = await run(threaded.referenceSolutions.python as string, {
      problem: threaded,
      tests: threaded.tests,
    });
    expect(r.verdict, JSON.stringify(r)).toBe('accepted');
  });

  it('accepts a file that starts with a byte order mark', async () => {
    const r = await run(`\uFEFF${problem.referenceSolutions.python}`);
    expect(r.verdict).toBe('accepted');
  });

  it('says what the solution returns for a test that has no answer', async () => {
    const calls = [{ method: 'topKFrequent', args: [['b', 'a', 'b'], 1] }];
    const r = await run(solve(RIGHT), {
      tests: [{ id: 'custom', ctorArgs: [], calls, expected: null }],
    });
    expect(r).toMatchObject({ verdict: 'ok', tests: [{ verdict: 'ran', actual: [['b']] }] });
  });

  it('keeps going after a wrong answer', async () => {
    const r = await run(solve('return words[:k]'));
    expect(r.verdict).toBe('wrong_answer');
    expect(r.tests.every((t) => t.verdict !== 'skipped')).toBe(true);
  });

  it('reports syntax errors, load errors and exceptions as different things', async () => {
    expect((await run('class Solution:\n  def')).verdict).toBe('compile_error');
    expect((await run('import nope_not_here')).message).toContain('nope_not_here');
    const r = await run(solve('return words[10**9]', 'x = 1'));
    expect(r.verdict).toBe('runtime_error');
    expect(r.tests[0]?.message).toContain('line 4');
  });

  it('does not run top-level code, like the judge', async () => {
    const top =
      'print("hi"); x = 2\nwhile True:\n    pass\nif __name__ == "__main__":\n    input()';
    expect((await run(solve(RIGHT, top))).verdict).toBe('accepted');
  });

  it('gives printed output back with its test', async () => {
    const r = await run(solve(`print("seen", k)\n${RIGHT}`));
    expect(r.tests[0]?.stdout).toBe('seen 2\n');
  });
});

describe('protecting the machine', () => {
  it('stops an infinite loop and skips the rest', async () => {
    const r = await run(solve('while True: pass'), { overrides: { runMs: 300 } });
    expect(r.verdict).toBe('time_limit');
    expect(r.tests.slice(1).every((t) => t.verdict === 'skipped')).toBe(true);
  });

  it('stops runaway memory, in the program and in its children', async () => {
    const own = await run(solve('x = []\nwhile True: x.append(bytearray(10**6))'), {
      overrides: { runMs: 8000, memoryMb: 128 },
    });
    expect(own.verdict, own.message ?? own.tests[0]?.message ?? '').toBe('memory_limit');
    // A child that is refused memory there is the program's own business.
    if (WINDOWS) return;
    const child =
      'import subprocess, sys\nsubprocess.run([sys.executable, "-c", "import time; x = bytearray(180 * 10**6); time.sleep(30)"])';
    const r = await run(solve(child), { overrides: { runMs: 8000, memoryMb: 128 } });
    expect(r.verdict).toBe('memory_limit');
  });

  it('stops endless output', async () => {
    const r = await run(solve('while True: print("x" * 1000)'), { overrides: { runMs: 8000 } });
    expect(r.verdict).toBe('output_limit');
    expect(r.tests[0]?.stdout.length).toBeLessThanOrEqual(64 * 1024);
  });

  it.skipIf(WINDOWS)('refuses huge files', async () => {
    const r = await run(solve('open("big", "wb").write(b"x" * 10**8)'));
    expect(r.verdict).toBe('runtime_error');
  });

  it.skipIf(WINDOWS)('contains a fork bomb', async () => {
    const r = await run(solve('import os\nwhile True:\n    os.fork()'), {
      overrides: { runMs: 1500 },
    });
    // Whichever guard is first: the process limit, or the memory of all the copies.
    expect(['runtime_error', 'memory_limit']).toContain(r.verdict);
    expect(commandLines()).not.toContain(join(assets, 'python', 'launcher.py'));
  });

  it.skipIf(WINDOWS)('limits how many processes a program has', async () => {
    // Children that ended and were not waited for: they count, but hold no memory. Living ones pass
    // the memory limit too, which then may come first.
    const fork =
      'import os\ntry:\n    for _ in range(200):\n        if os.fork() == 0:\n            os._exit(0)\nexcept BlockingIOError:\n    print("refused")';
    const r = await run(solve(fork), { overrides: { runMs: 8000, memoryMb: 1024 } });
    expect(r.tests[0]?.stdout, `${r.verdict} ${r.message ?? ''}`).toBe('refused\n');
  });

  it('kills children that left the process group', async () => {
    const marker = `sleep-${process.pid}`;
    const spawnIt = `import subprocess, sys\nsubprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)", "${marker}"], ${WINDOWS ? 'creationflags=0x8' : 'start_new_session=True'})`;
    expect((await run(solve(`${spawnIt}\n${RIGHT}`))).verdict).toBe('accepted');
    expect(commandLines()).not.toContain(marker);
  });

  it.runIf(WINDOWS)('limits how many processes a program has, on Windows', async () => {
    const spawn =
      'import subprocess, sys\ntry:\n    for _ in range(200):\n        subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])\nexcept OSError:\n    print("refused")';
    const r = await run(solve(spawn), { overrides: { runMs: 20_000, memoryMb: 1024 } });
    expect(r.tests[0]?.stdout).toBe('refused\n');
  });

  it('does not hand the program the environment', async () => {
    process.env.SECRET_FOR_TEST = 'leak';
    const r = await run(solve(`import os\nprint(dict(os.environ))\n${RIGHT}`));
    expect(r.tests[0]?.stdout).not.toContain('leak');
  });

  it('can be cancelled', async () => {
    const stop = new AbortController();
    setTimeout(() => stop.abort(), 200);
    await expect(
      run(solve('while True: pass'), { signal: stop.signal, overrides: { runMs: 20_000 } }),
    ).rejects.toBeInstanceOf(RunCancelled);
  });

  it('leaves no folder behind after any of the above', () => {
    expect(runs()).toEqual([]);
  });
});

describe('clean-up after a crash', () => {
  it('removes a dead window’s folder and keeps a live one’s', () => {
    const live = createRunDir(base);
    const dead = createRunDir(base);
    writeFileSync(join(dead, 'owner.json'), JSON.stringify({ pid: process.pid, started: '1' }));
    expect(sweepRunDirs(base)).toBe(1);
    expect(existsSync(dead)).toBe(false);
    expect(existsSync(live)).toBe(true);
    rmSync(live, { recursive: true });
  });

  it('the program dies when the extension is killed', async () => {
    const script = join(base, 'host.ts');
    writeFileSync(
      script,
      `import { runTests } from ${JSON.stringify(pathToFileURL(join(__dirname, '../src/runner/run-tests.ts')))};
import { loadProblem } from ${JSON.stringify(pathToFileURL(join(__dirname, '../../content/src/index.ts')))};
const problem = loadProblem('top-k-frequent-words');
setTimeout(() => process.kill(process.pid, 'SIGKILL'), 1500);
void runTests({ problem, language: 'python', cpp: '', javaHome: '', storage: ${JSON.stringify(join(base, 'storage'))}, tests: problem.tests, python: '', assets: ${JSON.stringify(assets)},
  source: ${JSON.stringify(solve('while True: pass'))},
  overrides: { runMs: 60000, tempBase: ${JSON.stringify(base)} } });`,
    );
    try {
      execFileSync(process.execPath, ['--import', 'tsx', script], {
        cwd: join(__dirname, '..'),
        stdio: 'ignore',
      });
    } catch {
      // killed, as intended
    }
    await new Promise((r) => setTimeout(r, 300));
    const [left] = runs();
    expect(left).toBeDefined();
    const dir = join(runsDir, left as string);
    expect(processesOf(dir)).toEqual([]);
    expect(commandLines()).not.toContain(join(assets, 'python', 'driver.py'));
    expect(sweepRunDirs(base)).toBe(1);
  });
});
