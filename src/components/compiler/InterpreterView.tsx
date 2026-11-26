import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  Layers,
  Play,
  Pause,
} from 'lucide-react';
import { DataTable, Column } from '@/components/ui/data-table';
import { InterpreterResult } from '../../compiler';

interface InterpreterViewProps {
  interpreter: InterpreterResult | null;
}

const PLAY_INTERVAL_MS = 700;
const TRACE_WIDTHS = { step: 56, pc: 56, lexeme: 110, action: 260, stack: 260 };

export const InterpreterView: React.FC<InterpreterViewProps> = ({ interpreter }) => {
  const traceLength = interpreter?.trace.length ?? 0;
  const [stepIdx, setStepIdx] = useState(Math.max(0, traceLength - 1));
  const [playing, setPlaying] = useState(false);
  const [widths, setWidths] = useState<Record<string, number>>(TRACE_WIDTHS);
  const activeRowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setStepIdx(Math.max(0, traceLength - 1));
    setPlaying(false);
  }, [interpreter, traceLength]);

  const safeIdx = Math.min(stepIdx, Math.max(0, traceLength - 1));
  const activeRow = traceLength > 0 ? interpreter!.trace[safeIdx] : null;
  const previousRow = safeIdx > 0 ? interpreter!.trace[safeIdx - 1] : null;
  const isAtEnd = traceLength === 0 || safeIdx === traceLength - 1;

  useEffect(() => {
    if (!playing) return;
    if (isAtEnd) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStepIdx((index) => Math.min(traceLength - 1, index + 1)), PLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, safeIdx, isAtEnd, traceLength]);

  useEffect(() => {
    activeRowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [safeIdx]);

  const variables = useMemo(() => interpreter?.finalVariables ?? [], [interpreter]);

  const traceColumns: Array<Column<NonNullable<typeof interpreter>['trace'][number]>> = [
    { key: 'step', label: 'Шаг', width: TRACE_WIDTHS.step, minWidth: 48, className: 'mono tabular-nums', cell: (row) => row.step },
    { key: 'pc', label: 'PC', width: TRACE_WIDTHS.pc, minWidth: 48, className: 'mono muted tabular-nums', cell: (row) => row.polizIndex },
    { key: 'lexeme', label: 'Элемент', width: TRACE_WIDTHS.lexeme, minWidth: 80, className: 'mono strong', cell: (row) => row.polizLexeme },
    { key: 'action', label: 'Действие', width: TRACE_WIDTHS.action, minWidth: 140, className: 'small muted', cell: (row) => row.operation },
    { key: 'stack', label: 'Стек после', width: TRACE_WIDTHS.stack, minWidth: 140, className: 'mono small', cell: (row) => `[${row.stackAfter.join(',')}]` },
  ];

  if (!interpreter) {
    return (
      <div className="stage-empty">
        <Cpu size={22} />
        <strong>Интерпретация не запускалась</strong>
        <p>Стековая машина запустится, когда программа пройдёт все проверки.</p>
      </div>
    );
  }

  if (traceLength === 0) {
    return (
      <div className="stage-empty">
        <Cpu size={22} />
        <strong>Нет шагов выполнения</strong>
        <p>Программа не сформировала ни одной инструкции для выполнения.</p>
      </div>
    );
  }

  return (
    <div className="stage-content">
      <div className="debugger-bar">
        <div className="debugger-controls">
          <button type="button" className="icon-button bordered" onClick={() => setStepIdx(0)} disabled={safeIdx === 0} aria-label="В начало">
            <ChevronsLeft size={15} />
          </button>
          <button type="button" className="icon-button bordered" onClick={() => setStepIdx((index) => Math.max(0, index - 1))} disabled={safeIdx === 0} aria-label="Предыдущий шаг">
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="play-toggle"
            onClick={() => {
              if (isAtEnd) { setStepIdx(0); setPlaying(true); }
              else setPlaying((value) => !value);
            }}
            aria-label={playing ? 'Пауза' : 'Проиграть выполнение'}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button type="button" className="icon-button bordered" onClick={() => setStepIdx((index) => Math.min(traceLength - 1, index + 1))} disabled={isAtEnd} aria-label="Следующий шаг">
            <ChevronRight size={15} />
          </button>
          <button type="button" className="icon-button bordered" onClick={() => setStepIdx(traceLength - 1)} disabled={isAtEnd} aria-label="В конец">
            <ChevronsRight size={15} />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, traceLength - 1)}
          value={safeIdx}
          onChange={(event) => { setPlaying(false); setStepIdx(Number(event.target.value)); }}
          aria-label="Выбор шага выполнения"
          className="debugger-slider"
        />

        <span className="debugger-counter">
          Шаг <strong>{activeRow!.step}</strong> / {interpreter.trace.length}
          <span>PC #{activeRow!.polizIndex}</span>
        </span>
      </div>

      <div className="debugger-panels">
        <section className="debug-panel">
          <header>
            <span><Cpu size={14} /> Память переменных</span>
            <span>{variables.length}</span>
          </header>
          <div className="memory-list">
            {variables.map((variable) => {
              const value = activeRow && variable.name in activeRow.variablesSnapshot
                ? activeRow.variablesSnapshot[variable.name]
                : isAtEnd ? variable.value : '—';
              const previousValue = previousRow && variable.name in previousRow.variablesSnapshot
                ? previousRow.variablesSnapshot[variable.name]
                : undefined;
              const changed = !isAtEnd && previousValue !== undefined && previousValue !== value;
              return (
                <div key={variable.name} className={`memory-row ${changed ? 'is-changed' : ''}`}>
                  <span className="memory-address">#{variable.address}</span>
                  <span className="memory-name">{variable.name}</span>
                  <span className="memory-type">{variable.type}</span>
                  <span className="memory-value">{value}</span>
                </div>
              );
            })}
            {variables.length === 0 && <p className="panel-empty">Переменных нет</p>}
          </div>
        </section>

        <section className="debug-panel">
          <header>
            <span><Layers size={14} /> Стек</span>
            <span>{activeRow!.stackAfter.length}</span>
          </header>
          <div className="debug-instruction">
            <span className="instruction-token">{activeRow!.polizLexeme}</span>
            <p>{activeRow!.operation}</p>
          </div>
          <div className="stack-items">
            {activeRow!.stackAfter.length > 0
              ? activeRow!.stackAfter.map((item, index) => (
                  <span key={`${item}-${index}`} className={`stack-chip ${index === activeRow!.stackAfter.length - 1 ? 'is-top' : ''}`}>
                    {index === activeRow!.stackAfter.length - 1 && <ArrowRight size={10} />}
                    {item}
                  </span>
                ))
              : <span className="panel-empty">Стек пуст</span>}
          </div>
        </section>
      </div>

      <DataTable
        columns={traceColumns}
        rows={interpreter.trace}
        rowKey={(row) => row.step}
        rowClassName={(row) => {
          const index = interpreter.trace.indexOf(row);
          return index === safeIdx ? 'is-current' : '';
        }}
        onRowClick={(row) => {
          setPlaying(false);
          setStepIdx(interpreter.trace.indexOf(row));
        }}
        widths={widths}
        onWidthsChange={(key, width) => setWidths((w) => ({ ...w, [key]: Math.round(width) }))}
      />
    </div>
  );
};
