import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTLE_MS, type SpeechRecognitionLike, WebSpeechTransport } from './transport';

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
  stopped = false;
  constructor() {
    FakeRec.last = this;
  }
  start() {
    this.started++;
    this.onstart?.();
  }
  stop() {
    this.stopped = true;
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

  it('with headphones, user speech cancels the interviewer', () => {
    const { t, synthesis } = make();
    const speaking: boolean[] = [];
    t.on('speaking', (s) => speaking.push(s));
    t.setHeadphones(true);
    t.startListening({ continuous: true });
    t.speak('Let me ask you about **edge cases**.');
    expect(speaking).toEqual([true]);
    synthesis.cancel.mockClear();
    FakeRec.last?.result('wait', false);
    expect(synthesis.cancel).toHaveBeenCalled();
    expect(speaking).toEqual([true, false]);
  });

  it('without headphones, hands-free does not listen while the interviewer speaks', () => {
    const { t, spoken } = make();
    t.startListening({ continuous: true });
    const before = FakeRec.last;
    t.speak('What is the complexity?');
    expect(before?.stopped).toBe(true);
    vi.advanceTimersByTime(5000);
    expect(FakeRec.last).toBe(before);
    spoken[0]?.onend?.();
    vi.advanceTimersByTime(300);
    expect(FakeRec.last).not.toBe(before);
    t.stopListening();
  });

  it('sends one message for a held microphone, whatever the pauses', () => {
    const { t, spoken } = make();
    const sent: string[] = [];
    t.on('final', (x) => sent.push(x));
    t.startListening({ continuous: false });
    FakeRec.last?.result('I would sort it', true);
    FakeRec.last?.onend?.();
    vi.advanceTimersByTime(5000);
    t.speak('Take your time.');
    expect(spoken).toHaveLength(0);
    FakeRec.last?.result('and then use', true);
    FakeRec.last?.onend?.();
    vi.advanceTimersByTime(10);
    FakeRec.last?.result('two pointers', false);
    expect(sent).toEqual([]);
    t.stopListening();
    expect(sent).toEqual(['I would sort it and then use two pointers']);
    expect(spoken).toHaveLength(1);
  });

  it('hands-free sends once the user has been silent for a while', () => {
    const { t } = make();
    const sent: string[] = [];
    t.on('final', (x) => sent.push(x));
    t.startListening({ continuous: true });
    FakeRec.last?.result('first', true);
    vi.advanceTimersByTime(SETTLE_MS - 100);
    FakeRec.last?.result('sec', false);
    vi.advanceTimersByTime(SETTLE_MS + 100);
    FakeRec.last?.result('second', true);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(sent).toEqual(['first second']);
    t.stopListening();
    expect(sent).toHaveLength(1);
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
});
