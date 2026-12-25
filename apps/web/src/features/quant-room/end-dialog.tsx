'use client';
/** Ending a quant room as its host: the open question closes with the verdict on the desk first. */
import type { ComponentProps } from 'react';
import { EndDialog } from '@/features/pad/dialogs';
import { useHostRoom } from './host-room';
import { closingNote, hasDraft, openQuestion } from './logic';
import { ScoreForNote } from './verdict-form';

export function HostEndDialog({
  compact,
  ...props
}: ComponentProps<typeof EndDialog> & { compact: boolean }) {
  const room = useHostRoom();
  const open = room.ended ? null : openQuestion(room.round);
  return (
    <EndDialog
      {...props}
      // Until the desk has loaded, a verdict kept through a refresh would be passed over.
      disabled={room.loading}
      first={
        open && hasDraft(room.draft)
          ? {
              note: closingNote(open.index, room.draft),
              form: <ScoreForNote value={room.draft} onChange={room.setDraft} compact={compact} />,
              run: () => room.close(open.index, 'The interview has not ended'),
            }
          : null
      }
    />
  );
}
