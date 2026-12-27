/** Starting a program under limits, for a compiler as much as for the user's code. */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer, type Server, type Socket } from 'node:net';
import { delimiter, dirname, join } from 'node:path';
import type { Duplex } from 'node:stream';
import { killRun, processesOf, RUN_DIR_ENV } from './processes';
import type { PythonCommand } from './toolchain';

const MB = 1024 * 1024;
const WINDOWS = process.platform === 'win32';
/** Listing processes starts `ps` on macOS. */
const MEMORY_POLL_MS = process.platform === 'darwin' ? 250 : 100;
const COMPILE_OUTPUT_CHARS = 64 * 1024;
const COMPILE_MEMORY_MB = 2048;

export class RunCancelled extends Error {
  constructor() {
    super('The run was stopped.');
  }
}

export interface Limits {
  /** Enforced by Windows, and watched elsewhere. */
  memoryBytes: number;
  /** A second guard on Linux. Null for the JVM, which reserves far more than it uses. */
  addressSpaceBytes: number | null;
  stackBytes: number;
  fileBytes: number;
  cpuSeconds: number;
  openFiles: number;
  extraProcesses: number;
}

export interface Machine {
  /** Runs the launcher, except on Windows. */
  python: PythonCommand | null;
  /** launcher.exe, on Windows. */
  launcher: string | null;
  /** Folder with the launcher and the drivers. */
  assets: string;
}

export interface Program {
  child: ChildProcess;
  /** To the driver: descriptor 3, or a named pipe on Windows. */
  send(line: string): void;
  end(): void;
}

/** Descriptor 3 cannot get past the launcher on Windows, so the driver opens a pipe by its name. */
function namedPipe(): { name: string; send: Program['send']; end: () => void } {
  const name = `\\\\.\\pipe\\ipp-${randomBytes(16).toString('hex')}`;
  let socket: Socket | null = null;
  let early = '';
  const server: Server = createServer((s) => {
    socket = s;
    s.on('error', () => {});
    s.write(early);
    server.close();
  });
  server.on('error', () => {});
  server.listen(name);
  return {
    name,
    send: (line) => {
      if (socket) socket.write(line);
      else early += line;
    },
    end: () => {
      socket?.destroy();
      server.close();
    },
  };
}

/** The few things Windows programs cannot do without. */
const WINDOWS_ENV = [
  'SystemRoot',
  'SystemDrive',
  'windir',
  'ComSpec',
  'PATHEXT',
  'NUMBER_OF_PROCESSORS',
];

function environment(cwd: string, runDir: string, path: string[]): Record<string, string> {
  // Not the user's environment: it holds their tokens, and HOME should be the temp folder.
  const env: Record<string, string> = {
    PATH: [...path, process.env.PATH ?? ''].join(delimiter),
    LANG: 'C.UTF-8',
    HOME: cwd,
    TMPDIR: cwd,
    PYTHONDONTWRITEBYTECODE: '1',
    [RUN_DIR_ENV]: runDir,
  };
  if (WINDOWS) {
    for (const name of WINDOWS_ENV) if (process.env[name]) env[name] = process.env[name];
    Object.assign(env, { TEMP: cwd, TMP: cwd, USERPROFILE: cwd });
  }
  return env;
}

/** Runs `argv`, or without it the Python driver on solution.py. */
export function start(
  m: Machine,
  runDir: string,
  cwd: string,
  limits: Limits,
  argv: string[] | null,
  { pipe = false, path = [] }: { pipe?: boolean; path?: string[] } = {},
): Program {
  const script = join(m.assets, 'python', 'launcher.py');
  const driver = join(m.assets, 'python', 'driver.py');
  const env = environment(cwd, runDir, path);
  if (WINDOWS) {
    const tests = namedPipe();
    const python = m.python;
    const program =
      argv ?? (python ? [python.command, ...python.args, '-I', script, driver, 'limited'] : []);
    const child = spawn(
      m.launcher as string,
      [
        String(limits.memoryBytes),
        String(limits.cpuSeconds),
        String(limits.extraProcesses),
        String(process.pid),
        '--',
        // The Java driver takes the name as a property, before the class.
        ...program.map((a) => a.replaceAll(CHANNEL, tests.name)),
      ],
      {
        cwd,
        env: { ...env, IPP_CHANNEL: tests.name },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      },
    );
    return { child, send: tests.send, end: tests.end };
  }
  const python = m.python as PythonCommand;
  const what = JSON.stringify({ ...limits, parentPid: process.pid, pipe });
  const child = spawn(
    python.command,
    [
      ...python.args,
      '-I',
      script,
      ...(argv
        ? ['exec', what, ...argv.map((a) => a.replaceAll(CHANNEL, '/dev/fd/3'))]
        : [driver, what]),
    ],
    { cwd, env, stdio: ['ignore', 'pipe', 'pipe', 'pipe'], detached: true },
  );
  const channel = child.stdio[3] as Duplex | null; // null when it did not start
  channel?.on('error', () => {}); // the program exited; `close` says how
  return { child, send: (line) => channel?.write(line), end: () => channel?.destroy() };
}

/** Stands in an argument for the path the tests can be read from. */
export const CHANNEL = '{channel}';

export function killProgram(runDir: string, p: Program | undefined): void {
  p?.end();
  if (WINDOWS) p?.child.kill();
  else killRun(runDir, p?.child.pid);
}

export function watchMemory(
  runDir: string,
  group: number | undefined,
  limitMb: number,
  onOver: () => void,
): NodeJS.Timeout | undefined {
  if (group === undefined || WINDOWS) return undefined;
  return setInterval(() => {
    const used = processesOf(runDir, group).reduce((sum, p) => sum + p.bytes, 0);
    if (used > limitMb * MB) onOver();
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
  const program = start(
    m,
    runDir,
    cwd,
    {
      memoryBytes: COMPILE_MEMORY_MB * MB,
      addressSpaceBytes: null,
      stackBytes: 64 * MB,
      fileBytes: 1024 * MB, // a precompiled <bits/stdc++.h> is over 100 MB
      cpuSeconds: Math.ceil(timeoutMs / 1000) * 2,
      openFiles: 1024,
      extraProcesses: 128,
    },
    argv,
    // MinGW's compiler finds its own libraries there.
    { path: [dirname(argv[0] as string)] },
  );
  const { child } = program;
  let output = '';
  const keep = (chunk: Buffer) => {
    if (output.length < COMPILE_OUTPUT_CHARS) output += chunk.toString('utf8');
  };
  child.stdout?.on('data', keep);
  child.stderr?.on('data', keep);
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
    if (how instanceof Error) throw new Error(`Could not start the compiler: ${how.message}`);
    const timeMs = performance.now() - started;
    if (typeof how === 'string') return { ok: false, output: how, timeMs };
    return {
      ok: how === 0,
      output: output.slice(0, COMPILE_OUTPUT_CHARS).replaceAll('\r\n', '\n'),
      timeMs,
    };
  } finally {
    clearTimeout(timer);
    clearInterval(watchdog);
    signal?.removeEventListener('abort', onAbort);
    killProgram(runDir, program);
    await Promise.race([ended, new Promise((r) => setTimeout(r, 2000))]);
  }
}

/** Compiles launcher.cs with the C# compiler that every Windows has. */
export function buildLauncher(csc: string, source: string, dir: string): void {
  execFileSync(csc, ['/nologo', '/optimize', '/out:launcher.exe', source], {
    cwd: dir,
    windowsHide: true,
    timeout: 60_000,
  });
}
