/**
 * Finding and killing everything a run started. Linux only for now: it reads /proc.
 *
 * The process group is not enough, because a program can leave it (`setsid`). Every process of a run
 * also inherits RUN_DIR_ENV, which survives that.
 */
import { readdirSync, readFileSync } from 'node:fs';

export const RUN_DIR_ENV = 'IPP_RUN_DIR';
const PAGE_BYTES = 4096;

const read = (path: string): string | null => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null; // gone, or another user's
  }
};

const allPids = (): number[] =>
  readdirSync('/proc')
    .filter((d) => /^\d+$/.test(d))
    .map(Number);

/** Fields of /proc/<pid>/stat after the name, which may itself contain spaces and brackets. */
function stat(pid: number): string[] | null {
  const raw = read(`/proc/${pid}/stat`);
  return raw ? raw.slice(raw.lastIndexOf(')') + 2).split(' ') : null;
}

/** Tells a process from a later one that was given the same pid. */
export const startTicks = (pid: number): string | null => stat(pid)?.[19] ?? null;

export function processesOf(runDir: string, group?: number): number[] {
  const wanted = `${RUN_DIR_ENV}=${runDir}`;
  return allPids().filter((pid) => {
    if (pid === process.pid) return false;
    const s = stat(pid);
    if (!s || s[0] === 'Z') return false;
    if (group !== undefined && Number(s[2]) === group) return true;
    return read(`/proc/${pid}/environ`)?.split('\0').includes(wanted) ?? false;
  });
}

export function residentBytes(pids: number[]): number {
  let pages = 0;
  for (const pid of pids) pages += Number(read(`/proc/${pid}/statm`)?.split(' ')[1] ?? 0);
  return pages * PAGE_BYTES;
}

/** Repeats, since a process may fork between being listed and being killed. */
export function killRun(runDir: string, group?: number): void {
  for (let round = 0; round < 10; round++) {
    const pids = processesOf(runDir, group);
    if (pids.length === 0) return;
    for (const pid of pids) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
  }
}
