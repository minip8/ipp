'use client';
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Spinner } from '@/components/ui/spinner';
import { Avatar } from '@/components/user-menu';
import { type Person, peopleOf } from '@/features/room/logic';
import { cn } from '@/lib/utils';
import { usePresence } from './presence';
import { usePad } from './session';

const place = (p: Person) => (p.here ? 'here' : 'away');

function roleOf(p: Person, isRoom: boolean): string {
  if (!isRoom) return p.owner ? 'Owner' : 'Collaborator';
  return p.owner ? 'Host' : p.observer ? 'Observer' : 'Candidate';
}

function RemoveDialog({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const { removeMember, readOnly } = usePad();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={person !== null} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-sm" role="alertdialog">
        <DialogHeader>
          <DialogTitle>Remove {person?.name} from the room?</DialogTitle>
          <DialogDescription>
            {readOnly
              ? 'They can no longer open this pad.'
              : 'They lose access at once, and the invite link is replaced so that they cannot come back. Send the new link to anyone who still has to join.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              if (!person) return;
              setBusy(true);
              const ok = await removeMember(person.userId);
              setBusy(false);
              if (ok) onClose();
            }}
          >
            {busy && <Spinner />} Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Who has the pad open, as avatars that open the list of everyone in it. */
export function People({ max = 4 }: { max?: number }) {
  const { state, me, isRoom, isHost } = usePad();
  const { here } = usePresence();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<Person | null>(null);
  const people = peopleOf(state.members, here, me.id);
  const others = people.filter((p) => p.userId !== me.id).sort((a, b) => +b.here - +a.here);
  if (others.length === 0 && !removing) return null;
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="touch-hit flex items-center -space-x-1.5 rounded-full p-1 hover:bg-surface-3"
            aria-label={`People: ${others.map((p) => `${p.name} ${place(p)}`).join(', ')}`}
            data-testid="people"
          >
            {others.slice(0, max).map((p) => (
              <span
                key={p.userId}
                className={cn(
                  'rounded-full ring-2 ring-surface',
                  !p.here && 'opacity-45 grayscale',
                )}
                style={p.color ? { boxShadow: `0 0 0 2px ${p.color}` } : undefined}
              >
                <Avatar name={p.name} className="size-6 text-[10px]" />
              </span>
            ))}
            {others.length > max && (
              <span className="z-10 flex size-6 items-center justify-center rounded-full bg-surface-3 text-[10px] font-medium text-fg-muted ring-2 ring-surface">
                +{others.length - max}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-1.5">
          <ul aria-label={`People in this ${isRoom ? 'room' : 'pad'}`}>
            {people.map((p) => (
              <li key={p.userId} className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
                <Avatar name={p.name} className={cn('size-7 text-2xs', !p.here && 'opacity-45')} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {p.name}
                    {p.userId === me.id && <span className="text-fg-subtle"> (you)</span>}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-fg-muted">
                    <span
                      className={cn('size-1.5 rounded-full', p.here ? 'bg-ok' : 'bg-fg-subtle/50')}
                      aria-hidden
                    />
                    {roleOf(p, isRoom)}, {place(p)}
                  </span>
                </span>
                {isHost && !p.owner && (
                  <Button
                    size="xs"
                    variant="danger-ghost"
                    className="max-lg:h-9"
                    aria-label={`Remove ${p.name} from the room`}
                    onClick={() => {
                      setOpen(false);
                      setRemoving(p);
                    }}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      <RemoveDialog person={removing} onClose={() => setRemoving(null)} />
    </>
  );
}
