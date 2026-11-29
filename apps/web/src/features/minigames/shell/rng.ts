/** The seeded generator every game draws from (the mental math drill's): same seed, same run. */
export { mulberry32, parseSeed, Rng } from '@/features/drill/logic';

/** A list in a random order (Fisher-Yates), leaving the original as it was. */
export function shuffled<T>(xs: readonly T[], rng: { int(lo: number, hi: number): number }): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}
