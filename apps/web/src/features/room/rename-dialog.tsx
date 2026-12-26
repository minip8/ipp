'use client';
import type { Pad } from '@ipp/contracts';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { ROOM_NAME_MAX } from './logic';

export function RenameRoomDialog({
  open,
  onOpenChange,
  pad,
  save,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  pad: Pick<Pad, 'title' | 'titled'>;
  /** An empty name takes the room's name away. */
  save: (title: string) => Promise<boolean>;
}) {
  const id = useId();
  const current = pad.titled ? pad.title : '';
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only opening it starts over
  useEffect(() => {
    if (open) setName(current);
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const ok = name.trim() === current || (await save(name.trim()));
            setBusy(false);
            if (ok) onOpenChange(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>Name the room</DialogTitle>
            <DialogDescription>
              To find it again among your interviews. Whoever joins sees the name.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-1.5">
            <Label htmlFor={id}>Room name</Label>
            <Input
              id={id}
              value={name}
              maxLength={ROOM_NAME_MAX}
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy && <Spinner />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
