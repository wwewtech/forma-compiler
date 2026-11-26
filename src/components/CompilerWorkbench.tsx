import React, { useEffect, useState } from 'react';
import { Check, Keyboard, Settings2 } from 'lucide-react';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';
import { Dialog } from '@/components/ui/dialog';
import { AppHeader } from '@/components/AppHeader';
import { WindowResizeEdges } from '@/components/WindowResizeEdges';
import { AppSettings } from '@/lib/app-utils';
import { useNativeTheme } from '@/lib/use-native-theme';
import { CompilationOutput } from '../compiler';
import { EditorPane } from './compiler/EditorPane';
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

const STAGES: Array<{ id: CompilerPhase; label: string }> = [
  { id: 'lexer', label: 'Лексер' },
  { id: 'syntax', label: 'Синтаксис' },
  { id: 'semantic', label: 'Семантика' },
  { id: 'poliz', label: 'ПОЛИЗ' },
  { id: 'interpreter', label: 'Выполнение' },
];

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useNativeTheme(settings.theme);

  useEffect(() => setFocusedLine(null), [selectedPresetId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === ',') {
        event.preventDefault();
        setSettingsOpen(true);
      }
      if (event.key === 'F1') {
        event.preventDefault();
        setShortcutsOpen(true);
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

      <div className="stage-view">
        {activePhase === 'lexer' && <LexerView lexer={compilation.lexer} onSelectLine={setFocusedLine} />}
        {activePhase === 'syntax' && <SyntaxView parser={compilation.parser} onSelectLine={setFocusedLine} />}
        {activePhase === 'semantic' && <SemanticView semantic={compilation.semantic} onSelectLine={setFocusedLine} />}
        {activePhase === 'poliz' && <PolizView poliz={compilation.poliz} />}
        {activePhase === 'interpreter' && <InterpreterView interpreter={compilation.interpreter} />}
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
        onShowShortcuts={() => setShortcutsOpen(true)}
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
              <ResizablePanelGroup orientation="horizontal" className="h-full w-full">
                <ResizablePanel defaultSize="46%" minSize="30%" maxSize="68%">{editorElement}</ResizablePanel>
                <ResizableHandle withHandle className="workspace-resize-handle" />
                <ResizablePanel defaultSize="54%" minSize="32%">{inspectorElement}</ResizablePanel>
              </ResizablePanelGroup>
            ) : (
              <div className="mobile-workspace">
                {editorElement}
                {inspectorElement}
              </div>
            )}
          </main>
        </div>
      </div>

      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Настройки редактора">
        <div className="settings-section">
          <div className="settings-label-row">
            <span className="settings-label">Размер шрифта</span>
            <output htmlFor="editor-font-size">{settings.fontSize}</output>
          </div>
          <input id="editor-font-size" type="range" min="12" max="20" step="1" value={settings.fontSize} onChange={(event) => onSettingsChange({ ...settings, fontSize: Number(event.target.value) })} />
        </div>
        <div className="settings-section">
          <div className="settings-toggle-row">
            <span>Номера строк</span>
            <span
              className="switch-control"
              role="switch"
              aria-label="Номера строк"
              aria-checked={settings.lineNumbers}
              tabIndex={0}
              onClick={() => onSettingsChange({ ...settings, lineNumbers: !settings.lineNumbers })}
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  onSettingsChange({ ...settings, lineNumbers: !settings.lineNumbers });
                }
              }}
            />
          </div>
          <div className="settings-toggle-row">
            <span>Перенос строк</span>
            <span
              className="switch-control"
              role="switch"
              aria-label="Перенос строк"
              aria-checked={settings.wordWrap}
              tabIndex={0}
              onClick={() => onSettingsChange({ ...settings, wordWrap: !settings.wordWrap })}
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  onSettingsChange({ ...settings, wordWrap: !settings.wordWrap });
                }
              }}
            />
          </div>
        </div>
        <div className="settings-section">
          <span className="settings-label">Тема</span>
          <div className="theme-options">
            <button type="button" className={settings.theme === 'light' ? 'is-active' : ''} onClick={() => onSettingsChange({ ...settings, theme: 'light' })}>
              <span className="theme-preview light-preview"><span /><span /><span /></span>
              <span>Светлая</span>
              {settings.theme === 'light' && <Check size={14} />}
            </button>
            <button type="button" className={settings.theme === 'dark' ? 'is-active' : ''} onClick={() => onSettingsChange({ ...settings, theme: 'dark' })}>
              <span className="theme-preview dark-preview"><span /><span /><span /></span>
              <span>Тёмная</span>
              {settings.theme === 'dark' && <Check size={14} />}
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Горячие клавиши">
        <div className="shortcut-list">
          <div><span>Запустить программу</span><span><kbd>Ctrl</kbd><kbd>Enter</kbd></span></div>
          <div><span>Сохранить</span><span><kbd>Ctrl</kbd><kbd>S</kbd></span></div>
          <div><span>Настройки</span><span><kbd>Ctrl</kbd><kbd>,</kbd></span></div>
          <div><span>Отступ в редакторе</span><span><kbd>Tab</kbd></span></div>
          <div><span>Эта справка</span><span><kbd>F1</kbd></span></div>
        </div>
        <p className="shortcut-note">Значения для ввода разделяются пробелом или запятой.</p>
      </Dialog>
    </div>
  );
};
