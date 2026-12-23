'use client';

import { useEffect, useState } from 'react';
import { TYPE_MS } from '@/lib/playback';

/** Types a line out. A tap finishes the line, and another moves on. */
export function MessageBox({
  text,
  speed = 1,
  size = 'h-[4.6rem]',
  onTap,
}: {
  text: string;
  speed?: number;
  /** A fixed height, so the page never jumps as lines change. */
  size?: string;
  onTap?: () => void;
}) {
  const [count, setCount] = useState(0);
  const typing = count < text.length;
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setCount((n) => n + 1), TYPE_MS / speed);
    return () => clearTimeout(timer);
  }, [typing, count, speed]);
  return (
    <button
      type="button"
      disabled={!onTap && !typing}
      onClick={() => (typing ? setCount(text.length) : onTap?.())}
      className={`gb-panel relative w-full shrink-0 p-0 text-left leading-[0.95] ${size}`}
    >
      <span aria-live="polite" className="sr-only">
        {text}
      </span>
      <span aria-hidden>{text.slice(0, count)}</span>
      {onTap && !typing && (
        <span aria-hidden className="gb-cursor gb-more absolute right-1 bottom-0" />
      )}
    </button>
  );
}
