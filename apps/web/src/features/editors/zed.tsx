'use client';
import { useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { COMPANION } from '@/lib/links';

/** `@latest`: without it npx goes on with the version it downloaded first. */
const command = (slug?: string) => ['npx interviewpp@latest', slug].filter(Boolean).join(' ');

/** Zed has no extensions that could show a problem, so there it is a program with a window. */
export function ZedDialog({
  open,
  onOpenChange,
  slug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The problem to open. */
  slug?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{slug ? 'Open in Zed' : 'interview++ with Zed'}</DialogTitle>
          <DialogDescription>
            Run this in a terminal. The problem, the tests and the interviewer open in a window to
            put beside Zed.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-2 py-1.5 pr-1.5 pl-3">
            <code className="min-w-0 flex-1 overflow-x-auto font-mono text-sm whitespace-nowrap">
              {command(slug)}
            </code>
            <CopyButton size="sm" label="Copy" text={() => command(slug)} />
          </div>
          <p className="text-sm text-fg-muted">
            Needs Node.js 22 or later. The tests run on your machine, with your own Python, C++
            compiler or JDK. It works beside any other editor too.
          </p>
        </DialogBody>
        <DialogFooter>
          <a
            href={COMPANION}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-accent-text underline-offset-2 hover:underline"
          >
            How it works
          </a>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Among links, and looks like one. */
export function ZedLink({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        Zed
      </button>
      <ZedDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
