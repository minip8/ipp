'use client';
import type { HistoryRow } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { InlineError } from '@/components/states';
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
import { Spinner } from '@/components/ui/spinner';
import { endingSummary } from '@/features/interview/logic';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import { padName } from './logic';

/** Whether the viewer may end it: a room's candidate may only leave it. */
export const canEnd = (r: HistoryRow) => r.kind !== 'pad' || r.pad.role === 'owner';

export const isSoloRow = (r: HistoryRow) => r.kind === 'pad' && r.pad.solo;

const rowName = (r: HistoryRow) => (r.kind === 'interview' ? r.interview.title : padName(r.pad));

function whatHappens(r: HistoryRow): string {
  if (r.kind === 'interview') return endingSummary(r.interview);
  if (r.kind === 'single') return 'It becomes read-only and its report is written.';
  if (r.pad.solo) return 'It becomes read-only and is kept in your Practice history.';
  return r.pad.kind === 'room'
    ? 'The room becomes read-only for everyone. The report, with the playback and your notes, is for you alone.'
    : 'It becomes read-only for everyone and its report is written.';
}

export function EndRowDialog({ row, onClose }: { row: HistoryRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const end = useMutation({
    mutationFn: async (r: HistoryRow) => {
      if (r.kind === 'pad') await api.endPad(r.pad.id);
      else await api.endInterview(r.interview.id);
    },
    onSuccess: (_, r) => {
      void qc.invalidateQueries({ queryKey: qk.interviews });
      void qc.invalidateQueries({ queryKey: qk.pads });
      if (r.kind !== 'pad') void qc.invalidateQueries({ queryKey: qk.interview(r.interview.id) });
      if (r.kind !== 'interview') void qc.invalidateQueries({ queryKey: qk.pad(r.pad.id) });
      toast.success(`${isSoloRow(r) ? 'Finished' : 'Ended'} “${rowName(r)}”`);
      close();
    },
  });
  const close = () => {
    end.reset();
    onClose();
  };
  const solo = row !== null && isSoloRow(row);
  return (
    <Dialog open={row !== null} onOpenChange={(o) => !o && !end.isPending && close()}>
      {row && (
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {solo ? 'Finish' : 'End'} “{rowName(row)}”?
            </DialogTitle>
            <DialogDescription>{whatHappens(row)}</DialogDescription>
          </DialogHeader>
          {end.isError && (
            <DialogBody>
              <InlineError error={end.error} />
            </DialogBody>
          )}
          <DialogFooter>
            <Button variant="ghost" disabled={end.isPending} onClick={close}>
              Keep it open
            </Button>
            <Button variant="primary" disabled={end.isPending} onClick={() => end.mutate(row)}>
              {end.isPending && <Spinner />}
              {solo ? 'Finish' : 'End interview'}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
