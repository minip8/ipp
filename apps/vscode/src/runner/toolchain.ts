/**
 * Finding the user's compilers, and the judge's drivers built with them. The builds are kept: the C++
 * one precompiles <bits/stdc++.h>, which takes seconds and over 100 MB.
 */
import { execFile } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { readJson, writeJson } from '../files';

const run = promisify(execFile);
const Built = z.object({ dir: z.string() });
const DAY_MS = 86_400_000;

export interface Tool {
  path: string;
  version: string;
}

function onPath(name: string): string | null {
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const file = join(dir, name);
    try {
      if (!isAbsolute(dir) || !statSync(file).isFile()) continue;
      accessSync(file, constants.X_OK);
      return file;
    } catch {
      // not here
    }
  }
  return null;
}

const versions = new Map<string, Tool>();

async function tool(path: string, versionFlag: string): Promise<Tool> {
  try {
    // `javac -version` alone takes a third of a second, too much for every run.
    const key = `${path}\0${statSync(path).mtimeMs}`;
    const known = versions.get(key);
    if (known) return known;
    const { stdout, stderr } = await run(path, [versionFlag], { timeout: 20_000 });
    const found = { path, version: (stdout || stderr).trim() };
    versions.set(key, found);
    return found;
  } catch (err) {
    throw new Error(`${path} does not work: ${(err as Error).message}`);
  }
}

export async function findCpp(setting: string): Promise<Tool> {
  const path = setting ? (isAbsolute(setting) ? setting : onPath(setting)) : onPath('g++');
  if (!path)
    throw new Error(
      setting
        ? `The C++ compiler ${setting} was not found. Check interviewpp.cppCompiler.`
        : 'g++ was not found. Install it (on Ubuntu or WSL: sudo apt install g++) or set interviewpp.cppCompiler.',
    );
  const found = await tool(path, '--version');
  // The judge's driver relies on something only GCC accepts.
  if (/clang/i.test(found.version))
    throw new Error(
      `${path} is Clang, which is not supported yet. Set interviewpp.cppCompiler to g++.`,
    );
  const major = Number(/\) (\d+)\.\d+/.exec(found.version)?.[1] ?? 0);
  if (major > 0 && major < 11)
    throw new Error(`g++ 11 or later is needed; ${path} is version ${major}.`);
  return found;
}

export interface Jdk extends Tool {
  java: string;
}

export async function findJdk(setting: string): Promise<Jdk> {
  const homes = setting ? [setting] : [process.env.JAVA_HOME ?? ''];
  let javac = homes.map((h) => h && join(h, 'bin', 'javac')).find((p) => p && existsSync(p));
  if (!javac && !setting) javac = onPath('javac') ?? undefined;
  if (!javac)
    throw new Error(
      setting
        ? `There is no bin/javac in ${setting}. Check interviewpp.javaHome.`
        : 'No Java compiler was found. Install a JDK, 17 or later (on Ubuntu or WSL: sudo apt install default-jdk), or set interviewpp.javaHome.',
    );
  // /usr/bin/javac is a link; `java` beside it may belong to another version.
  const bin = dirname(realpathSync(javac));
  const java = [join(bin, 'java'), join(dirname(javac), 'java')].find((p) => existsSync(p));
  if (!java) throw new Error(`There is no java next to ${javac}.`);
  const found = await tool(javac, '-version');
  const major = Number(/javac (\d+)/.exec(found.version)?.[1] ?? 0);
  if (major < 17) throw new Error(`Java 17 or later is needed; ${javac} is ${found.version}.`);
  return { ...found, java };
}

const building = new Map<string, Promise<string>>();

/**
 * The folder of a build made by `make` from `sources` with `tool`. Made in a folder of its own and
 * only then announced, so other windows never see half of one.
 */
export function built(
  storage: string,
  kind: string,
  tool: Tool,
  sources: string[],
  flags: string[],
  make: (dir: string) => Promise<void>,
): Promise<string> {
  const hash = createHash('sha256');
  // The time changes when a package upgrade replaces the compiler under the same version.
  const at = statSync(realpathSync(tool.path)).mtimeMs;
  hash.update(JSON.stringify([realpathSync(tool.path), tool.version, at, flags]));
  for (const s of sources) hash.update(readFileSync(s));
  const root = join(storage, 'toolchain');
  const name = `${kind}-${hash.digest('hex').slice(0, 24)}`;
  const pointer = join(root, `${name}.json`);
  const known = readJson(pointer, Built)?.dir;
  if (known && existsSync(known)) return Promise.resolve(known);
  const running = building.get(pointer);
  if (running) return running;
  const work = (async () => {
    const dir = join(root, `${name}-${randomBytes(4).toString('hex')}`);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
      await make(dir);
    } catch (err) {
      rmSync(dir, { recursive: true, force: true });
      throw err;
    }
    writeJson(pointer, { dir });
    removeOld(root, kind, dir);
    return dir;
  })().finally(() => building.delete(pointer));
  building.set(pointer, work);
  return work;
}

/** Builds for compilers since upgraded. Not recent ones: another window may be using them. */
function removeOld(root: string, kind: string, keep: string): void {
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    if (!name.startsWith(`${kind}-`) || path === keep) continue;
    const st = statSync(path, { throwIfNoEntry: false });
    if (st?.isDirectory() && Date.now() - st.mtimeMs > DAY_MS)
      rmSync(path, { recursive: true, force: true });
  }
}
