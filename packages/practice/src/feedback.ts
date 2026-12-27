import type { ReportAssessment } from '@ipp/contracts';

const words = (s: string) => s.replaceAll('_', ' ');

export function feedbackMarkdown(title: string, a: ReportAssessment): string {
  const list = (heading: string, items: string[]) =>
    items.length ? [`## ${heading}`, items.map((i) => `- ${i}`).join('\n')] : [];
  return `${[
    `# ${title}: ${words(a.recommendation)}`,
    a.summary,
    ...list(
      'Scores',
      a.scores.map((s) => `**${words(s.dimension)}**: ${s.score} of 4. ${s.evidence}`),
    ),
    ...list('Strengths', a.strengths),
    ...list('To work on', a.improvements),
  ].join('\n\n')}\n`;
}
