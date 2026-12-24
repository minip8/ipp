/**
 * Which file holds the user's solution to a problem. The extension remembers the files it made or was
 * told to use, so a file that merely has the right name is never taken for one.
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { z } from 'zod';
import { readJson, writeJson } from './files';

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

  private entry(slug: string, ext: string): string {
    return join(this.dir, `${slug}.${ext}.json`);
  }

  current(slug: string, ext: string): string | null {
    const path = readJson(this.entry(slug, ext), Entry)?.path;
    return path && isFile(path) ? path : null;
  }

  /** A file with the solution's name that is not known to be one. */
  unknownFile(folder: string, slug: string, ext: string): string | null {
    const path = join(folder, `${slug}.${ext}`);
    return path !== this.current(slug, ext) && isFile(path) ? path : null;
  }

  use(slug: string, ext: string, path: string): void {
    writeJson(this.entry(slug, ext), { path });
  }

  /** `slug.py`, else `slug.2.py`: slugs have no dots, so it cannot be another problem's name. */
  create(folder: string, slug: string, ext: string, code: string): string {
    mkdirSync(folder, { recursive: true });
    for (let n = 1; ; n++) {
      const path = join(folder, n === 1 ? `${slug}.${ext}` : `${slug}.${n}.${ext}`);
      try {
        writeFileSync(path, code, { flag: 'wx' });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'EEXIST') continue;
        throw err;
      }
      this.use(slug, ext, path);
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
