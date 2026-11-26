import React, { useCallback, useState } from 'react';

export interface Column<Row> {
  key: string;
  label: string;
  /** Rendered cell content. */
  cell: (row: Row, index: number) => React.ReactNode;
  className?: string;
  width: number;
  minWidth?: number;
  /** Right-aligned numeric column. */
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
 * Table with independently resizable columns, the way spreadsheet and editor
 * panes behave: every column has an explicit pixel width, the table is exactly
 * as wide as its columns, and a filler cell absorbs any leftover space so
 * cells never overlap or collapse.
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

  const startResize = useCallback(
    (event: React.PointerEvent, column: Column<Row>) => {
      event.preventDefault();
      event.stopPropagation();

      const startX = event.clientX;
      const startWidth = widthOf(column);
      const min = column.minWidth ?? MIN_COLUMN;
      setDraggingKey(column.key);

      const onMove = (moveEvent: PointerEvent) => {
        const next = Math.min(MAX_COLUMN, Math.max(min, startWidth + (moveEvent.clientX - startX)));
        onWidthsChange(column.key, Math.round(next));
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
    // widthOf closes over widths
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onWidthsChange, widths],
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
                className={column.align === 'right' ? 'col-right' : undefined}
                aria-sort={undefined}
              >
                <span className="th-label">{column.label}</span>
                <span
                  className={`col-resizer ${draggingKey === column.key ? 'is-dragging' : ''}`}
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Ширина столбца «${column.label}»`}
                  title="Потяните, чтобы изменить ширину. Двойной клик — сброс"
                  onPointerDown={(event) => startResize(event, column)}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    onWidthsChange(column.key, column.width);
                  }}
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
