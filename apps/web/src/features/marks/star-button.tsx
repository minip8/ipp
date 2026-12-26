'use client';
import type { MarkKind } from '@ipp/contracts';
import { StarIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useMark } from './use-marks';

export function StarButton({
  kind,
  id,
  className,
}: {
  kind: MarkKind;
  id: string;
  className?: string;
}) {
  const { query, mark, change } = useMark(kind, id);
  const starred = mark?.starred ?? false;
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn('max-sm:size-10', className)}
      aria-label="Star"
      aria-pressed={starred}
      title={starred ? 'Remove the star' : 'Star, to find it again with the Starred filter'}
      disabled={!query.data}
      onClick={() =>
        change.mutate({ starred: !starred }, { onError: (e) => toast.error(errorMessage(e)) })
      }
    >
      <StarIcon className={cn(starred && STARRED)} />
    </Button>
  );
}

const STARRED = 'fill-warn text-warn-text';

/** On a row that can be starred elsewhere. */
export function StarredIcon({ className }: { className?: string }) {
  return (
    <>
      <StarIcon className={cn('size-3.5 shrink-0', STARRED, className)} aria-hidden />
      <span className="sr-only">Starred.</span>
    </>
  );
}

export function StarredFilter({
  count,
  value,
  onChange,
}: {
  count: number;
  value: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Button
      aria-pressed={value}
      className={cn(
        'max-sm:h-10',
        value ? 'border-accent bg-accent-soft text-accent-text' : 'text-fg-muted',
      )}
      onClick={() => onChange(!value)}
    >
      <StarIcon className={cn(value && 'fill-current')} /> Starred {count}
    </Button>
  );
}
