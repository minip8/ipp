import { describe, expect, it } from 'vitest';
import { MessageStream, TurnJsonReader } from '../src/quant/stream';
import { parseTurn, sayOf } from '../src/quant/turn';

const SPLITS_TIMEOUT = 30_000;

function* splits(raw: string): Generator<string[]> {
  for (let i = 0; i <= raw.length; i++) yield [raw.slice(0, i), raw.slice(i)];
  for (let i = 1; i < raw.length; i++)
    for (let j = i + 1; j < raw.length; j++) yield [raw.slice(0, i), raw.slice(i, j), raw.slice(j)];
}

const TRICKY = [
  '{"reason":"r \\"q\\" \\\\ {x}",',
  '"extra":{"a":[1,"}\\"]",{"b":null}],"c":true},',
  '"action":"hint","hint_rung":1,',
  '"messages":"decoy \\"message\\"",',
  '"message":"Try $\\\\frac{5}{36}$ \\u00e9 \\u2014 \\\\$10 \\\\\\\\ x\\nnext \\ud83d\\ude00 \\"quoted\\" \\/ end",',
  '"score":0.5,"summary":"S {not} [json]","note":""}',
].join('');

describe('reading a turn as it streams', () => {
  it(
    'decodes action and message exactly as JSON.parse does, wherever the pieces are cut',
    () => {
      const want = JSON.parse(TRICKY) as { action: string; message: string };
      expect(want.message).toContain('\\frac{5}{36}');
      expect(want.message).toContain('😀');
      for (const pieces of splits(TRICKY)) {
        const r = new TurnJsonReader();
        for (const p of pieces) r.push(p);
        if (r.action !== want.action || r.message !== want.message || !r.messageDone || !r.done)
          throw new Error(`cut as ${JSON.stringify(pieces)}: ${JSON.stringify(r.message)}`);
      }
      const one = new TurnJsonReader();
      for (const c of TRICKY) one.push(c);
      expect(one.message).toBe(want.message);
    },
    SPLITS_TIMEOUT,
  );

  it('never throws on malformed input; it just stops producing text', () => {
    for (const raw of [
      '',
      '}{',
      '{"action":',
      '{"action":"st',
      '{"a"::"b",,}',
      '\\u',
      '{"message":"\\u',
    ]) {
      const r = new TurnJsonReader();
      expect(() => r.push(raw)).not.toThrow();
    }
    const cut = new TurnJsonReader();
    cut.push('{"action":"stay","message":"Half a sen');
    expect([cut.message, cut.messageDone]).toEqual(['Half a sen', false]);
  });
});

describe('what of a streaming message is shown', () => {
  const streamed = (pieces: string[]) => {
    const s = new MessageStream();
    let out = '';
    const seen: string[] = [];
    for (const p of pieces) {
      out += s.push(p);
      seen.push(out);
    }
    return { out, seen };
  };

  it(
    'shows the posted message in the end, only ever appending, wherever the pieces are cut',
    () => {
      const final = sayOf((parseTurn(TRICKY) as { message: string }).message);
      for (const pieces of splits(TRICKY)) {
        const { out, seen } = streamed(pieces);
        if (out !== final)
          throw new Error(`cut as ${JSON.stringify(pieces)}: ${JSON.stringify(out)}`);
        for (const s of seen)
          if (!final.startsWith(s)) throw new Error(`showed ${JSON.stringify(s)}`);
      }
    },
    SPLITS_TIMEOUT,
  );
});
