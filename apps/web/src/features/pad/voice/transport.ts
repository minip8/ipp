export type VoiceErrorCode =
  | 'unsupported'
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'aborted'
  | 'unknown';

export type VoiceEvents = {
  interim: (text: string) => void;
  final: (text: string) => void;
  listening: (on: boolean) => void;
  speaking: (on: boolean) => void;
  error: (code: VoiceErrorCode, message: string) => void;
};

export interface VoiceTransport {
  readonly supportsRecognition: boolean;
  readonly supportsSynthesis: boolean;
  /**
   * continuous = hands-free: what was said is sent at each pause. Otherwise push-to-talk: it is
   * sent as one once listening stops. Silences the interviewer, as the user wants to speak.
   */
  startListening(opts: { continuous: boolean }): void;
  /** With headphones the interviewer's voice does not reach the microphone, so it may stay on. */
  setHeadphones(on: boolean): void;
  stopListening(): void;
  speak(text: string): void;
  cancelSpeech(): void;
  on<K extends keyof VoiceEvents>(event: K, cb: VoiceEvents[K]): () => void;
  dispose(): void;
}

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
  length: number;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: { length: number; [i: number]: SpeechRecognitionResultLike };
};
export type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type SynthesisLike = Pick<SpeechSynthesis, 'speak' | 'cancel' | 'speaking' | 'getVoices'>;

type Deps = {
  Recognition?: new () => SpeechRecognitionLike;
  synthesis?: SynthesisLike;
  Utterance?: new (text: string) => SpeechSynthesisUtterance;
  lang?: string;
};

/** People pause while they think; this long means that they are done. */
export const SETTLE_MS = 1500;
const RESTART_MS = 250;

const joined = (...parts: string[]) =>
  parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(' ');

function browserDeps(): Deps {
  if (typeof window === 'undefined') return {};
  const w = window as unknown as Record<string, unknown>;
  return {
    Recognition: (w.SpeechRecognition ?? w.webkitSpeechRecognition) as Deps['Recognition'],
    synthesis: 'speechSynthesis' in window ? window.speechSynthesis : undefined,
    Utterance:
      typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : undefined,
    lang: navigator.language || 'en-US',
  };
}

function speakableText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' (see the code in the chat) ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_#>~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export class WebSpeechTransport implements VoiceTransport {
  private listeners: { [K in keyof VoiceEvents]: Set<VoiceEvents[K]> } = {
    interim: new Set(),
    final: new Set(),
    listening: new Set(),
    speaking: new Set(),
    error: new Set(),
  };
  private rec: SpeechRecognitionLike | null = null;
  private wantListening = false;
  private continuous = false;
  private headphones = false;
  /** What was said and not sent yet, and the part of it the recogniser may still change. */
  private said = '';
  private interim = '';
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  /** Arrived while the user was holding the microphone. */
  private unspoken: string[] = [];
  private speakingCount = 0;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly deps: Deps;

  constructor(deps: Deps = browserDeps()) {
    this.deps = deps;
  }

  get supportsRecognition() {
    return Boolean(this.deps.Recognition);
  }
  get supportsSynthesis() {
    return Boolean(this.deps.synthesis && this.deps.Utterance);
  }

  on<K extends keyof VoiceEvents>(event: K, cb: VoiceEvents[K]) {
    this.listeners[event].add(cb);
    return () => {
      this.listeners[event].delete(cb);
    };
  }

  private emit<K extends keyof VoiceEvents>(event: K, ...args: Parameters<VoiceEvents[K]>) {
    for (const cb of this.listeners[event])
      (cb as (...a: Parameters<VoiceEvents[K]>) => void)(...args);
  }

  startListening({ continuous }: { continuous: boolean }) {
    if (!this.deps.Recognition) {
      this.emit('error', 'unsupported', 'Speech recognition is not supported in this browser.');
      return;
    }
    this.wantListening = true;
    this.continuous = continuous;
    this.cancelSpeech();
    this.listen();
  }

  setHeadphones(on: boolean) {
    this.headphones = on;
    this.hearOrMute();
  }

  /** Through loudspeakers the interviewer would interrupt itself and be sent as an answer. */
  private get muted() {
    return this.speakingCount > 0 && this.continuous && !this.headphones;
  }

  private hearOrMute() {
    if (this.muted) this.rec?.stop();
    else this.listenSoon(RESTART_MS);
  }

  private listenSoon(ms: number) {
    if (!this.wantListening || this.rec) return;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => this.listen(), ms);
  }

  private listen() {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    if (!this.deps.Recognition || !this.wantListening || this.rec || this.muted) return;
    const rec = new this.deps.Recognition();
    rec.continuous = this.continuous;
    rec.interimResults = true;
    rec.lang = this.deps.lang ?? 'en-US';
    let failed = false;
    rec.onstart = () => this.emit('listening', true);
    rec.onspeechstart = () => this.bargeIn();
    rec.onresult = (e) => {
      this.interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r) continue;
        if (r.isFinal) this.said = joined(this.said, r[0].transcript);
        else this.interim += r[0].transcript;
      }
      if (this.interim.trim()) this.bargeIn();
      this.emit('interim', joined(this.said, this.interim));
      this.settle();
    };
    rec.onerror = (e) => {
      const code =
        (['not-allowed', 'no-speech', 'audio-capture', 'network', 'aborted'] as const).find(
          (c) => c === e.error,
        ) ?? 'unknown';
      if (code === 'no-speech' || code === 'aborted') return;
      failed = true;
      // Trying again may only help with the network.
      if (code !== 'network') this.wantListening = false;
      this.emit('error', code, messageFor(code, e.message));
    };
    rec.onend = () => {
      this.rec = null;
      // Not every browser turns the last words into a final result.
      this.said = joined(this.said, this.interim);
      this.interim = '';
      if (!this.wantListening) return this.finish();
      this.settle();
      // Chrome ends a session after a pause, or after about 60 s.
      this.listenSoon(this.continuous || failed ? RESTART_MS : 0);
    };
    this.rec = rec;
    try {
      rec.start();
    } catch {}
  }

  /** Hands-free: sends what was said once nothing was added to it for a while. */
  private settle() {
    if (this.settleTimer) clearTimeout(this.settleTimer);
    this.settleTimer = null;
    if (this.continuous && this.said && !this.interim.trim())
      this.settleTimer = setTimeout(() => this.send(), SETTLE_MS);
  }

  private send() {
    if (this.settleTimer) clearTimeout(this.settleTimer);
    this.settleTimer = null;
    const text = this.said;
    this.said = '';
    if (text) this.emit('final', text);
  }

  private finish() {
    this.send();
    this.emit('interim', '');
    this.emit('listening', false);
    for (const text of this.unspoken.splice(0)) this.speak(text);
  }

  stopListening() {
    this.wantListening = false;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    // stop() (not abort) lets the recogniser deliver the final result for what was said.
    if (this.rec) this.rec.stop();
    else this.finish();
  }

  private bargeIn() {
    if (this.speakingCount > 0 && !this.muted) this.cancelSpeech();
  }

  speak(text: string) {
    const { synthesis, Utterance } = this.deps;
    const clean = speakableText(text);
    if (!synthesis || !Utterance || !clean) return;
    if (this.wantListening && !this.continuous) {
      this.unspoken.push(text);
      return;
    }
    const u = new Utterance(clean);
    u.lang = this.deps.lang ?? 'en-US';
    u.rate = 1.04;
    const voice = pickVoice(synthesis.getVoices(), u.lang);
    if (voice) u.voice = voice;
    u.onstart = () => {
      this.speakingCount++;
      if (this.speakingCount === 1) this.emit('speaking', true);
      this.hearOrMute();
    };
    const done = () => {
      this.speakingCount = Math.max(0, this.speakingCount - 1);
      if (this.speakingCount === 0) this.emit('speaking', false);
      this.hearOrMute();
    };
    u.onend = done;
    u.onerror = done;
    synthesis.speak(u);
  }

  cancelSpeech() {
    this.unspoken = [];
    this.deps.synthesis?.cancel();
    if (this.speakingCount > 0) {
      this.speakingCount = 0;
      this.emit('speaking', false);
      this.hearOrMute();
    }
  }

  dispose() {
    this.wantListening = false;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    if (this.settleTimer) clearTimeout(this.settleTimer);
    this.unspoken = [];
    this.rec?.abort();
    this.rec = null;
    this.cancelSpeech();
    for (const set of Object.values(this.listeners)) set.clear();
  }
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: string) {
  const base = lang.split('-')[0];
  const same = voices.filter((v) => v.lang === lang || v.lang.startsWith(`${base}-`));
  return (
    same.find((v) => /natural|neural|google|samantha|daniel/i.test(v.name)) ??
    same.find((v) => v.default) ??
    same[0]
  );
}

function messageFor(code: VoiceErrorCode, fallback?: string) {
  switch (code) {
    case 'not-allowed':
      return 'Microphone access was blocked. Allow it in the browser’s site settings to talk.';
    case 'audio-capture':
      return 'No microphone was found.';
    case 'network':
      return 'Speech recognition needs a network connection in this browser.';
    default:
      return fallback || 'Speech recognition stopped unexpectedly.';
  }
}
