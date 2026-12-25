'use client';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, useTheme } from 'next-themes';
import { type ReactNode, useState } from 'react';
import { Toaster } from 'sonner';
import { SessionNotice } from '@/components/connection-notices';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ApiRequestError } from '@/lib/api';

function makeClient() {
  // A page that has nothing to show yet is left for the sign-in page. One that has stays up, and
  // `SessionNotice` says what happened: it may hold work that was not saved.
  const onQueryError = (err: unknown, query: { state: { data: unknown } }) => {
    if (query.state.data !== undefined || typeof window === 'undefined') return;
    if (err instanceof ApiRequestError && err.isUnauthorized) {
      const here = window.location.pathname + window.location.search;
      if (!here.startsWith('/sign-'))
        window.location.assign(`/sign-in?next=${encodeURIComponent(here)}`);
    }
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError: onQueryError }),
    defaultOptions: {
      // By default a request made offline waits, silently, for as long as that lasts.
      mutations: { networkMode: 'always' },
      queries: {
        networkMode: 'always',
        // Off by default in that mode.
        refetchOnReconnect: true,
        refetchOnWindowFocus: false,
        retry: (count, err) => {
          if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) return false;
          return count < 2;
        },
      },
    },
  });
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            '!rounded-lg !border !border-border !bg-surface !text-fg !shadow-overlay !font-sans !text-sm',
          description: '!text-fg-muted',
        },
      }}
    />
  );
}

export function Providers({ children, nonce }: { children: ReactNode; nonce?: string }) {
  const [client] = useState(makeClient);
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      nonce={nonce}
    >
      <QueryClientProvider client={client}>
        <TooltipProvider delayDuration={400} skipDelayDuration={200}>
          {children}
          <SessionNotice />
          <ThemedToaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
