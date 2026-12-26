import type { Mark, MarkKind, Marks, UpdateMarkRequest } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';

const markIn = (marks: Marks | undefined, id: string) => marks?.marks.find((m) => m.id === id);

export const isNoteHidden = ({ notesHidden }: Marks, id: string) =>
  typeof notesHidden === 'boolean' ? notesHidden : notesHidden.includes(id);

const withMark = (marks: Marks, mark: Mark): Marks => ({
  ...marks,
  marks: [
    ...marks.marks.filter((m) => m.id !== mark.id),
    ...(mark.starred || mark.note ? [mark] : []),
  ],
});

/** The user's stars and notes on every problem, or on every quiz question. */
export function useMarks(kind: MarkKind, enabled = true) {
  const query = useQuery({
    queryKey: qk.marks(kind),
    queryFn: () => api.marks(kind),
    // The parts of a page that show them appear one after the other. No longer: an interview hides notes.
    staleTime: 5_000,
    enabled,
  });
  const starred = useMemo(
    () => query.data && new Set(query.data.marks.filter((m) => m.starred).map((m) => m.id)),
    [query.data],
  );
  return { query, starred };
}

export function useMark(kind: MarkKind, id: string) {
  const qc = useQueryClient();
  const { query } = useMarks(kind);
  const change = useMutation({
    // One after the other, or an older note could be stored last.
    scope: { id: `mark:${kind}:${id}` },
    mutationFn: (patch: UpdateMarkRequest) => api.updateMark(kind, id, patch),
    onMutate: async ({ starred }) => {
      await qc.cancelQueries({ queryKey: qk.marks(kind) });
      if (starred === undefined) return;
      qc.setQueryData<Marks>(
        qk.marks(kind),
        (all) => all && withMark(all, { id, note: markIn(all, id)?.note ?? '', starred }),
      );
    },
    onSuccess: (saved) =>
      qc.setQueryData<Marks>(qk.marks(kind), (all) => all && withMark(all, saved)),
    onError: () => qc.invalidateQueries({ queryKey: qk.marks(kind) }),
  });
  return { query, mark: markIn(query.data, id), change };
}
