'use client';
import type { LucideIcon } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { PanelImperativeHandle } from 'react-resizable-panels';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/**
 * A panel at the side of the desktop layout that can be dragged shut. The layout is remembered for
 * later pads, so the top bar has a button that brings it back.
 */
export function useSidePanel() {
  const ref = useRef<PanelImperativeHandle>(null);
  const [shown, setShown] = useState(true);
  return useMemo(
    () => ({
      shown,
      show: () => ref.current?.expand(),
      toggle: () => (ref.current?.isCollapsed() ? ref.current.expand() : ref.current?.collapse()),
      props: {
        panelRef: ref,
        collapsible: true,
        collapsedSize: 0,
        onResize: (size: { inPixels: number }) => setShown(size.inPixels > 0),
      },
    }),
    [shown],
  );
}

export type SidePanelToggle = {
  name: string;
  Icon: LucideIcon;
  panel: Pick<ReturnType<typeof useSidePanel>, 'shown' | 'toggle'>;
  shortcut?: string;
  unread?: number;
};

export function SidePanelToggles({ toggles }: { toggles: SidePanelToggle[] }) {
  return toggles.map(({ name, Icon, panel, shortcut, unread = 0 }) => (
    <Tooltip
      key={name}
      label={`${panel.shown ? 'Hide' : 'Show'} the ${name.toLowerCase()}`}
      shortcut={shortcut}
    >
      <Button
        size="icon-sm"
        variant="ghost"
        aria-pressed={panel.shown}
        aria-label={`${name} panel${unread > 0 ? `, ${unread} new` : ''}`}
        onClick={panel.toggle}
        className={cn('relative', panel.shown && 'bg-surface-3 text-fg')}
      >
        <Icon />
        {unread > 0 && (
          <span
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-2xs font-semibold text-accent-fg tabular ring-2 ring-surface"
            data-testid="hidden-chat-unread"
            aria-hidden
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Button>
    </Tooltip>
  ));
}
