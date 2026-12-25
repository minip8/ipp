import { describe, expect, it } from 'vitest';
import { originOf, parseOrigin, quizHref, wayBack } from './origin';

const cpp = { topic: 'cpp', title: 'C++', finished: true };

describe('the way back from a quiz', () => {
  it('leads to the page it was started on', () => {
    for (const [page, search] of [
      ['/software/roadmap', '?view=maps&roadmap=cpp&node=cpp-initialization'],
      ['/software/roadmap', '?view=maps&roadmap=cpp'],
      ['/quant/roadmap', '?path=researcher'],
      ['/quant/roadmap', ''],
    ] as const) {
      const href = quizHref('id', originOf(page, search));
      const origin = parseOrigin(new URL(href, 'https://x.test').searchParams);
      const track = page.startsWith('/quant') ? 'quant' : 'software';
      expect(wayBack(origin, cpp, track).href).toBe(`${page}${search}`);
    }
  });

  it('is the history for a finished quiz, and Practice for one still going', () => {
    expect(originOf('/software/practice', '?view=history')).toBeNull();
    expect(quizHref('id')).toBe('/quiz/id');
    expect(wayBack(null, cpp, 'software').href).toBe('/software/practice?view=history');
    expect(wayBack(null, { ...cpp, finished: false }, 'quant').href).toBe('/quant/practice');
    expect(wayBack(parseOrigin(new URLSearchParams('from=//evil.test')), cpp, 'quant').href).toBe(
      '/quant/practice?view=history',
    );
  });
});
