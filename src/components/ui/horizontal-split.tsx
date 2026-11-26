import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ResizeHandle } from '@/components/ui/resize-handle';

interface HorizontalSplitProps {
  start: React.ReactNode;
  end: React.ReactNode;
  initialPercent: number;
  minPercent: number;
  maxPercent: number;
  label: string;
}

/**
 * Left/right workspace split driven by the shared resize handle, so the
 * divider between the editor and the inspector behaves exactly like every
 * other divider in the app. Sizes are stored as pixels measured from the
 * container, which keeps resizing stable when the window itself changes.
 */
export const HorizontalSplit: React.FC<HorizontalSplitProps> = ({
  start,
  end,
  initialPercent,
  minPercent,
  maxPercent,
  label,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [total, setTotal] = useState(0);
  const [leftWidth, setLeftWidth] = useState<number | null>(null);

  // Measure the container; only the very first measurement picks the initial
  // split, so resizing the window never snaps the divider back.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const measure = () => setTotal(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const effectiveWidth = leftWidth ?? Math.round((total * initialPercent) / 100);

  const clamp = useCallback(
    (value: number) => {
      const min = Math.round((total * minPercent) / 100);
      const max = Math.round((total * maxPercent) / 100);
      return Math.min(max, Math.max(min, value));
    },
    [total, minPercent, maxPercent],
  );

  return (
    <div className="h-split" ref={containerRef}>
      <div className="h-split-side" style={{ width: effectiveWidth }}>
        {start}
      </div>

      <ResizeHandle
        orientation="vertical"
        label={label}
        size={effectiveWidth}
        min={Math.round((total * minPercent) / 100)}
        max={Math.round((total * maxPercent) / 100)}
        direction="grow-positive"
        onChange={(value) => setLeftWidth(clamp(value))}
        onReset={() => setLeftWidth(Math.round((total * 50) / 100))}
        className="workspace-resize-handle"
      />

      <div className="h-split-side" style={{ width: Math.max(0, total - effectiveWidth) }}>
        {end}
      </div>
    </div>
  );
};
