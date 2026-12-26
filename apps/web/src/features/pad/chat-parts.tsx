'use client';
import { CAPS } from '@ipp/contracts';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { keptText } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { usePad } from './session';

export function useStickToBottom(count: number, growth: unknown = null) {
  const scroller = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const lastLen = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `growth` only says when to scroll again
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (stuck) el.scrollTop = el.scrollHeight;
    else if (count > lastLen.current) setUnseen((u) => u + (count - lastLen.current));
    lastLen.current = count;
  }, [count, growth, stuck]);
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setStuck(atBottom);
    if (atBottom) setUnseen(0);
  }, []);
  const stuckRef = useRef(stuck);
  stuckRef.current = stuck;
  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (stuckRef.current && el.clientHeight > 0) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const toBottom = () => {
    setStuck(true);
    setUnseen(0);
  };
  return { scroller, onScroll, toBottom, unseen: stuck ? 0 : unseen };
}

export function NewMessagesButton({ unseen, onClick }: { unseen: number; onClick: () => void }) {
  if (unseen === 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium shadow-pop hover:bg-surface-2"
    >
      <ArrowDownIcon className="size-3.5" /> {unseen} new
    </button>
  );
}

const COMPOSER_MAX_PX = 176;

export function ChatComposer({
  input,
  placeholder,
  onSend,
}: {
  input: RefObject<HTMLTextAreaElement | null>;
  placeholder: string;
  onSend: (text: string) => void;
}) {
  const { state, me } = usePad();
  const key = `ipp-chat-draft-${state.pad.id}-${me.id}`;
  const [draft, setDraftState] = useState(() => keptText.get(key) ?? '');
  const setDraft = (text: string) => {
    setDraftState(text);
    keptText.set(key, text || null);
  };
  const over = draft.length > CAPS.chatChars;
  const send = () => {
    const t = draft.trim();
    if (!t || over) return;
    onSend(t);
    setDraft('');
  };
  const measure = useCallback(() => {
    const el = input.current;
    if (!el) return;
    // Measured without a scrollbar: one at the collapsed height would narrow the text and add a line.
    el.style.overflowY = 'hidden';
    el.style.height = 'auto';
    const full = el.scrollHeight;
    // In a phone's pane that is not in view there is nothing to measure.
    if (full === 0) return;
    el.style.height = `${Math.min(full, COMPOSER_MAX_PX)}px`;
    if (full > COMPOSER_MAX_PX) el.style.overflowY = 'auto';
  }, [input]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when the text changes
  useLayoutEffect(measure, [draft, measure]);
  useEffect(() => {
    const el = input.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Its own height is what `measure` sets, so only a new width counts, as from a pane coming
    // into view.
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      measure();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [input, measure]);
  return (
    <form
      className="shrink-0 border-t border-border p-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="flex items-end gap-2 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20">
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-input"
          ref={input}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
            if (e.key === 'Escape') input.current?.blur();
          }}
          placeholder={placeholder}
          className="min-h-[22px] flex-1 resize-none bg-transparent py-0.5 text-[13.5px] leading-[22px] outline-none placeholder:text-fg-subtle max-lg:py-1.5 max-lg:text-base max-lg:leading-6"
        />
        <Button
          type="submit"
          size="icon-xs"
          variant="primary"
          disabled={!draft.trim() || over}
          aria-label="Send message"
          className="mb-px rounded-md max-lg:size-9 max-lg:[&_svg]:size-4"
        >
          <ArrowUpIcon />
        </Button>
      </div>
      <p className="mt-1 flex justify-between px-1 text-2xs text-fg-subtle">
        <span className="max-lg:hidden">
          <Kbd keys="Enter" className="[&>span]:h-4 [&>span]:min-w-4" /> send ·{' '}
          <Kbd keys="Shift+Enter" className="[&>span]:h-4 [&>span]:min-w-4" /> new line
        </span>
        {draft.length > CAPS.chatChars * 0.8 && (
          <span className={cn('tabular', over && 'text-bad-text')}>
            {draft.length} / {CAPS.chatChars}
          </span>
        )}
      </p>
    </form>
  );
}
