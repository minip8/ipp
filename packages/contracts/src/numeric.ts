export const NUMERIC_INPUT_MAX = 40;
const MAX_EXPONENT = 30;

type NumericForm = 'integer' | 'fraction' | 'decimal';

export interface NumericValue {
  num: bigint;
  den: bigint;
  form: NumericForm;
}

interface NumericTolerance {
  abs?: number | undefined;
  rel?: number | undefined;
}

const NUMERIC_DEFAULT_REL = 0.005;

const gcd = (a: bigint, b: bigint): bigint => {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
};

function reduce(num: bigint, den: bigint, form: NumericForm): NumericValue {
  const g = gcd(num, den) || 1n;
  return { num: num / g, den: den / g, form };
}

const INTEGER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)`;
const FRACTION_RE = /^([+-]?)(\d+)\/(\d+)$/;
const DECIMAL_RE = new RegExp(
  String.raw`^([+-]?)(?:(${INTEGER})(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?(%?)$`,
  'i',
);

export function parseNumeric(text: string): NumericValue | null {
  if (text.length > NUMERIC_INPUT_MAX * 2) return null;
  const s = text
    .trim()
    .replace(/−/g, '-')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+%$/, '%');
  if (s === '' || s.length > NUMERIC_INPUT_MAX) return null;

  const frac = FRACTION_RE.exec(s);
  if (frac) {
    const den = BigInt(frac[3] ?? '0');
    if (den === 0n) return null;
    const num = BigInt(frac[2] ?? '0');
    return reduce(frac[1] === '-' ? -num : num, den, 'fraction');
  }

  const m = DECIMAL_RE.exec(s);
  if (!m) return null;
  const [, sign, whole, afterPoint, bareFraction, exponent, percent] = m;
  const intDigits = (whole ?? '').replace(/,/g, '');
  const fracDigits = afterPoint ?? bareFraction ?? '';
  const exp = exponent ? Number(exponent) : 0;
  if (Math.abs(exp) > MAX_EXPONENT) return null;

  let num = BigInt(`${intDigits}${fracDigits}` || '0');
  let den = 10n ** BigInt(fracDigits.length);
  if (exp > 0) num *= 10n ** BigInt(exp);
  if (exp < 0) den *= 10n ** BigInt(-exp);
  if (percent) den *= 100n;
  const isInteger =
    !percent && exponent === undefined && afterPoint === undefined && bareFraction === undefined;
  return reduce(sign === '-' ? -num : num, den, isInteger ? 'integer' : 'decimal');
}

export const numericToNumber = (v: NumericValue): number => Number(v.num) / Number(v.den);

export function numericMatches(
  expected: NumericValue,
  given: NumericValue,
  tolerance?: NumericTolerance,
): boolean {
  const cross = given.num * expected.den - expected.num * given.den;
  if (cross === 0n) return true;
  const diff = Math.abs(Number(cross) / Number(given.den * expected.den));
  const size = Math.abs(numericToNumber(expected));
  if (tolerance) return diff <= Math.max(tolerance.abs ?? 0, (tolerance.rel ?? 0) * size);
  if (expected.den === 1n || given.form === 'fraction') return false;
  return diff <= NUMERIC_DEFAULT_REL * size;
}

/** The value to `figures` significant figures, half away from zero, still exact. */
function roundTo(v: NumericValue, figures: number): NumericValue {
  const num = v.num < 0n ? -v.num : v.num;
  if (num === 0n) return v;
  // The power of ten of the last figure kept. An estimate from the digit counts is at most one high.
  let last = String(num).length - String(v.den).length - figures + 1;
  const scaled = (p: number) =>
    p >= 0 ? { n: num, d: v.den * 10n ** BigInt(p) } : { n: num * 10n ** BigInt(-p), d: v.den };
  let { n, d } = scaled(last);
  if (n < d * 10n ** BigInt(figures - 1)) ({ n, d } = scaled(--last));
  const kept = (2n * n + d) / (2n * d);
  const signed = v.num < 0n ? -kept : kept;
  return last >= 0
    ? reduce(signed * 10n ** BigInt(last), 1n, 'decimal')
    : reduce(signed, 10n ** BigInt(-last), 'decimal');
}

/**
 * Whether a wrong answer is the right one rounded to one or two significant figures. Only where
 * three figures would have counted: not with a tolerance of its own, nor for a whole number.
 */
export function numericOverRounded(
  expected: NumericValue,
  given: NumericValue,
  tolerance?: NumericTolerance,
): boolean {
  if (tolerance || expected.den === 1n || given.form === 'fraction') return false;
  if (numericMatches(expected, given)) return false;
  return [1, 2].some((figures) => {
    const r = roundTo(expected, figures);
    return r.num === given.num && r.den === given.den;
  });
}
