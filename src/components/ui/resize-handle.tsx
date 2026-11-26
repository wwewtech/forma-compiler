import React, { useCallback, useRef, useState } from 'react';

interface ResizeHandleProps {
  orientation: 'horizontal' | 'vertical';
  label: string;
  /** Current size of the anchored side, in pixels. */
  size: number;
  min: number;
  max: number;
  /**
   * Which way the anchored side grows.
   * grow-positive — the pointer moving right/down enlarges it.
   * grow-negative — the pointer moving right/down shrinks it.
   */
  direction: 'grow-positive' | 'grow-negative';
  onChange: (size: number) => void;
  onReset?: () => void;
  className?: string;
  keyboardStep?: number;
}

const HIT_SIZE = 10;

/**
 * The single resize handle used by every divider in the application: the rail,
 * both panel splits, the workspace split and table columns. Because they share
 * one component, the hit area, cursor, keyboard step and visual feedback are
 * identical everywhere, and pointer capture keeps a fast drag alive.
 */
export const ResizeHandle: React.FC<ResizeHandleProps> = ({
  orientation,
  label,
  size,
  min,
  max,
  direction,
  onChange,
  onReset,
  className = '',
  keyboardStep = 12,
}) => {
  const [dragging, setDragging] = useState(false);
  const origin = useRef({ pointer: 0, size: 0 });
  const isVertical = orientation === 'vertical';

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const target = event.currentTarget;
      target.setPointerCapture(event.pointerId);
      origin.current = {
        pointer: isVertical ? event.clientX : event.clientY,
        size,
      };
      setDragging(true);

      const onMove = (moveEvent: PointerEvent) => {
        const pointer = isVertical ? moveEvent.clientX : moveEvent.clientY;
        const delta = pointer - origin.current.pointer;
        const raw = direction === 'grow-positive'
          ? origin.current.size + delta
          : origin.current.size - delta;
        onChange(Math.min(max, Math.max(min, Math.round(raw))));
      };

      const finish = () => {
        setDragging(false);
        target.removeEventListener('pointermove', onMove);
        target.removeEventListener('pointerup', finish);
        target.removeEventListener('pointercancel', finish);
        if (target.hasPointerCapture(event.pointerId)) {
          target.releasePointerCapture(event.pointerId);
        }
      };

      target.addEventListener('pointermove', onMove);
      target.addEventListener('pointerup', finish);
      target.addEventListener('pointercancel', finish);
    },
    [direction, isVertical, max, min, onChange, size],
  );

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const decreaseKey = isVertical ? 'ArrowLeft' : 'ArrowUp';
    const increaseKey = isVertical ? 'ArrowRight' : 'ArrowDown';
    if (event.key !== decreaseKey && event.key !== increaseKey) return;
    event.preventDefault();
    const step = event.shiftKey ? keyboardStep * 4 : keyboardStep;
    const sign = event.key === increaseKey ? 1 : -1;
    const grown = direction === 'grow-positive' ? sign : -sign;
    onChange(Math.min(max, Math.max(min, size + grown * step)));
  };

  const sizeStyle: React.CSSProperties = isVertical
    ? { width: HIT_SIZE, minWidth: HIT_SIZE, maxWidth: HIT_SIZE }
    : { height: HIT_SIZE, minHeight: HIT_SIZE, maxHeight: HIT_SIZE };

  return (
    <div
      className={`resize-handle resize-handle-${orientation} ${dragging ? 'is-dragging' : ''} ${className}`}
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      aria-valuenow={Math.round(size)}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      tabIndex={0}
      data-resize-handle={orientation}
      style={{ ...sizeStyle, cursor: isVertical ? 'col-resize' : 'row-resize' }}
      onPointerDown={onPointerDown}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    />
  );
};
