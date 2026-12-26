import type { Interview, PadFormat, PadRole, PadSummary } from '@ipp/contracts';
import type { DeleteCopy } from '@/features/delete-history/logic';
import { stageLine } from '@/features/interview/logic';
import { ApiRequestError } from '@/lib/api';
import { plural } from '@/lib/format';

export type DeleteTarget = {
  id: string;
  problemTitle: string;
  status: 'active' | 'ended';
  role: PadRole;
  solo?: boolean;
  room?: PadFormat;
  interview?: { stages: number; started: number; line?: string };
};

export const interviewTarget = (i: Interview): DeleteTarget => ({
  id: i.id,
  problemTitle: i.title,
  status: i.status,
  role: 'owner',
  interview: {
    stages: i.stages.length,
    started: i.stages.filter((s) => s.pad).length,
    line: stageLine(i),
  },
});

export function deleteCopy(t: DeleteTarget): DeleteCopy {
  const active = t.status === 'active';
  if (t.role !== 'owner') {
    const removed = {
      action: 'Remove from history',
      title: `Remove “${t.problemTitle}” from your history?`,
      failed: 'It was not removed from your history.',
      confirm: 'Remove from history',
      pending: 'Removing…',
      done: 'Removed from your history',
    };
    if (t.room)
      return {
        ...removed,
        description: active
          ? 'You leave the interview and it is removed from your history. While it goes on, its invite link lets you back in.'
          : 'It is removed from your history only; your interviewer keeps it. An ended interview cannot be joined again.',
        lostHeading: 'What changes for you',
        lost: [
          t.room === 'quant'
            ? 'You lose the pad: the questions, the answers and the chat.'
            : 'You lose the pad: the code, the chat and the runs.',
        ],
      };
    return {
      ...removed,
      description:
        'It is removed from your history only. The owner keeps it; you would need their invite link to see it again.',
      lostHeading: 'What changes for you',
      lost: [
        ...(active ? ['You leave the interview in progress; it goes on for the others.'] : []),
        'Your access to the report, the code playback and the transcript.',
      ],
    };
  }
  if (t.interview && t.interview.stages > 1) {
    const started = t.interview.started;
    return {
      action: 'Delete interview',
      title: `Delete “${t.problemTitle}”?`,
      description: `${t.interview.line ? `${t.interview.line}. ` : ''}This permanently deletes the interview and the ${plural(started, 'stage')} you started in it. It cannot be undone.`,
      lostHeading: 'What is lost',
      failed: 'The interview was not deleted.',
      lost: [
        ...(active ? ['The stage in progress ends.'] : []),
        'Every stage’s report and the interviewer’s assessments.',
        'The overall result.',
        'The playbacks, runs and transcripts of every stage.',
      ],
      confirm: 'Delete interview',
      pending: 'Deleting…',
      done: 'Interview deleted',
    };
  }
  if (t.solo)
    return {
      action: 'Delete attempt',
      title: `Delete your attempt at “${t.problemTitle}”?`,
      description: 'This permanently deletes the attempt. It cannot be undone.',
      lostHeading: 'What is lost',
      failed: 'The attempt was not deleted.',
      lost: [
        ...(active ? ['The interview in progress ends.'] : []),
        'Your code, its playback and your notes.',
        'Every run and submission, so the problem may no longer count as solved.',
      ],
      confirm: 'Delete attempt',
      pending: 'Deleting…',
      done: 'Attempt deleted',
    };
  return {
    action: 'Delete interview',
    title: `Delete “${t.problemTitle}”?`,
    description: 'This permanently deletes the interview for everyone in it. It cannot be undone.',
    lostHeading: 'What is lost',
    failed: 'The interview was not deleted.',
    lost: [
      ...(active ? ['The interview in progress ends, and anyone in the pad is disconnected.'] : []),
      'The report and the interviewer’s assessment.',
      'The code playback and every run and submission.',
      'The transcript of your conversation with the interviewer.',
    ],
    confirm: 'Delete interview',
    pending: 'Deleting…',
    done: 'Interview deleted',
  };
}

export const alreadyGone = (err: unknown) => err instanceof ApiRequestError && err.isNotFound;

export const withoutPad = (pads: PadSummary[] | undefined, id: string) =>
  pads?.filter((p) => p.id !== id);
