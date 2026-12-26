import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Suggestions } from '../src/suggestions';

let dir: string;
/** The user's settings, which every window shares. */
let value: boolean | undefined;
const setting = {
  read: () => value,
  write: async (v: boolean | undefined) => {
    value = v;
  },
};
const open = (pid?: number) => new Suggestions(join(dir, 'suggestions.json'), setting, pid);
/** Of a process that is no more. */
const DEAD = spawnSync(process.execPath, ['-e', '']).pid;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ipp-suggestions-'));
  value = undefined;
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it.each([undefined, true])('gives back what the user had: %s', async (had) => {
  value = had;
  await open().off();
  expect(value).toBe(false);
  await open().restore();
  expect(value).toBe(had);
  expect(existsSync(join(dir, 'suggestions.json'))).toBe(false);
});

it('waits for the last window that practises', async () => {
  const [one, two] = [open(process.pid), open(process.ppid)];
  await one.off();
  await two.off();
  await one.restore();
  expect(value).toBe(false);
  await two.restore();
  expect(value).toBeUndefined();
});

it('gives it back after a crash, even once another interview has started', async () => {
  await open(DEAD).off();
  await open().off();
  await open().restore();
  expect(value).toBeUndefined();
});

it('leaves a setting the user has changed meanwhile', async () => {
  await open().off();
  value = true;
  await open().restore();
  expect(value).toBe(true);
});
