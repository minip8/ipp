import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type SpeechRecognitionLike, WebSpeechTransport } from './transport';

class FakeRec implements SpeechRecognitionLike {
  static last: FakeRec | null = null;
  continuous = false;
  interimResults = false;
  lang = '';
  onresult: SpeechRecognitionLike['onresult'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onend: SpeechRecognitionLike['onend'] = null;
  onstart: SpeechRecognitionLike['onstart'] = null;
  onspeechstart: SpeechRecognitionLike['onspeechstart'] = null;
  started = 0;
  constructor() {
    FakeRec.last = this;
  }
  start() {
    this.started++;
    this.onstart?.();
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }
  result(text: string, isFinal: boolean) {
    this.onresult?.({
      resultIndex: 0,
      results: { length: 1, 0: { isFinal, length: 1, 0: { transcript: text } } },
    });
  }
}

class FakeUtterance {
  lang = '';
  rate = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

function make() {
  const spoken: FakeUtterance[] = [];
  const synthesis = {
    speaking: false,
    speak: vi.fn((u: FakeUtterance) => {
      spoken.push(u);
      u.onstart?.();
    }),
    cancel: vi.fn(),
    getVoices: () => [],
  };
  const t = new WebSpeechTransport({
    Recognition: FakeRec,
    synthesis: synthesis as never,
    Utterance: FakeUtterance as never,
    lang: 'en-US',
  });
  return { t, synthesis, spoken };
}

describe('WebSpeechTransport', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('barges in: user speech cancels the interviewer', () => {
    const { t, synthesis } = make();
    const speaking: boolean[] = [];
    t.on('speaking', (s) => speaking.push(s));
    t.speak('Let me ask you about **edge cases**.');
    expect(speaking).toEqual([true]);
    t.startListening({ continuous: true });
    FakeRec.last?.result('wait', false);
    expect(synthesis.cancel).toHaveBeenCalled();
    expect(speaking).toEqual([true, false]);
  });

  it('restarts hands-free recognition when the browser ends the session', () => {
    const { t } = make();
    t.startListening({ continuous: true });
    const first = FakeRec.last;
    first?.onend?.();
    vi.advanceTimersByTime(300);
    expect(FakeRec.last).not.toBe(first);
    expect(FakeRec.last?.continuous).toBe(true);
    t.stopListening();
  });

  it('keeps push-to-talk recognition running while the button is held', () => {
    const { t } = make();
    const finals: string[] = [];
    t.on('final', (text) => finals.push(text));
    t.startListening({ continuous: false });
    const first = FakeRec.last;
    first?.result('so the cache', true);
    first?.onend?.();
    vi.advanceTimersByTime(300);
    expect(FakeRec.last).not.toBe(first);
    FakeRec.last?.result('invalidates on write', true);
    expect(finals).toEqual([]);
    t.stopListening();
    expect(finals).toEqual(['so the cache invalidates on write']);
  });
});
