'use client';
import { padTrack } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRightIcon, ArrowRightIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { usePad } from '@/features/pad/session';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import { FOLLOWS_PARAM, interviewsHref } from '@/lib/track';
import { hostOf } from './logic';

/** In an ended room: the way on to the room where the two have swapped roles. */
export function NextRoomLink() {
  const { state, me, isRoom, isHost, isObserver } = usePad();
  const { next } = state;
  if (!isRoom || isObserver) return null;
  if (next)
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1" data-testid="next-room">
        {!next.mine && (
          <span className="font-medium">{next.hostName} is ready to interview you.</span>
        )}
        <Button asChild size="xs" variant="primary" className="max-lg:h-9">
          <Link href={`/join/${next.shareToken}`}>
            {next.mine ? 'Open your room' : 'Join'} <ArrowRightIcon />
          </Link>
        </Button>
      </span>
    );
  if (isHost) return null;
  const setup = interviewsHref(padTrack(state.pad), { follows: state.pad.id });
  return (
    <Button asChild size="xs" className="min-w-0 max-lg:h-9">
      <Link
        href={me.guest ? `/sign-up?next=${encodeURIComponent(setup)}` : setup}
        data-testid="swap-roles"
      >
        <ArrowLeftRightIcon />
        <span className="truncate">
          Interview {hostOf(state.members)?.name ?? 'your interviewer'} next
        </span>
      </Link>
    </Button>
  );
}

/** The ended room the one being set up follows, when the viewer was its candidate. */
export function useFollowedRoom(): { id: string; host: string } | null {
  const id = useSearchParams().get(FOLLOWS_PARAM);
  const room = useQuery({
    queryKey: qk.pad(id ?? ''),
    queryFn: () => api.pad(id ?? ''),
    enabled: id !== null,
    retry: false,
  }).data;
  if (!id || !room || room.pad.kind !== 'room' || room.pad.status !== 'ended') return null;
  if (room.role === 'owner' || room.observer) return null;
  return { id, host: hostOf(room.members)?.name ?? 'Your interviewer' };
}

export function FollowNote({ room }: { room: { host: string } | null }) {
  if (!room) return null;
  return (
    <p
      className="flex items-start gap-2 rounded-md border border-border bg-accent-soft/40 px-3 py-2.5 text-sm"
      data-testid="follow-note"
    >
      <ArrowLeftRightIcon className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
      <span>
        Once you create the room, {room.host} gets a button to join it in the pad of your last
        interview.
      </span>
    </p>
  );
}
