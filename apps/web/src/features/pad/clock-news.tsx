'use client';
import { isExtendable, PRACTICE_EXTEND_MIN } from '@ipp/contracts';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { usePad } from './session';
import { useStage } from './stage';
import { clockNews, padNow, timerView } from './timer';
import { endLabel, useNow } from './top-bar';

const NEWS = 'clock-news';
const close = () => void toast.dismiss(NEWS);

/**
 * Says when little time is left and when it is up (the toasts are a polite live region). Whoever
 * practises alone decides there and then how to go on, so that notice stays until they do.
 */
export function ClockNews({ onEnd }: { onEnd: () => void }) {
  const { state, extendPad, assessment } = usePad();
  const stage = useStage();
  const { pad, role } = state;
  const now = useNow();
  const { left } = timerView(pad, state.round ? padNow(state.round, now) : now);
  const before = useRef<number | null>(null);
  const decides = role === 'owner' && pad.kind === 'practice' && pad.format === 'coding';
  const extendable = isExtendable(pad, assessment !== null);
  const end = endLabel(state, stage?.hasNext);
  useEffect(() => {
    const was = before.current;
    const news = clockNews(was, left);
    before.current = left;
    if (news === 'Time is up' && decides)
      toast.message(news, {
        id: NEWS,
        position: 'top-center',
        duration: Number.POSITIVE_INFINITY,
        description: (
          <div className="mt-2 flex flex-wrap gap-2" data-testid="time-is-up">
            {extendable && (
              <Button
                size="xs"
                variant="primary"
                className="max-lg:h-9"
                onClick={() => {
                  close();
                  void extendPad();
                }}
              >
                {PRACTICE_EXTEND_MIN} more minutes
              </Button>
            )}
            <Button
              size="xs"
              className="max-lg:h-9"
              onClick={() => {
                close();
                onEnd();
              }}
            >
              {end}
            </Button>
            <Button size="xs" variant="ghost" className="max-lg:h-9" onClick={close}>
              Keep going
            </Button>
          </div>
        ),
      });
    else if (news)
      toast.message(news, {
        id: NEWS,
        position: 'top-center',
        duration: 10_000,
        description: undefined,
      });
    // More time was given, or the interview ended, perhaps in another tab.
    else if (was !== null && was <= 0 && (left === null || left > 0)) close();
  }, [left, decides, extendable, end, extendPad, onEnd]);
  useEffect(() => close, []);
  return null;
}
