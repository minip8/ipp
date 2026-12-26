import { useEffect, useRef, useState } from 'react';
import { incomingMessages } from './layout';
import { usePad } from './session';
import { heading } from './top-bar';

// The tab's title is all that is seen of a pad in the background, and everything here writes it.
let usual: string | null = null;
let news: string | null = null;
const show = () => {
  const title = news ?? usual;
  if (title !== null) document.title = title;
};

/** Shown until the reader is back or a message arrives. */
export function titleNews(text: string) {
  if (document.visibilityState !== 'hidden') return;
  news = text;
  show();
}

/** The pad's name, with the number of messages that came while the tab was hidden. */
export function usePadTitle() {
  const { state, me } = usePad();
  const { messages } = state;
  const [unread, setUnread] = useState(0);
  const seen = useRef(messages.length);
  useEffect(() => {
    const incoming = incomingMessages(messages, seen.current, me.id);
    seen.current = messages.length;
    if (incoming && document.visibilityState === 'hidden') setUnread((n) => n + incoming);
  }, [messages, me.id]);
  const name = `${heading(state)} · interview++`;
  useEffect(() => {
    usual = unread ? `(${unread}) ${name}` : name;
    news = null;
    show();
  }, [name, unread]);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === 'hidden') return;
      setUnread(0);
      news = null;
      show();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      usual = null;
      news = null;
    };
  }, []);
}
