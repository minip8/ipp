import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { InterviewerSettings, Language } from '@ipp/contracts';
import { readJson, writeJson } from '@ipp/practice/files';
import { folderFrom } from '@ipp/practice/solutions';
import { z } from 'zod';

const Agent = z.enum(['claude', 'codex', 'none']);
const path = z.string().trim().default('').catch('');

/** A value that is damaged, or of another version, costs only itself. */
export const Settings = z.object({
  /** Where solutions go. Null: not chosen yet. */
  folder: z.string().nullable().default(null).catch(null),
  language: z
    .union([z.literal('ask'), Language])
    .default('ask')
    .catch('ask'),
  agent: z
    .union([z.literal('ask'), Agent])
    .default('ask')
    .catch('ask'),
  style: InterviewerSettings.shape.style.default('neutral').catch('neutral'),
  proactivity: InterviewerSettings.shape.proactivity.default('normal').catch('normal'),
  /** 0: no limit. */
  minutes: z.number().int().min(0).max(180).default(0).catch(0),
  python: path,
  cpp: path,
  javaHome: path,
  claude: path,
  codex: path,
  zed: path,
  /** Offered first the next time. */
  last: z
    .object({ language: Language.nullable(), agent: Agent.nullable() })
    .default({ language: null, agent: null })
    .catch({ language: null, agent: null }),
});
export type Settings = z.infer<typeof Settings>;

export const TOOLS = ['python', 'cpp', 'javaHome', 'claude', 'codex', 'zed'] as const;

/** Read each time: another window may have changed them. */
export class SettingsFile {
  constructor(private readonly file: string) {}

  read(): Settings {
    return readJson(this.file, Settings) ?? Settings.parse({});
  }

  change(change: Partial<Settings>): void {
    writeJson(this.file, { ...this.read(), ...change });
  }
}

/** A path as typed, in full. */
export const fullPath = (typed: string): string => folderFrom(typed.trim(), homedir());

/** What is wrong with a path to a program, or null. Empty is fine: then it is looked for. */
export function wrongPath(typed: string): string | null {
  if (!typed.trim()) return null;
  try {
    return existsSync(fullPath(typed)) ? null : 'There is nothing at this path.';
  } catch {
    return 'This must be a full path, or start with ~.';
  }
}

export const defaultFolder = () => join(homedir(), 'interviewpp');
