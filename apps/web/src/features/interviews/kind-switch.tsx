'use client';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Segmented } from '@/components/ui/segmented';

type InterviewMode = 'practice' | 'host';

const MODE_PARAM = 'mode';

export function useInterviewMode() {
  const params = useSearchParams();
  const [mode, setModeState] = useState<InterviewMode>(
    params.get(MODE_PARAM) === 'host' ? 'host' : 'practice',
  );
  const setMode = (next: InterviewMode) => {
    setModeState(next);
    const q = new URLSearchParams(window.location.search);
    if (next === 'host') q.set(MODE_PARAM, 'host');
    else q.delete(MODE_PARAM);
    const search = q.toString();
    window.history.replaceState(null, '', search ? `?${search}` : window.location.pathname);
  };
  return [mode, setMode] as const;
}

export function KindSwitch({
  value,
  onValueChange,
}: {
  value: InterviewMode;
  onValueChange: (m: InterviewMode) => void;
}) {
  return (
    <Segmented
      aria-label="Kind of interview"
      className="flex w-full max-sm:[&>*]:h-9 max-sm:[&>*]:px-1.5"
      value={value}
      onValueChange={onValueChange}
      options={[
        { value: 'practice', label: 'Practise with the AI' },
        { value: 'host', label: 'Interview someone' },
      ]}
    />
  );
}
