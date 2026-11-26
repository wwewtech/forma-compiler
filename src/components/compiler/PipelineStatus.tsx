import React from 'react';
import { AlertCircle, CheckCircle2, Circle } from 'lucide-react';
import { CompilationOutput } from '../../compiler';
import { CompilerPhase } from '../CompilerWorkbench';

interface PipelineStatusProps {
  compilation: CompilationOutput;
  activePhase: CompilerPhase;
  onPhaseChange: (phase: CompilerPhase) => void;
}

interface StageState {
  id: CompilerPhase;
  label: string;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
}

/**
 * A single line summarising every compiler stage, for example
 * «Лексический анализ успешно · Синтаксический успешно · Семантический успешно».
 * Each entry is clickable and opens the matching stage.
 */
export const PipelineStatus: React.FC<PipelineStatusProps> = ({
  compilation,
  activePhase,
  onPhaseChange,
}) => {
  const lexFailed = compilation.lexer.errors.length > 0;
  const synFailed = compilation.parser.errors.length > 0;
  const semFailed = compilation.semantic.errors.length > 0;
  const polizFailed = compilation.poliz === null && !lexFailed && !synFailed && !semFailed;
  const runFailed = (compilation.interpreter?.errors.length ?? 0) > 0;

  const stages: StageState[] = [
    {
      id: 'lexer',
      label: 'Лексический анализ',
      status: lexFailed ? 'error' : 'ok',
      detail: lexFailed ? `${compilation.lexer.errors.length} ошиб.` : `${compilation.lexer.tokens.length} лексем`,
    },
    {
      id: 'syntax',
      label: 'Синтаксический анализ',
      status: lexFailed ? 'skipped' : synFailed ? 'error' : 'ok',
      detail: lexFailed ? '—' : synFailed ? `${compilation.parser.errors.length} ошиб.` : `${compilation.parser.derivation.length} правил`,
    },
    {
      id: 'semantic',
      label: 'Семантический анализ',
      status: lexFailed || synFailed ? 'skipped' : semFailed ? 'error' : 'ok',
      detail: lexFailed || synFailed ? '—' : semFailed ? `${compilation.semantic.errors.length} ошиб.` : `${compilation.semantic.symbols.length} символов`,
    },
    {
      id: 'poliz',
      label: 'Генерация ПОЛИЗ',
      status: polizFailed ? 'error' : compilation.poliz ? 'ok' : 'skipped',
      detail: compilation.poliz ? `${compilation.poliz.items.length} элементов` : '—',
    },
    {
      id: 'interpreter',
      label: 'Выполнение',
      status: runFailed ? 'error' : compilation.interpreter ? 'ok' : 'skipped',
      detail: compilation.interpreter ? `${compilation.interpreter.stepsExecuted} шагов` : '—',
    },
  ];

  return (
    <div className="pipeline-status" role="list" aria-label="Результаты этапов компиляции">
      {stages.map((stage, index) => {
        const Icon = stage.status === 'ok' ? CheckCircle2 : stage.status === 'error' ? AlertCircle : Circle;
        return (
          <React.Fragment key={stage.id}>
            {index > 0 && <span className="pipeline-separator" aria-hidden="true">·</span>}
            <button
              type="button"
              role="listitem"
              className={`pipeline-item is-${stage.status} ${activePhase === stage.id ? 'is-active' : ''}`}
              onClick={() => onPhaseChange(stage.id)}
              title={`Перейти к этапу «${stage.label}»`}
            >
              <Icon size={13} />
              <span className="pipeline-label">{stage.label}</span>
              <span className="pipeline-detail">
                {stage.status === 'ok'
                  ? 'успешно'
                  : stage.status === 'error'
                    ? 'ошибка'
                    : 'пропущено'}
              </span>
              {stage.status === 'ok' && <span className="pipeline-count">{stage.detail}</span>}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};
