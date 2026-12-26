'use client';
import { CheckIcon, CopyIcon, XIcon } from 'lucide-react';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

const SHOWN_MS = 1600;

export function CopyButton({
  text,
  label,
  iconOnly,
  ...props
}: {
  text: () => string;
  label: string;
  iconOnly?: boolean;
} & Pick<ComponentProps<typeof Button>, 'size' | 'variant' | 'className' | 'disabled'>) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let done: 'copied' | 'failed' = 'copied';
    try {
      await navigator.clipboard.writeText(text());
    } catch {
      // The browser may refuse the clipboard: a page in a frame, or no permission.
      done = 'failed';
    }
    setState(done);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), SHOWN_MS);
  };
  const said = { idle: label, copied: 'Copied', failed: 'Could not copy' }[state];
  return (
    <Button
      {...props}
      onClick={copy}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? said : undefined}
    >
      {state === 'copied' ? <CheckIcon /> : state === 'failed' ? <XIcon /> : <CopyIcon />}
      {!iconOnly && said}
      <span role="status" className="sr-only">
        {state === 'idle' ? '' : said}
      </span>
    </Button>
  );
}
