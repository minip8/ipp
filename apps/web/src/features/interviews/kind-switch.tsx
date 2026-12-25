'use client';
import { usePageView } from '@/components/page-tabs';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';

const MODES = ['practice', 'host'] as const;
type InterviewMode = (typeof MODES)[number];

/** Kept in the URL, so the Interviews tab and Back both lead out of "Interview someone". */
export const useInterviewMode = () => usePageView(MODES, 'mode');

export function KindSwitch({
  value,
  onValueChange,
  className,
}: {
  value: InterviewMode;
  onValueChange: (m: InterviewMode) => void;
  className?: string;
}) {
  return (
    <Segmented
      aria-label="Kind of interview"
      className={cn('flex w-full max-sm:[&>*]:h-9 max-sm:[&>*]:px-1.5', className)}
      value={value}
      onValueChange={onValueChange}
      options={[
        { value: 'practice', label: 'Practise with the AI' },
        { value: 'host', label: 'Interview someone' },
      ]}
    />
  );
}
