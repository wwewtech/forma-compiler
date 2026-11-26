import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { CompilationOutput } from '../../compiler';
import { CompilerPhase } from '../CompilerWorkbench';

interface StatusBarProps {
  compilation: CompilationOutput;
  activePhase: CompilerPhase;
  onPhaseChange: (phase: CompilerPhase) => void;
  caret: { line: number; column: number };
  lineCount: number;
}

const PHASE_LABELS: Record<CompilerPhase, string> = {
  lexer: 'Лексер',
  syntax: 'Синтаксис',
  semantic: 'Семантика',
  poliz: 'ПОЛИЗ',
  interpreter: 'Выполнение',
};

/**
 * Bottom bar in the style of a code editor.
 *
 * This bar reports state only; it does not repeat actions that already exist in
 * the title bar. The one exception is the error counter, which doubles as a
 * shortcut to the failing stage — that is navigation, not a duplicate command.
 */
export const StatusBar: React.FC<StatusBarProps> = ({
  compilation,
  activePhase,
  onPhaseChange,
  caret,
  lineCount,
}) => {
  const errors = compilation.allErrors.length;
  const ok = errors === 0;
  const failedPhase = (Object.keys(PHASE_LABELS) as CompilerPhase[]).find((phase) => {
    if (phase === 'lexer') return compilation.lexer.errors.length > 0;
    if (phase === 'syntax') return compilation.parser.errors.length > 0;
    if (phase === 'semantic') return compilation.semantic.errors.length > 0;
    if (phase === 'interpreter') return (compilation.interpreter?.errors.length ?? 0) > 0;
    return false;
  });

  const steps = compilation.interpreter?.stepsExecuted ?? 0;

  return (
    <footer className="ide-statusbar" aria-label="Состояние">
      <div className="ide-statusbar-group">
        {ok ? (
          <span className="ide-statusbar-item is-ok">
            <CheckCircle2 size={13} />
            Компиляция успешна
          </span>
        ) : (
          <button
            type="button"
            className="ide-statusbar-item is-error"
            onClick={() => failedPhase && onPhaseChange(failedPhase)}
            title="Перейти к этапу с ошибкой"
          >
            <AlertCircle size={13} />
            {errors} {errors === 1 ? 'ошибка' : errors < 5 ? 'ошибки' : 'ошибок'}
            {failedPhase && ` · ${PHASE_LABELS[failedPhase]}`}
          </button>
        )}

        <span className="ide-statusbar-item">
          <span className="ide-statusbar-dot" />
          {PHASE_LABELS[activePhase]}
        </span>

        <span className="ide-statusbar-item" title="Шагов выполнено при последнем запуске">
          {steps > 0 ? `${steps} шагов` : 'не запускалась'}
        </span>
      </div>

      <div className="ide-statusbar-group">
        <span className="ide-statusbar-item" title="Позиция курсора">
          Стр {caret.line}, Стлб {caret.column}
        </span>
        <span className="ide-statusbar-item">{lineCount} строк</span>
        <span className="ide-statusbar-item">{compilation.lexer.tokens.length} лексем</span>

      </div>
    </footer>
  );
};
