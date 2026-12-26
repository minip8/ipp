import type { PadDetail, Report } from '@ipp/contracts';
import { expect, it } from 'vitest';
import { reportMarkdown } from './markdown';

const pad = {
  pad: { title: 'Room', kind: 'room', startedAt: '2026-12-26T10:00:00.000Z' },
  problem: null,
  members: [],
} as unknown as PadDetail;
const report = {
  stats: {
    durationSec: 60,
    runs: null,
    submissions: null,
    accepted: null,
    candidateMessages: 0,
    interviewerMessages: 0,
  },
  assessment: null,
  hostNotes: 'PRIVATE',
  problems: [],
  quant: {
    mode: 'hosted',
    questions: [
      {
        status: 'answered',
        verdict: null,
        hintsGiven: 0,
        solution: 'SOLUTION',
        explanation: 'EXPLANATION',
        keyPoints: ['KEYPOINT'],
      },
    ],
  },
} as unknown as Report;

it('never holds a solution, and the private notes only when they are asked for', () => {
  const plain = reportMarkdown(pad, report, { notes: false });
  const withNotes = reportMarkdown(pad, report, { notes: true });
  expect(plain).not.toMatch(/PRIVATE/);
  expect(withNotes).toMatch(/PRIVATE/);
  for (const text of [plain, withNotes]) expect(text).not.toMatch(/SOLUTION|EXPLANATION|KEYPOINT/);
});
