'use client';
/** Takes the place of the root layout, so it brings the styles, the fonts and the theme itself. */
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { useEffect, useState } from 'react';
import './globals.css';

/** Where next-themes keeps the choice. */
const THEME_KEY = 'theme';

function isDark(): boolean {
  let theme: string | null = null;
  try {
    theme = window.localStorage.getItem(THEME_KEY);
  } catch {}
  if (theme === 'dark' || theme === 'light') return theme === 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default function GlobalError({ error }: { error: unknown }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(isDark()), []);
  useEffect(() => console.error(error), [error]);
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}${dark ? ' dark' : ''}`}
      style={{ colorScheme: dark ? 'dark' : 'light' }}
    >
      <body>
        <title>Something went wrong · interview++</title>
        <main
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center text-fg"
        >
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="mt-1 max-w-sm text-sm text-fg-muted">
            The page could not be shown. Check your connection, then try again.
          </p>
          <div className="mt-5 flex items-center gap-4 text-sm font-medium">
            <button
              type="button"
              className="rounded-md bg-accent px-3 py-1.5 text-accent-fg hover:bg-accent-hover"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
            {/* A whole page load: whatever broke here is still in memory. */}
            <a href="/" className="text-accent-text hover:underline">
              Home page
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
