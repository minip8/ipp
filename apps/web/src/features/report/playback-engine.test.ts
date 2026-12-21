import { type Playback, YDOC } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { PlaybackEngine } from './playback-engine';

const T0 = Date.parse('2026-11-20T15:00:00.000Z');
const at = (sec: number) => new Date(T0 + sec * 1000).toISOString();

function history(n: number): Playback['updates'] {
  const doc = new Y.Doc();
  const out: Playback['updates'] = [];
  let sec = 0;
  doc.on('update', (u: Uint8Array) => {
    out.push({ seq: out.length + 1, at: at(sec), update: Buffer.from(u).toString('base64') });
  });
  for (let i = 1; i <= n; i++) {
    sec = i * 10;
    doc.getText(YDOC.code('python')).insert(i - 1, 'x');
  }
  return out;
}

describe('PlaybackEngine', () => {
  it('reconstructs the text after any number of updates', () => {
    const engine = new PlaybackEngine(history(50), 8);
    for (const n of [0, 1, 7, 8, 9, 33, 50]) {
      engine.seek(n);
      expect(engine.code('python')).toBe('x'.repeat(n));
    }
  });

  it('moves backward from the nearest snapshot instead of replaying from zero', () => {
    const engine = new PlaybackEngine(history(40), 10);
    engine.seek(40);
    const before = engine.appliedTotal;
    engine.seek(23);
    expect(engine.code('python')).toBe('x'.repeat(23));
    expect(engine.appliedTotal - before).toBe(3);
    engine.seek(5);
    expect(engine.code('python')).toBe('x'.repeat(5));
  });
});
