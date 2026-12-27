import Link from 'next/link';
import { ISSUES, MARKETPLACE, SOURCE } from '@/lib/links';

const LINKS = [
  { href: SOURCE, label: 'Source code' },
  { href: MARKETPLACE, label: 'VS Code extension' },
  { href: ISSUES, label: 'Contact' },
];

const LINK = 'underline-offset-2 hover:text-fg hover:underline max-sm:py-2';

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <nav
        aria-label="About this site"
        className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 pt-6 pb-[calc(1.5rem_+_env(safe-area-inset-bottom))] text-sm text-fg-muted sm:px-6"
      >
        {LINKS.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className={LINK}>
            {l.label}
          </a>
        ))}
        <Link href="/privacy" className={LINK}>
          Privacy
        </Link>
      </nav>
    </footer>
  );
}
