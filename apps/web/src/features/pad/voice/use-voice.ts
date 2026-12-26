'use client';
import type { Message, QuantRoundView } from '@ipp/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { storage } from '@/lib/storage';
import { spokenText } from '../questions';
import { type VoiceErrorCode, type VoiceTransport, WebSpeechTransport } from './transport';

export type VoiceMode = 'push' | 'handsfree';

export function useVoice({
  enabled,
  messages,
  round = null,
  onUtterance,
  transportFactory = () => new WebSpeechTransport(),
}: {
  enabled: boolean;
  messages: Message[];
  round?: QuantRoundView | null;
  onUtterance: (text: string) => void;
  transportFactory?: () => VoiceTransport;
}) {
  const [transport, setTransport] = useState<VoiceTransport | null>(null);
  const [mode, setModeState] = useState<VoiceMode>(() =>
    storage.get<VoiceMode>('ipp:voice-mode', 'push'),
  );
  const [headphones, setHeadphonesState] = useState(() =>
    storage.get<boolean>('ipp:voice-headphones', false),
  );
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<{ code: VoiceErrorCode; message: string } | null>(null);
  const onUtteranceRef = useRef(onUtterance);
  onUtteranceRef.current = onUtterance;
  const roundRef = useRef(round);
  roundRef.current = round;
  // Everything already in the transcript when the pad opens is history, never read aloud.
  const spoken = useRef<Set<string>>(null as unknown as Set<string>);
  spoken.current ??= new Set(messages.map((m) => m.id));

  // biome-ignore lint/correctness/useExhaustiveDependencies: the transport is created once per mount
  useEffect(() => {
    const t = transportFactory();
    t.setHeadphones(headphones);
    setTransport(t);
    const offs = [
      t.on('interim', setInterim),
      t.on('final', (text) => {
        setInterim('');
        onUtteranceRef.current(text);
      }),
      t.on('listening', setListening),
      t.on('speaking', setSpeaking),
      t.on('error', (code, message) => setError({ code, message })),
    ];
    return () => {
      for (const off of offs) off();
      t.dispose();
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      spoken.current = new Set(messages.map((m) => m.id));
      transport?.cancelSpeech();
      transport?.stopListening();
      return;
    }
    for (const m of messages) {
      if (spoken.current.has(m.id)) continue;
      spoken.current.add(m.id);
      if (m.role === 'interviewer') transport?.speak(spokenText(m, roundRef.current));
    }
  }, [enabled, messages, transport]);

  const setMode = useCallback(
    (m: VoiceMode) => {
      setModeState(m);
      storage.set('ipp:voice-mode', m);
      transport?.stopListening();
    },
    [transport],
  );

  const setHeadphones = useCallback(
    (on: boolean) => {
      setHeadphonesState(on);
      storage.set('ipp:voice-headphones', on);
      transport?.setHeadphones(on);
    },
    [transport],
  );

  const start = useCallback(() => {
    setError(null);
    transport?.startListening({ continuous: mode === 'handsfree' });
  }, [transport, mode]);
  const stop = useCallback(() => transport?.stopListening(), [transport]);
  const toggle = useCallback(() => (listening ? stop() : start()), [listening, start, stop]);

  return {
    supported: {
      recognition: transport?.supportsRecognition ?? true,
      synthesis: transport?.supportsSynthesis ?? true,
    },
    mode,
    setMode,
    headphones,
    setHeadphones,
    listening,
    speaking,
    interim,
    error,
    start,
    stop,
    toggle,
    stopSpeaking: () => transport?.cancelSpeech(),
  };
}
