/**
 * Runs a problem's tests on this machine and reports them in the judge's own shape, so the rest of
 * interview++ cannot tell the two apart. Verdict rules follow apps/judge/src/runner.rs, except that
 * a run stops at its first crash, timeout or memory failure instead of starting a new process.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { freemem, totalmem } from 'node:os';
import { join } from 'node:path';
import { resultsEqual } from '@ipp/content/compare';
import {
  composeJudgedSource,
  type JudgeResult,
  type JudgeTest,
  type JudgeTestResult,
  type Language,
  limitsForTests,
  type ProblemContent,
  type RunVerdict,
  type TestVerdict,
} from '@ipp/contracts';
import { cppCompile, cppDiagnostics, cppDriver, cppUnit, EXECUTABLE } from './cpp';
import { FrameParser } from './frames';
import { javaCompile, javaDiagnostics, javaDriver, javaRun, javaUnit } from './java';
import {
  buildLauncher,
  type CompileResult,
  compile,
  killProgram,
  type Limits,
  type Machine,
  type Program,
  RunCancelled,
  start,
  watchMemory,
} from './program';
import { createRunDir, removeRunDir } from './run-dirs';
import { built, findCpp, findCsc, findJdk, findPython } from './toolchain';

export { RunCancelled };

const MB = 1024 * 1024;
const MAX_MEMORY_MB = 1024;
const MIN_MEMORY_MB = 128;
const MAX_OUTPUT_BYTES = MB;
const MAX_FRAME_BYTES = 8 * MB;
const MAX_FILE_BYTES = 16 * MB;
/** Shared with whatever else the user starts meanwhile: the system counts per user, not per program. */
const EXTRA_PROCESSES = 128;
/** A virus scanner looks at every new program first, which can take many seconds. */
const SLOWER = process.platform === 'win32' ? 3 : 1;
const START_MS = 10_000 * SLOWER;
const DRIVER_BUILD_MS = 120_000 * SLOWER;
/** What a JVM needs besides the heap; limits.ts allows for the same. */
const JVM_MB = 256;
const JVM_STACK_MB = 64;
/** Unwinding a full stack takes the JVM several times its size. The heap has its own limit. */
const JVM_UNWIND_MB = 256;

export interface RunRequest {
  problem: Pick<ProblemContent, 'signature' | 'limits' | 'harness' | 'tags'>;
  language: Language;
  source: string;
  /** `expected`: null for a test of the user's own, which can only be run. */
  tests: JudgeTest[];
  /** The user's tools, or empty to look for them. */
  python: string;
  cpp: string;
  javaHome: string;
  /** Folder with launcher.py and the drivers. */
  assets: string;
  /** Where the drivers built for the user's compilers are kept. */
  storage: string;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  onStage?: (what: string) => void;
  /** For tests of the runner itself. */
  overrides?: { runMs?: number; totalMs?: number; memoryMb?: number; tempBase?: string };
}

type Stop = { verdict: TestVerdict; message: string };
type Event =
  | { type: 'frame'; frame: Record<string, unknown> }
  | { type: 'stop'; stop: Stop }
  | { type: 'exit'; code: number | null; signal: string | null }
  | { type: 'error'; error: Error }
  | { type: 'cancel' };

/** A Python program that swallows the whole machine is worse than a wrong verdict. */
function memoryLimitMb(wanted: number, language: Language): number {
  // macOS counts as free only what nothing has ever used.
  const free = Math.floor((process.platform === 'darwin' ? totalmem() / 2 : freemem()) / MB / 2);
  const least = MIN_MEMORY_MB + (language === 'java' ? JVM_MB : 0);
  return Math.max(least, Math.min(wanted, MAX_MEMORY_MB, free));
}

const RUN_VERDICT: Record<TestVerdict, RunVerdict | null> = {
  pass: null,
  ran: null,
  fail: 'wrong_answer',
  runtime_error: 'runtime_error',
  time_limit: 'time_limit',
  memory_limit: 'memory_limit',
  output_limit: 'output_limit',
  skipped: 'time_limit',
};

type Ready = {
  argv: string[] | null;
  className: string;
  limits: Limits;
  pipe?: boolean;
  compiled: CompileResult | null;
};
type NotReady = { verdict: 'compile_error' | 'invalid_submission'; output: string; ms: number };

async function machine(req: RunRequest): Promise<Machine> {
  const { assets } = req;
  if (process.platform !== 'win32')
    return { python: findPython(req.python), launcher: null, assets };
  const source = join(assets, 'windows', 'launcher.cs');
  const csc = findCsc();
  const dir = await built(req.storage, 'launcher', csc, [source], [], async (to) =>
    buildLauncher(csc.path, source, to),
  );
  return {
    python: req.language === 'python' ? findPython(req.python) : null,
    launcher: join(dir, 'launcher.exe'),
    assets,
  };
}

/** Writes the files, compiles them, and says how to run the result. */
async function prepare(
  req: RunRequest,
  m: Machine,
  dir: string,
  work: string,
  memoryMb: number,
  cpuSeconds: number,
  compileMs: number,
): Promise<Ready | NotReady> {
  const { language, signal, problem } = req;
  const { className } = problem.signature;
  // Some editors start a file with a byte order mark, which Python refuses mid-stream.
  const own = req.source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const source = composeJudgedSource(language, own, problem.harness[language]);
  const limits: Limits = {
    memoryBytes: (memoryMb + 192) * MB,
    // Programs map more than they use; the watchdog holds the real limit.
    addressSpaceBytes: (memoryMb + 192) * MB,
    stackBytes: 64 * MB,
    fileBytes: MAX_FILE_BYTES,
    cpuSeconds,
    openFiles: 128,
    extraProcesses: EXTRA_PROCESSES,
  };
  if (language === 'python') {
    writeFileSync(join(work, 'solution.py'), source);
    return { argv: null, className, limits, compiled: null };
  }

  const make = async (argv: string[], cwd: string) => {
    req.onStage?.('Preparing your compiler. This happens once and can take a while…');
    const r = await compile(m, dir, cwd, argv, { timeoutMs: DRIVER_BUILD_MS, signal });
    if (!r.ok) {
      const why = r.output.split('\n').find((l) => /error|longer|more than/i.test(l)) ?? r.output;
      throw new Error(`Your compiler could not build the test driver: ${why.slice(0, 500)}`);
    }
  };
  const invalid = (output: string): NotReady => ({ verdict: 'invalid_submission', output, ms: 0 });
  const build = async (argv: string[]) => {
    req.onStage?.('Compiling…');
    return compile(m, dir, work, argv, { timeoutMs: compileMs, signal });
  };
  const failed = (output: string, ms: number): NotReady => ({
    verdict: 'compile_error',
    output,
    ms,
  });

  if (language === 'cpp') {
    const tool = await findCpp(req.cpp);
    const made = cppUnit(source, problem.signature);
    if ('invalid' in made) return invalid(made.invalid);
    const driver = await cppDriver(req.storage, req.assets, tool, make);
    writeFileSync(join(work, 'main.cpp'), made.unit);
    // Deep recursion is fine, but endless recursion must reach this before the memory limit.
    const stackBytes = Math.floor(memoryMb * 0.75) * MB;
    const compiled = await build(cppCompile(tool, driver, 'main.cpp', stackBytes));
    if (!compiled.ok) return failed(cppDiagnostics(compiled.output), compiled.timeMs);
    return {
      argv: [join(work, EXECUTABLE)],
      className,
      limits: { ...limits, stackBytes },
      compiled,
    };
  }

  const jdk = await findJdk(req.javaHome);
  const made = javaUnit(source, className);
  if ('invalid' in made) return invalid(made.invalid);
  const driver = await javaDriver(req.storage, req.assets, jdk, make);
  writeFileSync(join(work, 'Main.java'), made.unit);
  mkdirSync(join(work, 'classes'));
  const compiled = await build(javaCompile(jdk));
  if (!compiled.ok) return failed(javaDiagnostics(compiled.output, source), compiled.timeMs);
  const heapMb = memoryMb - JVM_MB;
  return {
    argv: javaRun(jdk, driver, heapMb, JVM_STACK_MB),
    className: made.binaryName,
    limits: {
      ...limits,
      memoryBytes: (memoryMb + JVM_UNWIND_MB) * MB,
      addressSpaceBytes: null,
      openFiles: 512,
      extraProcesses: 128,
    },
    pipe: true,
    compiled,
  };
}

const CRASH = 'invalid memory access or stack overflow';
/** Signals, and what Windows ends a process with instead. */
const ENDINGS: Record<string, string> = {
  SIGSEGV: CRASH,
  SIGBUS: CRASH,
  SIGTRAP: 'aborted: a failed check',
  SIGABRT: 'aborted: a failed assertion, or an exception nothing caught',
  SIGFPE: 'division by zero',
  3221225477: CRASH,
  3221225725: 'stack overflow',
  3221225620: 'division by zero',
  3221226505: 'aborted: a failed assertion, or an exception nothing caught',
};
/** Also ends of a process: of launcher.cs, and of Windows when the job's time is up. */
const OUT_OF_MEMORY = 0x49500001;
const OUT_OF_TIME = 1816;

function ending(e: { code: number | null; signal: string | null }): Stop {
  if (e.code === OUT_OF_MEMORY) return { verdict: 'memory_limit', message: 'ran out of memory' };
  if (e.signal === 'SIGXCPU' || (process.platform === 'win32' && e.code === OUT_OF_TIME))
    return { verdict: 'time_limit', message: 'used too much processor time' };
  const why = ENDINGS[e.signal ?? String(e.code)] ?? e.signal ?? `exit code ${e.code}`;
  return { verdict: 'runtime_error', message: `the program ended early (${why})` };
}

export async function runTests(req: RunRequest): Promise<JudgeResult> {
  if (req.signal?.aborted) throw new RunCancelled();

  const base = limitsForTests(req.language, req.problem.limits);
  // The limits are set on Linux. Elsewhere waking a thread takes much longer.
  const slack = process.platform !== 'linux' && req.problem.tags.includes('threads') ? 4 : 1;
  const runMs = req.overrides?.runMs ?? base.runMs * slack;
  const totalMs = req.overrides?.totalMs ?? base.totalMs;
  const memoryMb = memoryLimitMb(req.overrides?.memoryMb ?? base.memoryMb, req.language);
  let started = performance.now();
  let compiled: CompileResult | null = null;
  const nonce = randomBytes(16).toString('hex');
  const dir = createRunDir(req.overrides?.tempBase);
  const work = join(dir, 'work');

  let program: Program | undefined;
  let closed: Promise<unknown> | undefined;
  let watchdog: NodeJS.Timeout | undefined;
  const onAbort = () => emit({ type: 'cancel' });
  const queue: Event[] = [];
  let wake: (() => void) | null = null;
  const emit = (e: Event) => {
    queue.push(e);
    wake?.();
  };
  let stdout = '';
  let stderr = '';
  let outputBytes = 0;

  const next = async (ms: number, late: Stop): Promise<Event> => {
    const until = performance.now() + ms;
    while (queue.length === 0) {
      const left = until - performance.now();
      if (left <= 0) return { type: 'stop', stop: late };
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, left);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      wake = null;
    }
    return queue.shift() as Event;
  };

  const finish = (
    verdict: RunVerdict,
    tests: JudgeTestResult[],
    extra: { compile?: string; compileMs?: number; message?: string } = {},
  ): JudgeResult => ({
    v: 1,
    runId: randomUUID(),
    verdict,
    compile:
      extra.compile === undefined
        ? compiled
        : { ok: false, output: extra.compile, timeMs: extra.compileMs ?? 0 },
    file: null,
    tests,
    message: extra.message ?? null,
    timing: { queueMs: 0, totalMs: performance.now() - started },
    sandbox: { runtime: 'local', image: req.python },
  });

  try {
    const m = await machine(req);
    const ready = await prepare(
      req,
      m,
      dir,
      work,
      memoryMb,
      Math.ceil(totalMs / 1000) + 5,
      base.compileMs * SLOWER,
    );
    if ('verdict' in ready)
      return ready.verdict === 'compile_error'
        ? finish('compile_error', [], { compile: ready.output, compileMs: ready.ms })
        : finish('invalid_submission', [], { message: ready.output });
    compiled = ready.compiled;
    if (req.signal?.aborted) throw new RunCancelled();
    // Compiling has its own limit.
    started = performance.now();
    program = start(m, dir, work, ready.limits, ready.argv, { pipe: ready.pipe ?? false });
    const { child, send } = program;
    closed = new Promise((resolve) => {
      child.on('close', resolve);
      child.on('error', resolve);
    });
    const group = child.pid;
    child.on('error', (error) => emit({ type: 'error', error }));
    child.on('close', (code, signal) => emit({ type: 'exit', code, signal }));

    const count = (n: number) => {
      outputBytes += n;
      if (outputBytes > MAX_OUTPUT_BYTES)
        emit({
          type: 'stop',
          stop: { verdict: 'output_limit', message: 'printed more than 1 MB' },
        });
    };
    const keep = (had: string, chunk: Buffer) =>
      had.length >= base.outputBytes
        ? had
        : (had + chunk.toString('utf8')).slice(0, base.outputBytes);
    const parser = new FrameParser(nonce, MAX_FRAME_BYTES);
    child.stdout?.on('data', (chunk: Buffer) => {
      for (const piece of parser.push(chunk)) {
        if ('text' in piece) {
          stdout = keep(stdout, piece.text);
          count(piece.text.length);
        } else if ('frame' in piece)
          emit({ type: 'frame', frame: piece.frame as Record<string, unknown> });
        else emit({ type: 'stop', stop: { verdict: 'output_limit', message: piece.broken } });
      }
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = keep(stderr, chunk);
      count(chunk.length);
    });

    watchdog = watchMemory(
      dir,
      group,
      memoryMb + (req.language === 'java' ? JVM_UNWIND_MB : 0),
      () =>
        emit({
          type: 'stop',
          stop: { verdict: 'memory_limit', message: `used more than ${memoryMb} MB` },
        }),
    );
    req.signal?.addEventListener('abort', onAbort, { once: true });

    const { signature } = req.problem;
    send(
      `${JSON.stringify({
        nonce,
        className: ready.className,
        ctorTypes: signature.ctorParams.map((p) => p.type),
        methodTypes: Object.fromEntries(
          signature.methods.map((m) => [m.name, m.params.map((p) => p.type)]),
        ),
      })}\n`,
    );

    const first = await next(START_MS, {
      verdict: 'time_limit',
      message: 'your file did not finish loading',
    });
    if (first.type === 'cancel') throw new RunCancelled();
    if (first.type === 'error')
      throw new Error(`Could not start the tests: ${first.error.message}`);
    if (first.type === 'frame' && first.frame.t === 'compile_error')
      return finish('compile_error', [], { compile: String(first.frame.error) });
    if (first.type === 'frame' && first.frame.t === 'init_error')
      return finish('runtime_error', [], { message: String(first.frame.error) });
    if (first.type === 'stop')
      return finish(RUN_VERDICT[first.stop.verdict] ?? 'runtime_error', [], {
        message: first.stop.message,
      });
    if (first.type !== 'frame' || first.frame.t !== 'ready')
      return finish('runtime_error', [], {
        message: `The program stopped before the tests began.\n${stderr}`.trim(),
      });

    const compareOf = new Map(signature.methods.map((m) => [m.name, m.compare]));
    const results: JudgeTestResult[] = [];
    let halted = false;
    for (const [i, test] of req.tests.entries()) {
      const left = totalMs - (performance.now() - started);
      if (halted || left <= 0) {
        halted = true;
        results.push(result(test, 'skipped', 0, null, '', '', null));
        continue;
      }
      stdout = '';
      stderr = '';
      send(`${JSON.stringify({ ctorArgs: test.ctorArgs, calls: test.calls })}\n`);
      // The driver times the calls themselves; the margin is for sending and printing.
      const slow: Stop = { verdict: 'time_limit', message: `time limit exceeded (${runMs} ms)` };
      const e = await next(Math.min(runMs + Math.max(runMs / 2, 500), left), slow);
      if (e.type === 'cancel') throw new RunCancelled();

      let verdict: TestVerdict = 'pass';
      let message: string | null = null;
      let actual: JudgeTestResult['actual'] = null;
      let ms = 0;
      if (e.type === 'frame' && e.frame.t === 'result') {
        ms = Number(e.frame.ms ?? 0);
        if (!e.frame.ok) {
          verdict = e.frame.kind === 'memory' ? 'memory_limit' : 'runtime_error';
          message = String(e.frame.error ?? '');
        } else {
          const values = e.frame.values as NonNullable<JudgeTestResult['actual']>;
          const { expected } = test;
          actual = values;
          if (!expected) verdict = 'ran';
          const wrong = test.calls.findIndex(
            (c, k) =>
              expected !== null &&
              !resultsEqual(
                values[k] ?? null,
                expected[k] ?? null,
                compareOf.get(c.method) ?? 'exact',
              ),
          );
          if (wrong >= 0) {
            verdict = 'fail';
            message = `call ${wrong + 1} (${test.calls[wrong]?.method}): expected ${short(expected?.[wrong])}, got ${short(values[wrong])}`;
          }
        }
        if (ms > runMs) [verdict, message] = [slow.verdict, slow.message];
      } else if (e.type === 'stop') {
        verdict = e.stop.verdict;
        message = e.stop.message;
        ms = verdict === 'time_limit' ? runMs : 0;
        halted = true;
      } else {
        const how: Stop =
          e.type === 'exit'
            ? ending(e)
            : { verdict: 'runtime_error', message: 'the program broke the test driver' };
        verdict = how.verdict;
        message = how.message;
        halted = true;
      }
      if (verdict === 'memory_limit' || verdict === 'time_limit') halted = true;
      results.push(result(test, verdict, ms, actual, stdout, stderr, message));
      req.onProgress?.(i + 1, req.tests.length);
    }
    const worst = results.map((r) => RUN_VERDICT[r.verdict]).find((v) => v !== null);
    return finish(
      worst ?? (results.every((r) => r.verdict === 'ran') ? 'ok' : 'accepted'),
      results,
    );
  } finally {
    clearInterval(watchdog);
    req.signal?.removeEventListener('abort', onAbort);
    killProgram(dir, program);
    // Windows does not delete the files of a running program.
    await Promise.race([closed, new Promise((r) => setTimeout(r, 2000))]);
    await removeRunDir(dir);
  }
}

function result(
  test: JudgeTest,
  verdict: TestVerdict,
  timeMs: number,
  actual: JudgeTestResult['actual'],
  stdout: string,
  stderr: string,
  message: string | null,
): JudgeTestResult {
  const text = (s: string) => s.replaceAll('\r\n', '\n');
  return {
    id: test.id,
    verdict,
    timeMs,
    actual,
    stdout: text(stdout),
    stderr: text(stderr),
    message,
  };
}

function short(v: unknown): string {
  const s = JSON.stringify(v ?? null);
  return s.length > 200 ? `${s.slice(0, 200)}…` : s;
}
