import React, { useCallback, useRef, useState } from 'react';
import { GripHorizontal } from 'lucide-react';

interface SplitPaneProps {
  start: React.ReactNode;
  end: React.ReactNode;
  /** Which side keeps its size while dragging. */
  anchor: 'start' | 'end';
  initialSize: number;
  minSize: number;
  maxSize: number;
  label: string;
}

/**
 * Vertical split with a draggable divider, the way editor panels work:
 * the anchored side keeps an explicit height and the other side takes the rest.
 */
export const SplitPane: React.FC<SplitPaneProps> = ({
  start,
  end,
  anchor,
  initialSize,
  minSize,
  maxSize,
  label,
}) => {
  const [size, setSize] = useState(initialSize);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const begin = useCallback(
    (event: React.PointerEvent) => {
      event.preventDefault();
      const container = containerRef.current;
      if (!container) return;

      setDragging(true);
      const startY = event.clientY;
      const startSize = size;
      const total = container.clientHeight;
      // Always leave room for the flexible side.
      const limit = Math.max(minSize, Math.min(maxSize, total - 140));

      const onMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientY - startY;
        const raw = anchor === 'start' ? startSize + delta : startSize - delta;
        setSize(Math.min(limit, Math.max(minSize, raw)));
      };
      const onUp = () => {
        setDragging(false);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [anchor, maxSize, minSize, size],
  );

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const step = event.shiftKey ? 40 : 12;
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const delta = anchor === 'start' ? direction : -direction;
    setSize((value) => Math.min(maxSize, Math.max(minSize, value + delta * step)));
  };

  const fixedStyle: React.CSSProperties = { height: size };

  return (
    <div className="split-pane" ref={containerRef}>
      <div className={`split-pane-side ${anchor === 'start' ? 'is-fixed' : 'is-flex'}`} style={anchor === 'start' ? fixedStyle : undefined}>
        {start}
      </div>
      <div
        className={`split-pane-handle ${dragging ? 'is-dragging' : ''}`}
        role="separator"
        aria-orientation="horizontal"
        aria-label={label}
        tabIndex={0}
        onPointerDown={begin}
        onKeyDown={onKeyDown}
      >
        <GripHorizontal size={14} />
      </div>
      <div className={`split-pane-side ${anchor === 'end' ? 'is-fixed' : 'is-flex'}`} style={anchor === 'end' ? fixedStyle : undefined}>
        {end}
      </div>
    </div>
  );
};
