/**
 * Target number's solver: every way of combining four numbers with +, −, × and ÷ (exact, over the
 * rationals), the distinct solutions for a target, how hard a puzzle is from them, and how an
 * expression is written with only the brackets it needs.
 */
import {
  type TargetNumberOp,
  type TargetNumberRat,
  targetNumberApply,
  targetNumberRat,
} from '@ipp/contracts';

export type Expr =
  | { kind: 'num'; v: TargetNumberRat }
  | {
      kind: 'op';
      v: TargetNumberRat;
      op: TargetNumberOp;
      l: Expr;
      r: Expr;
      /** Somewhere in it a ÷ / a value that is not a whole number / a negative value. */
      div: boolean;
      frac: boolean;
      neg: boolean;
    };

const num = (n: number): Expr => ({ kind: 'num', v: targetNumberRat(n) });

function combine(l: Expr, op: TargetNumberOp, r: Expr): Expr | null {
  const v = targetNumberApply(l.v, op, r.v);
  if (!v) return null;
  const flags = (e: Expr) => (e.kind === 'op' ? e : { div: false, frac: false, neg: false });
  const a = flags(l);
  const b = flags(r);
  return {
    kind: 'op',
    v,
    op,
    l,
    r,
    div: op === '/' || a.div || b.div,
    frac: v.d !== 1 || a.frac || b.frac,
    neg: v.n < 0 || a.neg || b.neg,
  };
}

const OP_CODES: readonly TargetNumberOp[] = ['+', '-', '*', '/'];

/**
 * Every expression that uses each of four numbers once (3,888 of them), enumerated fast: values
 * are kept as unreduced fractions in typed arrays (with four numbers of at most 25 they stay far
 * inside exact integers), and a tree is built only for the expressions asked for.
 */
export class Expressions {
  private readonly n = new Float64Array(4600);
  private readonly d = new Float64Array(4600);
  private readonly op = new Int8Array(4600);
  private readonly l = new Int16Array(4600);
  private readonly r = new Int16Array(4600);
  private size = 0;
  private readonly finals: number[] = [];

  constructor(numbers: readonly number[]) {
    if (numbers.length !== 4) throw new Error('four numbers');
    const leaves = numbers.map((x) => this.node(x, 1, -1, -1, -1));
    this.expand(leaves, leaves.length);
  }

  private node(n: number, d: number, op: number, l: number, r: number) {
    const i = this.size++;
    this.n[i] = n;
    this.d[i] = d;
    this.op[i] = op;
    this.l[i] = l;
    this.r[i] = r;
    return i;
  }

  private combine(a: number, code: number, b: number): number {
    const an = this.n[a] as number;
    const ad = this.d[a] as number;
    const bn = this.n[b] as number;
    const bd = this.d[b] as number;
    if (code === 0) return this.node(an * bd + bn * ad, ad * bd, code, a, b);
    if (code === 1) return this.node(an * bd - bn * ad, ad * bd, code, a, b);
    if (code === 2) return this.node(an * bn, ad * bd, code, a, b);
    if (bn === 0) return -1;
    return bn < 0
      ? this.node(-an * bd, -ad * bn, code, a, b)
      : this.node(an * bd, ad * bn, code, a, b);
  }

  /** Pairs every two items in every way, down to one; `items` is reused in place. */
  private expand(items: number[], count: number) {
    if (count === 1) {
      this.finals.push(items[0] as number);
      return;
    }
    for (let i = 0; i < count; i++)
      for (let j = i + 1; j < count; j++) {
        const a = items[i] as number;
        const b = items[j] as number;
        // The rest first, then the new node.
        const next: number[] = [];
        for (let k = 0; k < count; k++) if (k !== i && k !== j) next.push(items[k] as number);
        const at = next.length;
        for (let c = 0; c < 6; c++) {
          // a + b, a × b, a − b, b − a, a ÷ b, b ÷ a
          const swap = c === 3 || c === 5;
          const e = this.combine(swap ? b : a, c < 2 ? c * 2 : c < 4 ? 1 : 3, swap ? a : b);
          if (e < 0) continue;
          next[at] = e;
          this.expand(next, at + 1);
        }
      }
  }

  /** The whole numbers from `lo` to `hi` some expression makes. */
  integersIn(lo: number, hi: number): number[] {
    const out = new Set<number>();
    for (const i of this.finals) {
      const n = this.n[i] as number;
      const d = this.d[i] as number;
      if (n % d === 0) {
        const v = n / d;
        if (v >= lo && v <= hi) out.add(v);
      }
    }
    return [...out].sort((x, y) => x - y);
  }

  private tree(i: number): Expr {
    const code = this.op[i] as number;
    if (code < 0) return num(this.n[i] as number);
    return combine(
      this.tree(this.l[i] as number),
      OP_CODES[code] as TargetNumberOp,
      this.tree(this.r[i] as number),
    ) as Expr;
  }

  /** The distinct solutions for `target`. */
  solve(target: number): Solved {
    const seen = new Map<string, Expr>();
    for (const i of this.finals) {
      if (this.n[i] !== target * (this.d[i] as number)) continue;
      const e = this.tree(i);
      const key = canonical(e);
      if (!seen.has(key)) seen.set(key, e);
    }
    const solutions = [...seen.values()];
    const all = (f: 'div' | 'frac') =>
      solutions.length > 0 && solutions.every((x) => x.kind === 'op' && x[f]);
    return { solutions, needsDivision: all('div'), needsFraction: all('frac') };
  }
}

/**
 * A form that is the same for expressions that differ only by the order of + and × operands or
 * by regrouping: a − (b − c) and a − b + c are one solution.
 */
export function canonical(e: Expr): string {
  if (e.kind === 'num') return `${e.v.n}`;
  const additive = e.op === '+' || e.op === '-';
  const pos: string[] = [];
  const neg: string[] = [];
  const gather = (x: Expr, sign: boolean) => {
    if (
      x.kind === 'op' &&
      (additive ? x.op === '+' || x.op === '-' : x.op === '*' || x.op === '/')
    ) {
      gather(x.l, sign);
      gather(x.r, x.op === '+' || x.op === '*' ? sign : !sign);
    } else (sign ? pos : neg).push(canonical(x));
  };
  gather(e, true);
  pos.sort();
  neg.sort();
  return additive ? `(${pos.join('+')}-${neg.join('-')})` : `[${pos.join('*')}/${neg.join('/')}]`;
}

export interface Solved {
  /** The distinct solutions. */
  solutions: Expr[];
  /** Every solution divides somewhere. */
  needsDivision: boolean;
  /** Every solution passes through a fraction. */
  needsFraction: boolean;
}

export const solve = (numbers: readonly number[], target: number) =>
  new Expressions(numbers).solve(target);

/** What grading a puzzle needs of its solutions. */
export interface Summary {
  /** Distinct solutions (0: none). */
  count: number;
  needsDivision: boolean;
  needsFraction: boolean;
}

export const summaryOfSolved = (s: Solved): Summary => ({
  count: s.solutions.length,
  needsDivision: s.needsDivision,
  needsFraction: s.needsFraction,
});

/**
 * Memos by the sorted numbers (and target): the same sets of four recur all the time, in a run
 * and across runs (there are only 1,820 sets of four numbers from 1 to 13). Cleared when large.
 */
const MEMO_LIMIT = 100_000;
const summaries = new Map<string, Summary>();
const reachables = new Map<string, number[]>();
const setKey = (numbers: readonly number[]) => [...numbers].sort((a, b) => a - b).join(',');
function remember<V>(memo: Map<string, V>, key: string, make: () => V): V {
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  if (memo.size >= MEMO_LIMIT) memo.clear();
  const v = make();
  memo.set(key, v);
  return v;
}

/** The summary of a puzzle's solutions; `exprs` gives the enumeration when it is not memoized. */
export const summaryOf = (
  numbers: readonly number[],
  target: number,
  exprs: () => Expressions = () => new Expressions(numbers),
): Summary =>
  remember(summaries, `${setKey(numbers)}=${target}`, () => summaryOfSolved(exprs().solve(target)));

/** The whole numbers from `lo` to `hi` the numbers can make. */
export const reachableIn = (
  numbers: readonly number[],
  lo: number,
  hi: number,
  exprs: () => Expressions = () => new Expressions(numbers),
): number[] =>
  remember(reachables, `${setKey(numbers)}:${lo}-${hi}`, () => exprs().integersIn(lo, hi));

/**
 * How hard a puzzle is: fewer solutions are harder, and so is one that needs a division, more
 * so one that needs a fraction on the way. Unsolvable is Infinity.
 */
export function difficulty(s: Summary): number {
  if (s.count === 0) return Number.POSITIVE_INFINITY;
  return 10 / Math.sqrt(s.count) + (s.needsDivision ? 4 : 0) + (s.needsFraction ? 4 : 0);
}

// ---------------------------------------------------------------- writing expressions

const SYMBOL: Record<TargetNumberOp, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };
export const opSymbol = (op: TargetNumberOp) => SYMBOL[op];
const PREC: Record<TargetNumberOp, number> = { '+': 1, '-': 1, '*': 2, '/': 2 };

/** `8/3`, `−2`: a value as the screen writes it. */
export const formatValue = (v: TargetNumberRat) =>
  `${v.n < 0 ? '−' : ''}${Math.abs(v.n)}${v.d === 1 ? '' : `/${v.d}`}`;

/** An expression with only the brackets it needs: `(8 − 2) × (7 − 3)`, `8 ÷ (3 − 8 ÷ 3)`. */
export function formatExpr(e: Expr, tidy = false): string {
  if (e.kind === 'num') return formatValue(e.v);
  const p = PREC[e.op];
  // Tidy: a lone number before a bracket on + and × (5 × (5 − 1 ÷ 5), not (5 − 1 ÷ 5) × 5).
  if (tidy && (e.op === '+' || e.op === '*') && e.l.kind === 'op' && e.r.kind === 'num')
    return formatExpr({ ...e, l: e.r, r: e.l }, tidy);
  const side = (x: Expr, right: boolean) => {
    const s = formatExpr(x, tidy);
    if (x.kind === 'num') return x.v.n < 0 ? `(${s})` : s;
    const q = PREC[x.op];
    const wrap = q < p || (right && q === p && (e.op === '-' || e.op === '/'));
    return wrap ? `(${s})` : s;
  };
  return `${side(e.l, false)} ${SYMBOL[e.op]} ${side(e.r, true)}`;
}

/** The solution to show: whole numbers and no negatives where it can, then the shortest. */
export function simplest(solutions: readonly Expr[]): Expr | null {
  const cost = (e: Expr) =>
    e.kind === 'num'
      ? 0
      : (e.frac ? 1000 : 0) + (e.neg ? 300 : 0) + (e.div ? 100 : 0) + formatExpr(e, true).length;
  let best: Expr | null = null;
  for (const s of solutions) if (!best || cost(s) < cost(best)) best = s;
  return best;
}

export { combine as combineExpr, num as numExpr };
