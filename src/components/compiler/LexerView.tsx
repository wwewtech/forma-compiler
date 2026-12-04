import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { DataTable, Column } from '@/components/ui/data-table';
import {
  formatDelimiterDisplay,
  formatTnMachineRepresentation,
  LexerResult,
  LexerStep,
  TL_TABLE,
  TW_TABLE,
} from '../../compiler';

interface LexerViewProps {
  lexer: LexerResult;
  /**
   * Текущие ширины столбцов таблицы лексем.
   *
   * Состоянием владеет CompilerWorkbench: этот компонент размонтируется при
   * смене этапа, поэтому ширины, выставленные мышью, хранятся у родителя.
   */
  widths: Record<string, number>;
  /** Ширины по умолчанию: начальные значения столбцов и цель сброса двойным кликом. */
  defaultWidths: Record<string, number>;
  /** Родитель обновляет ширины — сам по себе LexerView их не запоминает. */
  onWidthsChange: (key: string, width: number) => void;
  onSelectLine?: (line: number) => void;
}

type TableFilter = 'ALL' | 'TW' | 'TL' | 'TN' | 'TI';

const TABLE_TONE: Record<string, string> = {
  TW: 'tone-label',
  TL: 'tone-label',
  TN: 'tone-number',
  TI: 'tone-type',
};

export const LexerView: React.FC<LexerViewProps> = ({
  lexer,
  widths,
  defaultWidths,
  onWidthsChange,
  onSelectLine,
}) => {
  const [subTab, setSubTab] = useState<'stream' | 'tables'>('stream');
  const [tableFilter, setTableFilter] = useState<TableFilter>('ALL');
  const [query, setQuery] = useState('');

  const filteredSteps = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return lexer.steps.filter((step) => {
      if (tableFilter !== 'ALL' && step.tableCode !== tableFilter) return false;
      if (!normalized) return true;
      return (
        step.lexeme.toLowerCase().includes(normalized) ||
        step.tableCode.toLowerCase().includes(normalized) ||
        step.statePath.toLowerCase().includes(normalized)
      );
    });
  }, [lexer.steps, tableFilter, query]);

  const columns: Array<Column<LexerStep>> = [
    {
      key: 'index',
      label: '№',
      width: defaultWidths.index,
      minWidth: 44,
      className: 'mono muted tabular-nums',
      cell: (step) => step.tokenIndex,
    },
    {
      key: 'lexeme',
      label: 'Лексема',
      width: defaultWidths.lexeme,
      minWidth: 72,
      className: 'mono strong',
      cell: (step) => step.lexeme,
    },
    {
      key: 'pair',
      label: 'Пара',
      width: defaultWidths.pair,
      minWidth: 66,
      className: 'mono muted tabular-nums',
      cell: (step) => `(${step.table},${step.index})`,
    },
    {
      key: 'table',
      label: 'Таблица',
      width: defaultWidths.table,
      minWidth: 60,
      className: 'mono',
      cell: (step) => <span className={TABLE_TONE[step.tableCode] ?? ''}>{step.tableCode}</span>,
    },
    {
      key: 'state',
      label: 'Состояние',
      width: defaultWidths.state,
      minWidth: 120,
      className: 'mono muted small',
      cell: (step) => step.statePath,
    },
    {
      key: 'line',
      label: 'Строка',
      width: defaultWidths.line,
      minWidth: 56,
      align: 'right',
      className: 'mono muted tabular-nums',
      cell: (step) => step.line,
    },
  ];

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
          <div className="table-counts" aria-label="Размеры таблиц">
            {([
              ['TW', TW_TABLE.length],
              ['TL', TL_TABLE.length],
              ['TN', lexer.tn.length],
              ['TI', lexer.ti.length],
            ] as const).map(([code, count]) => (
              <span key={code} className="table-count">
                <span className="table-count-code">{code}</span>
                <span className="table-count-value">{count}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {subTab === 'stream' ? (
        <DataTable
          columns={columns}
          rows={filteredSteps}
          rowKey={(step) => step.tokenIndex}
          onRowClick={(step) => onSelectLine?.(step.line)}
          widths={widths}
          onWidthsChange={onWidthsChange}
          empty={(
            <div className="stage-empty">
              <Search size={20} />
              <strong>Ничего не найдено</strong>
              <p>Измените фильтр или запрос.</p>
            </div>
          )}
        />
      ) : (
        <div className="table-board">
          <section className="board-card">
            <header>
              <span className="board-card-title">TN · числа</span>
              <span className="board-card-count">{lexer.tn.length}</span>
            </header>
            <div className="board-card-body">
              {lexer.tn.length > 0 ? (
                <div className="board-rows">
                  {lexer.tn.map((entry) => {
                    // Машинное представление обязательно по методичке: в TN не может
                    // быть только строковая лексема. Для int — 32-битный код, для
                    // float — формат IEEE 754 одинарной точности.
                    const machine = formatTnMachineRepresentation(entry);
                    return (
                      <div key={entry.index} className="board-row board-row-4 is-number-row">
                        <span className="mono muted tabular-nums">{entry.index}</span>
                        <span className="mono strong">{machine.lexemeInParens}</span>
                        <span className="mono tone-type">{machine.typeLabel}</span>
                        <span className="mono tone-number tn-machine-repr" title={machine.machineRepr}>
                          {machine.machineRepr}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : <p className="board-empty">Числовых констант нет</p>}
            </div>
          </section>

          <section className="board-card">
            <header>
              <span className="board-card-title">TI · идентификаторы</span>
              <span className="board-card-count">{lexer.ti.length}</span>
            </header>
            <div className="board-card-body">
              {lexer.ti.length > 0 ? (
                <div className="board-rows">
                  {lexer.ti.map((entry) => (
                    <button
                      key={entry.index}
                      type="button"
                      className="board-row board-row-3 is-clickable"
                      onClick={() => onSelectLine?.(entry.firstLine)}
                    >
                      <span className="mono muted tabular-nums">{entry.index}</span>
                      <span className="mono strong">{entry.name}</span>
                      <span className="mono muted tabular-nums align-right">стр. {entry.firstLine}</span>
                    </button>
                  ))}
                </div>
              ) : <p className="board-empty">Идентификаторов нет</p>}
            </div>
          </section>

          <section className="board-card">
            <header>
              <span className="board-card-title">TW · служебные слова</span>
              <span className="board-card-count">{TW_TABLE.length}</span>
            </header>
            <div className="board-card-body">
              <div className="board-chips">
                {TW_TABLE.map((word, index) => (
                  <span key={word} className="board-chip">
                    <span className="board-chip-text">{word}</span>
                    <span className="board-chip-code">(1,{index + 1})</span>
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="board-card">
            <header>
              <span className="board-card-title">TL · разделители</span>
              <span className="board-card-count">{TL_TABLE.length}</span>
            </header>
            <div className="board-card-body">
              <div className="board-chips">
                {TL_TABLE.map((delimiter, index) => (
                  <span key={`${delimiter}-${index}`} className="board-chip">
                    <span className="board-chip-text">{formatDelimiterDisplay(delimiter)}</span>
                    <span className="board-chip-code">(2,{index + 1})</span>
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
