/**
 * What the panel shows of a run. Hidden tests are only numbered: their ids name the edge case, and
 * their contents wait until the user asks for one. No `vscode` here: tests run it.
 */
import { resultsEqual } from '@ipp/content/compare';
import {
  type CustomTest,
  type Json,
  type JudgeTestResult,
  type Language,
  limitsForTests,
  linkifyLocations,
  type ProblemSignature,
  type Run,
  type RunVerdict,
  type TestVerdict,
  tyName,
} from '@ipp/contracts';
import { customText } from './custom';
import type { BundledProblem } from './problem';

const MAX_CHARS = 20_000;
const FIRST_CALLS = 10;
const LAST_CALLS = 30;

/** With the places in the solution that it names, for the panel to link. */
export type Text = string | (string | { text: string; line: number; column: number | null })[];

export interface TestView {
  title: string;
  rows: [label: string, text: Text][];
  /** The same test, to change and run again. */
  copy?: string;
}

export interface RunView {
  ok: boolean;
  submitted: boolean;
  title: string;
  /** Compiler output, or why nothing ran. */
  output: Text[];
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

/** What the website shows below a problem's text. */
export interface AboutView {
  /** Empty when the statement gives the interface itself. */
  signature: string;
  samples: TestView[];
  limits: string;
}

export function aboutView(problem: BundledProblem, language: Language): AboutView {
  const { signature: sig } = problem;
  const params = (from: ProblemSignature['ctorParams']) =>
    from.map((p) => `${p.name}: ${tyName(p.type)}`).join(', ');
  const hidden = problem.tests.filter((t) => t.hidden).length;
  return {
    // With a harness this class is the tests' own, which the user never writes.
    signature: Object.keys(problem.harness).length
      ? ''
      : [
          `class ${sig.className}${sig.kind === 'design' ? `(${params(sig.ctorParams)})` : ''}`,
          ...sig.methods.map(
            (m) =>
              `  ${m.name}(${params(m.params)}) → ${tyName(m.returns)}${m.compare === 'exact' ? '' : ' (any order)'}`,
          ),
        ].join('\n'),
    samples: problem.tests
      .filter((t) => !t.hidden)
      .map((t, i) => {
        const view = testView(`Sample ${i + 1}`, sig, t, null, '');
        return t.explanation ? { ...view, rows: [...view.rows, ['Why', t.explanation]] } : view;
      }),
    limits: [
      `${time(limitsForTests(language, problem.limits).runMs)} for each test`,
      `${problem.limits.memoryMb} MB of memory`,
      `${hidden} hidden ${hidden === 1 ? 'test' : 'tests'} on Submit`,
    ].join(' · '),
  };
}

/** What the runner calls the solution. */
const RUNNER_NAMES = ['solution.cpp', 'solution.py', 'Main.java'];

/** `name`: what the user's file is called. */
function located(text: string, name: string): Text {
  const named = (s: string) => RUNNER_NAMES.reduce((t, n) => t.replaceAll(n, name), s);
  return linkifyLocations(clip(text)).map((p) =>
    'line' in p && RUNNER_NAMES.includes(p.file)
      ? { text: named(p.text), line: p.line, column: p.column }
      : named(p.text),
  );
}

type Result = Pick<JudgeTestResult, 'verdict' | 'actual' | 'stdout' | 'stderr' | 'message'>;

/** `result`: null when the test has not run since the panel was opened. */
export function testView(
  name: string,
  signature: ProblemSignature,
  test: Omit<CustomTest, 'expected'> & { expected: Json[] | null },
  result: Result | null,
  file: string,
): TestView {
  const method = (called: string) => signature.methods.find((m) => m.name === called);
  const wrong =
    result?.verdict === 'fail' && result.actual
      ? test.calls.findIndex(
          (c, i) =>
            !resultsEqual(
              result.actual?.[i] ?? null,
              test.expected?.[i] ?? null,
              method(c.method)?.compare ?? 'exact',
            ),
        )
      : -1;
  const rows: [string, string][] = [];
  const errors: TestView['rows'] = [];
  if (signature.kind === 'function') {
    const params = method(test.calls[0]?.method ?? '')?.params ?? [];
    rows.push([
      'Input',
      (test.calls[0]?.args ?? []).map((a, i) => `${params[i]?.name} = ${json(a)}`).join('\n'),
    ]);
    if (test.expected) rows.push(['Expected', json(test.expected[0])]);
    if (result?.actual) rows.push([test.expected ? 'Got' : 'Returned', json(result.actual[0])]);
  } else {
    const calls = test.calls.map((c) => `${c.method}(${list(c.args)})`);
    const made = wrong < 0 ? calls : calls.slice(0, wrong + 1);
    const start = `${signature.className}(${list(test.ctorArgs)})`;
    rows.push(['Calls', shorten([start, ...made]).join('\n')]);
    if (wrong >= 0) {
      rows.push(['Expected from the last', json(test.expected?.[wrong])]);
      rows.push(['Got', json(result?.actual?.[wrong])]);
    } else {
      const values = test.expected ?? result?.actual;
      const returned = calls.flatMap((c, i) =>
        !values || method(test.calls[i]?.method ?? '')?.returns === 'void'
          ? []
          : [`${c} returns ${json(values[i])}`],
      );
      if (values)
        rows.push([test.expected ? 'Expected' : 'Returned', shorten(returned).join('\n')]);
    }
  }
  if (result) {
    // For a wrong answer it says what the rows above do.
    if (result.message && wrong < 0) errors.push(['Error', located(result.message, file)]);
    if (result.stdout) rows.push(['Printed', result.stdout]);
    if (result.stderr) errors.push(['Error output', located(result.stderr, file)]);
  }
  return {
    title: result ? `${name}: ${TEST_VERDICT[result.verdict]}` : name,
    rows: [...rows.map(([label, text]): [string, Text] => [label, clip(text)]), ...errors],
  };
}

/** Without its input, which stands in the box right above. */
const customView = (view: TestView): TestView => ({
  ...view,
  rows: view.rows.filter(([label]) => label !== 'Input' && label !== 'Calls'),
});

const failed = (t: { verdict: TestVerdict }) => t.verdict !== 'pass' && t.verdict !== 'skipped';

export function runView(
  run: Run,
  problem: Pick<BundledProblem, 'signature' | 'tests'>,
  file: string,
  custom?: CustomTest,
): RunView {
  const ok = run.verdict === 'accepted' || run.verdict === 'ok';
  const submitted = run.mode === 'submit';
  const samples = problem.tests.filter((t) => !t.hidden);
  const hidden = problem.tests.filter((t) => t.hidden);
  const slowest = Math.max(0, ...run.tests.map((t) => t.timeMs));
  const verdict = RUN_TITLE[run.verdict ?? 'internal_error'];
  const title = ok && !submitted && !custom ? 'Samples passed' : verdict;
  return {
    ok,
    submitted,
    title: [
      title,
      ...(run.total > 0 && !custom ? [`: ${run.passed} of ${run.total} passed`] : []),
      ...(ok ? [custom ? ` in ${time(slowest)}` : `, slowest ${time(slowest)}`] : []),
    ].join(''),
    output: [
      ...(run.compile && !run.compile.ok ? [run.compile.output] : []),
      ...(run.message ? [run.message] : []),
    ].map((text) => located(text, file)),
    tests: run.tests.flatMap((t) => {
      if (custom && !t.hidden)
        return [
          customView(
            testView('Your test', problem.signature, { ...custom, expected: null }, t, file),
          ),
        ];
      const at = samples.findIndex((s) => s.id === t.id);
      const test = samples[at];
      if (t.hidden || !test || !failed(t)) return [];
      return [testView(`Sample ${at + 1}`, problem.signature, test, t, file)];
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
  file: string,
): TestView | null {
  const test = problem.tests.filter((t) => t.hidden)[nth - 1];
  if (!test) return null;
  const result = results.find((r) => r.id === test.id) ?? null;
  const copy = customText(problem.signature, test);
  return {
    ...testView(`Hidden test ${nth}`, problem.signature, test, result, file),
    ...(copy.length <= MAX_CHARS ? { copy } : {}),
  };
}
