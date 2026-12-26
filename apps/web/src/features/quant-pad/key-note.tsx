'use client';
import { KeyRoundIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AiKeyDialog } from '@/features/ai-key/ai-key-dialog';
import { usePad } from '@/features/pad/session';
import { useNow } from '@/features/pad/top-bar';
import { keyNote } from './logic';

/** What the round does while the interviewer has no working key. */
export function KeyNote() {
  const { state } = usePad();
  const now = useNow();
  return state.round ? keyNote(state.round, now) : null;
}

/** Beside the question, which on a phone is all there is on the screen. */
export function KeyLine() {
  const { state, readOnly, setInterviewerKey } = usePad();
  const [open, setOpen] = useState(false);
  if (state.interviewerAvailable || readOnly) return null;
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-warn-soft/60 px-5 py-2.5 text-xs text-fg-muted max-lg:px-4"
      data-testid="question-key-needed"
    >
      <p className="min-w-52 flex-1">
        <span className="font-medium text-fg">
          The interviewer needs a working API key
          {state.role === 'owner' ? '.' : ' from the pad’s owner.'}
        </span>{' '}
        <KeyNote />
      </p>
      {state.role === 'owner' && (
        <>
          <Button size="xs" className="max-lg:h-9" onClick={() => setOpen(true)}>
            <KeyRoundIcon /> {state.interviewerKey === 'rejected' ? 'Update key' : 'Add API key'}
          </Button>
          <AiKeyDialog
            open={open}
            onOpenChange={setOpen}
            onSaved={() => setInterviewerKey('active')}
          />
        </>
      )}
    </div>
  );
}
