import type { PublicQuizQuestion } from '@ipp/contracts';
import { ExternalLinkIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const NEW_ISSUE = 'https://github.com/minip8/ipp/issues/new';

/** Issues are public, so this names the question and nothing about who answered it, or how. */
export function reportHref(q: Pick<PublicQuizQuestion, 'id' | 'topic'>): string {
  const params = new URLSearchParams({
    title: `Question ${q.id}: `,
    body: `Question: ${q.id}\nTopic: ${q.topic}\n\nWhat is wrong or unclear:\n`,
  });
  return `${NEW_ISSUE}?${params}`;
}

export function ReportLink({ q, className }: { q: PublicQuizQuestion; className?: string }) {
  return (
    <a
      href={reportHref(q)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-1 text-xs text-fg-subtle underline-offset-4 hover:text-fg hover:underline',
        className,
      )}
    >
      Report a problem <ExternalLinkIcon className="size-3" aria-hidden />
      <span className="sr-only">with this question, on GitHub in a new tab</span>
    </a>
  );
}
