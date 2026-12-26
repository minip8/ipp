'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { forgetPadInputs } from '@/features/pad/console/kept';
import { forgetSetup } from '@/features/quant-room/setup-draft';
import { forgetAllDrafts } from '@/features/quiz/drafts';
import { auth } from './auth';
import { clearKeyNote } from './key-note';
import { qk } from './queries';
import type { Me } from './schemas';

/** For when the session has ended: goes to `to`, a path of this site, and forgets the user. */
export function useLeave() {
  const qc = useQueryClient();
  return useCallback(
    (to: string) => {
      const me = qc.getQueryData<Me | null>(qk.me);
      if (me) clearKeyNote(me.id);
      forgetAllDrafts();
      forgetPadInputs();
      forgetSetup();
      // A new document: nothing of the user is left in memory, and no part of the page that is
      // still up can react to the missing session by going somewhere else.
      window.location.replace(to);
    },
    [qc],
  );
}

export function useSignOut() {
  const leave = useLeave();
  return useCallback(
    async (to = '/') => {
      await auth.signOut();
      leave(to);
    },
    [leave],
  );
}
