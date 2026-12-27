/**
 * Turns the editor's inline suggestions off while the user practises, and gives back what they had.
 * The setting belongs to every window and outlives VS Code, so what it was is kept on disk until it is
 * back. No `vscode` here: tests run it.
 */
import { existsSync, rmSync } from 'node:fs';
import { uptime } from 'node:os';
import { readJson, writeJson } from '@ipp/practice/files';
import { z } from 'zod';

export interface SuggestionSetting {
  /** What the user's own settings say; undefined when they say nothing. */
  read(): boolean | undefined;
  write(value: boolean | undefined): Thenable<void>;
}

const Kept = z.object({
  was: z.boolean().nullable(),
  /** The windows that want it off. A process id alone may be another program's after a restart. */
  windows: z.array(z.object({ pid: z.number(), booted: z.number() })),
});
type Window = z.infer<typeof Kept>['windows'][number];

const booted = () => Date.now() - uptime() * 1000;

function alive({ pid, booted: then }: Window): boolean {
  if (Math.abs(then - booted()) > 60_000) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export class Suggestions {
  constructor(
    private readonly file: string,
    private readonly setting: SuggestionSetting,
    private readonly pid = process.pid,
  ) {}

  private others(windows: Window[]): Window[] {
    return windows.filter((w) => w.pid !== this.pid && alive(w));
  }

  async off(): Promise<void> {
    const kept = readJson(this.file, Kept);
    const was = kept ? kept.was : (this.setting.read() ?? null);
    const windows = [...this.others(kept?.windows ?? []), { pid: this.pid, booted: booted() }];
    writeJson(this.file, { was, windows });
    if (this.setting.read() !== false) await this.setting.write(false);
  }

  /** Also at the start of VS Code, for a window that never got to it. */
  async restore(): Promise<void> {
    if (!existsSync(this.file)) return;
    const kept = readJson(this.file, Kept);
    const windows = this.others(kept?.windows ?? []);
    if (kept && windows.length) {
      writeJson(this.file, { ...kept, windows });
      return;
    }
    // Otherwise the user has set it meanwhile.
    if (kept && this.setting.read() === false) await this.setting.write(kept.was ?? undefined);
    rmSync(this.file, { force: true });
  }
}
