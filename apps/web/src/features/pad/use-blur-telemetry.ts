import { useEffect } from 'react';
import { usePad } from './session';

/** Reports how long the candidate was away from the tab; never the host looking something up. */
export function useBlurTelemetry() {
  const { readOnly, isHost, telemetry } = usePad();
  const watched = !readOnly && !isHost;
  useEffect(() => {
    if (!watched) return;
    let since: number | null = null;
    const blur = () => {
      since = Date.now();
    };
    const focus = () => {
      if (since === null) return;
      const ms = Date.now() - since;
      since = null;
      if (ms >= 2000) telemetry('blur', ms);
    };
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
    };
  }, [watched, telemetry]);
}
