import React, { useCallback, useState } from 'react';
import { ResizeHandle } from '@/components/ui/resize-handle';

interface SplitPaneProps {
  start: React.ReactNode;
  end: React.ReactNode;
  /** Which side keeps its explicit size while dragging. */
  anchor: 'start' | 'end';
  initialSize: number;
  minSize: number;
  maxSize: number;
  label: string;
}

/**
 * Vertical split with a shared resize handle. The anchored side keeps an
 * explicit height, the other side fills whatever remains.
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

  const handleChange = useCallback((next: number) => setSize(next), []);

  return (
    <div className="split-pane">
      <div
        className={`split-pane-side ${anchor === 'start' ? 'is-fixed' : 'is-flex'}`}
        style={anchor === 'start' ? { height: size } : undefined}
      >
        {start}
      </div>

      <ResizeHandle
        orientation="horizontal"
        label={label}
        size={size}
        min={minSize}
        max={maxSize}
        direction={anchor === 'start' ? 'grow-positive' : 'grow-negative'}
        onChange={handleChange}
        onReset={() => setSize(initialSize)}
        className="split-pane-handle"
      />

      <div
        className={`split-pane-side ${anchor === 'end' ? 'is-fixed' : 'is-flex'}`}
        style={anchor === 'end' ? { height: size } : undefined}
      >
        {end}
      </div>
    </div>
  );
};
