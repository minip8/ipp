'use client';
import type { InterviewStart } from '@ipp/contracts';
import { type UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { SkipForwardIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { rejectedTitle } from '@/features/ai-key/logic';
import { StartError } from '@/features/interview-builder/start-error';
import { ApiRequestError, api } from '@/lib/api';
import { qk, useAiKey } from '@/lib/queries';
import { cn } from '@/lib/utils';

type Step = { from: number; to: number };
type Advance = UseMutationResult<InterviewStart, Error, Step>;

const keyMissing = (e: unknown) => e instanceof ApiRequestError && e.code === 'ai_key_missing';

/** Leaves stage `from` for stage `to`; those between are skipped, and past the last it ends. */
export function useAdvanceInterview(id: string, onMoved: (start: InterviewStart) => void): Advance {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (step: Step) => api.advanceInterview(id, step),
    onSuccess: onMoved,
    onError: (e) => {
      if (keyMissing(e)) void qc.invalidateQueries({ queryKey: qk.aiKey });
    },
  });
}

/** The stage a button should start: the one last asked for, which may lie past skipped ones. */
export const targetStage = (advance: Advance, from: number, next: number, total: number) =>
  advance.variables?.from === from ? Math.min(advance.variables.to, total - 1) : next;

export function StageRefused({
  advance,
  className,
  testId,
}: {
  advance: Advance;
  className?: string;
  testId: string;
}) {
  const key = useAiKey(keyMissing(advance.error));
  if (!advance.isError) return null;
  if (!keyMissing(advance.error))
    return (
      <p role="alert" className={cn('text-sm text-bad-text', className)} data-testid={testId}>
        <StartError error={advance.error} />
      </p>
    );
  const rejected = key.data?.state === 'rejected';
  return (
    <div role="alert" className={className}>
      <AiKeyPrompt
        size="sm"
        className="bg-surface"
        testId="stage-key-prompt"
        state={rejected ? 'rejected' : 'missing'}
        title={
          rejected
            ? rejectedTitle(key.data?.provider)
            : 'The next stage runs on your own AI API key'
        }
        onSaved={(s) => s.state === 'active' && advance.mutate(advance.variables)}
      >
        The stage has not started. It does as soon as a working key is saved.
      </AiKeyPrompt>
    </div>
  );
}

export function SkipStage({
  advance,
  from,
  stage,
  total,
  busy,
  className,
}: {
  advance: Advance;
  from: number;
  /** The index of the stage to pass over. */
  stage: number;
  total: number;
  busy: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const last = stage === total - 1;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className={className}
        aria-disabled={busy}
        onClick={() => setOpen(true)}
        data-testid="skip-stage"
      >
        <SkipForwardIcon /> Skip this stage
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Skip stage {stage + 1}?</DialogTitle>
            <DialogDescription>
              {last
                ? 'It is the last stage, so the interview ends.'
                : `Stage ${stage + 2} starts right away.`}{' '}
              A skipped stage cannot be taken later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setOpen(false);
                advance.mutate({ from, to: stage + 1 });
              }}
            >
              {last ? 'Skip and end the interview' : `Skip to stage ${stage + 2}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
