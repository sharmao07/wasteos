'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface NumberTickerProps {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}

export function NumberTicker({
  value,
  decimals = 0,
  suffix = '',
  className,
}: NumberTickerProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const id = requestAnimationFrame(() => {
        setDisplay(value);
        prevRef.current = value;
      });
      return () => cancelAnimationFrame(id);
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    const duration = 520;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(from + (to - from) * eased);
      if (elapsed < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
        prevRef.current = to;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const formatted = Number.isFinite(display) ? display.toFixed(decimals) : '0';

  return (
    <span className={cn('tabular-nums', className)}>
      {formatted}
      {suffix}
    </span>
  );
}
