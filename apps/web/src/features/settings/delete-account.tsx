'use client';
import { ACCOUNT_ERROR_CODES, DELETE_ACCOUNT_PHRASE } from '@ipp/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { InlineError, useRetryCountdown } from '@/components/states';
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
import { Input, Label } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { ApiRequestError, api, errorMessage } from '@/lib/api';
import { withNext } from '@/lib/auth';
import { useLeave, useSignOut } from '@/lib/use-sign-out';

const hasCode = (e: unknown, code: string) => e instanceof ApiRequestError && e.code === code;

function Confirm({ hasPassword, onCancel }: { hasPassword: boolean; onCancel: () => void }) {
  const leave = useLeave();
  const signOut = useSignOut();
  const [phrase, setPhrase] = useState('');
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () =>
      api.deleteAccount({
        confirm: DELETE_ACCOUNT_PHRASE,
        ...(hasPassword ? { password } : {}),
      }),
    onSuccess: () => leave('/'),
  });
  const wait = useRetryCountdown(remove.error);
  const ready = phrase.trim().toLowerCase() === DELETE_ACCOUNT_PHRASE && (!hasPassword || password);
  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) remove.mutate();
      }}
    >
      <DialogBody className="space-y-4">
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
          <li>Your interviews, reports, code, quiz and game results and AI key are deleted.</li>
          <li>Rooms you host are deleted for everyone in them.</li>
          <li>In rooms other people host, what you wrote stays with them, without your name.</li>
        </ul>
        <div className="space-y-1.5">
          <Label htmlFor="delete-phrase">Type “{DELETE_ACCOUNT_PHRASE}”</Label>
          <Input
            id="delete-phrase"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
          />
        </div>
        {hasPassword && (
          <div className="space-y-1.5">
            <Label htmlFor="delete-password">Password</Label>
            <Input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={hasCode(remove.error, ACCOUNT_ERROR_CODES.wrongPassword) || undefined}
            />
          </div>
        )}
        <InlineError error={remove.error}>
          {hasCode(remove.error, ACCOUNT_ERROR_CODES.signInAgain) && (
            <button
              type="button"
              className="font-medium underline underline-offset-2"
              onClick={() =>
                signOut(withNext('/sign-in', '/settings/account')).catch((e) =>
                  toast.error(errorMessage(e)),
                )
              }
            >
              Sign in again
            </button>
          )}
        </InlineError>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="danger"
          disabled={!ready || remove.isPending || remove.isSuccess || wait > 0}
        >
          {remove.isPending && <Spinner />} Delete account
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Card aria-labelledby="delete-heading">
      <CardHeader>
        <CardTitle id="delete-heading">Delete account</CardTitle>
      </CardHeader>
      <div className="space-y-4 p-4 sm:p-5">
        <p className="text-sm text-fg-muted">
          Deletes your account and everything in it. This cannot be undone.
        </p>
        <Button variant="danger-ghost" className="-ml-3" onClick={() => setOpen(true)}>
          Delete my account
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>This happens at once and cannot be undone.</DialogDescription>
          </DialogHeader>
          <Confirm hasPassword={hasPassword} onCancel={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
