/**
 * What the panel shows of a run. Hidden tests are only numbered: their ids name the edge case, and
 * their contents wait until the user asks for one. No `vscode` here: tests run it.
 */
import { resultsEqual } from '@ipp/content/compare';
import type {
  Json,
  JudgeTestResult,
  ProblemSignature,
  Run,
  RunVerdict,
  TestCase,
  TestVerdict,
} from '@ipp/contracts';
import type { BundledProblem } from './problem';

const MAX_CHARS = 20_000;
const FIRST_CALLS = 10;
const LAST_CALLS = 30;

export interface TestView {
  title: string;
  rows: [label: string, text: string][];
}

export interface RunView {
  ok: boolean;
  submitted: boolean;
  title: string;
  /** Compiler output, or why nothing ran. */
  output: string[];
  /** Samples that did not pass. */
  tests: TestView[];
  hidden: { nth: number; verdict: string }[];
  skipped: number;
}

const RUN_TITLE: Record<RunVerdict, string> = {
  accepted: 'Accepted',
  ok: 'Finished',
  wrong_answer: 'Wrong answer',
  compile_error: 'Compile error',
  runtime_error: 'Runtime error',
  time_limit: 'Time limit exceeded',
  memory_limit: 'Memory limit exceeded',
  output_limit: 'Output limit exceeded',
  invalid_submission: 'Invalid submission',
  internal_error: 'The tests could not run',
};
const TEST_VERDICT: Record<TestVerdict, string> = {
  pass: 'passed',
  ran: 'ran',
  fail: 'wrong answer',
  runtime_error: 'crashed',
  time_limit: 'timed out',
  memory_limit: 'out of memory',
  output_limit: 'too much output',
  skipped: 'not run',
};

const clip = (s: string) =>
  s.length > MAX_CHARS ? `${s.slice(0, MAX_CHARS)}… (${s.length} characters)` : s;
const json = (v: Json | undefined) => JSON.stringify(v ?? null);
const list = (args: Json[]) => args.map(json).join(', ');
const time = (ms: number) =>
  ms < 10
    ? `${ms.toFixed(1)} ms`
    : ms < 1000
      ? `${Math.round(ms)} ms`
      : `${(ms / 1000).toFixed(1)} s`;

/** The end matters most: that is where it went wrong. */
function shorten(lines: string[]): string[] {
  const left = lines.length - FIRST_CALLS - LAST_CALLS;
  if (left <= 1) return lines;
  return [...lines.slice(0, FIRST_CALLS), `… ${left} more calls …`, ...lines.slice(-LAST_CALLS)];
}

type Result = Pick<JudgeTestResult, 'verdict' | 'actual' | 'stdout' | 'stderr' | 'message'>;

/** `result`: null when the test has not run since the panel was opened. */
export function testView(
  name: string,
  signature: ProblemSignature,
  test: TestCase,
  result: Result | null,
): TestView {
  const method = (called: string) => signature.methods.find((m) => m.name === called);
  const wrong =
    result?.verdict === 'fail' && result.actual
      ? test.calls.findIndex(
          (c, i) =>
            !resultsEqual(
              result.actual?.[i] ?? null,
              test.expected[i] ?? null,
              method(c.method)?.compare ?? 'exact',
            ),
        )
      : -1;
  const rows: TestView['rows'] = [];
  if (signature.kind === 'function') {
    const params = method(test.calls[0]?.method ?? '')?.params ?? [];
    rows.push([
      'Input',
      (test.calls[0]?.args ?? []).map((a, i) => `${params[i]?.name} = ${json(a)}`).join('\n'),
    ]);
    rows.push(['Expected', json(test.expected[0])]);
    if (result?.actual) rows.push(['Got', json(result.actual[0])]);
  } else {
    const calls = test.calls.map((c) => `${c.method}(${list(c.args)})`);
    const made = wrong < 0 ? calls : calls.slice(0, wrong + 1);
    const start = `${signature.className}(${list(test.ctorArgs)})`;
    rows.push(['Calls', shorten([start, ...made]).join('\n')]);
    if (wrong >= 0) {
      rows.push(['Expected from the last', json(test.expected[wrong])]);
      rows.push(['Got', json(result?.actual?.[wrong])]);
    } else {
      const returned = calls.flatMap((c, i) =>
        method(test.calls[i]?.method ?? '')?.returns === 'void'
          ? []
          : [`${c} returns ${json(test.expected[i])}`],
      );
      rows.push(['Expected', shorten(returned).join('\n')]);
    }
  }
  if (result) {
    // For a wrong answer it says what the rows above do.
    if (result.message && wrong < 0) rows.push(['Error', result.message]);
    if (result.stdout) rows.push(['Printed', result.stdout]);
    if (result.stderr) rows.push(['Error output', result.stderr]);
  }
  return {
    title: result ? `${name}: ${TEST_VERDICT[result.verdict]}` : name,
    rows: rows.map(([label, text]) => [label, clip(text)]),
  };
}

const failed = (t: { verdict: TestVerdict }) => t.verdict !== 'pass' && t.verdict !== 'skipped';

export function runView(run: Run, problem: Pick<BundledProblem, 'signature' | 'tests'>): RunView {
  const ok = run.verdict === 'accepted';
  const submitted = run.mode === 'submit';
  const samples = problem.tests.filter((t) => !t.hidden);
  const hidden = problem.tests.filter((t) => t.hidden);
  const slowest = Math.max(0, ...run.tests.map((t) => t.timeMs));
  const title = ok && !submitted ? 'Samples passed' : RUN_TITLE[run.verdict ?? 'internal_error'];
  return {
    ok,
    submitted,
    title: [
      title,
      ...(run.total > 0 ? [`: ${run.passed} of ${run.total} passed`] : []),
      ...(ok ? [`, slowest ${time(slowest)}`] : []),
    ].join(''),
    output: [
      ...(run.compile && !run.compile.ok ? [run.compile.output] : []),
      ...(run.message ? [run.message] : []),
    ],
    tests: run.tests.flatMap((t) => {
      const at = samples.findIndex((s) => s.id === t.id);
      const test = samples[at];
      if (t.hidden || !test || !failed(t)) return [];
      return [testView(`Sample ${at + 1}`, problem.signature, test, t)];
    }),
    hidden: run.tests.flatMap((t) =>
      t.hidden && failed(t)
        ? [{ nth: hidden.findIndex((h) => h.id === t.id) + 1, verdict: TEST_VERDICT[t.verdict] }]
        : [],
    ),
    skipped: run.tests.filter((t) => t.verdict === 'skipped').length,
  };
}

/** A hidden test the user asked to see, by its number. */
export function hiddenTest(
  nth: number,
  problem: Pick<BundledProblem, 'signature' | 'tests'>,
  results: JudgeTestResult[],
): TestView | null {
  const test = problem.tests.filter((t) => t.hidden)[nth - 1];
  if (!test) return null;
  const result = results.find((r) => r.id === test.id) ?? null;
  return testView(`Hidden test ${nth}`, problem.signature, test, result);
}
