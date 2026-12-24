import { join } from 'node:path';
import type { Language } from '@ipp/contracts';

/** Their tests count on Linux itself: the pool allocator's on its 16-byte `max_align_t`. */
const LINUX_ONLY = new Set(['pool-allocator']);
export const runsHere = (slug: string) => process.platform === 'linux' || !LINUX_ONLY.has(slug);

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
