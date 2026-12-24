/** One temporary folder per run, and the clean-up of what a crash left behind. */
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { killRun, startMark } from './processes';

const OWNER_FILE = 'owner.json';
const NEW_DIR_GRACE_MS = 60_000;

/** The temp folder is shared between users: never follow or reuse a path someone else made. */
function root(base: string): string {
  const uid = process.getuid?.() ?? 0;
  const dir = join(base, `interviewpp-${uid}`);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const st = lstatSync(dir);
  if (!st.isDirectory() || st.uid !== uid) throw new Error(`${dir} belongs to another user`);
  chmodSync(dir, 0o700);
  return dir;
}

export function createRunDir(base = tmpdir()): string {
  const dir = mkdtempSync(join(root(base), 'run-'));
  writeFileSync(
    join(dir, OWNER_FILE),
    JSON.stringify({ pid: process.pid, started: startMark(process.pid) }),
  );
  mkdirSync(join(dir, 'work'));
  return dir;
}

/**
 * Windows holds on to the files of a process for a moment after it ends. What cannot be removed is left
 * for the next start: it must not cost the user the result of the run.
 */
export async function removeRunDir(dir: string): Promise<void> {
  for (let left = 30; left > 0; left--) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      await sleep(100);
    }
  }
}

/** Leaves the runs of other open VS Code windows alone. */
export function sweepRunDirs(base = tmpdir(), now = Date.now()): number {
  const parent = root(base);
  let removed = 0;
  for (const name of readdirSync(parent)) {
    if (!name.startsWith('run-')) continue;
    const dir = join(parent, name);
    try {
      const owner = JSON.parse(readFileSync(join(dir, OWNER_FILE), 'utf8'));
      if (owner.started !== null && startMark(owner.pid) === owner.started) continue;
    } catch {
      // No owner yet: another window may be creating it right now.
      const st = lstatSync(dir, { throwIfNoEntry: false });
      if (!st || now - st.mtimeMs < NEW_DIR_GRACE_MS) continue;
    }
    killRun(dir);
    try {
      rmSync(dir, { recursive: true, force: true });
      removed++;
    } catch {
      // still in use; next time
    }
  }
  return removed;
}
