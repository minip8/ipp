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
import type { Language } from '@ipp/contracts';
import { z } from 'zod';
import { readJson, writeJson } from '../files';
import { MissingTool } from '../missing';

const run = promisify(execFile);
const Built = z.object({ dir: z.string() });
const DAY_MS = 86_400_000;

export interface Tool {
  path: string;
  version: string;
}

const WINDOWS = process.platform === 'win32';
const exe = (name: string) => (WINDOWS ? `${name}.exe` : name);

function onPath(name: string, more: string[] = []): string | null {
  for (const dir of [...(process.env.PATH ?? '').split(delimiter), ...more]) {
    const file = join(dir, exe(name));
    try {
      const st = statSync(file);
      // Windows puts empty stand-ins on the PATH that open the Store.
      if (!isAbsolute(dir) || !st.isFile() || (WINDOWS && st.size === 0)) continue;
      accessSync(file, constants.X_OK);
      return file;
    } catch {
      // not here
    }
  }
  return null;
}

const versions = new Map<string, Tool>();

const HELP = {
  python: 'https://www.python.org/downloads/',
  cpp: `https://code.visualstudio.com/docs/cpp/${
    { win32: 'config-mingw', darwin: 'config-clang-mac' }[process.platform as string] ??
    'config-linux'
  }`,
  java: 'https://adoptium.net/temurin/releases/',
};
const noPython = (what: string, how: string) =>
  new MissingTool(what, how, 'pythonPath', HELP.python);
const noCpp = (what: string, how: string) => new MissingTool(what, how, 'cppCompiler', HELP.cpp);
const noJdk = (what: string, how: string) => new MissingTool(what, how, 'javaHome', HELP.java);

async function tool(
  path: string,
  versionFlag: string,
  missing: (what: string, how: string) => MissingTool,
): Promise<Tool> {
  try {
    // `javac -version` alone takes a third of a second, too much for every run.
    const key = `${path}\0${statSync(path).mtimeMs}`;
    const known = versions.get(key);
    if (known) return known;
    const { stdout, stderr } = await run(path, [versionFlag], { timeout: 60_000 });
    const found = { path, version: (stdout || stderr).trim() };
    versions.set(key, found);
    return found;
  } catch (err) {
    throw missing(`${path} does not work.`, (err as Error).message);
  }
}

export interface PythonCommand {
  command: string;
  args: string[];
}

export function findPython(setting: string): PythonCommand {
  if (setting) {
    const path = isAbsolute(setting) ? setting : onPath(setting);
    if (path) return { command: path, args: [] };
    throw noPython(`Python was not found at ${setting}.`, 'Check interviewpp.pythonPath.');
  }
  const python = onPath('python3') ?? (WINDOWS ? onPath('python') : null);
  if (python) return { command: python, args: [] };
  const py = WINDOWS ? onPath('py') : null;
  if (py) return { command: py, args: ['-3'] };
  throw WINDOWS
    ? noPython(
        'Python was not found.',
        'Install it from python.org, or set interviewpp.pythonPath.',
      )
    : noPython(
        'python3 was not found.',
        'It is needed to run tests in every language. Install it, or set interviewpp.pythonPath.',
      );
}

const CPP_HELP =
  {
    win32:
      'Install MSYS2 from msys2.org, run "pacman -S mingw-w64-ucrt-x86_64-gcc" in it, or set interviewpp.cppCompiler',
    darwin: 'Run "xcode-select --install" in a terminal, or set interviewpp.cppCompiler',
  }[process.platform as string] ??
  'Install one (on Ubuntu or WSL: sudo apt install g++), or set interviewpp.cppCompiler';
const MSYS = ['ucrt64', 'mingw64', 'clang64'].map((d) => `C:\\msys64\\${d}\\bin`);

export async function findCpp(setting: string): Promise<Tool> {
  const more = WINDOWS ? MSYS : [];
  const path = setting
    ? isAbsolute(setting)
      ? setting
      : onPath(setting, more)
    : (onPath('g++', more) ?? onPath('clang++', more));
  if (!path)
    throw setting
      ? noCpp(`The C++ compiler ${setting} was not found.`, 'Check interviewpp.cppCompiler.')
      : noCpp('No C++ compiler was found.', `${CPP_HELP}.`);
  const found = await tool(path, '--version', noCpp);
  const major = isClang(found) ? 0 : Number(/\) (\d+)\.\d+/.exec(found.version)?.[1] ?? 0);
  if (major > 0 && major < 11)
    throw noCpp('g++ 11 or later is needed.', `${path} is version ${major}.`);
  return found;
}

/** Apple calls its Clang `g++` too. */
export const isClang = (tool: Tool) => /clang/i.test(tool.version);

export interface Jdk extends Tool {
  java: string;
}

/** macOS keeps JDKs off the PATH, and puts a `javac` there that only says so. */
async function macJavaHome(): Promise<string[]> {
  if (process.platform !== 'darwin') return [];
  const found = await run('/usr/libexec/java_home', ['-v', '17+']).catch(() => null);
  return [
    ...(found ? [found.stdout.trim()] : []),
    '/opt/homebrew/opt/openjdk',
    '/usr/local/opt/openjdk',
  ];
}

export async function findJdk(setting: string): Promise<Jdk> {
  const homes = setting ? [setting] : [process.env.JAVA_HOME ?? '', ...(await macJavaHome())];
  const compiler = (home: string) => join(home, 'bin', exe('javac'));
  let javac = homes
    .filter(Boolean)
    .map(compiler)
    .find((p) => existsSync(p));
  if (!javac && !setting && process.platform !== 'darwin') javac = onPath('javac') ?? undefined;
  if (!javac)
    throw setting
      ? noJdk(`There is no bin/javac in ${setting}.`, 'Check interviewpp.javaHome.')
      : noJdk(
          'No Java compiler was found.',
          `Install a JDK, 17 or later (${
            process.platform === 'linux'
              ? 'on Ubuntu or WSL: sudo apt install default-jdk'
              : 'from adoptium.net'
          }), or set interviewpp.javaHome.`,
        );
  // /usr/bin/javac is a link; `java` beside it may belong to another version.
  const beside = [dirname(realpathSync(javac)), dirname(javac)].map((d) => join(d, exe('java')));
  const java = beside.find((p) => existsSync(p));
  if (!java) throw noJdk(`There is no java next to ${javac}.`, 'Check interviewpp.javaHome.');
  const found = await tool(javac, '-version', noJdk);
  const major = Number(/javac (\d+)/.exec(found.version)?.[1] ?? 0);
  if (major < 17) throw noJdk('Java 17 or later is needed.', `${javac} is ${found.version}.`);
  return { ...found, java };
}

/** What the first run would fail on. */
export async function findMissing(
  language: Language,
  tools: { python: string; cpp: string; javaHome: string },
): Promise<MissingTool | null> {
  try {
    if (language === 'python' || !WINDOWS) findPython(tools.python);
    if (language === 'cpp') await findCpp(tools.cpp);
    if (language === 'java') await findJdk(tools.javaHome);
    return null;
  } catch (err) {
    if (err instanceof MissingTool) return err;
    throw err;
  }
}

/** Part of the .NET Framework, which is part of Windows. */
export function findCsc(): Tool {
  const root = join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET');
  for (const bits of ['FrameworkArm64', 'Framework64', 'Framework']) {
    const path = join(root, bits, 'v4.0.30319', 'csc.exe');
    if (existsSync(path)) return { path, version: 'v4.0.30319' };
  }
  throw new Error('Tests cannot run: the .NET Framework, a part of Windows, was not found.');
}

/** They are built again when next needed. */
export function removeToolchain(storage: string): void {
  rmSync(join(storage, 'toolchain'), { recursive: true, force: true });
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
