import { describe, expect, it } from 'vitest';
import { composeJudgedSource } from '../src';

describe('composeJudgedSource', () => {
  it('appends a C++ harness after a #line marker, keeping the candidate lines first', () => {
    expect(composeJudgedSource('cpp', 'A\nB', 'H1\nH2')).toBe(
      'A\nB\n#line 1 "tests.cpp"\nH1\nH2\n',
    );
    expect(composeJudgedSource('cpp', 'A\n', 'H\n')).toBe('A\n#line 1 "tests.cpp"\nH\n');
    expect(composeJudgedSource('cpp', '', 'H\n')).toBe('#line 1 "tests.cpp"\nH\n');
  });

  it('appends other languages after a blank line', () => {
    expect(composeJudgedSource('python', 'a = 1', 'class T: pass')).toBe(
      'a = 1\n\nclass T: pass\n',
    );
  });
});
