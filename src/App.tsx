import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ToastMessage, ToastRegion } from '@/components/ui/toast';
import { CompilationOutput, compileAndRun } from './compiler';
import { PROGRAM_PRESETS } from './compiler/presets';
import { CompilerPhase, CompilerWorkbench } from './components/CompilerWorkbench';
import {
  AppSettings,
  downloadTextFile,
  loadSettings,
  makeProgramSlug,
  saveSettings,
} from './lib/app-utils';

const DEFAULT_PRESET = PROGRAM_PRESETS[0];
const WORKSPACE_KEY = 'forma.workspace.v1';

interface SavedWorkspace {
  presetId: string;
  sourceCode: string;
  inputText: string;
}

function parseInputStream(text: string): string[] {
  return text.trim().split(/[\s,;]+/).filter(Boolean);
}

function loadWorkspace(): SavedWorkspace {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (raw) {
      const value = JSON.parse(raw) as Partial<SavedWorkspace>;
      if (typeof value.sourceCode === 'string') {
        return {
          presetId: typeof value.presetId === 'string' ? value.presetId : DEFAULT_PRESET.id,
          sourceCode: value.sourceCode,
          inputText: typeof value.inputText === 'string' ? value.inputText : '',
        };
      }
    }
  } catch {
    // Start with the included example when local storage is unavailable or corrupt.
  }
  return {
    presetId: DEFAULT_PRESET.id,
    sourceCode: DEFAULT_PRESET.code,
    inputText: DEFAULT_PRESET.defaultInputs.join(' '),
  };
}

function resolveAutoPhase(result: CompilationOutput, fallback: CompilerPhase): CompilerPhase {
  if (result.lexer.errors.length > 0) return 'lexer';
  if (result.parser.errors.length > 0) return 'syntax';
  if (result.semantic.errors.length > 0) return 'semantic';
  if (result.interpreter && result.interpreter.errors.length > 0) return 'interpreter';
  return fallback;
}

export function App() {
  const [initialWorkspace] = useState(loadWorkspace);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [selectedPresetId, setSelectedPresetId] = useState(initialWorkspace.presetId);
  const [sourceCode, setSourceCode] = useState(initialWorkspace.sourceCode);
  const [inputText, setInputText] = useState(initialWorkspace.inputText);
  const [activePhase, setActivePhase] = useState<CompilerPhase>('lexer');
  const [compilation, setCompilation] = useState<CompilationOutput>(() =>
    compileAndRun(initialWorkspace.sourceCode, parseInputStream(initialWorkspace.inputText)),
  );
  const [lastRunSource, setLastRunSource] = useState(initialWorkspace.sourceCode);
  const [lastRunAt, setLastRunAt] = useState<Date | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePreset = PROGRAM_PRESETS.find((p) => p.id === selectedPresetId);
  const presetTitle = activePreset?.title ?? 'Моя программа';
  const presetDescription = activePreset?.description ??
    'Своя программа на модельном языке. Изменения сохраняются локально на этом устройстве.';

  const notify = useCallback((title: string, tone: ToastMessage['tone'] = 'success', description?: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), title, description, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const workspace: SavedWorkspace = { presetId: selectedPresetId, sourceCode, inputText };
        localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
      } catch {
        // Autosave is best-effort; explicit export is always available.
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [selectedPresetId, sourceCode, inputText]);

  const execute = useCallback((code: string, inputs: string, selectErrorPhase = true) => {
    const nextResult = compileAndRun(code, parseInputStream(inputs));
    setCompilation(nextResult);
    setLastRunSource(code);
    setLastRunAt(new Date());
    if (selectErrorPhase) setActivePhase((prev) => resolveAutoPhase(nextResult, prev));
    return nextResult;
  }, []);

  // Автозапуск: если включён в настройках, программа пересобирается после
  // каждой правки кода. Задержка нужна, чтобы не компилировать на каждый
  // символ — при быстром наборе срабатывает только последнее изменение.
  useEffect(() => {
    if (!settings.autoRun) return;
    // Первый рендер и смену программы пропускаем: там компиляция уже
    // выполнена через execute, повторный запуск был бы лишним.
    if (sourceCode === lastRunSource) return;
    const timer = window.setTimeout(() => {
      execute(sourceCode, inputText, false);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [settings.autoRun, sourceCode, inputText, lastRunSource, execute]);

  const focusEditor = useCallback(() => {
    window.requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('.code-editor')?.focus());
  }, []);

  const handleSelectPreset = useCallback((presetId: string) => {
    const preset = PROGRAM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextInput = preset.defaultInputs.join(' ');
    setSelectedPresetId(preset.id);
    setSourceCode(preset.code);
    setInputText(nextInput);
    execute(preset.code, nextInput);
    focusEditor();
  }, [execute, focusEditor]);

  const handleRun = useCallback(() => {
    const result = execute(sourceCode, inputText);
    const errors = result.allErrors.length;
    notify(
      errors ? `Найдено ошибок: ${errors}` : 'Программа выполнена',
      errors ? 'error' : 'success',
      errors ? 'Откройте консоль, чтобы перейти к месту ошибки.' :
        result.interpreter ? `Шагов: ${result.interpreter.stepsExecuted} · значений в выводе: ${result.interpreter.output.length}` : undefined,
    );
  }, [execute, sourceCode, inputText, notify]);

  const handleReset = useCallback(() => {
    const preset = activePreset ?? DEFAULT_PRESET;
    const nextInput = preset.defaultInputs.join(' ');
    setSelectedPresetId(preset.id);
    setSourceCode(preset.code);
    setInputText(nextInput);
    execute(preset.code, nextInput);
    notify('Исходный пример восстановлен', 'info');
  }, [activePreset, execute, notify]);

  const handleSave = useCallback(() => {
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify({ presetId: selectedPresetId, sourceCode, inputText }));
      notify('Работа сохранена', 'success', 'Программа и входные данные сохранены на этом устройстве.');
    } catch {
      notify('Не удалось сохранить локально', 'error', 'Используйте «Экспорт», чтобы скачать файл программы.');
    }
  }, [selectedPresetId, sourceCode, inputText, notify]);

  const handleExport = useCallback(() => {
    downloadTextFile(`${makeProgramSlug(presetTitle)}.forma`, sourceCode);
    notify('Файл программы экспортирован');
  }, [presetTitle, sourceCode, notify]);

  const handleExportReport = useCallback(() => {
    const report = {
      generatedAt: new Date().toISOString(),
      program: presetTitle,
      source: sourceCode,
      inputs: parseInputStream(inputText),
      success: compilation.allErrors.length === 0,
      errors: compilation.allErrors,
      tokens: compilation.lexer.tokens,
      symbols: compilation.semantic.symbols,
      poliz: compilation.poliz?.items ?? [],
      output: compilation.interpreter?.output ?? [],
      variables: compilation.interpreter?.finalVariables ?? [],
      stepsExecuted: compilation.interpreter?.stepsExecuted ?? 0,
    };
    downloadTextFile(`${makeProgramSlug(presetTitle)}-report.json`, JSON.stringify(report, null, 2), 'application/json;charset=utf-8');
    notify('Отчёт о компиляции экспортирован');
  }, [compilation, inputText, presetTitle, sourceCode, notify]);

  const handleCopyOutput = useCallback(async () => {
    const text = compilation.interpreter?.output.join('\n') ?? '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      notify('Вывод скопирован');
    } catch {
      notify('Буфер обмена недоступен', 'error', 'Выделите и скопируйте значения из консоли вручную.');
    }
  }, [compilation.interpreter, notify]);

  const handleImportClick = useCallback(() => fileInputRef.current?.click(), []);
  const handleImportFile = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      notify('Файл слишком большой', 'error', 'Размер программы не должен превышать 1 МБ.');
      return;
    }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
      setSelectedPresetId('custom');
      setSourceCode(text);
      setInputText('');
      execute(text, '');
      notify('Программа открыта', 'success', file.name);
    } catch {
      notify('Не удалось прочитать файл', 'error');
    }
  }, [execute, notify]);

  const handleNewProgram = useCallback(() => {
    const code = 'program var\n  dim result int\nbegin\n  # Ваша программа #\n  result as 0;\n  write(result)\nend.';
    setSelectedPresetId('custom');
    setSourceCode(code);
    setInputText('');
    execute(code, '');
    notify('Создана новая программа', 'info');
  }, [execute, notify]);
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;

      if (event.key === 'Enter') {
        if (event.target instanceof HTMLTextAreaElement) return;
        event.preventDefault();
        handleRun();
        return;
      }

      const key = event.key.toLowerCase();
      const inEditor = event.target instanceof HTMLTextAreaElement;

      // Горячие клавиши без Shift — работают откуда угодно.
      if (!event.shiftKey) {
        if (key === 's') { event.preventDefault(); handleSave(); return; }
        if (key === 'o') { event.preventDefault(); handleImportClick(); return; }
        if (key === 'n') { event.preventDefault(); handleNewProgram(); return; }
        if (key === 'r') { event.preventDefault(); handleReset(); return; }
        if (key === 'e') { event.preventDefault(); handleExportReport(); return; }
      }

      // Ctrl+Shift+S — сохранить в файл, но не перехватываем в редакторе,
      // чтобы не мешать выделению текста.
      if (event.shiftKey && key === 's' && !inEditor) {
        event.preventDefault();
        handleExport();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleRun, handleSave, handleImportClick, handleNewProgram, handleReset, handleExportReport, handleExport]);

  return (
    <TooltipProvider delay={300}>
      <CompilerWorkbench
        selectedPresetId={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        presetTitle={presetTitle}
        presetDescription={presetDescription}
        sourceCode={sourceCode}
        onSourceCodeChange={setSourceCode}
        inputText={inputText}
        onInputTextChange={setInputText}
        compilation={compilation}
        activePhase={activePhase}
        onPhaseChange={setActivePhase}
        onRun={handleRun}
        onReset={handleReset}
        onNewProgram={handleNewProgram}
        onImport={handleImportClick}
        onExport={handleExport}
        onExportReport={handleExportReport}
        onSave={handleSave}
        onCopyOutput={handleCopyOutput}
        settings={settings}
        onSettingsChange={setSettings}
        isOutdated={lastRunSource !== sourceCode}
        lastRunAt={lastRunAt}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".forma,.txt,.pas,text/plain"
        className="sr-only"
        aria-label="Выбрать файл программы"
        onChange={handleImportFile}
        tabIndex={-1}
      />
      <ToastRegion toast={toast} onDismiss={() => setToast(null)} />
    </TooltipProvider>
  );
}

export default App;
