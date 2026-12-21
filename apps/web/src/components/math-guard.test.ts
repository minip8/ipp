import { describe, expect, it } from 'vitest';
import { isMathSpan, settledMath, splitMath } from './math-guard';

describe('isMathSpan', () => {
  it('takes $…$ with no space inside its dollars and no digit after', () => {
    expect(isMathSpan('$x^2$')).toBe(true);
    expect(isMathSpan('$5/36$', '.')).toBe(true);
    expect(isMathSpan('$5 and $', '1')).toBe(false);
    expect(isMathSpan('$MAX $', 'P')).toBe(false);
    expect(isMathSpan('$ x$')).toBe(false);
    expect(isMathSpan('$x$', '0')).toBe(false);
    expect(isMathSpan('$$')).toBe(false);
  });
});

describe('splitMath', () => {
  it('keeps prices and shell variables as text', () => {
    expect(splitMath('costs $5 and $10')).toEqual([{ kind: 'text', text: 'costs $5 and $10' }]);
    expect(splitMath('"$MAX $PERIOD"')).toEqual([{ kind: 'text', text: '"$MAX $PERIOD"' }]);
    expect(splitMath(String.raw`a \$5 fee`)).toEqual([
      { kind: 'text', text: String.raw`a \$5 fee` },
    ]);
  });
});

describe('settledMath: a streaming message without its half-written formula', () => {
  it('only ever grows as the text does (what was shown stays shown)', () => {
    const final = 'Since $P(A) = \\frac{1}{6}$ and $$E[X] = 3.5$$, it costs \\$2: `$x`.';
    let shown = '';
    for (let i = 0; i <= final.length; i++) {
      const s = settledMath(final.slice(0, i));
      expect(s.startsWith(shown)).toBe(true);
      shown = s;
    }
    expect(shown).toBe(final);
  });
});
