'use client';

import { useMemo, useSyncExternalStore } from 'react';

const MINUTE = 60_000;

function subscribe(onChange: () => void) {
  // Check a few times a minute so the displayed minute flips promptly.
  const id = setInterval(onChange, 10_000);
  const onVisible = () => document.visibilityState === 'visible' && onChange();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

const getMinute = () => Math.floor(Date.now() / MINUTE);
const getServerMinute = () => null;

/**
 * The current time, floored to the minute and refreshed every minute.
 * Null during server rendering and hydration, so time-dependent output only
 * renders in the browser (in the browser's own clock and zone).
 */
export function useNow(): Date | null {
  const minute = useSyncExternalStore(subscribe, getMinute, getServerMinute);
  // Same Date object for the whole minute, so memoized results only recompute when it changes.
  return useMemo(() => (minute === null ? null : new Date(minute * MINUTE)), [minute]);
}
