import type { Language } from './common';
import type { JudgeLimits } from './judge';
import type { ProblemLimits } from './problem';

const TIME_FACTOR: Record<Language, number> = { cpp: 1, java: 2, python: 4 };
const MEMORY_EXTRA_MB: Record<Language, number> = { cpp: 0, java: 256, python: 64 };
const COMPILE_MS: Record<Language, number> = { cpp: 20_000, java: 20_000, python: 5_000 };

const FILE_RUN_MS = 10_000;
const FILE_RUN_MEMORY_MB = 256;
const OUTPUT_BYTES = 64 * 1024;
const TOTAL_MS = 60_000;

export function limitsForTests(language: Language, problem: ProblemLimits): JudgeLimits {
  return {
    compileMs: COMPILE_MS[language],
    runMs: problem.timeMs * TIME_FACTOR[language],
    totalMs: TOTAL_MS,
    memoryMb: problem.memoryMb + MEMORY_EXTRA_MB[language],
    outputBytes: OUTPUT_BYTES,
  };
}

export function limitsForFile(language: Language): JudgeLimits {
  return {
    compileMs: COMPILE_MS[language],
    runMs: FILE_RUN_MS,
    totalMs: TOTAL_MS,
    memoryMb: FILE_RUN_MEMORY_MB + MEMORY_EXTRA_MB[language],
    outputBytes: OUTPUT_BYTES,
  };
}
