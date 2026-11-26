import React, { useCallback, useMemo, useRef, useState } from 'react';

export interface Column<Row> {
  key: string;
  label: string;
  /** Rendered cell content. */
  cell: (row: Row, index: number) => React.ReactNode;
  className?: string;
  minWidth?: number;
  defaultWidth?: number;
  align?: 'left' | 'right';
  /** Columns without a width shrink to their content. */
  hug?: boolean;
}

interface DataTableProps<Row> {
  columns: Array<Column<Row>>;
  rows: Row[];
  rowKey: (row: Row, index: number) => React.Key;
  onRowClick?: (row: Row) => void;
  rowClassName?: (row: Row, index: number) => string;
  empty?: React.ReactNode;
  /** Column width overrides keyed by column key. */
  widths: Record<string, number>;
  onWidthsChange: (key: string, width: number) => void;
}

const MIN_COLUMN = 48;
const MAX_COLUMN = 720;

/**
 * Table with resizable columns, like a code editor's output grid.
 * Widths are controlled by the caller so they can persist across tab switches.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  onRowClick,
  rowClassName,
  empty,
  widths,
  onWidthsChange,
}: DataTableProps<Row>) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const startResize = useCallback(
    (event: React.PointerEvent, key: string) => {
      event.preventDefault();
      event.stopPropagation();
      const column = columns.find((candidate) => candidate.key === key);
      if (!column) return;

      const header = (event.currentTarget as HTMLElement).closest('th');
      const startWidth = widths[key] ?? header?.getBoundingClientRect().width ?? 120;
      const startX = event.clientX;
      setDraggingKey(key);

      const onMove = (moveEvent: PointerEvent) => {
        const next = Math.min(MAX_COLUMN, Math.max(column.minWidth ?? MIN_COLUMN, startWidth + (moveEvent.clientX - startX)));
        onWidthsChange(key, next);
      };
      const onUp = () => {
        setDraggingKey(null);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [columns, onWidthsChange, widths],
  );

  const totalFixed = useMemo(
    () => columns.reduce((sum, column) => {
      const width = widths[column.key];
      return column.hug || !width ? sum : sum + width;
    }, 0),
    [columns, widths],
  );

  if (rows.length === 0 && empty) return <>{empty}</>;

  return (
    <div className="table-scroll">
      <table className="data-table" ref={tableRef}>
        <colgroup>
          {columns.map((column) => {
            const width = widths[column.key];
            if (column.hug) return <col key={column.key} style={{ width: 1 }} />;
            return <col key={column.key} style={width ? { width } : undefined} />;
          })}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={`${column.className ?? ''} ${column.align === 'right' ? 'col-right' : ''}`}
                style={column.hug ? { width: 1, whiteSpace: 'nowrap' } : undefined}
                data-fixed={totalFixed}
              >
                <span className="th-label">{column.label}</span>
                {!column.hug && (
                  <span
                    className={`col-resizer ${draggingKey === column.key ? 'is-dragging' : ''}`}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Ширина столбца «${column.label}»`}
                    tabIndex={-1}
                    onPointerDown={(event) => startResize(event, column.key)}
                    onDoubleClick={() => onWidthsChange(column.key, column.defaultWidth ?? 120)}
                  />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={rowKey(row, index)}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (event) => { if (event.key === 'Enter') onRowClick(row); } : undefined}
              className={`${onRowClick ? 'is-clickable' : ''} ${rowClassName?.(row, index) ?? ''}`}
            >
              {columns.map((column) => (
                <td key={column.key} className={`${column.className ?? ''} ${column.align === 'right' ? 'col-right' : ''}`}>
                  {column.cell(row, index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
