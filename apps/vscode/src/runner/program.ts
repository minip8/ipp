/** Starting a program under limits, for a compiler as much as for the user's code. */
import { type ChildProcess, spawn } from 'node:child_process';
import { join } from 'node:path';
import { killRun, processesOf, RUN_DIR_ENV, residentBytes } from './processes';

const MB = 1024 * 1024;
const MEMORY_POLL_MS = 100;
const COMPILE_OUTPUT_CHARS = 64 * 1024;
const COMPILE_MEMORY_MB = 2048;

export class RunCancelled extends Error {
  constructor() {
    super('The run was stopped.');
  }
}

export interface Limits {
  /** Null for the JVM, which reserves far more than it uses. */
  addressSpaceBytes: number | null;
  stackBytes: number;
  fileBytes: number;
  cpuSeconds: number;
  openFiles: number;
  extraProcesses: number;
}

export interface Machine {
  python: string;
  /** Folder with launcher.py and the drivers. */
  assets: string;
}

/** Runs `argv`, or without it the Python driver on solution.py. File descriptor 3 takes the tests. */
export function start(
  m: Machine,
  runDir: string,
  cwd: string,
  limits: Limits,
  argv: string[] | null,
  { env = {}, pipe = false }: { env?: Record<string, string>; pipe?: boolean } = {},
): ChildProcess {
  const launcher = join(m.assets, 'launcher.py');
  const what = JSON.stringify({ ...limits, parentPid: process.pid, pipe });
  return spawn(
    m.python,
    argv
      ? ['-I', launcher, 'exec', what, ...argv]
      : ['-I', launcher, join(m.assets, 'driver.py'), what],
    {
      cwd,
      // Not the user's environment: it holds their tokens, and HOME should be the temp folder.
      env: {
        PATH: process.env.PATH,
        LANG: 'C.UTF-8',
        HOME: cwd,
        TMPDIR: cwd,
        PYTHONDONTWRITEBYTECODE: '1',
        ...env,
        [RUN_DIR_ENV]: runDir,
      },
      stdio: ['ignore', 'pipe', 'pipe', 'pipe'],
      detached: true,
    },
  );
}

export function watchMemory(
  runDir: string,
  group: number | undefined,
  limitMb: number,
  onOver: () => void,
): NodeJS.Timeout | undefined {
  if (group === undefined) return undefined;
  return setInterval(() => {
    if (residentBytes(processesOf(runDir, group)) > limitMb * MB) onOver();
  }, MEMORY_POLL_MS);
}

export interface CompileResult {
  ok: boolean;
  output: string;
  timeMs: number;
}

export async function compile(
  m: Machine,
  runDir: string,
  cwd: string,
  argv: string[],
  { timeoutMs, signal }: { timeoutMs: number; signal?: AbortSignal | undefined },
): Promise<CompileResult> {
  if (signal?.aborted) throw new RunCancelled();
  const started = performance.now();
  const child = start(
    m,
    runDir,
    cwd,
    {
      addressSpaceBytes: null,
      stackBytes: 64 * MB,
      fileBytes: 1024 * MB, // a precompiled <bits/stdc++.h> is over 100 MB
      cpuSeconds: Math.ceil(timeoutMs / 1000) * 2,
      openFiles: 1024,
      extraProcesses: 128,
    },
    argv,
  );
  let output = '';
  const keep = (chunk: Buffer) => {
    if (output.length < COMPILE_OUTPUT_CHARS) output += chunk.toString('utf8');
  };
  child.stdout?.on('data', keep);
  child.stderr?.on('data', keep);
  child.stdio[3]?.on('error', () => {});
  let stop: (why: string | Error) => void = () => {};
  const stopped = new Promise<string | Error>((resolve) => {
    stop = resolve;
  });
  const ended = new Promise<number | Error>((resolve) => {
    child.on('error', resolve);
    child.on('close', (code) => resolve(code ?? 1));
  });
  const timer = setTimeout(
    () => stop(`Compiling took longer than ${timeoutMs / 1000} seconds.`),
    timeoutMs,
  );
  const watchdog = watchMemory(runDir, child.pid, COMPILE_MEMORY_MB, () =>
    stop(`Compiling used more than ${COMPILE_MEMORY_MB} MB.`),
  );
  const onAbort = () => stop(new RunCancelled());
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const how = await Promise.race([ended, stopped]);
    if (how instanceof RunCancelled) throw how;
    if (how instanceof Error) throw new Error(`Could not start ${m.python}: ${how.message}`);
    const timeMs = performance.now() - started;
    if (typeof how === 'string') return { ok: false, output: how, timeMs };
    return { ok: how === 0, output: output.slice(0, COMPILE_OUTPUT_CHARS), timeMs };
  } finally {
    clearTimeout(timer);
    clearInterval(watchdog);
    signal?.removeEventListener('abort', onAbort);
    killRun(runDir, child.pid);
  }
}
