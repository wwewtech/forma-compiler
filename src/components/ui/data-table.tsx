import React, { useCallback, useState } from 'react';
import { ResizeHandle } from '@/components/ui/resize-handle';

export interface Column<Row> {
  key: string;
  label: string;
  cell: (row: Row, index: number) => React.ReactNode;
  className?: string;
  width: number;
  minWidth?: number;
  align?: 'left' | 'right';
}

interface DataTableProps<Row> {
  columns: Array<Column<Row>>;
  rows: Row[];
  rowKey: (row: Row, index: number) => React.Key;
  onRowClick?: (row: Row) => void;
  empty?: React.ReactNode;
  widths: Record<string, number>;
  onWidthsChange: (key: string, width: number) => void;
}

const MIN_COLUMN = 44;
const MAX_COLUMN = 900;

/**
 * Table with independently resizable columns. Widths are explicit pixels so
 * cells never overlap; a filler column absorbs leftover space on the right.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  onRowClick,
  empty,
  widths,
  onWidthsChange,
}: DataTableProps<Row>) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const widthOf = (column: Column<Row>): number => widths[column.key] ?? column.width;

  const change = useCallback(
    (column: Column<Row>, value: number) => {
      setDraggingKey(column.key);
      onWidthsChange(column.key, value);
    },
    [onWidthsChange],
  );

  const totalWidth = columns.reduce((sum, column) => sum + widthOf(column), 0);

  if (rows.length === 0 && empty) return <>{empty}</>;

  return (
    <div className="table-scroll">
      <table className="data-table" style={{ width: totalWidth }}>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: widthOf(column) }} />
          ))}
          <col />
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={`${column.align === 'right' ? 'col-right' : ''} ${draggingKey === column.key ? 'is-resizing' : ''}`}
              >
                <span className="th-label">{column.label}</span>
                <ResizeHandle
                  orientation="vertical"
                  label={`Ширина столбца «${column.label}»`}
                  size={widthOf(column)}
                  min={column.minWidth ?? MIN_COLUMN}
                  max={MAX_COLUMN}
                  direction="grow-positive"
                  onChange={(value) => change(column, value)}
                  onReset={() => {
                    setDraggingKey(null);
                    onWidthsChange(column.key, column.width);
                  }}
                  className="col-resizer"
                />
              </th>
            ))}
            <th className="col-filler" aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={rowKey(row, index)}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (event) => { if (event.key === 'Enter') onRowClick(row); } : undefined}
              className={onRowClick ? 'is-clickable' : undefined}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`${column.className ?? ''} ${column.align === 'right' ? 'col-right' : ''}`}
                >
                  {column.cell(row, index)}
                </td>
              ))}
              <td className="col-filler" aria-hidden="true" />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
