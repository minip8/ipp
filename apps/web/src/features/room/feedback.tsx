'use client';
import { FEEDBACK_MAX, type PadDetail, type PadFeedback } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquareTextIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { formatRelative } from '@/lib/format';
import { qk } from '@/lib/queries';
import { candidatesOf, nameList } from './logic';

const draftKey = (padId: string) => `ipp-feedback-${padId}`;
const draft = {
  get(padId: string): string | null {
    try {
      return window.sessionStorage.getItem(draftKey(padId));
    } catch {
      return null;
    }
  },
  set(padId: string, text: string | null) {
    try {
      if (text === null) window.sessionStorage.removeItem(draftKey(padId));
      else window.sessionStorage.setItem(draftKey(padId), text);
    } catch {}
  },
};

/** On the host's report. It starts empty: nothing of the notes or the assessment is filled in. */
export function FeedbackCard({ detail }: { detail: PadDetail }) {
  const qc = useQueryClient();
  const headingId = useId();
  const padId = detail.pad.id;
  const sent = detail.feedback;
  const [text, setText] = useState(() => draft.get(padId) ?? sent?.text ?? '');
  const send = useMutation({
    mutationFn: () => api.sendFeedback(padId, text.trim()),
    onSuccess: (feedback) => {
      draft.set(padId, null);
      qc.setQueryData<PadDetail>(qk.pad(padId), (old) => (old ? { ...old, feedback } : old));
    },
  });
  const candidates = candidatesOf(detail.members);
  if (candidates.length === 0) return null;
  const names = nameList(candidates.map((m) => m.name));
  const changed = text.trim() !== '' && text.trim() !== sent?.text;
  return (
    <Card aria-labelledby={headingId}>
      <CardHeader>
        <CardTitle id={headingId} className="truncate">
          Feedback for {names}
        </CardTitle>
      </CardHeader>
      <form
        className="space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed && !send.isPending) send.mutate();
        }}
      >
        <Textarea
          aria-labelledby={headingId}
          className="min-h-32"
          maxLength={FEEDBACK_MAX}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            draft.set(padId, e.target.value);
          }}
          placeholder="What went well, and what to work on next."
        />
        <InlineError error={send.error} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 basis-60 text-xs text-fg-muted" role="status">
            {sent
              ? `Sent ${formatRelative(sent.sentAt)}. They read it in the pad, which your invite link opens for them. Sending again replaces it.`
              : 'They see only this text, in the pad, once you send it. Your notes and this report stay with you.'}
          </p>
          <Button type="submit" variant="primary" size="sm" disabled={!changed || send.isPending}>
            {send.isPending && <Spinner />} {sent ? 'Send again' : 'Send'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** In the candidate's ended pad. */
export function ReadFeedback({ feedback, from }: { feedback: PadFeedback; from: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="xs" variant="primary" className="max-lg:h-9" onClick={() => setOpen(true)}>
        <MessageSquareTextIcon /> Read your feedback
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Feedback from {from}</DialogTitle>
            <DialogDescription>Sent {formatRelative(feedback.sentAt)}</DialogDescription>
          </DialogHeader>
          <DialogBody className="pb-5">
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
              {feedback.text}
            </p>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
