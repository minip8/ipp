import type { PadDetail, Report } from '@ipp/contracts';
import { recommendationLabel } from '@/features/interview/logic';
import { candidatesOf, roomNote } from '@/features/room/logic';
import { formatDateTime, formatDuration } from '@/lib/format';
import { answeredDetail, hostedAskedDetail, roundFigures, scoreView } from './quant-logic';
import { DIMENSION_LABEL, SCORE_WORD } from './scorecard';

const item = (text: string) => `- ${text.trim().replace(/\n/g, '\n  ')}`;
const section = (title: string, lines: readonly string[]) =>
  lines.length > 0 ? [`## ${title}`, lines.join('\n')] : [];

function stats({ stats: s, quant, problems }: Report): string[] {
  const out = [`Duration: ${formatDuration(s.durationSec)}`];
  if (quant) {
    const f = roundFigures(quant);
    if (quant.mode === 'hosted') out.push(`Questions: ${f.posed} asked, ${hostedAskedDetail(f)}`);
    else out.push(`Questions: ${f.answered} of ${f.total} answered, ${answeredDetail(f)}`);
    if (f.meanScore !== null) out.push(`Mean score: ${scoreView(f.meanScore).label}`);
    out.push(`Hints: ${f.hintsGiven}`);
  } else {
    if (problems.length > 0)
      out.push(...problems.map((p) => `${p.title}: ${p.solved ? 'solved' : 'not solved'}`));
    else if (s.accepted !== null) out.push(`Result: ${s.accepted ? 'solved' : 'not solved'}`);
    out.push(`Runs: ${s.runs ?? 0}, of which submissions: ${s.submissions ?? 0}`);
  }
  out.push(`Messages: ${s.candidateMessages + s.interviewerMessages}`);
  return out.map(item);
}

/**
 * The report to paste elsewhere: its figures and its assessment. Never a question's solution, and
 * the host's private notes only when asked for: a host passes this on to the candidate.
 */
export function reportMarkdown(pad: PadDetail, report: Report, opts: { notes: boolean }): string {
  const a = report.assessment;
  const who =
    pad.pad.kind === 'room'
      ? roomNote(
          { ...pad.pad, problemTitle: pad.problem?.title ?? null },
          candidatesOf(pad.members).map((m) => m.name),
        )
      : '';
  const notes = opts.notes ? report.hostNotes?.trim() : '';
  return `${[
    `# ${pad.problem?.title ?? pad.pad.title}`,
    [formatDateTime(pad.pad.startedAt), who].filter(Boolean).join(' · '),
    ...section('Figures', stats(report)),
    ...(a
      ? [
          '## Assessment',
          `**${recommendationLabel(a.recommendation)}**`,
          a.summary.trim(),
          a.scores
            .map((s) =>
              item(
                `**${DIMENSION_LABEL[s.dimension]}: ${s.score}/4, ${SCORE_WORD[s.score] ?? ''}.** ${s.evidence}`,
              ),
            )
            .join('\n'),
          ...section('Strengths', a.strengths.map(item)),
          ...section('To work on', a.improvements.map(item)),
        ]
      : []),
    ...(notes ? ['## Private notes', notes] : []),
  ].join('\n\n')}\n`;
}
