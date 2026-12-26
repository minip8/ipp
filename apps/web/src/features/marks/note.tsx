'use client';
import { MARK_NOTE_MAX, type MarkKind } from '@ipp/contracts';
import { LockIcon, NotebookPenIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { InlineError, LoadErrorLine } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Label, Textarea } from '@/components/ui/input';
import { hasNothingToShow } from '@/lib/queries';
import { isNoteHidden, useMark } from './use-marks';

interface Item {
  kind: MarkKind;
  id: string;
}

/** The user's private note on a problem or a question. Saved when they leave the box. */
export const Note = ({ kind, id }: Item) => <NoteOn key={`${kind}:${id}`} kind={kind} id={id} />;

function NoteOn({ kind, id }: Item) {
  const { query, mark, change } = useMark(kind, id);
  const [adding, setAdding] = useState(false);
  if (hasNothingToShow(query))
    return <LoadErrorLine onRetry={() => query.refetch()}>Could not load your note.</LoadErrorLine>;
  if (!query.data) return null;
  if (isNoteHidden(query.data, id))
    return (
      <p className="flex items-center gap-2 text-sm text-fg-muted" data-testid="note-hidden">
        <LockIcon className="size-3.5 shrink-0" aria-hidden />
        Your notes are hidden until your interview ends.
      </p>
    );
  const saved = mark?.note ?? '';
  if (!saved && !adding)
    return (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 max-sm:h-10"
        onClick={() => setAdding(true)}
      >
        <NotebookPenIcon /> Add a note
      </Button>
    );
  return <NoteBox saved={saved} focus={adding} change={change} />;
}

function NoteBox({
  saved,
  focus,
  change,
}: {
  saved: string;
  focus: boolean;
  change: ReturnType<typeof useMark>['change'];
}) {
  const field = useId();
  const [text, setText] = useState(saved);
  const box = useRef<HTMLTextAreaElement>(null);
  /** What was last sent or received: the box differs from it only by what the user typed since. */
  const known = useRef(saved);
  const dirty = text !== known.current || change.isError;

  // Written in another tab. What is typed here is not replaced.
  useEffect(() => {
    if (change.isPending || saved === known.current) return;
    setText((now) => (now === known.current ? saved : now));
    known.current = saved;
  }, [saved, change.isPending]);

  useEffect(() => {
    if (focus) box.current?.focus();
  }, [focus]);

  const save = () => {
    if (text === known.current) return;
    const before = known.current;
    known.current = text;
    change.mutateAsync({ note: text }).catch(() => {
      known.current = before;
      // The box, and the error beside it, may be gone.
      if (!box.current) toast.error('Your note could not be saved.');
    });
  };
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => {
    const flush = () => latest.current();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  return (
    <div className="space-y-1.5" data-testid="note">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Label htmlFor={field}>Your note</Label>
        <span className="text-xs text-fg-subtle" role="status">
          {change.isPending ? 'Saving…' : dirty ? '' : text ? 'Saved' : ''}
        </span>
      </div>
      <Textarea
        id={field}
        ref={box}
        value={text}
        maxLength={MARK_NOTE_MAX}
        placeholder="What to remember for next time"
        className="field-sizing-content max-h-80 resize-y max-lg:text-md"
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-fg-muted">Only you can see this.</p>
        {dirty && (
          <Button size="sm" className="max-sm:h-10" onClick={save}>
            Save
          </Button>
        )}
      </div>
      {change.isError && <InlineError error={change.error} />}
    </div>
  );
}
