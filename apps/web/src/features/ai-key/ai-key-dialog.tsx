'use client';
import type { AiKeyStatus, AiProvider } from '@ipp/contracts';
import { LockKeyholeIcon, TimerResetIcon, WalletIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAiKey } from '@/lib/queries';
import { AiKeyForm, ConsoleLink } from './ai-key-form';
import { providerLabel } from './logic';
import { useExpiredKey } from './use-ai-key';

export function KeyFacts({
  ttlHours = 24,
  className,
  provider,
}: {
  ttlHours?: number;
  className?: string;
  provider?: AiProvider | null;
}) {
  const facts: [ReactNode, ReactNode][] = [
    [
      <LockKeyholeIcon key="i" className="size-4" />,
      <>
        Stored encrypted on our server, never in the database or logs, and never shown again (only
        its last four characters).
      </>,
    ],
    [
      <TimerResetIcon key="i" className="size-4" />,
      <>
        Deleted after {ttlHours === 24 ? 'a day' : `${ttlHours} hours`} without use, when you sign
        out, or whenever you remove it.
      </>,
    ],
    [
      <WalletIcon key="i" className="size-4" />,
      provider ? (
        <>
          Usage is billed to your {providerLabel(provider)} account. Create a dedicated key with a
          spend limit in the <ConsoleLink provider={provider} />.
        </>
      ) : (
        <>
          Usage is billed to your own account with the provider (Anthropic, OpenAI, Google or
          OpenRouter). Create a dedicated key with a spend limit.
        </>
      ),
    ],
  ];
  return (
    <ul className={className ?? 'space-y-2'}>
      {facts.map(([icon, text], i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static list
        <li key={i} className="flex items-start gap-2.5 text-sm text-fg-muted">
          <span className="mt-0.5 shrink-0 text-fg-subtle" aria-hidden>
            {icon}
          </span>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

export function AiKeyDialog({
  open,
  onOpenChange,
  onSaved,
  title,
  description = 'The AI interviewer, the written assessment and AI grading run on your own key; interview++ does not pay for model usage.',
  submitLabel,
  secondary,
  manage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (s: AiKeyStatus) => void;
  title?: string;
  description?: string;
  submitLabel?: string;
  secondary?: ReactNode;
  /**
   * Show the saved key with its Replace and Remove actions instead of going straight to the
   * entry form: for "change or remove my key" from the interview setup and from a pad.
   */
  manage?: boolean;
}) {
  const status = useAiKey(open);
  const expired = useExpiredKey();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md"
        // Keys typed here must not reach page-level shortcuts (quiz, pad) underneath.
        onKeyDown={(e) => e.stopPropagation()}
      >
        <DialogHeader>
          <DialogTitle>
            {title ?? (expired ? 'Add your AI API key again' : 'Add your AI API key')}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4 pb-5">
          <KeyFacts ttlHours={status.data?.ttlHours} provider={status.data?.provider} />
          <AiKeyForm
            status={!manage && status.data?.state === 'active' ? undefined : status.data}
            compact
            autoFocus
            submitLabel={submitLabel}
            secondary={secondary}
            onSaved={(s) => {
              onOpenChange(false);
              onSaved?.(s);
            }}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
