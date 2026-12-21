import { describe, expect, it } from 'vitest';
import { readMath, speechOf } from './math-speech';

describe('speechOf: an interviewer message as words', () => {
  it('reads fractions, binomials, roots and powers', () => {
    expect(speechOf('That gives $\\frac{5}{36}$.')).toBe('That gives 5 over 36.');
    expect(readMath('\\tfrac{1}{2} + \\dfrac{3}{4}')).toBe('1 over 2 plus 3 over 4');
    expect(readMath('\\frac{n-1}{n}')).toBe('n minus 1, all over n,');
    expect(readMath('1/6')).toBe('1 over 6');
    expect(readMath('\\binom{10}{3}')).toBe('10 choose 3');
    expect(readMath('\\sqrt{2}')).toBe('the square root of 2');
    expect(readMath('\\sqrt[3]{x}')).toBe('the cube root of x');
    expect(readMath('x^2 + y^3')).toBe('x squared plus y cubed');
    expect(readMath('2^{10}')).toBe('2 to the power of 10');
    expect(readMath('e^{-\\lambda t}')).toBe('e to the power of minus lambda t');
    expect(readMath('(a+b)^2')).toBe('the quantity a plus b, squared');
    expect(readMath('90^\\circ')).toBe('90 degrees');
  });

  it('degrades what it does not know to something harmless, never symbol by symbol', () => {
    expect(readMath('\\weirdcommand{x} + 1')).toBe('x plus 1');
    expect(readMath('\\frac{1}{')).toBe('1 over');
    expect(readMath('a & b \\\\ c')).toBe('a b, c');
    expect(readMath('}{)(]')).toBe('');
    const said = speechOf('Hmm, $\\begin{pmatrix} 1 & 0 \\end{pmatrix}$ and $\\frac{1}{2');
    expect(said).toBe('Hmm, 1 0 and 1 over 2');
    expect(speechOf('Write \\frac{1}{2} as \\alpha.')).toBe('Write 1 over 2 as alpha.');
    expect(speechOf('A $x $ pair that is not math, and an open $\\sqrt{2')).toBe(
      'A $x $ pair that is not math, and an open the square root of 2',
    );
  });
});
