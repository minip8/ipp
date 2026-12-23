import { type ChildProcess, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { LspLanguage } from '@ipp/contracts';

export interface ServerSpec {
  command: string[];
  file: string;
  languageId: string;
  initializationOptions?: unknown;
  /** What `workspace/configuration` is answered with, for any section. */
  settings?: unknown;
  /** Set aside for it when deciding whether another fits. */
  reserveMb: number;
  /** Killed above this. */
  maxMb: number;
}

const pyright = () =>
  join(
    dirname(createRequire(import.meta.url).resolve('pyright/package.json')),
    'langserver.index.js',
  );

const quiet = 'none';

export const SERVERS: Record<LspLanguage, () => ServerSpec> = {
  cpp: () => ({
    command: [
      process.env.CLANGD ?? 'clangd',
      '--background-index=false',
      '--pch-storage=memory',
      '-j=2',
      // Without it clangd obeys a .clangd file, which can add compiler flags.
      '--enable-config=false',
      '--clang-tidy=false',
      '--header-insertion=never',
      '--function-arg-placeholders=0',
      '--limit-results=100',
      '--log=error',
    ],
    file: 'main.cpp',
    languageId: 'cpp',
    // As the judge compiles (CXXFLAGS in crates/judge-harness/src/lib.rs).
    initializationOptions: {
      fallbackFlags: ['-xc++', '-std=c++23', '-O2', '-D_GLIBCXX_ASSERTIONS'],
    },
    reserveMb: 420,
    maxMb: 800,
  }),
  python: () => ({
    command: [process.execPath, '--max-old-space-size=320', pyright(), '--stdio'],
    file: 'main.py',
    languageId: 'python',
    // Type checking proper would mark every untouched starter ("must return value").
    settings: {
      analysis: {
        diagnosticMode: 'openFilesOnly',
        typeCheckingMode: 'off',
        autoSearchPaths: false,
        useLibraryCodeForTypes: false,
        diagnosticSeverityOverrides: {
          reportUndefinedVariable: 'error',
          reportAttributeAccessIssue: 'error',
          reportCallIssue: 'error',
          reportMissingImports: 'error',
          reportPossiblyUnbound: 'warning',
          reportMissingModuleSource: quiet,
          reportSelfClsParameterName: quiet,
        },
      },
    },
    reserveMb: 200,
    maxMb: 480,
  }),
};

const isolated = process.platform === 'linux' && process.getuid?.() === 0;
const FIRST_UID = 20_000;
const UIDS = 40_000;
let started = 0;

/**
 * Language servers are native parsers fed by strangers, so in the container each gets a user of
 * its own: one that is taken over cannot read or trace another's. Ids are not reused until they
 * wrap, so a process left behind by one does not share the next one's.
 */
export function launch(spec: ServerSpec): ChildProcess {
  const [command = '', ...args] = isolated
    ? ['prlimit', '--cpu=900', '--core=0', '--nofile=256', 'nice', '-n', '10', ...spec.command]
    : spec.command;
  const uid = FIRST_UID + (started++ % UIDS);
  return spawn(command, args, {
    cwd: process.env.LSP_WORKDIR ?? '/',
    env: { PATH: process.env.PATH, HOME: '/nonexistent', TMPDIR: '/tmp', LANG: 'C.UTF-8' },
    stdio: ['pipe', 'pipe', 'ignore'],
    ...(isolated ? { uid, gid: uid } : {}),
  });
}
