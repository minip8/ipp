/** Whether a part of the page's own script did not load. Rendering again would not fetch it again. */
export const isChunkError = (e: unknown): boolean =>
  e instanceof Error &&
  (e.name === 'ChunkLoadError' ||
    /loading (css )?chunk|failed to load chunk|imported module|importing a module/i.test(
      e.message,
    ));
