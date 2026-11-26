import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { DataTable, Column } from '@/components/ui/data-table';
import { IdentifierEntry, SemanticResult, SemanticStackStep, TOP_TABLE } from '../../compiler';

interface SemanticViewProps {
  semantic: SemanticResult;
  onSelectLine?: (line: number) => void;
}

const SYMBOL_WIDTHS = { index: 52, name: 116, declared: 84, type: 84, redeclared: 180, address: 96 };
const STACK_WIDTHS = { step: 52, action: 240, stack: 260, result: 110 };
const TOP_WIDTHS = { id: 52, operator: 100, left: 110, right: 110, result: 110 };

export const SemanticView: React.FC<SemanticViewProps> = ({ semantic, onSelectLine }) => {
  const [subTab, setSubTab] = useState<'symbols' | 'stack' | 'top'>('symbols');
  const [query, setQuery] = useState('');
  const [symbolWidths, setSymbolWidths] = useState<Record<string, number>>(SYMBOL_WIDTHS);
  const [stackWidths, setStackWidths] = useState<Record<string, number>>(STACK_WIDTHS);
  const [topWidths, setTopWidths] = useState<Record<string, number>>(TOP_WIDTHS);

  const filteredTop = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const indexed = TOP_TABLE.map((row, index) => ({ ...row, id: index + 1 }));
    if (!normalized) return indexed;
    return indexed.filter((row) =>
      row.operator.toLowerCase().includes(normalized) ||
      row.leftType.toLowerCase().includes(normalized) ||
      row.rightType.toLowerCase().includes(normalized) ||
      row.resultType.toLowerCase().includes(normalized));
  }, [query]);

  const symbolColumns: Array<Column<IdentifierEntry>> = [
    { key: 'index', label: '№', width: SYMBOL_WIDTHS.index, minWidth: 44, className: 'mono muted tabular-nums', cell: (s) => s.index },
    { key: 'name', label: 'Идентификатор', width: SYMBOL_WIDTHS.name, minWidth: 80, className: 'mono strong', cell: (s) => s.name },
    {
      key: 'declared', label: 'Описан', width: SYMBOL_WIDTHS.declared, minWidth: 68, className: 'mono small',
      cell: (s) => <span className={s.declared ? 'tone-success' : 'tone-error'}>{s.declared ? 'да' : 'нет'}</span>,
    },
    { key: 'type', label: 'Тип', width: SYMBOL_WIDTHS.type, minWidth: 64, className: 'mono small tone-type', cell: (s) => s.dataType ?? '—' },
    {
      key: 'redeclared', label: 'Повтор', width: SYMBOL_WIDTHS.redeclared, minWidth: 100, className: 'small',
      cell: (s) => s.redeclared
        ? <span className="tone-error">{s.declarationCount}× · {s.redeclaredTypes.join(', ')}</span>
        : <span className="muted">нет</span>,
    },
    {
      key: 'address', label: 'Адрес', width: SYMBOL_WIDTHS.address, minWidth: 80, align: 'right', className: 'mono muted tabular-nums',
      cell: (s) => (s.address !== null ? `(5,${s.address})` : '—'),
    },
  ];

  const stackRows = useMemo(() => {
    const decl = (semantic.declStackTrace ?? []).map((step) => ({ ...step, kind: 'decl' as const }));
    const types = semantic.stackTrace.map((step) => ({ ...step, kind: 'type' as const }));
    return [...decl, ...types];
  }, [semantic]);

  const stackColumns: Array<Column<SemanticStackStep & { kind: 'decl' | 'type' }>> = [
    { key: 'step', label: '№', width: STACK_WIDTHS.step, minWidth: 44, className: 'mono muted tabular-nums', cell: (s) => s.step },
    { key: 'action', label: 'Операция', width: STACK_WIDTHS.action, minWidth: 120, className: 'small strong', cell: (s) => s.action },
    {
      key: 'stack', label: 'Стек', width: STACK_WIDTHS.stack, minWidth: 120, className: 'mono muted small',
      cell: (s) => `[${s.stackBefore.join(',')}] → [${s.stackAfter.join(',')}]`,
    },
    {
      key: 'result', label: 'Результат', width: STACK_WIDTHS.result, minWidth: 90, align: 'right', className: 'mono',
      cell: (s) => (
        <span className={s.resultType.includes('ОШИБКА') ? 'tone-error' : 'tone-type'}>{s.resultType}</span>
      ),
    },
  ];

  const topColumns: Array<Column<{ id: number; operator: string; leftType: string; rightType: string; resultType: string }>> = [
    { key: 'id', label: '№', width: TOP_WIDTHS.id, minWidth: 44, className: 'mono muted tabular-nums', cell: (r) => r.id },
    { key: 'operator', label: 'Операция', width: TOP_WIDTHS.operator, minWidth: 70, className: 'mono strong', cell: (r) => r.operator },
    { key: 'left', label: 'Левый', width: TOP_WIDTHS.left, minWidth: 80, className: 'mono small tone-type', cell: (r) => r.leftType },
    { key: 'right', label: 'Правый', width: TOP_WIDTHS.right, minWidth: 80, className: 'mono small tone-type', cell: (r) => r.rightType },
    { key: 'result', label: 'Результат', width: TOP_WIDTHS.result, minWidth: 90, align: 'right', className: 'mono tone-number', cell: (r) => r.resultType },
  ];

  return (
    <div className="stage-content">
      <div className="subview-toolbar">
        <div className="segmented-tabs" role="tablist" aria-label="Представление семантики">
          <button type="button" role="tab" aria-selected={subTab === 'symbols'} className={subTab === 'symbols' ? 'is-active' : ''} onClick={() => setSubTab('symbols')}>Символы <span>{semantic.symbols.length}</span></button>
          <button type="button" role="tab" aria-selected={subTab === 'stack'} className={subTab === 'stack' ? 'is-active' : ''} onClick={() => setSubTab('stack')}>Стек типов <span>{semantic.stackTrace.length}</span></button>
          <button type="button" role="tab" aria-selected={subTab === 'top'} className={subTab === 'top' ? 'is-active' : ''} onClick={() => setSubTab('top')}>Таблица TOP</button>
        </div>

        {subTab === 'top' && (
          <div className="mini-search">
            <Search size={13} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти" aria-label="Поиск в таблице TOP" />
          </div>
        )}
      </div>

      {subTab === 'symbols' && (
        <DataTable
          columns={symbolColumns}
          rows={semantic.symbols}
          rowKey={(s) => s.index}
          onRowClick={(s) => onSelectLine?.(s.firstLine)}
          widths={symbolWidths}
          onWidthsChange={(key, width) => setSymbolWidths((w) => ({ ...w, [key]: Math.round(width) }))}
          empty={(
            <div className="stage-empty">
              <strong>Таблица идентификаторов пуста</strong>
              <p>Семантический анализ не построил ни одного символа.</p>
            </div>
          )}
        />
      )}

      {subTab === 'stack' && (
        <DataTable
          columns={stackColumns}
          rows={stackRows}
          rowKey={(s) => `${s.kind}-${s.step}`}
          onRowClick={(s) => s.line > 0 && onSelectLine?.(s.line)}
          widths={stackWidths}
          onWidthsChange={(key, width) => setStackWidths((w) => ({ ...w, [key]: Math.round(width) }))}
          empty={(
            <div className="stage-empty">
              <strong>Трассировка пуста</strong>
              <p>Стек типов не заполнялся.</p>
            </div>
          )}
        />
      )}

      {subTab === 'top' && (
        <DataTable
          columns={topColumns}
          rows={filteredTop}
          rowKey={(r) => r.id}
          widths={topWidths}
          onWidthsChange={(key, width) => setTopWidths((w) => ({ ...w, [key]: Math.round(width) }))}
          empty={<div className="stage-empty"><strong>Совпадений нет</strong></div>}
        />
      )}
    </div>
  );
};
