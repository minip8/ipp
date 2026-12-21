import { describe, expect, it } from 'vitest';
import { homeTarget, switchHref } from './track';

describe('links', () => {
  it('switches to the same tab of the other track, keeping only the view', () => {
    expect(switchHref('/software/practice', '', 'quant')).toBe('/quant/practice');
    expect(switchHref('/software/practice', 'view=history&topic=cpp', 'quant')).toBe(
      '/quant/practice?view=history',
    );
    expect(switchHref('/quant/roadmap', 'view=maps&roadmap=probability&node=x', 'software')).toBe(
      '/software/roadmap?view=maps',
    );
    expect(switchHref('/quant/roadmap', 'path=researcher', 'software')).toBe('/software/roadmap');
    expect(switchHref('/software/interviews', 'view=history&mode=host', 'quant')).toBe(
      '/quant/interviews?mode=host&view=history',
    );
    expect(switchHref('/quant/interviews', 'path=researcher', 'software')).toBe(
      '/software/interviews',
    );
    expect(switchHref('/software/interviews', 'problem=two-sum&category=dsa', 'quant')).toBe(
      '/quant/interviews',
    );
    expect(switchHref('/software/practice', 'view=problems&problem=two-sum', 'quant')).toBe(
      '/quant/practice',
    );
    expect(switchHref('/quant/practice/drill', 'seed=4', 'software')).toBe('/software/practice');
    expect(switchHref('/quant/practice', 'view=games', 'software')).toBe('/software/practice');
    expect(switchHref('/quant/practice/games/tower', 'seed=4', 'software')).toBe(
      '/software/practice',
    );
  });
});

describe('the old pages', () => {
  it("sends the home to the remembered track's Interviews with the query", () => {
    expect(homeTarget('', 'quant')).toBe('/quant/interviews');
    expect(homeTarget('view=history', 'software')).toBe('/software/interviews?view=history');
    expect(homeTarget('mode=host&view=history', 'quant')).toBe(
      '/quant/interviews?mode=host&view=history',
    );
  });

  it('keeps a coding problem in the software track whatever was remembered', () => {
    expect(homeTarget('problem=two-sum', 'quant')).toBe('/software/interviews?problem=two-sum');
    expect(homeTarget('difficulty=medium&random=1', null)).toBe(
      '/software/interviews?difficulty=medium&random=1',
    );
    expect(homeTarget('category=dsa', 'quant')).toBe('/software/interviews?category=dsa');
  });
});
