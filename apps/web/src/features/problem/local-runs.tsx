'use client';
import { LOCAL_RUNS_SHOWN, type LocalRun } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PencilLineIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CodeBlock } from '@/components/code-block';
import { CopyButton } from '@/components/copy-button';
import { LANG_LABEL } from '@/components/domain';
import { ErrorState, InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  ConfirmDeleteDialog,
  DeleteRowButton,
} from '@/features/delete-history/confirm-delete-dialog';
import { alreadyGone } from '@/features/delete-history/logic';
import { api } from '@/lib/api';
import { formatRelative } from '@/lib/format';
import { hasNothingToShow, isOpening, qk } from '@/lib/queries';
import { MODE_LABEL, RUN_VERDICT } from '@/lib/verdict';

const summary = (r: LocalRun) => `${RUN_VERDICT[r.verdict].label}, ${r.passed} of ${r.total}`;

const DELETE_COPY = {
  action: 'Delete run',
  title: 'Delete this run?',
  description: 'This permanently deletes the run from your account. It cannot be undone.',
  lostHeading: 'What is lost',
  lost: [
    'The code you ran. The file in your editor stays.',
    'Its result, so the problem may no longer count as solved.',
  ],
  confirm: 'Delete run',
  pending: 'Deleting…',
  done: 'Run deleted',
  failed: 'The run was not deleted.',
};

function RunCode({ run }: { run: LocalRun }) {
  const detail = useQuery({ queryKey: qk.localRun(run.id), queryFn: () => api.localRun(run.id) });
  if (detail.isPending)
    return (
      <div role="status" aria-busy="true" aria-label="Loading the code">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  if (hasNothingToShow(detail))
    return <ErrorState error={detail.error} onRetry={() => detail.refetch()} compact />;
  const { source } = detail.data;
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <CopyButton size="xs" label="Copy the code" text={() => source} />
      </div>
      <CodeBlock code={source} language={run.language} lineNumbers />
    </div>
  );
}

function ContinueHere({ run }: { run: LocalRun }) {
  const qc = useQueryClient();
  const router = useRouter();
  const start = useMutation({
    mutationFn: () => api.continueLocalRun(run.id),
    onSuccess: (pad) => {
      void qc.invalidateQueries({ queryKey: qk.pads });
      router.push(`/pads/${pad.id}`);
    },
  });
  const busy = isOpening(start);
  return (
    <DialogFooter className="flex-wrap">
      <InlineError error={start.error} className="w-full" />
      <p className="min-w-0 flex-1 text-xs text-fg-muted">
        Opens this code in a new pad on the website. The file in your editor stays as it is.
      </p>
      <Button variant="primary" disabled={busy} onClick={() => start.mutate()}>
        {busy ? <Spinner /> : <PencilLineIcon />} Continue here
      </Button>
    </DialogFooter>
  );
}

/** Runs the VS Code extension sent. Nothing at all for the many who do not use it. */
export function LocalRuns({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const runs = useQuery({ queryKey: qk.localRuns(slug), queryFn: () => api.localRuns(slug) });
  const [open, setOpen] = useState<LocalRun | null>(null);
  const [deleting, setDeleting] = useState<LocalRun | null>(null);
  if (!runs.data?.length) return null;
  const remove = async (id: string) => {
    try {
      qc.setQueryData(qk.localRuns(slug), await api.deleteLocalRun(id));
    } catch (e) {
      if (!alreadyGone(e)) throw e;
      void qc.invalidateQueries({ queryKey: qk.localRuns(slug) });
    }
    void qc.invalidateQueries({ queryKey: qk.problemProgress });
    void qc.invalidateQueries({ queryKey: qk.localRunDays });
  };
  return (
    <Card aria-labelledby="local-runs-heading" data-testid="local-runs">
      <CardHeader>
        <CardTitle id="local-runs-heading">In your editor</CardTitle>
        {runs.data.length >= LOCAL_RUNS_SHOWN && (
          <span className="text-xs text-fg-subtle tabular">Latest {LOCAL_RUNS_SHOWN}</span>
        )}
      </CardHeader>
      <ul className="max-h-80 divide-y divide-border overflow-y-auto">
        {runs.data.map((r) => (
          <li key={r.id} className="flex items-center gap-1 pr-2">
            <button
              type="button"
              className="min-w-0 flex-1 px-4 py-3 text-left text-sm transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
              onClick={() => setOpen(r)}
            >
              <span className="block font-medium">{summary(r)}</span>
              <span className="mt-0.5 block text-xs text-fg-muted">
                {MODE_LABEL[r.mode]} · {LANG_LABEL[r.language]} · {formatRelative(r.ranAt)}
              </span>
            </button>
            <DeleteRowButton
              action="Delete run"
              name={`${summary(r)}, ${formatRelative(r.ranAt)}`}
              onClick={() => setDeleting(r)}
            />
          </li>
        ))}
      </ul>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        {open && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{summary(open)}</DialogTitle>
              <DialogDescription>
                Ran on your machine {formatRelative(open.ranAt)}.
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="max-h-[70vh] overflow-auto">
              <RunCode run={open} />
            </DialogBody>
            <ContinueHere key={open.id} run={open} />
          </DialogContent>
        )}
      </Dialog>
      <ConfirmDeleteDialog
        copy={deleting ? DELETE_COPY : null}
        confirmKey={deleting?.id ?? null}
        onConfirm={() => (deleting ? remove(deleting.id) : Promise.resolve())}
        onClose={() => setDeleting(null)}
      />
    </Card>
  );
}
