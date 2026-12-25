'use client';
import type { HistoryFilters } from '@ipp/contracts';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { filtersFromParams, withFilters } from './logic';

/**
 * The history's filters, kept in the URL so that Back from a report returns to the same list.
 * Replaced, not pushed: Back should leave the list, not undo the search letter by letter.
 */
export function useHistoryFilters() {
  const params = useSearchParams();
  const filters = useMemo(() => filtersFromParams(new URLSearchParams(params)), [params]);
  const setFilters = (patch: Partial<HistoryFilters>) => {
    const current = filtersFromParams(new URLSearchParams(window.location.search));
    const search = withFilters(window.location.search, { ...current, ...patch });
    window.history.replaceState(null, '', search ? `?${search}` : window.location.pathname);
  };
  return [filters, setFilters] as const;
}
