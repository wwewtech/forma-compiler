import React, { useEffect, useState } from 'react';
import { Check, Keyboard, ListTree, Settings2 } from 'lucide-react';
import { HorizontalSplit } from '@/components/ui/horizontal-split';
import { SettingsDialog } from '@/components/SettingsDialog';
import { AppHeader } from '@/components/AppHeader';
import { WindowResizeEdges } from '@/components/WindowResizeEdges';
import { AppSettings } from '@/lib/app-utils';
import { useNativeTheme } from '@/lib/use-native-theme';
import { CompilationOutput } from '../compiler';
import { EditorPane } from './compiler/EditorPane';
import { StatusBar } from './compiler/StatusBar';
import { InterpreterView } from './compiler/InterpreterView';
import { LexerView } from './compiler/LexerView';
import { PolizView } from './compiler/PolizView';
import { ProgramRail } from './compiler/ProgramRail';
import { SemanticView } from './compiler/SemanticView';
import { SyntaxView } from './compiler/SyntaxView';

export type CompilerPhase = 'lexer' | 'syntax' | 'semantic' | 'poliz' | 'interpreter';

interface CompilerWorkbenchProps {
  selectedPresetId: string;
  onSelectPreset: (id: string) => void;
  presetTitle: string;
  presetDescription?: string;
  sourceCode: string;
  onSourceCodeChange: (code: string) => void;
  inputText: string;
  onInputTextChange: (val: string) => void;
  compilation: CompilationOutput;
  activePhase: CompilerPhase;
  onPhaseChange: (phase: CompilerPhase) => void;
  onRun: () => void;
  onReset: () => void;
  onNewProgram: () => void;
  onImport: () => void;
  onExport: () => void;
  onExportReport: () => void;
  onSave: () => void;
  onCopyOutput: () => void;
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
  isOutdated: boolean;
  lastRunAt: Date | null;
}

/** Короткое пояснение для пустого состояния: что даёт каждый этап. */
const STAGE_HINTS: Record<CompilerPhase, string> = {
  lexer: 'лексемы и таблицы',
  syntax: 'дерево и вывод',
  semantic: 'типы и символы',
  poliz: 'обратная польская запись',
  interpreter: 'шаги выполнения',
};

const STAGES: Array<{ id: CompilerPhase; label: string }> = [
  { id: 'lexer', label: 'Лексер' },
  { id: 'syntax', label: 'Синтаксис' },
  { id: 'semantic', label: 'Семантика' },
  { id: 'poliz', label: 'ПОЛИЗ' },
  { id: 'interpreter', label: 'Выполнение' },
];

/**
 * Исходные ширины столбцов таблицы лексем.
 *
 * Здесь, а не в LexerView, потому что LexerView монтируется условно по этапу и
 * размонтируется при каждом уходе с «Лексера». Ширины живут в CompilerWorkbench —
 * он не размонтируется при смене этапа, поэтому растянутый столбец не сбрасывается.
 */
const LEXER_DEFAULT_WIDTHS: Record<string, number> = {
  index: 52,
  lexeme: 112,
  pair: 86,
  table: 80,
  state: 240,
  line: 68,
};

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

export const CompilerWorkbench: React.FC<CompilerWorkbenchProps> = ({
  selectedPresetId,
  onSelectPreset,
  presetTitle,
  sourceCode,
  onSourceCodeChange,
  inputText,
  onInputTextChange,
  compilation,
  activePhase,
  onPhaseChange,
  onRun,
  onReset,
  onNewProgram,
  onImport,
  onExport,
  onExportReport,
  onSave,
  onCopyOutput,
  settings,
  onSettingsChange,
  isOutdated,
  lastRunAt,
}) => {
  const isDesktop = useIsDesktop();
  const [desktopRailOpen, setDesktopRailOpen] = useState(true);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [focusedLine, setFocusedLine] = useState<number | null>(null);
  const [caret, setCaret] = useState({ line: 1, column: 1 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  // Ширины столбцов лексера переживают размонтирование LexerView при смене этапа.
  const [lexerWidths, setLexerWidths] = useState<Record<string, number>>(LEXER_DEFAULT_WIDTHS);

  const changeLexerWidth = (key: string, width: number) =>
    setLexerWidths((current) => ({ ...current, [key]: Math.round(width) }));

  useNativeTheme(settings.theme);

  useEffect(() => setFocusedLine(null), [selectedPresetId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === ',') {
        event.preventDefault();
        setSettingsOpen(true);
      }
      if (event.key === 'F1') {
        // Горячие клавиши живут в настройках, отдельного окна больше нет.
        event.preventDefault();
        setSettingsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const railOpen = isDesktop ? desktopRailOpen : false;
  const toggleRail = () => {
    if (isDesktop) setDesktopRailOpen((value) => !value);
    else setMobileRailOpen(true);
  };

  const failedPhases: Record<string, boolean> = {
    lexer: compilation.lexer.errors.length > 0,
    syntax: compilation.parser.errors.length > 0,
    semantic: compilation.semantic.errors.length > 0,
    interpreter: (compilation.interpreter?.errors.length ?? 0) > 0,
  };

  const editorElement = (
    <EditorPane
      sourceCode={sourceCode}
      onSourceCodeChange={onSourceCodeChange}
      inputText={inputText}
      onInputTextChange={onInputTextChange}
      presetTitle={presetTitle}
      allErrors={compilation.allErrors}
      interpreter={compilation.interpreter}
      onRun={onRun}
      focusedLine={focusedLine}
      onFocusLine={setFocusedLine}
      onCopyOutput={onCopyOutput}
      settings={settings}
      lastRunAt={lastRunAt}
      onCaretChange={setCaret}
    />
  );

  const inspectorElement = (
    <section aria-label="Этапы компиляции" className="inspector-pane">
      <div className="stage-bar" role="tablist" aria-label="Этапы компиляции">
        {STAGES.map((stage) => (
          <button
            key={stage.id}
            type="button"
            role="tab"
            aria-selected={activePhase === stage.id}
            className={`stage-tab ${activePhase === stage.id ? 'is-active' : ''}`}
            onClick={() => onPhaseChange(stage.id)}
          >
            {stage.label}
            {failedPhases[stage.id] && <span className="stage-fail-dot" aria-label="есть ошибки" />}
          </button>
        ))}
      </div>

      <div className="stage-view" data-phase={activePhase}>
        {!lastRunAt ? (
          <div className="stage-welcome">
            <div className="stage-welcome-icon">
              <ListTree size={26} />
            </div>
            <h3>Программа ещё не запускалась</h3>
            <p>
              Нажмите <b>Запустить</b> или <kbd>Ctrl</kbd> <kbd>Enter</kbd>, чтобы увидеть результаты
              всех пяти этапов компиляции.
            </p>
            <div className="stage-welcome-tabs">
              {STAGES.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  className="stage-welcome-tab"
                  onClick={() => onPhaseChange(stage.id)}
                >
                  {stage.label}
                  <span>{STAGE_HINTS[stage.id]}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {activePhase === 'lexer' && (
              <LexerView
                lexer={compilation.lexer}
                widths={lexerWidths}
                defaultWidths={LEXER_DEFAULT_WIDTHS}
                onWidthsChange={changeLexerWidth}
                onSelectLine={setFocusedLine}
              />
            )}
            {activePhase === 'syntax' && <SyntaxView parser={compilation.parser} onSelectLine={setFocusedLine} />}
            {activePhase === 'semantic' && <SemanticView semantic={compilation.semantic} onSelectLine={setFocusedLine} />}
            {activePhase === 'poliz' && <PolizView poliz={compilation.poliz} />}
            {activePhase === 'interpreter' && <InterpreterView interpreter={compilation.interpreter} />}
          </>
        )}
      </div>
    </section>
  );

  return (
    <div className="app-shell">
      <WindowResizeEdges />
      <AppHeader
        title={presetTitle.replace(/^\d+\.\s*/, '')}
        railOpen={railOpen}
        onToggleRail={toggleRail}
        onRun={onRun}
        onNewProgram={onNewProgram}
        onImport={onImport}
        onExport={onExport}
        onExportReport={onExportReport}
        onSave={onSave}
        onReset={onReset}
        onOpenSettings={() => setSettingsOpen(true)}
        onShowShortcuts={() => setSettingsOpen(true)}
        settings={settings}
        onSettingsChange={onSettingsChange}
        isOutdated={isOutdated}
        canReset
      />

      <div className="app-body">
        <ProgramRail
          selectedPresetId={selectedPresetId}
          onSelectPreset={onSelectPreset}
          desktopOpen={desktopRailOpen}
          mobileOpen={mobileRailOpen}
          onMobileOpenChange={setMobileRailOpen}
        />

        <div className="workspace-shell">
          <main className="workspace-main">
            {isDesktop ? (
              <HorizontalSplit
                start={editorElement}
                end={inspectorElement}
                initialPercent={45}
                minPercent={28}
                maxPercent={68}
                label="Изменить ширину редактора"
              />
            ) : (
              <div className="mobile-workspace">
                {editorElement}
                {inspectorElement}
              </div>
            )}
          </main>
        </div>
      </div>

      <StatusBar
        compilation={compilation}
        activePhase={activePhase}
        onPhaseChange={onPhaseChange}
        caret={caret}
        lineCount={sourceCode.split('\n').length}
        showPipeline={settings.showPipelineStatus}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />
    </div>
  );
};
