/**
 * C++: the judge's harness (crates/judge-harness/src/cpp.rs) and driver, with the user's compiler.
 * There is no parser here, so where the judge removes the user's `main`, this only renames it.
 */
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import type { ProblemSignature, Ty } from '@ipp/contracts';
import { bare, notFound } from './source';
import { built, isClang, type Tool } from './toolchain';

const USER_MAIN = '__ipp_user_main';
const HARNESS = '[harness]';
/** The judge's, except that compilers before C++23 was final know it only as c++2b. */
const FLAGS = ['-std=c++2b', '-O2', '-D_GLIBCXX_ASSERTIONS', '-pipe'];
/** Flags that name the driver's folder: `shim` is only searched for headers the system lacks. */
const flags = (dir: string) => [
  ...FLAGS,
  // The same checks in Apple's library.
  '-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_FAST',
  '-idirafter',
  join(dir, 'shim'),
];
/** The stack of the main thread, where the limits of the process do not set it. */
const stack = (bytes: number): string[] =>
  ({
    win32: ['-static', `-Wl,--stack,${bytes}`],
    darwin: [`-Wl,-stack_size,0x${bytes.toString(16)}`],
  })[process.platform as string] ?? [];
export const EXECUTABLE = process.platform === 'win32' ? 'main.exe' : 'main';
const SOURCES = [
  'support.h',
  'support.cpp',
  'platform.cpp',
  'shim/bits/stdc++.h',
  'shim/sys/resource.h',
];

function cppType(t: Ty): string {
  if (typeof t === 'object') return `std::vector<${cppType('array' in t ? t.array : t.list)}>`;
  return { long: 'long long', string: 'std::string' }[t as string] ?? (t as string);
}

function harness(sig: ProblemSignature, macros: string[]): string {
  const params = sig.kind === 'design' ? sig.ctorParams : [];
  return [
    ...macros.map((m) => `#undef ${m}`),
    '#undef main',
    'namespace __ipp_gen {',
    `using C = ::${sig.className};`,
    'static void* make(const std::vector<::__ipp::Json>& a, double& ms) {',
    `    if (a.size() != ${params.length}) throw ::__ipp::BadInput("expected ${params.length} constructor argument(s)");`,
    ...params.map((p, i) => `    auto a${i} = ::__ipp::from_json<${cppType(p.type)}>(a[${i}]);`),
    '    auto t0 = ::__ipp::Clock::now();',
    `    C* obj = new C(${params.map((_, i) => `a${i}`).join(', ')});`,
    '    ms += ::__ipp::ms_since(t0);',
    '    return obj;',
    '}',
    'static void destroy(void* p) { delete static_cast<C*>(p); }',
    'static ::__ipp::CallOut call(void* p, const std::string& m, const std::vector<::__ipp::Json>& a) {',
    '    C& o = *static_cast<C*>(p);',
    ...sig.methods.map(
      ({ name }) => `    if (m == "${name}") return ::__ipp::invoke(o, &C::${name}, a);`,
    ),
    '    throw ::__ipp::BadInput("unknown method " + m);',
    '}',
    '}  // namespace __ipp_gen',
    'int main() { return ::__ipp::run_loop({__ipp_gen::make, __ipp_gen::destroy, __ipp_gen::call}); }',
    '',
  ].join('\n');
}

export function cppUnit(
  source: string,
  sig: ProblemSignature,
): { unit: string } | { invalid: string } {
  const code = bare(source, 'cpp');
  if (!new RegExp(`\\b${sig.className}\\b`).test(code)) return { invalid: notFound(sig.className) };
  const macros = new Set(
    [...code.matchAll(/^[ \t]*#[ \t]*define[ \t]+(\w+)/gm)].map((m) => m[1] as string),
  );
  return {
    unit: [
      `#define main ${USER_MAIN}`,
      '#line 1 "solution.cpp"',
      source,
      `#line 1 "${HARNESS}"`,
      harness(sig, [...macros]),
    ].join('\n'),
  };
}

/** Builds the driver and the precompiled header, once per compiler. */
export function cppDriver(
  storage: string,
  assets: string,
  tool: Tool,
  run: (argv: string[], cwd: string) => Promise<void>,
): Promise<string> {
  const from = join(assets, 'cpp');
  const sources = SOURCES.map((f) => join(from, f));
  return built(storage, 'cpp', tool, sources, FLAGS, async (dir) => {
    cpSync(from, dir, { recursive: true });
    const cc = [tool.path, ...flags(dir)];
    await run([...cc, '-c', 'support.cpp', '-o', 'support.o'], dir);
    await run([...cc, '-c', 'platform.cpp', '-o', 'platform.o'], dir);
    // Clang and GCC each look for their own name.
    const header = isClang(tool) ? 'support.h.pch' : 'support.h.gch';
    await run([...cc, '-x', 'c++-header', 'support.h', '-o', header], dir);
  });
}

export const cppCompile = (
  tool: Tool,
  driver: string,
  file: string,
  stackBytes: number,
): string[] => [
  tool.path,
  ...flags(driver),
  '-fdiagnostics-color=never',
  isClang(tool) ? '-ferror-limit=20' : '-fmax-errors=20',
  '-include',
  join(driver, 'support.h'),
  '-o',
  EXECUTABLE,
  file,
  join(driver, 'support.o'),
  join(driver, 'platform.o'),
  ...stack(stackBytes),
];

/** Hides the harness and the driver from the messages, as `rewrite_diagnostics` in cpp.rs. */
export function cppDiagnostics(output: string): string {
  const out: string[] = [];
  let hiding = false;
  let harnessError = false;
  for (const line of output.split('\n')) {
    if (/^\s|^\||^\d+ \|/.test(line)) {
      if (!hiding) out.push(line);
      continue;
    }
    const hidden = /(?:\[harness\]|\S*support\.h|<command-line>)([:\d]*)/.exec(line);
    hiding = hidden !== null;
    if (!hidden) {
      out.push(line);
      continue;
    }
    if (line.includes('error')) harnessError = true;
    const rest = line.slice(hidden.index + hidden[0].length).trim();
    if (rest && !line.startsWith('In file included from')) out.push(`[test harness]: ${rest}`);
  }
  if (harnessError)
    out.push(
      "note: the tests could not call your class; check the class name, method names, parameter and return types against the problem's signature",
    );
  return out.join('\n').replaceAll(USER_MAIN, 'main').trim();
}
