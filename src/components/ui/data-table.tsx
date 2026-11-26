import React, { useCallback, useMemo, useState } from 'react';
import { ResizeHandle } from '@/components/ui/resize-handle';

export interface Column<Row> {
  key: string;
  label: string;
  cell: (row: Row, index: number) => React.ReactNode;
  className?: string;
  /** Initial width in pixels. */
  width: number;
  minWidth?: number;
  maxWidth?: number;
  align?: 'left' | 'right';
}

interface DataTableProps<Row> {
  columns: Array<Column<Row>>;
  rows: Row[];
  rowKey: (row: Row, index: number) => React.Key;
  onRowClick?: (row: Row) => void;
  rowClassName?: (row: Row, index: number) => string;
  empty?: React.ReactNode;
  widths?: Record<string, number>;
  onWidthsChange?: (key: string, width: number) => void;
}

const MIN_COLUMN = 44;
const MAX_COLUMN = 900;

/**
 * Table with resizable columns.
 *
 * All widths are explicit pixels, and the table is exactly as wide as the sum of
 * its columns. When the sum is smaller than the container, the last column is
 * stretched to fill the gap, so the header always reaches the right edge and
 * cells can never overlap. Column resizing uses the shared ResizeHandle.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  onRowClick,
  rowClassName,
  empty,
  widths = {},
  onWidthsChange,
}: DataTableProps<Row>) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const widthOf = useCallback(
    (column: Column<Row>): number => widths[column.key] ?? column.width,
    [widths],
  );

  const total = useMemo(
    () => columns.reduce((sum, column) => sum + widthOf(column), 0),
    [columns, widthOf],
  );

  const change = useCallback(
    (column: Column<Row>, value: number) => {
      setDraggingKey(column.key);
      onWidthsChange?.(column.key, value);
    },
    [onWidthsChange],
  );

  const reset = useCallback(
    (column: Column<Row>) => {
      setDraggingKey(null);
      onWidthsChange?.(column.key, column.width);
    },
    [onWidthsChange],
  );

  if (rows.length === 0 && empty) return <>{empty}</>;

  const lastIndex = columns.length - 1;

  return (
    <div className="table-scroll">
      <table className="data-table" style={{ minWidth: total }}>
        <colgroup>
          {columns.map((column, index) => (
            <col
              key={column.key}
              style={index === lastIndex ? { width: 'auto', minWidth: widthOf(column) } : { width: widthOf(column) }}
            />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th
                key={column.key}
                className={`${column.align === 'right' ? 'col-right' : ''} ${draggingKey === column.key ? 'is-resizing' : ''}`}
                style={index === lastIndex ? { minWidth: widthOf(column) } : undefined}
              >
                <span className="th-label">{column.label}</span>
                <ResizeHandle
                  orientation="vertical"
                  label={`Ширина столбца «${column.label}»`}
                  size={widthOf(column)}
                  min={column.minWidth ?? MIN_COLUMN}
                  max={column.maxWidth ?? MAX_COLUMN}
                  direction="grow-positive"
                  onChange={(value) => change(column, value)}
                  onReset={() => reset(column)}
                  className="col-resizer"
                />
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
                <td
                  key={column.key}
                  className={`${column.className ?? ''} ${column.align === 'right' ? 'col-right' : ''}`}
                >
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
