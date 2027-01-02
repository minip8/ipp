/** C++ and Java. The first run builds the drivers, which takes a while. */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProblem } from '@ipp/content';
import type { Language } from '@ipp/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { copyDrivers } from '../build/drivers';
import { cppUnit } from '../src/runner/cpp';
import { javaUnit } from '../src/runner/java';
import { RunCancelled, type RunRequest, runTests } from '../src/runner/run-tests';
import { findCpp, findJdk } from '../src/runner/toolchain';

const base = mkdtempSync(join(tmpdir(), 'ipp-compiled-'));
const assets = join(base, 'assets');
beforeAll(() => copyDrivers(assets));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const problem = loadProblem('two-sum');
const run = (language: Language, source: string, more: Partial<RunRequest> = {}) =>
  runTests({
    problem,
    language,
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
const has = (find: Promise<unknown>) =>
  find.then(
    () => true,
    () => false,
  );
const LONG = 120_000;

describe.skipIf(!(await has(findCpp(''))))('C++', () => {
  const solve = (body: string, top = '#include <bits/stdc++.h>\nusing namespace std;') =>
    `${top}\nclass Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        ${body}\n    }\n};\n`;
  const RIGHT =
    'for (int i = 0; i < (int)nums.size(); i++) for (int j = 0; j < i; j++) if (nums[i] + nums[j] == target) return {j, i}; return {};';

  it('runs a file with a main, macros and a harness’s names of its own', {
    timeout: LONG,
  }, async () => {
    const r = await run(
      'cpp',
      `#include <bits/stdc++.h>
using namespace std;
#define make 1 +
#define call(x) x
/* class Solution { int main() } */
const char* s = R"x(int main() { "class Other)x"; int big = 1'000'000;
class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) { cout << "hi"; ${RIGHT} }
};
int main() { Solution s; }
`,
      { tests: problem.tests.slice(0, 3) },
    );
    expect(r).toMatchObject({ verdict: 'accepted', compile: { ok: true } });
    expect(r.tests[0]?.stdout).toBe('hi');
  });

  it('shows compile errors at the user’s own line, and nothing of the driver', {
    timeout: LONG,
  }, async () => {
    const r = await run('cpp', solve('return oops;'));
    expect(r.verdict).toBe('compile_error');
    expect(r.compile?.output).toContain('solution.cpp:6:16: error');
    const wrong = await run('cpp', solve('return {};').replace('twoSum', 'other'));
    expect(wrong.verdict).toBe('compile_error');
    expect(wrong.compile?.output).toContain('could not call your class');
    expect(wrong.compile?.output).not.toMatch(/__ipp_user_main|support\.h/);
    expect((await run('cpp', 'int x;')).verdict).toBe('invalid_submission');
  });

  it('tells crashes, exceptions, endless loops and memory apart', { timeout: LONG }, async () => {
    const one = async (body: string, overrides = {}) =>
      (await run('cpp', solve(body), { overrides })).verdict;
    const deep =
      '\nstruct R { static int f(int n) { volatile char b[64]; b[0] = n; return f(n + 1) + b[0]; } };';
    expect(
      await Promise.all([
        one('int* p = nullptr; return {*(volatile int*)p};'),
        one('throw runtime_error("no");'),
        one('for (volatile int i = 0;; i = i + 1); return {};', { runMs: 300 }),
        one('vector<vector<char>> v; for (;;) v.emplace_back(1 << 20, 1); return {};'),
        run(
          'cpp',
          solve('return {R::f(0)};', `#include <bits/stdc++.h>\nusing namespace std;${deep}`),
        ).then((r) => r.verdict),
      ]),
    ).toEqual(['runtime_error', 'runtime_error', 'time_limit', 'memory_limit', 'runtime_error']);
  });

  it('has room for 16 threads', { timeout: LONG }, async () => {
    const threaded = loadProblem('blocking-queue');
    const r = await run('cpp', threaded.referenceSolutions.cpp as string, {
      problem: threaded,
      tests: threaded.tests,
    });
    expect(r.verdict, JSON.stringify(r)).toBe('accepted');
  });

  it('takes a vector<bool> as a result', { timeout: LONG }, async () => {
    const problem = loadProblem('point-in-triangle');
    const source = problem.referenceSolutions.cpp as string;
    expect((await run('cpp', source, { problem, tests: problem.tests })).verdict).toBe('accepted');
  });

  it('can be stopped while it compiles, and leaves nothing', { timeout: LONG }, async () => {
    const stop = new AbortController();
    const slow = solve(RIGHT);
    await expect(
      run('cpp', slow, {
        signal: stop.signal,
        onStage: (s) => s.startsWith('Compiling') && setTimeout(() => stop.abort(), 200),
      }),
    ).rejects.toThrow(RunCancelled);
    expect(readdirSync(join(base, `interviewpp-${process.getuid?.() ?? 0}`))).toEqual([]);
  });
});

it('C++: macros of the user cannot change the harness', () => {
  const made = cppUnit('#define C 3\n  #  define int long\nclass Solution {};', problem.signature);
  expect(made).toMatchObject({
    unit: expect.stringMatching(/\[harness\]"\n#undef C\n#undef int\n/),
  });
});

describe('Java source', () => {
  const unit = (source: string) => javaUnit(source, 'Solution');

  it('loses the package and top-level `public`, and nothing moves', () => {
    const source = `package a.b;
// public class Solution { "
public class Main { public static void main(String[] a) { String s = "} public class Solution {"; char c = '"'; } }
public final class Solution { public int f() { return 1; } }
`;
    const made = unit(source);
    if ('invalid' in made) throw new Error(made.invalid);
    expect(made.binaryName).toBe('Solution');
    expect(made.unit).toHaveLength(source.length);
    const lines = made.unit.split('\n');
    expect(lines[0]?.trim()).toBe('');
    expect(lines[1]).toBe('// public class Solution { "');
    expect(lines[2]).toMatch(/^ {7}class Main \{ public static void main/);
    expect(lines[3]).toMatch(/^ {7}final class Solution \{ public int f/);
  });

  it('finds a nested class by its binary name, and refuses one that needs an outer object', () => {
    expect(unit('class A { static class B { } static final class Solution { } }')).toMatchObject({
      binaryName: 'A$Solution',
    });
    expect(unit('interface A { class Solution { } }')).toMatchObject({ binaryName: 'A$Solution' });
    expect(unit('class A { static int x; class Solution { } }')).toHaveProperty('invalid');
    expect(unit('class A { void f() { class Solution { } } }')).toHaveProperty('invalid');
    expect(unit('record P(int x) { } class Solution { }')).toMatchObject({
      binaryName: 'Solution',
    });
    expect(unit('class Solutions { Object o = Solution.class; }')).toHaveProperty('invalid');
  });
});

describe.skipIf(!(await has(findJdk(''))))('Java', () => {
  const solve = (body: string) =>
    `import java.util.*;\n\npublic class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        ${body}\n    }\n}\n`;
  const RIGHT =
    'for (int i = 0; i < nums.length; i++) for (int j = 0; j < i; j++) if (nums[i] + nums[j] == target) return new int[]{j, i}; return new int[0];';

  it('runs a public class, and shows errors with the user’s own line', {
    timeout: LONG,
  }, async () => {
    const r = await run('java', solve(`System.out.print("hi"); ${RIGHT}`), {
      tests: problem.tests.slice(0, 3),
    });
    expect(r).toMatchObject({ verdict: 'accepted', compile: { ok: true } });
    expect(r.tests[0]?.stdout).toBe('hi');
    const bad = await run('java', 'public class Solution extends Oops {}');
    expect(bad.verdict).toBe('compile_error');
    expect(bad.compile?.output).toContain('public class Solution extends Oops {}');
  });

  it('tells exceptions, endless loops, memory and exits apart', { timeout: LONG }, async () => {
    const one = async (body: string, runMs = 20_000) => {
      const r = await run('java', solve(body), { overrides: { runMs } });
      return `${r.verdict}: ${r.tests[0]?.message}`;
    };
    expect(await one('return new int[]{nums[-1]};')).toMatch(/^runtime_error.*OutOfBounds/);
    expect(await one('while (nums != null) { } return null;', 300)).toMatch(/^time_limit/);
    expect(
      await one('List<long[]> l = new ArrayList<>(); while (true) l.add(new long[1 << 17]);'),
    ).toMatch(/^memory_limit/);
    expect(await one('System.exit(0); return null;')).toMatch(/^runtime_error.*exit code 0/);
    expect(await one('return twoSum(nums, target);')).toMatch(/^runtime_error.*StackOverflow/);
  });
});
