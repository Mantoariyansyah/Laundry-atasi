import { useEffect, useState } from 'react';
import { REFERENCE_NOW } from '@/lib/clock';
import { toJakartaIso } from '@/lib/format';

const anchorMs = new Date(REFERENCE_NOW).getTime();
const bootMs = Date.now();

/** Live Jakarta timestamp anchored to the design's reference moment. */
export function useClock(): string {
  const [now, setNow] = useState(() => toJakartaIso(new Date(anchorMs + (Date.now() - bootMs))));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(toJakartaIso(new Date(anchorMs + (Date.now() - bootMs))));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
