'use client';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useReturnFocus } from './return-focus';

export function ConfirmDialog({
  open,
  title,
  children,
  cancel = 'Cancel',
  confirm,
  onConfirm,
  onCancel,
  extra,
  focusOnClose,
  testId,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  cancel?: string;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Another way out, between the two. */
  extra?: ReactNode;
  /** Moves focus itself and says so, for when what had it is not where it belongs any more. */
  focusOnClose?: () => boolean;
  testId?: string;
}) {
  const returnFocus = useReturnFocus(open);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent
        className="max-w-md"
        data-testid={testId}
        onCloseAutoFocus={(e) => {
          if (focusOnClose?.()) e.preventDefault();
          else returnFocus(e);
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{children}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onCancel}>
            {cancel}
          </Button>
          {extra}
          <Button variant="danger" onClick={onConfirm}>
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
