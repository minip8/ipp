'use client';
import type { AiKeyStatus, AiProvider } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { clearKeyNote, expiredProvider, loadKeyNote, saveKeyNote } from '@/lib/key-note';
import { qk, useAiKey, useMe } from '@/lib/queries';
import type { Me } from '@/lib/schemas';
import { expiredText } from './logic';

/** Set when this browser saved a key that the server has deleted since for lack of use. */
export function useExpiredKey(): { provider: AiProvider; text: string } | null {
  const me = useMe().data;
  const status = useAiKey(Boolean(me && !me.guest)).data;
  if (!me || status?.state !== 'missing') return null;
  const provider = expiredProvider(loadKeyNote(me.id), status.ttlHours);
  return provider && { provider, text: expiredText(provider, status.ttlHours) };
}

export function useAiKeyMutations() {
  const qc = useQueryClient();
  const userId = () => qc.getQueryData<Me | null>(qk.me)?.id;
  const settle = (status: AiKeyStatus) => {
    qc.setQueryData(qk.aiKey, status);
    qc.removeQueries({ queryKey: qk.aiModels });
    void qc.invalidateQueries({ queryKey: ['pad'] });
    void qc.invalidateQueries({ queryKey: ['report'] });
  };
  const save = useMutation({
    mutationFn: ({ provider, apiKey }: { provider: AiProvider; apiKey: string }) =>
      api.saveAiKey(provider, apiKey),
    onSuccess: (status) => {
      const id = userId();
      if (id && status.provider) saveKeyNote(id, status.provider);
      settle(status);
    },
  });
  const remove = useMutation({
    mutationFn: api.deleteAiKey,
    onSuccess: (status) => {
      const id = userId();
      if (id) clearKeyNote(id);
      settle(status);
    },
  });
  return { save, remove };
}
