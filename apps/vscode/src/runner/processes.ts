/**
 * Finding and killing everything a run started, on Linux and macOS. On Windows the launcher's job does
 * it: whatever ends the launcher ends the rest.
 *
 * The process group is not enough, because a program can leave it (`setsid`). Every process of a run
 * also inherits RUN_DIR_ENV, which survives that.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

export const RUN_DIR_ENV = 'IPP_RUN_DIR';
const PAGE_BYTES = 4096;

interface Process {
  pid: number;
  bytes: number;
}

const read = (path: string): string | null => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null; // gone, or another user's
  }
};

/** Fields of /proc/<pid>/stat after the name, which may itself contain spaces and brackets. */
function stat(pid: number): string[] | null {
  const raw = read(`/proc/${pid}/stat`);
  return raw ? raw.slice(raw.lastIndexOf(')') + 2).split(' ') : null;
}

function onLinux(wanted: string, group: number | undefined): Process[] {
  const out: Process[] = [];
  for (const name of readdirSync('/proc')) {
    const pid = Number(name);
    if (!Number.isInteger(pid) || pid === process.pid) continue;
    const s = stat(pid);
    if (!s || s[0] === 'Z') continue;
    const ours =
      (group !== undefined && Number(s[2]) === group) ||
      (read(`/proc/${pid}/environ`)?.split('\0').includes(wanted) ?? false);
    if (ours)
      out.push({
        pid,
        bytes: Number(read(`/proc/${pid}/statm`)?.split(' ')[1] ?? 0) * PAGE_BYTES,
      });
  }
  return out;
}

const ps = (...args: string[]): string => {
  try {
    return execFileSync('/bin/ps', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return '';
  }
};

/** `-E` shows the environment, of the user's own processes only. */
function onMac(wanted: string, group: number | undefined): Process[] {
  const out: Process[] = [];
  for (const line of ps('-axEww', '-o', 'pid=,pgid=,rss=,stat=,command=').split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s(.*)$/.exec(line);
    if (!m || Number(m[1]) === process.pid || m[4]?.startsWith('Z')) continue;
    if (Number(m[2]) === group || ` ${m[5]} `.includes(` ${wanted} `))
      out.push({ pid: Number(m[1]), bytes: Number(m[3]) * 1024 });
  }
  return out;
}

export function processesOf(runDir: string, group?: number): Process[] {
  const wanted = `${RUN_DIR_ENV}=${runDir}`;
  if (process.platform === 'linux') return onLinux(wanted, group);
  if (process.platform === 'darwin') return onMac(wanted, group);
  return [];
}

/** Tells a process from a later one that was given the same pid. On Windows only whether it runs. */
export function startMark(pid: number): string | null {
  if (process.platform === 'linux') return stat(pid)?.[19] ?? null;
  if (process.platform === 'darwin') return ps('-o', 'lstart=', '-p', String(pid)).trim() || null;
  try {
    process.kill(pid, 0);
    return 'running';
  } catch {
    return null;
  }
}

/** Repeats, since a process may fork between being listed and being killed. */
export function killRun(runDir: string, group?: number): void {
  for (let round = 0; round < 10; round++) {
    const found = processesOf(runDir, group);
    if (found.length === 0) return;
    for (const { pid } of found) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
  }
}
