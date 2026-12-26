'use client';
import { QuantPath } from '@ipp/contracts';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PATH_PARAM, PATHS } from '@/features/quant/logic';
import { storage } from '@/lib/storage';

const KEY = 'ipp:quant-path';

const parsePath = (v: unknown): QuantPath | null => QuantPath.safeParse(v).data ?? null;

function addressWith(path: QuantPath): string {
  const q = new URLSearchParams(window.location.search);
  q.set(PATH_PARAM, path);
  return `${window.location.pathname}?${q.toString()}${window.location.hash}`;
}

/** The study path in the address, or else the one last chosen on this device. */
export function useQuantPath(): { path: QuantPath; setPath: (p: QuantPath) => void } {
  const named = parsePath(useSearchParams().get(PATH_PARAM));
  const [stored, setStored] = useState<QuantPath | null>(null);
  useEffect(() => setStored(parsePath(storage.get<unknown>(KEY, null))), []);
  const path = named ?? stored ?? PATHS[0];
  return {
    path,
    setPath: (next) => {
      storage.set(KEY, next);
      setStored(next);
      if (next === path) return;
      // An address that names no path means the remembered one, which is now `next`: Back would
      // seem to do nothing unless the path being left is named too.
      window.history.replaceState(null, '', addressWith(path));
      window.history.pushState(null, '', addressWith(next));
    },
  };
}
