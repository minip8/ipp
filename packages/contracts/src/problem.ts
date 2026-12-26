import { z } from 'zod';
import { Identifier, IsoDate, Json, LANGUAGES, Language, Slug } from './common';
import { ProblemCompanies, ProblemCompany } from './company';
import { ProblemCategory } from './taxonomy';

/**
 * Language-neutral value types for method signatures.
 *
 *   JSON encoding      int/long/double -> number, bool -> boolean, string -> string,
 *                      char -> 1-char string, array/list -> array, void -> null
 *   C++                int, long long, double, bool, string, char, vector<T> (array and list)
 *   Java               int, long, double, boolean, String, char; array -> T[]; list -> List<Boxed>
 *   Python             int, int, float, bool, str, str, list[T]
 *
 * `array` vs `list` only differs in Java (T[] vs List<T>), so problems can use the idiomatic form.
 * long values in tests must stay within the JS safe-integer range.
 */
const PRIMITIVES = ['int', 'long', 'double', 'bool', 'string', 'char', 'void'] as const;
type Primitive = (typeof PRIMITIVES)[number];
export type Ty = Primitive | { array: Ty } | { list: Ty };
export const Ty: z.ZodType<Ty> = z.lazy(() =>
  z.union([z.enum(PRIMITIVES), z.strictObject({ array: Ty }), z.strictObject({ list: Ty })]),
);

/** Whether a value can be passed to, or returned from, a method as this type. */
export function fitsType(type: Ty, value: Json): boolean {
  if (typeof type === 'object') {
    const item = 'array' in type ? type.array : type.list;
    return Array.isArray(value) && value.every((v) => fitsType(item, v));
  }
  switch (type) {
    case 'int':
      return typeof value === 'number' && (value | 0) === value;
    case 'long':
      return Number.isSafeInteger(value);
    case 'double':
      return Number.isFinite(value);
    case 'bool':
      return typeof value === 'boolean';
    case 'string':
      return typeof value === 'string';
    case 'char':
      return typeof value === 'string' && value.length === 1;
    case 'void':
      return value === null;
  }
}

export function tyName(t: Ty): string {
  if (typeof t === 'string') return t;
  return 'array' in t ? `${tyName(t.array)}[]` : `list<${tyName(t.list)}>`;
}

export const Param = z.object({ name: Identifier, type: Ty });
export type Param = z.infer<typeof Param>;

export const Compare = z.enum(['exact', 'unordered', 'unordered_deep']);
export type Compare = z.infer<typeof Compare>;

export const Method = z.object({
  name: Identifier,
  params: z.array(Param),
  returns: Ty,
  compare: Compare.default('exact'),
});
export type Method = z.infer<typeof Method>;

export const ProblemSignature = z
  .object({
    className: Identifier,
    kind: z.enum(['function', 'design']),
    ctorParams: z.array(Param).default([]),
    methods: z.array(Method).min(1),
  })
  .refine((s) => s.kind === 'design' || (s.methods.length === 1 && s.ctorParams.length === 0), {
    message: 'function problems have exactly one method and no constructor parameters',
  });
export type ProblemSignature = z.infer<typeof ProblemSignature>;

export const Call = z.object({ method: Identifier, args: z.array(Json) });
export type Call = z.infer<typeof Call>;

export const TestCase = z.object({
  id: z.string().min(1).max(40),
  hidden: z.boolean(),
  ctorArgs: z.array(Json).default([]),
  calls: z.array(Call).min(1),
  expected: z.array(Json),
  explanation: z.string().optional(),
});
export type TestCase = z.infer<typeof TestCase>;

export const Difficulty = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof Difficulty>;

export const ProblemLimits = z.object({
  timeMs: z.int().min(100).max(10_000).default(1000),
  memoryMb: z.int().min(64).max(1024).default(256),
});
export type ProblemLimits = z.infer<typeof ProblemLimits>;

const REQUIRED_SOLUTION_LANGUAGES: readonly Language[] = ['cpp', 'python'];

const ProblemLanguages = z
  .array(Language)
  .min(1)
  .refine((ls) => new Set(ls).size === ls.length, { message: 'languages must not repeat' })
  .transform((ls) => LANGUAGES.filter((l) => ls.includes(l)));

const PerLanguage = z.partialRecord(Language, z.string());

const ProblemFields = z.object({
  slug: Slug,
  title: z.string().max(120),
  difficulty: Difficulty,
  category: ProblemCategory,
  tags: z.array(Slug),
  companies: ProblemCompanies.default([]),
  statement: z.string(),
  /**
   * The class the tests call. With a `harness` this is the harness's class, which drives the
   * candidate's own code; the candidate does not write it.
   */
  signature: ProblemSignature,
  limits: ProblemLimits.default({ timeMs: 1000, memoryMb: 256 }),
  /**
   * The languages the problem can be solved in; absent = all. A problem that cannot be stated
   * language-neutrally (a C++ template with move semantics, say) offers only the one it needs.
   */
  languages: ProblemLanguages.default([...LANGUAGES]),
  /** Editor starter code per language, instead of the scaffold generated from the signature. */
  starterCode: PerLanguage.default({}),
  /**
   * Server-only. Test code appended after the candidate's source for judged runs
   * (`composeJudgedSource`): it defines `signature.className` and exercises the candidate's
   * code. Self-contained (its own includes, qualified names) and without an entry point.
   */
  harness: PerLanguage.default({}),
  tests: z.array(TestCase).min(1),
  /**
   * Server-only. Given to the AI interviewer, never to the browser: intended approaches and
   * complexity, common wrong turns, a ladder of progressively stronger hints, follow-up questions.
   */
  interviewerNotes: z.string(),
  /**
   * Server-only. Each must pass every test; verified through the real judge in CI. Required for
   * every offered language in REQUIRED_SOLUTION_LANGUAGES, optional for the other offered ones,
   * absent for languages the problem does not offer. With a harness, a reference solution is
   * the candidate-side code only (the harness is appended as for the candidate).
   */
  referenceSolutions: PerLanguage,
  source: z
    .object({ name: z.string(), url: z.url().optional(), license: z.string().optional() })
    .optional(),
});

export const ProblemContent = ProblemFields.superRefine((p, ctx) => {
  const offered = new Set<Language>(p.languages);
  const missing = REQUIRED_SOLUTION_LANGUAGES.filter(
    (l) => offered.has(l) && p.referenceSolutions[l] === undefined,
  );
  if (missing.length)
    ctx.addIssue({
      code: 'custom',
      path: ['referenceSolutions'],
      message: `${missing.join(' and ')} reference solution${missing.length > 1 ? 's are' : ' is'} required`,
    });
  // The generated scaffold would be the harness class, which the candidate does not write.
  for (const l of Object.keys(p.harness) as Language[]) {
    if (p.starterCode[l] === undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['starterCode', l],
        message: `a problem with a ${l} harness needs ${l} starter code`,
      });
  }
  for (const field of ['referenceSolutions', 'starterCode', 'harness'] as const) {
    for (const l of Object.keys(p[field]) as Language[]) {
      if (!offered.has(l))
        ctx.addIssue({
          code: 'custom',
          path: [field, l],
          message: `${l} is not one of the problem's languages (${p.languages.join(', ')})`,
        });
    }
  }
});
export type ProblemContent = z.infer<typeof ProblemContent>;

/**
 * What the VS Code extension downloads: hidden tests, harness and interviewer notes included,
 * because it runs them on the user's machine. Never the reference solutions.
 */
export const EditorProblem = ProblemFields.omit({ referenceSolutions: true });
export type EditorProblem = z.infer<typeof EditorProblem>;

export const ProblemSummary = z.object({
  slug: Slug,
  title: z.string(),
  difficulty: Difficulty,
  category: ProblemCategory,
  tags: z.array(z.string()),
  companies: z.array(ProblemCompany).default([]),
  languages: z
    .array(Language)
    .min(1)
    .default([...LANGUAGES]),
});
export type ProblemSummary = z.infer<typeof ProblemSummary>;

/**
 * Where the signed-in user stands on a library problem, from their own pads and runs:
 *  solved     they have an accepted submission on it (any pad, any language)
 *  attempted  they ran code on it, or started a practice interview on it, without solving it
 *  new        neither (never sent: a problem missing from `ProblemProgress` is new)
 */
export const ProblemStatus = z.enum(['new', 'attempted', 'solved']);
export type ProblemStatus = z.infer<typeof ProblemStatus>;

export const ProblemProgress = z.array(
  z.object({
    slug: Slug,
    status: ProblemStatus.exclude(['new']),
    lastActivityAt: IsoDate,
  }),
);
export type ProblemProgress = z.infer<typeof ProblemProgress>;

/**
 * What the browser may see: no hidden tests, notes, reference solutions or harness.
 * `scaffolds` is the editor's starting code per language: the problem's starter code where it has
 * one, otherwise generated from the signature (`problemScaffolds`).
 */
export const ProblemDetail = ProblemSummary.extend({
  statement: z.string(),
  signature: ProblemSignature,
  /** The signature is the test harness's class, not one the candidate writes. */
  hasHarness: z.boolean().default(false),
  limits: ProblemLimits,
  sampleTests: z.array(TestCase),
  hiddenTestCount: z.int(),
  scaffolds: z.record(Language, z.string()),
});
export type ProblemDetail = z.infer<typeof ProblemDetail>;
