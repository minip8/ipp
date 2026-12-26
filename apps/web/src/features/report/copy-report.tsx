'use client';
import type { PadDetail, Report } from '@ipp/contracts';
import { CopyIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { reportMarkdown } from './markdown';

/** Copies the report as Markdown. The host of a room is asked about their private notes first. */
export function CopyReport({ pad, report }: { pad: PadDetail; report: Report }) {
  const id = useId();
  const [notes, setNotes] = useState(false);
  if (pad.pad.kind !== 'room')
    return (
      <CopyButton
        size="sm"
        label="Copy as Markdown"
        text={() => reportMarkdown(pad, report, { notes: false })}
      />
    );
  return (
    // Unticked again each time: the notes must not go along because they once did.
    <Popover onOpenChange={() => setNotes(false)}>
      <PopoverTrigger asChild>
        <Button size="sm">
          <CopyIcon /> Copy as Markdown
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="text-sm text-fg-muted">
          The figures and the AI assessment, if there is one. It was written for you, from your
          private notes too: read it before you pass it on.
        </p>
        <label htmlFor={id} className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox id={id} checked={notes} onCheckedChange={(c) => setNotes(c === true)} />
          Include my private notes
        </label>
        <CopyButton
          size="sm"
          variant="primary"
          className="mt-3 w-full"
          label="Copy"
          text={() => reportMarkdown(pad, report, { notes })}
        />
      </PopoverContent>
    </Popover>
  );
}
