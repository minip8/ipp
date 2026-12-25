import { describe, expect, it } from 'vitest';
import { safeNext, withNext } from './auth';

describe('safeNext', () => {
  it('keeps same-origin paths', () => {
    expect(safeNext('/pads/abc?x=1#y')).toBe('/pads/abc?x=1#y');
    expect(safeNext('/quiz')).toBe('/quiz');
  });

  it('rejects values a browser would turn into a protocol-relative URL', () => {
    for (const v of [
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r/evil.example',
      '/\\evil.example',
      '/\\/evil.example',
      '/\u0000/evil.example',
    ]) {
      expect(safeNext(v)).toBe('/dashboard');
    }
  });

  it('never returns something that resolves off-origin', () => {
    for (const v of ['/.//evil.example', '/%2F/evil.example', '/a/../../evil.example']) {
      const out = safeNext(v);
      expect(new URL(out, 'https://app.example').origin).toBe('https://app.example');
    }
  });
});

describe('withNext', () => {
  it('carries only a destination on this site', () => {
    expect(withNext('/sign-in', '/connect?code=A&b=c')).toBe(
      '/sign-in?next=%2Fconnect%3Fcode%3DA%26b%3Dc',
    );
    expect(withNext('/sign-in', '//evil.example')).toBe('/sign-in?next=%2Fdashboard');
    expect(withNext('/sign-in', null)).toBe('/sign-in');
  });
});
