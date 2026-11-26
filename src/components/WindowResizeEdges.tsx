import React from 'react';
import { useWindowControls } from '@/lib/use-window-controls';

const EDGES = [
  { direction: 'North' as const, className: 'resize-edge resize-north' },
  { direction: 'South' as const, className: 'resize-edge resize-south' },
  { direction: 'West' as const, className: 'resize-edge resize-west' },
  { direction: 'East' as const, className: 'resize-edge resize-east' },
  { direction: 'NorthWest' as const, className: 'resize-edge resize-north-west' },
  { direction: 'NorthEast' as const, className: 'resize-edge resize-north-east' },
  { direction: 'SouthWest' as const, className: 'resize-edge resize-south-west' },
  { direction: 'SouthEast' as const, className: 'resize-edge resize-south-east' },
];

/**
 * A frameless window loses the native resize borders, so the eight edges are
 * drawn here and forwarded to the window manager as resize drags.
 */
export const WindowResizeEdges: React.FC = () => {
  const { isTauri, isMaximized, startResize } = useWindowControls();
  if (!isTauri || isMaximized) return null;

  return (
    <>
      {EDGES.map((edge) => (
        <div
          key={edge.direction}
          aria-hidden="true"
          className={edge.className}
          onPointerDown={(event) => {
            event.preventDefault();
            startResize(edge.direction);
          }}
        />
      ))}
    </>
  );
};
