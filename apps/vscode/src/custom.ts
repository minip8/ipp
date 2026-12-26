/**
 * A test of the user's own, written as the panel shows one: `name = value` lines, or for a class its
 * calls. No `vscode` here: tests run it.
 */
import { type CustomTest, type Json, type ProblemSignature, type Ty, tyName } from '@ipp/contracts';

type Signature = Pick<ProblemSignature, 'kind' | 'className' | 'ctorParams' | 'methods'>;

/** Something the user can put right in what they wrote. */
export class CustomTestError extends Error {}

const list = (args: Json[]) => args.map((a) => JSON.stringify(a)).join(', ');

export function customText(sig: Signature, t: CustomTest): string {
  if (sig.kind === 'design')
    return [
      `${sig.className}(${list(t.ctorArgs)})`,
      ...t.calls.map((c) => `${c.method}(${list(c.args)})`),
    ].join('\n');
  const [call] = t.calls;
  const params = sig.methods[0]?.params ?? [];
  return params.map((p, i) => `${p.name} = ${JSON.stringify(call?.args[i] ?? null)}`).join('\n');
}

const INT = 2 ** 31;

/** The drivers take a value of the wrong type as something else, or stop with their own words. */
function fits(v: Json, type: Ty): boolean {
  if (typeof type === 'object') {
    const inner = 'array' in type ? type.array : type.list;
    return Array.isArray(v) && v.every((x) => fits(x, inner));
  }
  switch (type) {
    case 'int':
      return Number.isInteger(v) && (v as number) >= -INT && (v as number) < INT;
    case 'long':
      return Number.isSafeInteger(v);
    case 'double':
      return typeof v === 'number';
    case 'bool':
      return typeof v === 'boolean';
    case 'string':
      return typeof v === 'string';
    case 'char':
      return typeof v === 'string' && v.length === 1;
    case 'void':
      return v === null;
  }
}

function parse(text: string, what: string): Json {
  try {
    return JSON.parse(text) as Json;
  } catch {
    throw new CustomTestError(`${what} is not valid JSON.`);
  }
}

function checked(v: Json, type: Ty, what: string): Json {
  if (!fits(v, type)) throw new CustomTestError(`${what} should be ${tyName(type)}.`);
  return v;
}

function parseFunction(sig: Signature, text: string): CustomTest {
  const method = sig.methods[0] as Signature['methods'][number];
  const values = new Map<string, string>();
  let name: string | null = null;
  // A value may go on over several lines.
  for (const line of text.split('\n')) {
    const at = /^\s*(\w+)\s*=(.*)$/.exec(line);
    if (at && method.params.some((p) => p.name === at[1])) {
      name = at[1] as string;
      values.set(name, at[2] as string);
    } else if (name) values.set(name, `${values.get(name)}\n${line}`);
    else if (line.trim())
      throw new CustomTestError(
        `Start each line with a name, as in "${method.params[0]?.name} =".`,
      );
  }
  const args = method.params.map((p) => {
    const value = values.get(p.name);
    if (!value?.trim()) throw new CustomTestError(`Give a value for ${p.name}.`);
    return checked(parse(value, `The value of ${p.name}`), p.type, `The value of ${p.name}`);
  });
  return { ctorArgs: [], calls: [{ method: method.name, args }] };
}

function parseCalls(sig: Signature, text: string): CustomTest {
  let ctorArgs: Json[] | null = null;
  const calls: CustomTest['calls'] = [];
  for (const line of text.split('\n').map((l) => l.trim())) {
    if (!line) continue;
    const at = /^(\w+)\s*\((.*)\)\s*;?$/.exec(line);
    if (!at) throw new CustomTestError(`Write one call on each line, not "${line.slice(0, 80)}".`);
    const [, name, inner] = at as unknown as [string, string, string];
    const first = ctorArgs === null && calls.length === 0;
    const params =
      first && name === sig.className
        ? sig.ctorParams
        : sig.methods.find((m) => m.name === name)?.params;
    if (!params) throw new CustomTestError(`${sig.className} has no method ${name} here.`);
    const args = parse(`[${inner}]`, `What ${name} is called with`) as Json[];
    if (args.length !== params.length)
      throw new CustomTestError(`${name} takes ${params.length} values, not ${args.length}.`);
    for (const [i, p] of params.entries()) checked(args[i] as Json, p.type, `${name}: ${p.name}`);
    if (first && name === sig.className) ctorArgs = args;
    else calls.push({ method: name, args });
  }
  if (!ctorArgs && sig.ctorParams.length)
    throw new CustomTestError(`Start with ${sig.className}(…).`);
  if (!calls.length) throw new CustomTestError('Add at least one call.');
  return { ctorArgs: ctorArgs ?? [], calls };
}

export const parseCustom = (sig: Signature, text: string): CustomTest =>
  sig.kind === 'design' ? parseCalls(sig, text) : parseFunction(sig, text);
