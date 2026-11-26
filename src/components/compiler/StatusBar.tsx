import React from 'react';
import { AlertCircle, CheckCircle2, Circle } from 'lucide-react';
import { CompilationOutput } from '../../compiler';
import { CompilerPhase } from '../CompilerWorkbench';

interface StatusBarProps {
  compilation: CompilationOutput;
  activePhase: CompilerPhase;
  onPhaseChange: (phase: CompilerPhase) => void;
  caret: { line: number; column: number };
  lineCount: number;
  showPipeline: boolean;
}

const PHASE_LABELS: Record<CompilerPhase, string> = {
  lexer: 'Лексер',
  syntax: 'Синтаксис',
  semantic: 'Семантика',
  poliz: 'ПОЛИЗ',
  interpreter: 'Выполнение',
};

const STAGE_LABELS: Record<CompilerPhase, string> = {
  lexer: 'Лексический анализ',
  syntax: 'Синтаксический анализ',
  semantic: 'Семантический анализ',
  poliz: 'Генерация ПОЛИЗ',
  interpreter: 'Выполнение',
};

interface StageState {
  id: CompilerPhase;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
}

/**
 * One bar at the very bottom of the window, spanning its full width.
 *
 * It carries the result of every compiler stage, then the caret position and
 * document counters. Each stage is clickable and opens its own tab, so the bar
 * doubles as navigation without duplicating any command from the title bar.
 */
export const StatusBar: React.FC<StatusBarProps> = ({
  compilation,
  activePhase,
  onPhaseChange,
  caret,
  lineCount,
  showPipeline,
}) => {
  const lexFailed = compilation.lexer.errors.length > 0;
  const synFailed = compilation.parser.errors.length > 0;
  const semFailed = compilation.semantic.errors.length > 0;
  const polizFailed = compilation.poliz === null && !lexFailed && !synFailed && !semFailed;
  const runFailed = (compilation.interpreter?.errors.length ?? 0) > 0;

  const stages: StageState[] = [
    {
      id: 'lexer',
      status: lexFailed ? 'error' : 'ok',
      detail: lexFailed ? `${compilation.lexer.errors.length} ошиб.` : `${compilation.lexer.tokens.length} лексем`,
    },
    {
      id: 'syntax',
      status: lexFailed ? 'skipped' : synFailed ? 'error' : 'ok',
      detail: lexFailed
        ? '—'
        : synFailed
          ? `${compilation.parser.errors.length} ошиб.`
          : `${compilation.parser.derivation.length} правил`,
    },
    {
      id: 'semantic',
      status: lexFailed || synFailed ? 'skipped' : semFailed ? 'error' : 'ok',
      detail: lexFailed || synFailed
        ? '—'
        : semFailed
          ? `${compilation.semantic.errors.length} ошиб.`
          : `${compilation.semantic.symbols.length} символов`,
    },
    {
      id: 'poliz',
      status: polizFailed ? 'error' : compilation.poliz ? 'ok' : 'skipped',
      detail: compilation.poliz ? `${compilation.poliz.items.length} элементов` : '—',
    },
    {
      id: 'interpreter',
      status: runFailed ? 'error' : compilation.interpreter ? 'ok' : 'skipped',
      detail: compilation.interpreter ? `${compilation.interpreter.stepsExecuted} шагов` : '—',
    },
  ];

  const errors = compilation.allErrors.length;

  return (
    <footer className="ide-statusbar" aria-label="Состояние компиляции">
      <div className="ide-statusbar-group ide-statusbar-pipeline">
        {showPipeline &&
          stages.map((stage, index) => {
            const Icon = stage.status === 'ok' ? CheckCircle2 : stage.status === 'error' ? AlertCircle : Circle;
            return (
              <React.Fragment key={stage.id}>
                {index > 0 && <span className="pipeline-separator" aria-hidden="true">·</span>}
                <button
                  type="button"
                  className={`pipeline-item is-${stage.status} ${activePhase === stage.id ? 'is-active' : ''}`}
                  onClick={() => onPhaseChange(stage.id)}
                  title={`Перейти к этапу «${STAGE_LABELS[stage.id]}»`}
                >
                  <Icon size={12} />
                  <span className="pipeline-label">{STAGE_LABELS[stage.id]}</span>
                  <span className="pipeline-detail">
                    {stage.status === 'ok' ? 'успешно' : stage.status === 'error' ? 'ошибка' : 'пропущено'}
                  </span>
                  {stage.status === 'ok' && <span className="pipeline-count">{stage.detail}</span>}
                  {stage.status === 'error' && <span className="pipeline-count">{stage.detail}</span>}
                </button>
              </React.Fragment>
            );
          })}

        {!showPipeline && (
          errors === 0 ? (
            <span className="ide-statusbar-item is-ok">
              <CheckCircle2 size={13} />
              Компиляция успешна
            </span>
          ) : (
            <span className="ide-statusbar-item is-error">
              <AlertCircle size={13} />
              {errors} {errors === 1 ? 'ошибка' : errors < 5 ? 'ошибки' : 'ошибок'}
            </span>
          )
        )}
      </div>

      <div className="ide-statusbar-group ide-statusbar-meta">
        <span className="ide-statusbar-item" title="Позиция курсора">
          Стр {caret.line}, Стлб {caret.column}
        </span>
        <span className="ide-statusbar-item">{lineCount} строк</span>
        <span className="ide-statusbar-item">{compilation.lexer.tokens.length} лексем</span>
        <span className="ide-statusbar-item ide-statusbar-phase">
          <span className="ide-statusbar-dot" />
          {PHASE_LABELS[activePhase]}
        </span>
      </div>
    </footer>
  );
};
