'use client';
import type { Track } from '@ipp/contracts';
import { useRememberTrack } from '@/lib/track-hooks';

export function RememberTrack({ track }: { track: Track }) {
  useRememberTrack(track);
  return null;
}
