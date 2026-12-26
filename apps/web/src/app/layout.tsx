import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { THEME_COLOR } from '@/lib/theme-color';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'interview++', template: '%s · interview++' },
  description:
    'Coding and quant interview practice: an AI interviewer that follows your work and asks questions, question banks with marked answers, and timed assessment games.',
  // For the preview's image, whose address must be absolute.
  metadataBase: new URL(process.env.WEB_ORIGIN ?? 'http://localhost:3000'),
  openGraph: { type: 'website', siteName: 'interview++' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Set by src/proxy.ts for the Content-Security-Policy (this makes every page dynamic).
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body>
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
