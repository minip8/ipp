import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type PaneTab<P extends string> = {
  id: P;
  label: string;
  Icon: LucideIcon;
  busy?: boolean;
  mark?: { testId: string; spoken: string } | false;
  count?: number;
};

export function PaneTabs<P extends string>({
  tabs,
  pane,
  onPane,
}: {
  tabs: PaneTab<P>[];
  pane: P;
  onPane: (p: P) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Pad sections"
      className="flex shrink-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      {tabs.map(({ id, label, Icon, busy, mark, count = 0 }) => {
        const active = pane === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`pane-tab-${id}`}
            aria-controls={`pane-${id}`}
            aria-selected={active}
            data-testid={`pane-tab-${id}`}
            onClick={() => onPane(id)}
            className={cn(
              'relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors select-none',
              active ? 'text-accent-text' : 'text-fg-muted active:bg-surface-3',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'absolute inset-x-4 top-0 h-0.5 rounded-b-full',
                active ? 'bg-accent' : 'bg-transparent',
              )}
            />
            <span className="relative">
              <Icon className="size-5" aria-hidden />
              {(busy || mark) && (
                <span
                  className={cn(
                    'absolute -top-0.5 -right-1 size-2 rounded-full bg-accent ring-2 ring-surface',
                    busy && 'animate-pulse',
                  )}
                  data-testid={!busy && mark ? mark.testId : undefined}
                />
              )}
              {count > 0 && (
                <span
                  className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-2xs font-semibold text-accent-fg tabular ring-2 ring-surface"
                  data-testid="chat-tab-unread"
                  aria-hidden
                >
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </span>
            <span className="max-w-full truncate px-1">{label}</span>
            {busy && <span className="sr-only">(running)</span>}
            {!busy && mark && <span className="sr-only">({mark.spoken})</span>}
            {count > 0 && <span className="sr-only">({count} new)</span>}
          </button>
        );
      })}
    </div>
  );
}
