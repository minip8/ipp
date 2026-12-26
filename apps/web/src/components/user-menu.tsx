'use client';
import {
  ChartNoAxesColumnIcon,
  CodeXmlIcon,
  KeyRoundIcon,
  LogOutIcon,
  UserIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { useExpiredKey } from '@/features/ai-key/use-ai-key';
import { errorMessage } from '@/lib/api';
import { useAiKey, useMe } from '@/lib/queries';
import { useSignOut } from '@/lib/use-sign-out';
import { cn } from '@/lib/utils';
import { ThemeItems } from './theme-toggle';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from './ui/menu';

const PHONE = '(max-width: 639.98px)';
function subscribePhone(cb: () => void) {
  const m = window.matchMedia(PHONE);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
const usePhone = () =>
  useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );

export function Avatar({
  name,
  image,
  className,
}: {
  name: string;
  image?: string | null;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
  if (image) {
    return (
      // biome-ignore lint/performance/noImgElement: tiny remote avatar, no optimisation needed
      <img
        src={image}
        alt=""
        className={cn('size-7 rounded-full border border-border object-cover', className)}
      />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex size-7 items-center justify-center rounded-full bg-accent-soft text-2xs font-semibold text-accent-text',
        className,
      )}
    >
      {initials || '?'}
    </span>
  );
}

export function UserMenu() {
  const me = useMe();
  const key = useAiKey(Boolean(me.data && !me.data.guest));
  const expired = useExpiredKey();
  const signOut = useSignOut();
  const phone = usePhone();
  if (!me.data) return <span className="skeleton size-7 rounded-full" />;
  const u = me.data;
  return (
    <Menu>
      <MenuTrigger className="touch-hit rounded-full" aria-label="Account menu">
        <Avatar name={u.name} image={u.image} />
      </MenuTrigger>
      <MenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <p className="truncate text-sm font-medium">{u.name}</p>
          <p className="truncate text-xs text-fg-muted">{u.email}</p>
        </div>
        <MenuSeparator />
        {phone && (
          <>
            <ThemeItems />
            <MenuSeparator />
          </>
        )}
        <MenuItem asChild>
          <Link href="/progress">
            <ChartNoAxesColumnIcon /> Progress
          </Link>
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>Settings</MenuLabel>
        <MenuItem asChild>
          <Link href="/settings/account">
            <UserIcon /> Account
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/settings/ai-key">
            <KeyRoundIcon /> AI key
            {key.data && (
              <span
                className={cn(
                  'ml-auto text-2xs',
                  key.data.state === 'active'
                    ? 'font-mono text-fg-subtle'
                    : key.data.state === 'rejected'
                      ? 'text-warn-text'
                      : 'text-fg-subtle',
                )}
              >
                {key.data.state === 'active'
                  ? `…${key.data.last4 ?? ''}`
                  : key.data.state === 'rejected'
                    ? 'Rejected'
                    : expired
                      ? 'Expired'
                      : 'Not set'}
              </span>
            )}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/settings/editors">
            <CodeXmlIcon /> Editors
          </Link>
        </MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => signOut().catch((e) => toast.error(errorMessage(e)))}>
          <LogOutIcon /> Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
