import { join } from 'node:path';
import type { Language } from '@ipp/contracts';

/**
 * C++ problems whose tests need what a system lacks: `mmap` or `posix_memalign` (Windows), the 16-byte
 * `max_align_t` of Linux, or a `vector<bool>` whose elements read as `bool` (not in macOS's library).
 */
const NOT_ON: Partial<Record<NodeJS.Platform, readonly string[]>> = {
  win32: [
    'aligned-on-request',
    'one-block-many-rows',
    'one-puts-one-takes',
    'parcels-off-the-wire',
    'pool-allocator',
  ],
  darwin: ['parcels-off-the-wire', 'pool-allocator'],
};
export const runsHere = (slug: string) => !NOT_ON[process.platform]?.includes(slug);

interface LanguageInfo {
  label: string;
  /** What the solution is remembered under. */
  ext: string;
  /** Where the solution goes; `nth` counts up when the place is taken. Slugs have no dots, so a
   *  number after one cannot be another problem's name. */
  place: (folder: string, slug: string, nth: number) => string;
}

const nthName = (slug: string, nth: number) => (nth === 1 ? slug : `${slug}.${nth}`);
const flat = (ext: string) => (folder: string, slug: string, nth: number) =>
  join(folder, `${nthName(slug, nth)}.${ext}`);

export const LANGUAGE: Record<Language, LanguageInfo> = {
  python: { label: 'Python', ext: 'py', place: flat('py') },
  cpp: { label: 'C++', ext: 'cpp', place: flat('cpp') },
  java: {
    label: 'Java',
    ext: 'java',
    // A folder each: Java wants `Main` in Main.java, and one `Solution` per folder.
    place: (folder, slug, nth) => join(folder, nthName(slug, nth), 'Main.java'),
  },
};
