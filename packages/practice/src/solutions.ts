/**
 * Which file holds the user's solution to a problem. The extension remembers the files it made or was
 * told to use, so a file that merely has the right name is never taken for one.
 */
import { lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import type { Language } from '@ipp/contracts';
import { z } from 'zod';
import { readJson, writeJson } from './files';
import { LANGUAGE } from './languages';

const Entry = z.object({ path: z.string() });

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

/** The path after a move of `from` (a file or a folder above it), or null if it did not move. */
export function movedPath(path: string, from: string, to: string): string | null {
  const inside = relative(from, path);
  if (inside === '') return to;
  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) return null;
  return join(to, inside);
}

/** Settings are typed by hand, and nothing but a shell expands `~`. */
export function folderFrom(setting: string, home: string): string {
  const path = /^~(?=$|[\\/])/.test(setting) ? join(home, setting.slice(1)) : setting;
  if (!isAbsolute(path))
    throw new Error(`The solutions folder must be a full path or start with ~, not "${setting}".`);
  return path;
}

export class Solutions {
  constructor(private readonly dir: string) {}

  private entry(slug: string, language: Language): string {
    return join(this.dir, `${slug}.${LANGUAGE[language].ext}.json`);
  }

  current(slug: string, language: Language): string | null {
    const path = readJson(this.entry(slug, language), Entry)?.path;
    return path && isFile(path) ? path : null;
  }

  /** A file with the solution's name that is not known to be one. */
  unknownFile(folder: string, slug: string, language: Language): string | null {
    const path = LANGUAGE[language].place(folder, slug, 1);
    return path !== this.current(slug, language) && isFile(path) ? path : null;
  }

  use(slug: string, language: Language, path: string): void {
    writeJson(this.entry(slug, language), { path });
  }

  /** Under the first name that is free. */
  create(folder: string, slug: string, language: Language, code: string): string {
    mkdirSync(folder, { recursive: true });
    for (let nth = 1; ; nth++) {
      const path = LANGUAGE[language].place(folder, slug, nth);
      try {
        mkdirSync(dirname(path), { recursive: true });
        // Through a dead link `wx` alone would write on Windows.
        if (lstatSync(path, { throwIfNoEntry: false })) continue;
        writeFileSync(path, code, { flag: 'wx' });
      } catch (err) {
        // The second when a file has the name of the folder Java needs.
        if (['EEXIST', 'ENOTDIR'].includes((err as NodeJS.ErrnoException).code ?? '')) continue;
        throw err;
      }
      this.use(slug, language, path);
      return path;
    }
  }

  moved(from: string, to: string): void {
    let names: string[];
    try {
      names = readdirSync(this.dir).filter((n) => n.endsWith('.json'));
    } catch {
      return;
    }
    for (const name of names) {
      const file = join(this.dir, name);
      const path = readJson(file, Entry)?.path;
      const now = path && movedPath(path, from, to);
      if (now) writeJson(file, { path: now });
    }
  }
}

/** Whether the file already holds this code, as after "Continue here" on the website. */
export function sameCode(file: string, code: string): boolean {
  const plain = (s: string) =>
    s
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .trimEnd();
  try {
    return plain(readFileSync(file, 'utf8')) === plain(code);
  } catch {
    return false;
  }
}
