'use client';
import type { ConnectedEditor } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CodeXmlIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { RelativeTime } from '@/components/relative-time';
import { EmptyState, ErrorState, InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { MARKETPLACE, OPEN_VSX } from '@/lib/links';
import { hasNothingToShow, qk } from '@/lib/queries';
import { ZedDialog } from './zed';

export function ConnectedEditors() {
  const qc = useQueryClient();
  const [zed, setZed] = useState(false);
  const editors = useQuery({ queryKey: qk.editors, queryFn: api.editors });
  const disconnect = useMutation({
    mutationFn: (e: ConnectedEditor) => api.disconnectEditor(e.id),
    onSuccess: (left, e) => {
      qc.setQueryData(qk.editors, left);
      toast.success(`${e.label} is disconnected`, {
        description: 'To use it with this account again, sign in from the editor.',
      });
    },
  });
  return (
    <div>
      <h2 className="sr-only">Connected editors</h2>
      <p className="text-sm text-fg-muted">
        Editors that download problems, read your attempts at them and save your runs to this
        account. One that is not used for 90 days is disconnected.
      </p>
      <InlineError error={disconnect.error} className="mt-4" />
      <Card className="mt-6">
        {editors.isPending ? (
          <div className="p-4" role="status" aria-busy="true" aria-label="Loading">
            <Skeleton className="h-12 w-full" />
          </div>
        ) : hasNothingToShow(editors) ? (
          <ErrorState error={editors.error} onRetry={() => editors.refetch()} compact />
        ) : editors.data.length === 0 ? (
          <EmptyState
            icon={CodeXmlIcon}
            title="No editor is connected"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="primary" size="sm" className="max-sm:h-10">
                  <a href={MARKETPLACE} target="_blank" rel="noreferrer">
                    Get it for VS Code
                  </a>
                </Button>
                <Button asChild size="sm" className="max-sm:h-10">
                  <a href={OPEN_VSX} target="_blank" rel="noreferrer">
                    For other editors
                  </a>
                </Button>
                <Button size="sm" className="max-sm:h-10" onClick={() => setZed(true)}>
                  For Zed
                </Button>
                <ZedDialog open={zed} onOpenChange={setZed} />
              </div>
            }
          >
            The interview++ extension opens this site’s problems in your editor and runs the tests
            on your machine. With it installed, run “interview++: Sign in to the website”. For Zed
            there is a window beside it.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {editors.data.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.label}</span>
                  <span className="mt-0.5 block text-xs text-fg-muted">
                    Connected <RelativeTime iso={e.createdAt} /> · last used{' '}
                    <RelativeTime iso={e.lastUsedAt} />
                  </span>
                </span>
                <Button
                  size="sm"
                  aria-label={`Disconnect ${e.label}`}
                  aria-disabled={disconnect.isPending}
                  onClick={() => disconnect.mutate(e)}
                >
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
