'use client';
import { CheckIcon, CopyIcon, Share2Icon, UserPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { inviteUrl, ShareDialog, useNativeShare } from '@/features/pad/dialogs';
import { usePad } from '@/features/pad/session';
import { candidatesOf } from './logic';

export function InviteBanner() {
  const { state, isHost, readOnly } = usePad();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const share = useNativeShare();
  const token = state.pad.shareToken;
  if (!isHost || readOnly || !token || candidatesOf(state.members).length > 0) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl(token));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setFailed(true);
    }
  };
  return (
    <div
      className="flex shrink-0 items-center gap-3 border-b border-border bg-accent-soft/50 px-4 py-1.5 text-sm max-lg:gap-2 max-lg:px-3 max-sm:flex-wrap"
      role="status"
      data-testid="invite-banner"
    >
      <UserPlusIcon className="size-4 shrink-0 text-accent-text" aria-hidden />
      <span className="min-w-0 flex-1 max-sm:basis-64">
        {state.members.length > 1 ? 'Your candidate has not joined yet' : 'Nobody has joined yet'}
        {state.pad.clockWaiting && ': the clock starts when they do'}.
        <span className="max-sm:hidden">
          {' '}
          Send your candidate the invite link: they only need to type their name.
        </span>
      </span>
      <Button
        size="xs"
        variant={copied ? 'secondary' : 'primary'}
        onClick={copy}
        className="max-lg:h-9 max-lg:px-3"
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? 'Copied' : share ? 'Copy link' : 'Copy invite link'}
      </Button>
      {share && (
        <Button size="xs" onClick={() => share(token)} className="max-lg:h-9 max-lg:px-3">
          <Share2Icon /> Share…
        </Button>
      )}
      <ShareDialog open={failed} onOpenChange={setFailed} copyFailed />
    </div>
  );
}
