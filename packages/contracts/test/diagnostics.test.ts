import { describe, expect, it } from 'vitest';
import { linkifyLocations, mentionsTestHarness, parseCompilerOutput } from '../src/diagnostics';

describe('parseCompilerOutput', () => {
  it("keeps the candidate's own lines and leaves test-harness lines out of the editor", () => {
    const out = `solution.cpp: In instantiation of 'T& UniquePtr<T>::operator*() const [with T = int]':
tests.cpp:26:46:   required from here
solution.cpp:17:35: error: invalid conversion from 'int*' to 'int' [-fpermissive]
tests.cpp: In member function 'int UniquePtrTests::releaseKeeps(int)':
tests.cpp:41:22: error: 'class UniquePtr<int>' has no member named 'release'`;
    expect(parseCompilerOutput(out, 'cpp')).toEqual([
      {
        line: 17,
        column: 35,
        severity: 'error',
        message: "invalid conversion from 'int*' to 'int' [-fpermissive]",
      },
    ]);
    expect(mentionsTestHarness(out)).toBe(true);
    expect(mentionsTestHarness('solution.cpp:3:1: error: x\ntests.cpp:2:1: warning: y')).toBe(
      false,
    );
    expect(linkifyLocations('tests.cpp:41:22: error: x; solution.cpp:17:35')).toEqual([
      { text: 'tests.cpp:41:22: error: x; ' },
      { text: 'solution.cpp:17:35', file: 'solution.cpp', line: 17, column: 35 },
    ]);
  });
  it('reads the innermost frame of a Python traceback', () => {
    const tb = `Traceback (most recent call last):
  File "main.py", line 20, in <module>
  File "main.py", line 4
    def f(:
          ^
SyntaxError: invalid syntax`;
    expect(parseCompilerOutput(tb, 'python')).toEqual([
      { line: 4, column: null, severity: 'error', message: 'SyntaxError: invalid syntax' },
    ]);
  });
});

describe('linkifyLocations', () => {
  it('is linear on long program output (no catastrophic backtracking)', () => {
    for (const text of ['a'.repeat(256 * 1024), 'a.'.repeat(128 * 1024), 'File "'.repeat(40_000)]) {
      const t0 = performance.now();
      const parts = linkifyLocations(text);
      expect(performance.now() - t0).toBeLessThan(500);
      expect(parts.map((p) => p.text).join('')).toBe(text);
    }
  });
});
