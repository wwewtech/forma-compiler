import React, { useMemo, useState } from 'react';
import { ArrowRight, Binary } from 'lucide-react';
import { PolizItem, PolizResult } from '../../compiler';

interface PolizViewProps {
  poliz: PolizResult | null;
}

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
              onClick={() => setSelected((previous) => previous === item.index ? null : item.index)}
            >
              <span className="tape-cell-index">{item.index}</span>
              <span className={`tape-cell-value ${itemTone(item.kind)}`}>{item.display}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="col-narrow">Поз.</th>
              <th className="col-narrow">Код (t, k)</th>
              <th>Элемент</th>
              <th>Назначение</th>
            </tr>
          </thead>
          <tbody>
            {poliz.items.map((item) => (
              <tr
                key={item.index}
                tabIndex={0}
                aria-selected={selected === item.index}
                onClick={() => setSelected((previous) => previous === item.index ? null : item.index)}
                className={`is-clickable ${selected === item.index ? 'is-selected' : ''} ${jumpTarget === item.index ? 'is-target' : ''}`}
              >
                <td className="mono muted tabular-nums">{item.index}</td>
                <td className="mono muted small tabular-nums">({item.table}, {item.code})</td>
                <td className={`mono ${itemTone(item.kind)}`}>{item.display}</td>
                <td className="small muted wrap-anywhere">{item.meta ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
