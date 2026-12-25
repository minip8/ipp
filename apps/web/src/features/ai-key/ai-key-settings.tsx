'use client';
import { AI_PROVIDERS } from '@ipp/contracts';
import { BotIcon, ClipboardCheckIcon, ListChecksIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/states';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DailyLimitSection } from '@/features/ai-usage/daily-limit';
import { loadStartPrefs, saveStartPrefs } from '@/lib/prefs';
import { hasNothingToShow, useAiKey } from '@/lib/queries';
import { useTrack } from '@/lib/track-hooks';
import { KeyFacts } from './ai-key-dialog';
import { AiKeyForm, ConsoleLink } from './ai-key-form';
import { PROVIDER_ORDER, providerLabel } from './logic';
import { ModelPicker } from './model-picker';
import { WithoutKey } from './without-key';

function NewInterviewModel() {
  const [prefs, setPrefs] = useState<ReturnType<typeof loadStartPrefs> | null>(null);
  useEffect(() => setPrefs(loadStartPrefs()), []);
  if (!prefs) return null;
  return (
    <ModelPicker
      label="Model for new interviews"
      value={prefs.interviewer.model}
      onChange={(model) => {
        const next = { ...prefs, interviewer: { ...prefs.interviewer, model } };
        setPrefs(next);
        saveStartPrefs(next);
      }}
    />
  );
}

const USES = [
  {
    icon: BotIcon,
    text: 'The AI interviewer in your pads and interviews, open questions included (collaborators you invite use it too)',
  },
  { icon: ClipboardCheckIcon, text: 'The written assessment at the end of an interview' },
  { icon: ListChecksIcon, text: 'Grading your answers to open questions in the question bank' },
];

export function AiKeySettings() {
  const status = useAiKey();
  const track = useTrack();
  return (
    <div>
      <h2 className="sr-only">AI key</h2>
      <p className="text-sm text-fg-muted">
        interview++ runs its AI features on your own API key from Anthropic, OpenAI, Google Gemini
        or OpenRouter, and never pays for model usage itself. Everything else (the editor, running
        code, quizzes) works without one.
      </p>

      <Card className="mt-6" aria-labelledby="key-heading">
        {/* Phones: a long default model id wraps under the title instead of overflowing. */}
        <CardHeader className="max-sm:h-auto max-sm:min-h-11 max-sm:flex-wrap max-sm:gap-y-0.5 max-sm:py-2">
          <CardTitle id="key-heading">Your key</CardTitle>
          {status.data && (
            <span className="min-w-0 text-xs [overflow-wrap:anywhere] text-fg-muted">
              {status.data.provider ? `${providerLabel(status.data.provider)} default` : 'Default'}:{' '}
              <span className="font-mono">{status.data.model}</span>
            </span>
          )}
        </CardHeader>
        <div className="space-y-5 p-4 sm:p-5">
          {status.isPending ? (
            <div className="space-y-2" role="status" aria-busy="true" aria-label="Loading">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : hasNothingToShow(status) ? (
            <ErrorState error={status.error} onRetry={() => status.refetch()} compact />
          ) : (
            <AiKeyForm status={status.data} />
          )}
          {status.data?.state === 'active' && <NewInterviewModel />}
          <p className="text-sm text-fg-muted">
            Don’t have one? Create a key with your provider:{' '}
            {PROVIDER_ORDER.map((p, i) => (
              <span key={p}>
                {i > 0 ? (i === PROVIDER_ORDER.length - 1 ? ' or ' : ', ') : ''}
                <ConsoleLink provider={p}>{AI_PROVIDERS[p].consoleName}</ConsoleLink>
              </span>
            ))}
            .
          </p>
          {status.data && status.data.state !== 'active' && (
            <div className="text-sm text-fg-muted">
              <WithoutKey track={track} />
            </div>
          )}
        </div>
      </Card>

      <DailyLimitSection />

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <section aria-labelledby="uses-heading">
          <h2 id="uses-heading" className="text-sm font-semibold">
            What it is used for
          </h2>
          <ul className="mt-2.5 space-y-2">
            {USES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2.5 text-sm text-fg-muted">
                <Icon className="mt-0.5 size-4 shrink-0 text-fg-subtle" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="custody-heading">
          <h2 id="custody-heading" className="text-sm font-semibold">
            How your key is handled
          </h2>
          <p className="mt-2.5 text-sm text-fg-muted">
            The interviewer runs on our server (it watches the editor and speaks up on its own), so
            the key has to be kept there while you use it.
          </p>
          <KeyFacts
            ttlHours={status.data?.ttlHours}
            provider={status.data?.provider}
            className="mt-2.5 space-y-2"
          />
        </section>
      </div>
    </div>
  );
}
