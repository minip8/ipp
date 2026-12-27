import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Folder, FolderChoice } from './messages';
import { fullPath } from './settings';

const zedSettings = (folder: string) => join(folder, '.zed', 'settings.json');

export function look(typed: string): Folder {
  const path = fullPath(typed);
  const st = statSync(path, { throwIfNoEntry: false });
  if (st && !st.isDirectory()) throw new Error('This is a file, not a folder.');
  let folders: string[] = [];
  try {
    folders = readdirSync(path, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
      .map((d) => d.name)
      .sort((a, b) => a.localeCompare(b));
  } catch {
    // Not there yet, or not the user's to read.
  }
  const parent = dirname(path);
  return {
    path,
    exists: st !== undefined,
    zed: existsSync(zedSettings(path)),
    parent: parent === path ? null : parent,
    folders,
  };
}

/** Makes the folder if need be. Zed settings that are there are the user's, and stay as they are. */
export function use({ path: typed, quiet }: FolderChoice): string {
  const { path } = look(typed);
  mkdirSync(path, { recursive: true });
  if (quiet) {
    mkdirSync(join(path, '.zed'), { recursive: true });
    const settings = `${JSON.stringify({ show_edit_predictions: false }, null, 2)}\n`;
    try {
      writeFileSync(zedSettings(path), settings, { flag: 'wx' });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
  }
  return path;
}
