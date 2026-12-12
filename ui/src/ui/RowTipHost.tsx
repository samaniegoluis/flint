import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onTip, type Tip } from './rowTip';

// Draws the one row tooltip (ui/rowTip.ts), kept inside the window's edges.
export function RowTipHost() {
  const [tip, setTip] = useState<Tip | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => onTip(setTip), []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !tip) return;
    const w = el.offsetWidth;
    el.style.left = Math.max(8, Math.min(tip.x + 8, window.innerWidth - w - 8)) + 'px';
    if (tip.top + el.offsetHeight > window.innerHeight - 8) el.style.top = Math.max(8, tip.top - el.offsetHeight - 32) + 'px';
  }, [tip]);
  if (!tip) return null;
  return <div ref={ref} className="tooltip row-tip" role="tooltip" data-row-tip style={{ left: tip.x + 8, top: tip.top }}>{tip.text}</div>;
}
