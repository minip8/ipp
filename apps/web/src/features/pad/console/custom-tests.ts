import {
  type CustomTest,
  fitsType,
  type Json,
  type ProblemSignature,
  type TestCase,
  type Ty,
} from '@ipp/contracts';
import { tyName } from '../tests-format';

/** Editable form of a custom test: raw JSON text per field so typing never loses input. */
export type DraftTest = {
  id: string;
  ctorArgs: string[];
  /** `expected` is missing from drafts kept by an earlier build. */
  calls: { method: string; args: string[]; expected?: string }[];
};

let seq = 0;
const nextId = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

export function emptyDraft(sig: ProblemSignature): DraftTest {
  const m = sig.methods[0];
  return {
    id: nextId(),
    ctorArgs: sig.ctorParams.map(() => ''),
    calls: m ? [{ method: m.name, args: m.params.map(() => '') }] : [],
  };
}

export function draftFromSample(sig: ProblemSignature, t: TestCase): DraftTest {
  return {
    id: nextId(),
    ctorArgs: t.ctorArgs.map((a) => JSON.stringify(a)),
    calls: t.calls.map((c, i) => ({
      method: c.method,
      args: c.args.map((a) => JSON.stringify(a)),
      ...(returnsOf(sig, c.method) === 'void' ? {} : { expected: JSON.stringify(t.expected[i]) }),
    })),
  };
}

const returnsOf = (sig: ProblemSignature, method: string) =>
  sig.methods.find((m) => m.name === method)?.returns;

const EXAMPLES = {
  int: [1, 2, 3],
  long: [1, 2, 3],
  double: [0.5, 1.5, 2],
  bool: [true, false, true],
  string: ['ab', 'cd', 'ef'],
  char: ['a', 'b', 'c'],
  void: [null, null, null],
} as const;

/** A value of the type, as it is typed into a field. */
export function exampleOf(type: Ty): string {
  const make = (t: Ty, k: number): Json => {
    if (typeof t === 'string') return EXAMPLES[t][k % 3] as Json;
    const item = 'array' in t ? t.array : t.list;
    const items = typeof item === 'string' ? 3 : 2;
    return Array.from({ length: items }, (_, i) => make(item, k + i));
  };
  return JSON.stringify(make(type, 0));
}

/** `path` names a field: `ctor-0`, `0-1` (call, argument) or `0-expected`. */
export type DraftError = { path: string; message: string };

function read(text: string, type: Ty, name: string): { value: Json } | { message: string } {
  const wanted = `${tyName(type)}, for example ${exampleOf(type)}`;
  if (text.trim() === '') return { message: `${name} needs a value: ${wanted}` };
  let value: Json;
  try {
    value = JSON.parse(text) as Json;
  } catch {
    return { message: `${name} is not valid JSON. It must be ${wanted}` };
  }
  return fitsType(type, value) ? { value } : { message: `${name} must be ${wanted}` };
}

export function compileDraft(
  sig: ProblemSignature,
  d: DraftTest,
): { test: CustomTest | null; errors: DraftError[] } {
  const errors: DraftError[] = [];
  const take = (path: string, text: string | undefined, type: Ty, name: string): Json => {
    const r = read(text ?? '', type, name);
    if ('value' in r) return r.value;
    errors.push({ path, message: r.message });
    return null;
  };
  const ctorArgs = sig.ctorParams.map((p, i) => take(`ctor-${i}`, d.ctorArgs[i], p.type, p.name));
  // The judge compares a whole test, so one expected result calls for all of them.
  const compared = d.calls.some((c) => c.expected?.trim());
  const expected: Json[] = [];
  const calls = d.calls.map((c, ci) => {
    const m = sig.methods.find((x) => x.name === c.method);
    if (!m) {
      errors.push({ path: `${ci}`, message: `Unknown method ${c.method}` });
      return { method: c.method, args: [] };
    }
    const args = m.params.map((p, ai) => take(`${ci}-${ai}`, c.args[ai], p.type, p.name));
    if (!compared || m.returns === 'void') expected.push(null);
    else if (c.expected?.trim())
      expected.push(take(`${ci}-expected`, c.expected, m.returns, 'Expected'));
    else
      errors.push({
        path: `${ci}-expected`,
        message: 'Give an expected result for every call, or for none',
      });
    return { method: c.method, args };
  });
  if (calls.length === 0) errors.push({ path: 'calls', message: 'Add at least one call' });
  if (errors.length) return { test: null, errors };
  return { test: { ctorArgs, calls, ...(compared ? { expected } : {}) }, errors };
}

/** The longest start of `text` that is at most `max` bytes of UTF-8. */
export function cutToBytes(text: string, max: number): string {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= max) return text;
  let end = max;
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end--;
  return new TextDecoder().decode(bytes.subarray(0, end));
}
