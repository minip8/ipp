/** An interview in the window: the code is on disk, and everything else is asked of the window. */
import { readFileSync, unwatchFile, watchFile } from 'node:fs';
import type { Place } from '@ipp/practice/interview';
import type { ToWindow } from './messages';

/** Polled: editors save by replacing the file, which ends a watch on it. */
const WATCH_MS = 500;

export class WindowPlace implements Place {
  private code: string | null;
  private savedAt = 0;

  constructor(
    private readonly file: string,
    private readonly o: {
      send: (m: ToWindow) => void;
      confirm: (text: string) => Promise<boolean>;
      goTo: (file: string, line: number, column: number) => void;
      codeChanged: () => void;
    },
  ) {
    this.code = this.readCode();
    watchFile(file, { interval: WATCH_MS }, (now) => {
      if (now.mtimeMs === 0) return; // gone, or about to be replaced
      const before = this.code;
      this.code = this.readCode();
      this.savedAt = now.mtimeMs;
      this.showSaved();
      if (this.code !== before) o.codeChanged();
    });
  }

  showSaved(): void {
    this.send({ type: 'savedAt', at: this.savedAt });
  }

  close(): void {
    unwatchFile(this.file);
  }

  send(m: ToWindow): void {
    this.o.send(m);
  }

  readCode(): string | null {
    try {
      return readFileSync(this.file, 'utf8');
    } catch {
      return null;
    }
  }

  /** Only the editor can. */
  async save(): Promise<void> {}

  async goTo(line: number, column: number | null): Promise<void> {
    this.o.goTo(this.file, Math.max(1, Number(line)), Math.max(1, Number(column ?? 1)));
  }

  async copy(text: string): Promise<void> {
    this.send({ type: 'copy', text });
  }

  confirmEnd(question: string, detail: string): Promise<boolean> {
    return this.o.confirm(`${question}\n\n${detail}`);
  }

  runStarts(): void {}
  ran(): void {}
  arrived(): void {}
  changed(): void {}
}
