import React, { useMemo, useState } from 'react';
import { Binary } from 'lucide-react';
import { DataTable, Column } from '@/components/ui/data-table';
import { PolizItem, PolizResult } from '../../compiler';

interface PolizViewProps {
  poliz: PolizResult | null;
}

const WIDTHS = { index: 60, code: 90, display: 120, meta: 280 };

function itemTone(kind: PolizItem['kind']): string {
  switch (kind) {
    case 'label':
    case 'jump':
      return 'tone-label';
    case 'io':
      return 'tone-success';
    case 'end':
      return 'tone-error';
    case 'op':
      return 'strong';
    default:
      return '';
  }
}

export const PolizView: React.FC<PolizViewProps> = ({ poliz }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const [widths, setWidths] = useState<Record<string, number>>(WIDTHS);

  const jumpTarget = useMemo(() => {
    if (!poliz || selected === null) return null;
    const item = poliz.items.find((entry) => entry.index === selected);
    return item && item.kind === 'label' ? item.code : null;
  }, [poliz, selected]);

  if (!poliz) {
    return (
      <div className="stage-empty">
        <Binary size={22} />
        <strong>ПОЛИЗ не сформирован</strong>
        <p>ПОЛИЗ строится только после успешного прохождения предыдущих этапов.</p>
      </div>
    );
  }

  const columns: Array<Column<PolizItem>> = [
    { key: 'index', label: 'Поз.', width: WIDTHS.index, minWidth: 52, className: 'mono muted tabular-nums', cell: (item) => item.index },
    { key: 'code', label: 'Код', width: WIDTHS.code, minWidth: 70, className: 'mono muted small tabular-nums', cell: (item) => `(${item.table},${item.code})` },
    { key: 'display', label: 'Элемент', width: WIDTHS.display, minWidth: 90, className: 'mono', cell: (item) => <span className={itemTone(item.kind)}>{item.display}</span> },
    { key: 'meta', label: 'Назначение', width: WIDTHS.meta, minWidth: 140, className: 'small muted', cell: (item) => item.meta ?? '—' },
  ];

  return (
    <div className="stage-content">
      <div className="tape-card">
        <div className="tape-head">
          <span>Лента инструкций</span>
          <span>
            {poliz.items.length} элементов
            {jumpTarget !== null && <em className="jump-badge">переход → #{jumpTarget}</em>}
          </span>
        </div>
        <div className="tape-body">
          {poliz.items.map((item) => (
            <button
              key={item.index}
              type="button"
              title={`#${item.index} · (${item.table}, ${item.code})${item.meta ? ` — ${item.meta}` : ''}`}
              aria-pressed={selected === item.index}
              className={`tape-cell ${selected === item.index ? 'is-selected' : ''} ${jumpTarget === item.index ? 'is-target' : ''}`}
              onClick={() => setSelected((previous) => (previous === item.index ? null : item.index))}
            >
              <span className="tape-cell-index">{item.index}</span>
              <span className={`tape-cell-value ${itemTone(item.kind)}`}>{item.display}</span>
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={poliz.items}
        rowKey={(item) => item.index}
        onRowClick={(item) => setSelected((previous) => (previous === item.index ? null : item.index))}
        rowClassName={(item) => `${selected === item.index ? 'is-selected' : ''} ${jumpTarget === item.index ? 'is-target' : ''}`}
        widths={widths}
        onWidthsChange={(key, width) => setWidths((w) => ({ ...w, [key]: Math.round(width) }))}
      />
    </div>
  );
};
