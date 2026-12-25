'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CodeXmlIcon } from 'lucide-react';
import { EmptyState, ErrorState, InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRelative } from '@/lib/format';
import { hasNothingToShow, qk } from '@/lib/queries';

export function ConnectedEditors() {
  const qc = useQueryClient();
  const editors = useQuery({ queryKey: qk.editors, queryFn: api.editors });
  const disconnect = useMutation({
    mutationFn: api.disconnectEditor,
    onSuccess: (left) => qc.setQueryData(qk.editors, left),
  });
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">Connected editors</h1>
      <p className="mt-1 text-sm text-fg-muted">
        Editors that download problems and save your runs to this account. One that is not used for
        90 days is disconnected.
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
          <EmptyState icon={CodeXmlIcon} title="No editor is connected">
            In your editor, run “interview++: Sign in to the website”.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {editors.data.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.label}</span>
                  <span className="mt-0.5 block text-xs text-fg-muted">
                    Connected {formatRelative(e.createdAt)} · last used{' '}
                    {formatRelative(e.lastUsedAt)}
                  </span>
                </span>
                <Button
                  size="sm"
                  aria-label={`Disconnect ${e.label}`}
                  disabled={disconnect.isPending}
                  onClick={() => disconnect.mutate(e.id)}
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
