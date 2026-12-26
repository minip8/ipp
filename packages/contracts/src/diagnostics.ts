/** What compilers and tracebacks say about lines of the candidate's file. */
import { CPP_HARNESS_FILE } from './harness';
import type { Run } from './run';

export type Diagnostic = {
  line: number;
  column: number | null;
  severity: 'error' | 'warning';
  message: string;
};

const GCC = /^([^\s:]+\.(?:cpp|cc|cxx|h|hpp)):(\d+):(\d+):\s+(error|warning|fatal error):\s+(.*)$/;

const isHarnessFile = (path: string) => path === CPP_HARNESS_FILE;

export function mentionsTestHarness(output: string): boolean {
  return output.split('\n').some((l) => {
    const g = GCC.exec(l);
    return g !== null && isHarnessFile(g[1] ?? '') && g[4] !== 'warning';
  });
}
const JAVA = /^[^\s:]+\.java:(\d+):\s+(error|warning):\s+(.*)$/;
const PY_FILE = /^\s*File "[^"]*", line (\d+)/;
const PY_ERROR = /^([A-Za-z_][\w.]*(?:Error|Exception)):?\s*(.*)$/;

export function parseCompilerOutput(output: string, language: Run['language']): Diagnostic[] {
  const lines = output.split('\n');
  const out: Diagnostic[] = [];
  if (language === 'python') {
    let lastLine: number | null = null;
    for (const l of lines) {
      const f = PY_FILE.exec(l);
      if (f) lastLine = Number(f[1]);
    }
    const errLine = [...lines].reverse().find((l) => PY_ERROR.test(l.trim()));
    if (lastLine !== null && errLine)
      out.push({ line: lastLine, column: null, severity: 'error', message: errLine.trim() });
    return out;
  }
  for (const l of lines) {
    const g = GCC.exec(l);
    if (g) {
      if (!isHarnessFile(g[1] ?? ''))
        out.push({
          line: Number(g[2]),
          column: Number(g[3]),
          severity: g[4] === 'warning' ? 'warning' : 'error',
          message: g[5] ?? '',
        });
      continue;
    }
    const j = JAVA.exec(l);
    if (j)
      out.push({
        line: Number(j[1]),
        column: null,
        severity: j[2] === 'warning' ? 'warning' : 'error',
        message: j[3] ?? '',
      });
  }
  return out;
}

export function parseDiagnostics(run: Run): Diagnostic[] {
  if (run.verdict === 'compile_error' && run.compile)
    return parseCompilerOutput(run.compile.output, run.language);
  if (
    run.language === 'python' &&
    run.mode === 'file' &&
    run.file?.stderr &&
    /SyntaxError|IndentationError/.test(run.file.stderr)
  )
    return parseCompilerOutput(run.file.stderr, 'python');
  return [];
}

export type Located =
  | { text: string }
  | { text: string; file: string; line: number; column: number | null };

export function linkifyLocations(text: string): Located[] {
  const re =
    /(?<![\w./-])([\w./-]+\.(?:cpp|cc|h|hpp|java|py)):(\d+)(?::(\d+))?|File "([^"\n]+)", line (\d+)/g;
  const parts: Located[] = [];
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[1] !== undefined && isHarnessFile(m[1])) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    const line = Number(m[2] ?? m[5]);
    const column = m[3] ? Number(m[3]) : null;
    parts.push({ text: m[0], file: m[1] ?? m[4] ?? '', line, column });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
