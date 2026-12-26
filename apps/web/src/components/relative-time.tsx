import { formatDateTime, formatRelative } from '@/lib/format';

/** "3 hours ago", with the exact local date and time for whoever points at it. */
export function RelativeTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatDateTime(iso)}>
      {formatRelative(iso)}
    </time>
  );
}
