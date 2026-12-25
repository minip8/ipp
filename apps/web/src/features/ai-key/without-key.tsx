import type { Track } from '@ipp/contracts';
import Link from 'next/link';
import { MARKETPLACE } from '@/features/problem/open-in-editor';
import { GAMES_HREF, libraryHref, practiceHref } from '@/lib/track';

const LINK = 'font-medium text-accent-text underline-offset-2 hover:underline';

export function WithoutKey({ track }: { track: Track }) {
  if (track === 'quant')
    return (
      <p data-testid="without-key">
        No key?{' '}
        <Link href={practiceHref('quant')} className={LINK}>
          Take a quiz
        </Link>{' '}
        or{' '}
        <Link href={GAMES_HREF} className={LINK}>
          play an assessment game
        </Link>
        .
      </p>
    );
  return (
    <p data-testid="without-key">
      No key?{' '}
      <Link href={libraryHref()} className={LINK}>
        Solve a problem on your own
      </Link>
      . Have a Claude or ChatGPT subscription?{' '}
      <a href={MARKETPLACE} target="_blank" rel="noreferrer" className={LINK}>
        Interview in VS Code
      </a>
      .
    </p>
  );
}
