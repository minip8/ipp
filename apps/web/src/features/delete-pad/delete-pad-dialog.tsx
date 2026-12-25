'use client';
import type { InterviewHistoryPage, InterviewOverview, PadSummary } from '@ipp/contracts';
import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import {
  ConfirmDeleteDialog,
  DeleteRowButton,
} from '@/features/delete-history/confirm-delete-dialog';
import { withoutRow } from '@/features/interviews/logic';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import { alreadyGone, type DeleteTarget, deleteCopy, withoutPad } from './logic';

export function DeletePadDialog({
  target,
  onClose,
  onDeleted,
}: {
  target: DeleteTarget | null;
  onClose: () => void;
  onDeleted?: (t: DeleteTarget) => void;
}) {
  const qc = useQueryClient();
  const remove = async () => {
    if (!target) return;
    const { id, interview } = target;
    try {
      await (interview ? api.deleteInterview(id) : api.deletePad(id));
    } catch (e) {
      if (!alreadyGone(e)) throw e;
    }
    qc.setQueriesData<InterviewOverview | InfiniteData<InterviewHistoryPage>>(
      { queryKey: qk.interviews },
      (old) =>
        withoutRow(old, (r) =>
          interview
            ? r.kind !== 'pad' && r.interview.id === id
            : r.kind === 'pad' && r.pad.id === id,
        ),
    );
    void qc.invalidateQueries({ queryKey: qk.interviews });
    if (interview) qc.removeQueries({ queryKey: qk.interview(id) });
    else qc.setQueryData<PadSummary[]>(qk.pads, (old) => withoutPad(old, id));
    void qc.invalidateQueries({ queryKey: qk.pads });
  };
  return (
    <ConfirmDeleteDialog
      copy={target && deleteCopy(target)}
      confirmKey={target?.id ?? null}
      onConfirm={remove}
      onClose={onClose}
      onDone={() => {
        if (!target) return;
        onDeleted?.(target);
        // After `onDeleted` has navigated away, or the page being left would fetch them again.
        for (const queryKey of [qk.pad(target.id), qk.report(target.id), qk.playback(target.id)])
          qc.removeQueries({ queryKey });
      }}
      toastDetail={target?.problemTitle}
    />
  );
}

export function DeletePadButton({
  target,
  ...props
}: {
  target: DeleteTarget;
  onClick: () => void;
  className?: string;
}) {
  return (
    <DeleteRowButton action={deleteCopy(target).action} name={target.problemTitle} {...props} />
  );
}
