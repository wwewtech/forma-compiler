import React, { useMemo, useState } from 'react';
import { GripHorizontal, Search } from 'lucide-react';
import { SplitPane } from '@/components/ui/split-pane';
import { Column, DataTable } from '@/components/ui/data-table';
import {
  formatDelimiterDisplay,
  LexerResult,
  LexerStep,
  TL_TABLE,
  TW_TABLE,
} from '../../compiler';

interface LexerViewProps {
  lexer: LexerResult;
  onSelectLine?: (line: number) => void;
}

type TableFilter = 'ALL' | 'TW' | 'TL' | 'TN' | 'TI';

const TABLE_TONE: Record<string, string> = {
  TW: 'tone-label',
  TL: 'tone-label',
  TN: 'tone-number',
  TI: 'tone-type',
};

const COLUMNS = [
  { key: 'index', label: '№', width: 52, minWidth: 44 },
  { key: 'lexeme', label: 'Лексема', width: 116, minWidth: 68 },
  { key: 'pair', label: 'Пара', width: 88, minWidth: 66 },
  { key: 'table', label: 'Таблица', width: 84, minWidth: 60 },
  { key: 'state', label: 'Состояние', width: 250, minWidth: 120 },
  { key: 'line', label: 'Строка', width: 72, minWidth: 56 },
] as const;

const DEFAULT_WIDTHS: Record<string, number> = Object.fromEntries(
  COLUMNS.map((column) => [column.key, column.width]),
);

export const LexerView: React.FC<LexerViewProps> = ({ lexer, onSelectLine }) => {
  const [subTab, setSubTab] = useState<'stream' | 'tables'>('stream');
  const [tableFilter, setTableFilter] = useState<TableFilter>('ALL');
  const [query, setQuery] = useState('');
  const [widths, setWidths] = useState<Record<string, number>>(DEFAULT_WIDTHS);

  const setWidth = (key: string, width: number) =>
    setWidths((current) => ({ ...current, [key]: Math.round(width) }));

  const pairStream = useMemo(
    () => lexer.tokens.map((token) => `(${token.table},${token.index})`).join(' '),
    [lexer.tokens],
  );

  const filteredSteps = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return lexer.steps.filter((step) => {
      if (tableFilter !== 'ALL' && step.tableCode !== tableFilter) return false;
      if (!normalized) return true;
      const pair = `(${step.table}, ${step.index})`;
      const pairCompact = `(${step.table},${step.index})`;
      return (
        step.lexeme.toLowerCase().includes(normalized) ||
        step.tableCode.toLowerCase().includes(normalized) ||
        step.statePath.toLowerCase().includes(normalized) ||
        pair.includes(normalized) ||
        pairCompact.includes(normalized)
      );
    });
  }, [lexer.steps, tableFilter, query]);

  const columns: Array<Column<LexerStep>> = [
    {
      key: 'index',
      label: '№',
      width: DEFAULT_WIDTHS.index,
      minWidth: 44,
      className: 'mono muted tabular-nums',
      cell: (step) => step.tokenIndex,
    },
    {
      key: 'lexeme',
      label: 'Лексема',
      width: DEFAULT_WIDTHS.lexeme,
      minWidth: 72,
      className: 'mono strong nowrap',
      cell: (step) => step.lexeme,
    },
    {
      key: 'pair',
      label: 'Пара',
      width: DEFAULT_WIDTHS.pair,
      minWidth: 68,
      className: 'mono muted tabular-nums nowrap',
      cell: (step) => `(${step.table}, ${step.index})`,
    },
    {
      key: 'table',
      label: 'Таблица',
      width: DEFAULT_WIDTHS.table,
      minWidth: 64,
      className: 'mono nowrap',
      cell: (step) => <span className={TABLE_TONE[step.tableCode] ?? ''}>{step.tableCode}</span>,
    },
    {
      key: 'state',
      label: 'Состояние',
      width: DEFAULT_WIDTHS.state,
      minWidth: 150,
      className: 'mono muted small nowrap',
      cell: (step) => step.statePath,
    },
    {
      key: 'line',
      label: 'Строка',
      width: DEFAULT_WIDTHS.line,
      minWidth: 60,
      align: 'right',
      className: 'mono muted tabular-nums',
      cell: (step) => step.line,
    },
  ];

  const pairTape = (
    <div className="pair-tape is-panel">
      <div className="pair-tape-head">
        <span>Пары (n, k)</span>
        <span>{lexer.tokens.length} пар</span>
      </div>
      <div className="pair-tape-body">{pairStream || 'Пусто'}</div>
    </div>
  );

  const tokenTable = (
    <DataTable
      columns={columns}
      rows={filteredSteps}
      rowKey={(step) => step.tokenIndex}
      onRowClick={(step) => onSelectLine?.(step.line)}
      widths={widths}
      onWidthsChange={setWidth}
      empty={(
        <div className="stage-empty">
          <Search size={20} />
          <strong>Ничего не найдено</strong>
          <p>Измените фильтр или запрос.</p>
        </div>
      )}
    />
  );

  return (
    <div className="stage-content">
      <div className="subview-toolbar">
        <div className="segmented-tabs" role="tablist" aria-label="Представление">
          <button type="button" role="tab" aria-selected={subTab === 'stream'} className={subTab === 'stream' ? 'is-active' : ''} onClick={() => setSubTab('stream')}>
            Лексемы <span>{lexer.tokens.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'tables'} className={subTab === 'tables' ? 'is-active' : ''} onClick={() => setSubTab('tables')}>
            Таблицы
          </button>
        </div>

        {subTab === 'stream' ? (
          <div className="toolbar-controls">
            <div className="chip-row" role="group" aria-label="Фильтр">
              {(['ALL', 'TW', 'TL', 'TN', 'TI'] as const).map((code) => (
                <button key={code} type="button" aria-pressed={tableFilter === code} className={tableFilter === code ? 'is-active' : ''} onClick={() => setTableFilter(code)}>
                  {code === 'ALL' ? 'Все' : code}
                </button>
              ))}
            </div>
            <div className="mini-search">
              <Search size={13} aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти" aria-label="Поиск по лексемам" />
            </div>
          </div>
        ) : (
          <span className="table-summary">
            TW {TW_TABLE.length} · TL {TL_TABLE.length} · TN {lexer.tn.length} · TI {lexer.ti.length}
          </span>
        )}
      </div>

      {subTab === 'stream' ? (
        <SplitPane
          start={pairTape}
          end={tokenTable}
          anchor="start"
          initialSize={104}
          minSize={52}
          maxSize={300}
          label="Изменить высоту блока пар"
        />
      ) : (
        <div className="table-grid">
          <section className="table-card">
            <header><span>TN · числа</span><span>{lexer.tn.length}</span></header>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th className="col-narrow">k</th><th>Лексема</th><th>Тип</th><th className="col-right">Значение</th></tr>
                </thead>
                <tbody>
                  {lexer.tn.map((entry) => (
                    <tr key={entry.index}>
                      <td className="mono muted tabular-nums">{entry.index}</td>
                      <td className="mono">{entry.lexeme}</td>
                      <td className="mono tone-type">{entry.dataType}</td>
                      <td className="mono col-right tone-number">{entry.value}</td>
                    </tr>
                  ))}
                  {lexer.tn.length === 0 && <tr><td colSpan={4} className="table-none">Нет</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="table-card">
            <header><span>TI · идентификаторы</span><span>{lexer.ti.length}</span></header>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th className="col-narrow">k</th><th>Имя</th><th className="col-right">Строка</th></tr>
                </thead>
                <tbody>
                  {lexer.ti.map((entry) => (
                    <tr key={entry.index} tabIndex={0} className="is-clickable" onClick={() => onSelectLine?.(entry.firstLine)}>
                      <td className="mono muted tabular-nums">{entry.index}</td>
                      <td className="mono strong">{entry.name}</td>
                      <td className="mono muted col-right tabular-nums">{entry.firstLine}</td>
                    </tr>
                  ))}
                  {lexer.ti.length === 0 && <tr><td colSpan={3} className="table-none">Нет</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="table-card">
            <header><span>TW · служебные слова</span><span>{TW_TABLE.length}</span></header>
            <div className="token-grid">
              {TW_TABLE.map((word, index) => (
                <div key={word} className="token-chip"><span>{word}</span><span>(1,{index + 1})</span></div>
              ))}
            </div>
          </section>

          <section className="table-card">
            <header><span>TL · разделители</span><span>{TL_TABLE.length}</span></header>
            <div className="token-grid">
              {TL_TABLE.map((delimiter, index) => (
                <div key={`${delimiter}-${index}`} className="token-chip"><span>{formatDelimiterDisplay(delimiter)}</span><span>(2,{index + 1})</span></div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
