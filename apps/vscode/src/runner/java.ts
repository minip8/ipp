/** Java: the judge's preparation (crates/judge-harness/src/java.rs) and driver, with the user's JDK. */
import { copyFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { CHANNEL } from './program';
import { bare, notFound } from './source';
import { built, type Jdk } from './toolchain';

const TOKENS =
  /[{};]|\bpackage\b[^;{}]*;|\bpublic\b|\bstatic\b|(?<![.\w$])(?:(class|interface|enum)|record(?=\s+[\w$]+\s*[(<]))\s+([\w$]+)/g;

/**
 * Blanks the package and the `public` of top-level types, so that the file compiles as Main.java, and
 * finds the binary name of the class the tests call.
 */
export function javaUnit(
  source: string,
  className: string,
): { unit: string; binaryName: string } | { invalid: string } {
  const code = bare(source, 'java');
  // Indices are of UTF-16 units, so the text is edited as such too.
  const chars = source.split('');
  const blank = (at: number, length: number) => {
    for (let i = at; i < at + length; i++) if (chars[i] !== '\n') chars[i] = ' ';
  };
  /** Open braces: the binary name of a type's body, or null for any other block. */
  const open: { type: string | null; isInterface: boolean }[] = [];
  let pending: { type: string | null; isInterface: boolean } | null = null;
  let isStatic = false;
  let found: { binaryName: string; isStatic: boolean } | null = null;
  for (const m of code.matchAll(TOKENS)) {
    const token = m[0];
    if (token === '{') {
      open.push(pending ?? { type: null, isInterface: false });
      pending = null;
      isStatic = false;
    } else if (token === '}' || token === ';') {
      if (token === '}') open.pop();
      isStatic = false;
    } else if (token === 'public') {
      if (open.length === 0) blank(m.index, token.length);
    } else if (token === 'static') isStatic = true;
    else if (token.startsWith('package')) {
      if (open.length === 0) blank(m.index, token.length);
    } else {
      const outer = open.at(-1);
      const name = m[2] as string;
      // A type inside a method has no name the driver could use.
      const binaryName = !outer ? name : outer.type === null ? null : `${outer.type}$${name}`;
      pending = { type: binaryName, isInterface: m[1] === 'interface' };
      if (!found && m[1] === 'class' && name === className && binaryName !== null)
        found = { binaryName, isStatic: !outer || isStatic || outer.isInterface };
    }
  }
  if (!found) return { invalid: notFound(className) };
  if (!found.isStatic)
    return {
      invalid: `class \`${className}\` is an inner (non-static) class; make it a top-level class or declare it \`static\``,
    };
  return { unit: chars.join(''), binaryName: found.binaryName };
}

export function javaDriver(
  storage: string,
  assets: string,
  jdk: Jdk,
  run: (argv: string[], cwd: string) => Promise<void>,
): Promise<string> {
  const source = join(assets, 'java', 'IppDriver.java');
  return built(storage, 'java', jdk, [source], [], async (dir) => {
    copyFileSync(source, join(dir, 'IppDriver.java'));
    await run([jdk.path, '-encoding', 'UTF-8', '-d', dir, 'IppDriver.java'], dir);
  });
}

const JVM = [
  '-XX:+UseSerialGC',
  '-XX:-UsePerfData',
  // Windows has a code page of its own.
  ...['file', 'stdout', 'stderr'].map((s) => `-D${s}.encoding=UTF-8`),
];

export const javaCompile = (jdk: Jdk): string[] => [
  jdk.path,
  ...[...JVM, '-XX:TieredStopAtLevel=1', '-Xmx512m'].map((f) => `-J${f}`),
  '-encoding',
  'UTF-8',
  '-proc:none',
  '-Xmaxerrs',
  '50',
  '-d',
  'classes',
  'Main.java',
];

export const javaRun = (jdk: Jdk, driver: string, heapMb: number, stackMb: number): string[] => [
  jdk.java,
  ...JVM,
  '-XX:ActiveProcessorCount=1',
  '-XX:MaxMetaspaceSize=128m',
  '-XX:ReservedCodeCacheSize=64m',
  `-Xmx${heapMb}m`,
  '-cp',
  `${driver}${delimiter}classes`,
  `-Dipp.channel=${CHANNEL}`,
  'IppDriver',
  String(stackMb),
];

/** javac echoes the line it complains about: show the user's, not the one with `public` blanked. */
export function javaDiagnostics(output: string, source: string): string {
  const lines = source.split(/\r?\n/);
  let echo: string | undefined;
  return output
    .split('\n')
    .map((line) => {
      const shown = echo ?? line;
      echo = undefined;
      const at = /^Main\.java:(\d+):/.exec(line);
      if (at) echo = lines[Number(at[1]) - 1];
      return shown;
    })
    .join('\n')
    .trim();
}
