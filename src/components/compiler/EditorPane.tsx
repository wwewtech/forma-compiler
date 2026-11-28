import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clipboard } from 'lucide-react';
import { SplitPane } from '@/components/ui/split-pane';
import { EditorMinimap } from './EditorMinimap';
import { AppSettings } from '@/lib/app-utils';
import { CompilerError, InterpreterResult } from '../../compiler';
import { HighlightKind, tokenizeForHighlight } from './syntaxHighlight';

interface EditorPaneProps {
  sourceCode: string;
  onSourceCodeChange: (code: string) => void;
  inputText: string;
  onInputTextChange: (val: string) => void;
  presetTitle: string;
  allErrors: CompilerError[];
  interpreter: InterpreterResult | null;
  onRun: () => void;
  focusedLine: number | null;
  onFocusLine: (line: number | null) => void;
  onCopyOutput: () => void;
  settings: AppSettings;
  lastRunAt: Date | null;
  onCaretChange?: (caret: { line: number; column: number }) => void;
}

const SPAN_CLASS: Record<HighlightKind, string> = {
  keyword: 'syntax-keyword',
  type: 'syntax-type',
  bool: 'syntax-bool',
  number: 'syntax-number',
  comment: 'syntax-comment',
  operator: 'syntax-operator',
  identifier: 'syntax-identifier',
  plain: 'syntax-plain',
};

const LINE_HEIGHT_RATIO = 1.8;

export const EditorPane: React.FC<EditorPaneProps> = ({
  sourceCode,
  onSourceCodeChange,
  inputText,
  onInputTextChange,
  presetTitle,
  allErrors,
  interpreter,
  onRun,
  focusedLine,
  onFocusLine,
  onCopyOutput,
  settings,
  lastRunAt,
  onCaretChange,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [consoleTab, setConsoleTab] = useState<'output' | 'problems'>('output');
  const [caret, setCaret] = useState({ line: 1, column: 1 });

  const lines = useMemo(() => sourceCode.split('\n'), [sourceCode]);
  const lineHeight = Math.round(settings.fontSize * LINE_HEIGHT_RATIO);
  const displayRows = Math.max(lines.length + 2, 20);
  const errorLines = useMemo(
    () => new Set(allErrors.filter((error) => error.line > 0).map((error) => error.line)),
    [allErrors],
  );
  const spans = useMemo(() => tokenizeForHighlight(sourceCode), [sourceCode]);
  const hasOutput = Boolean(interpreter && interpreter.output.length > 0);

  // The line the caret sits on gets the same highlight as an IDE's current line.
  // Both sources are clamped to the current text: after switching to a shorter
  // program the old line number would otherwise point past the last line.
  const activeLine = Math.min(
    Math.max(1, focusedLine ?? caret.line),
    Math.max(1, lines.length),
  );

  // Смена программы сбрасывает каретку на первую строку и снимает выбор
  // строки из таблицы. Следим именно за сменой программы (presetTitle),
  // а не за каждым изменением sourceCode: иначе эффект срабатывал бы на
  // каждый набранный символ и сбрасывал каретку во время набора.
  useEffect(() => {
    setCaret({ line: 1, column: 1 });
    // Статусбар живёт в родителе и получает позицию только через этот колбэк —
    // без него он продолжал бы показывать строку из прежней программы.
    onCaretChange?.({ line: 1, column: 1 });
    // Сам textarea тоже нужно вернуть в начало: браузер сохраняет прежнее
    // смещение каретки, и позиция в поле расходится со статусбаром.
    const textarea = textareaRef.current;
    if (textarea) textarea.setSelectionRange(0, 0);
    onFocusLine(null);
    scrollRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetTitle]);

  // Пока есть ошибки — показываем их; когда программа снова стала корректной,
  // возвращаемся к выводу, иначе результат выполнения остаётся скрытым.
  useEffect(() => {
    setConsoleTab(allErrors.length > 0 ? 'problems' : 'output');
  }, [allErrors.length]);

  useEffect(() => {
    if (!focusedLine || focusedLine < 1) return;
    scrollRef.current?.scrollTo({ top: Math.max(0, (focusedLine - 4) * lineHeight), behavior: 'smooth' });
    // Строку выбрали в таблице, а не курсором. Подсветка и каретка уже
    // показывают её, но статусбар в родителе узнаёт позицию только через
    // onCaretChange — без этого он остаётся на прежней строке.
    const textarea = textareaRef.current;
    if (textarea) {
      const lineText = textarea.value.split('\n')[focusedLine - 1] ?? '';
      const next = { line: focusedLine, column: Math.min(1, lineText.length + 1) };
      setCaret(next);
      onCaretChange?.(next);
    }
  }, [focusedLine, lineHeight]);

  const updateCaret = (textarea: HTMLTextAreaElement) => {
    const before = textarea.value.slice(0, textarea.selectionStart).split('\n');
    const next = { line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
    setCaret(next);
    onCaretChange?.(next);
    // Каретка в редакторе важнее выбора строки в таблице: как только человек
    // вернулся в код, подсветка должна идти за курсором, а не залипать.
    onFocusLine(null);
  };

  const jumpToLine = (line: number) => {
    onFocusLine(line);
    const textarea = textareaRef.current;
    if (!textarea) return;
    let offset = 0;
    for (let i = 0; i < Math.min(line - 1, lines.length); i++) offset += lines[i].length + 1;
    textarea.focus();
    textarea.setSelectionRange(offset, offset);
    const next = { line, column: 1 };
    setCaret(next);
    // Статусбар живёт в родителе и узнаёт позицию только через этот колбэк:
    // без него клик по строке таблицы подсвечивает строку в коде, а подпись
    // внизу остаётся от прежней позиции.
    onCaretChange?.(next);
  };

  // Программные правки (Ctrl+D, Tab, Shift+Tab) обязаны попадать в нативную
  // историю отмены <textarea>. Если менять текст только через React-состояние,
  // браузер об изменении не знает: Ctrl+Z откатывает предыдущее действие из
  // своей истории, а наша правка остаётся (или документ начинает «прыгать»).
  // document.execCommand('insertText') для textarea — это обычный ввод: он
  // заменяет выделение и создаёт одну запись в истории отмены, поэтому Ctrl+Z
  // отменяет ровно эту правку. Прямая запись в value в историю не попадает.
  const replaceRange = (
    textarea: HTMLTextAreaElement,
    start: number,
    end: number,
    text: string,
    nextSelectionStart: number,
    nextSelectionEnd: number,
  ) => {
    const expected = `${sourceCode.slice(0, start)}${text}${sourceCode.slice(end)}`;
    textarea.focus();
    textarea.setSelectionRange(start, end);
    let applied = false;
    try {
      applied = document.execCommand('insertText', false, text);
    } catch {
      applied = false;
    }
    // Состояние приводим к ожидаемому тексту в любом случае: при успехе
    // onChange уже прислал его (повторная установка того же значения —
    // no-op), а при отказе execCommand или его частичном применении это
    // единственный способ не оставить документ в неверном виде.
    if (!applied || textarea.value !== expected) onSourceCodeChange(expected);
    requestAnimationFrame(() => {
      textarea.setSelectionRange(nextSelectionStart, nextSelectionEnd);
      updateCaret(textarea);
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onRun();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') {
      // Duplicate the current line, as in most code editors.
      event.preventDefault();
      const target = event.currentTarget;
      const position = target.selectionStart;
      const lineStart = sourceCode.lastIndexOf('\n', position - 1) + 1;
      const lineEnd = sourceCode.indexOf('\n', position);
      const end = lineEnd === -1 ? sourceCode.length : lineEnd;
      const current = sourceCode.slice(lineStart, end);
      // Вставляем дубликат строки через native-правку: так Ctrl+Z отменяет
      // именно дублирование, а не предыдущий набор текста.
      const caretAt = end + 1 + (position - lineStart);
      replaceRange(target, end, end, `\n${current}`, caretAt, caretAt);
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const hasSelection = end > start;
      const indent = Math.max(1, settings.indentSize);
      if (event.shiftKey) {
        // Отступ влево (Shift+Tab): убираем до indent пробелов в начале каждой
        // строки, которую задевает выделение. Если выделения нет, работаем со
        // всей строкой под кареткой — иначе Shift+Tab в начале строки или в её
        // середине не снял бы отступ. Если убирать нечего — не меняем текст
        // вообще, чтобы документ не «дёргался».
        const blockStart = sourceCode.lastIndexOf('\n', start - 1) + 1;
        let shiftEnd = end;
        if (!hasSelection) {
          const lineBreak = sourceCode.indexOf('\n', start);
          shiftEnd = lineBreak === -1 ? sourceCode.length : lineBreak;
        }
        const block = sourceCode.slice(blockStart, shiftEnd);
        const blockLines = block.split('\n');
        const removedPerLine = blockLines.map((line) => Math.min(indent, /^ */.exec(line)?.[0].length ?? 0));
        const removedTotal = removedPerLine.reduce((sum, value) => sum + value, 0);
        if (removedTotal === 0) return;

        const dedented = blockLines
          .map((line, index) => line.slice(removedPerLine[index]))
          .join('\n');

        // Переводим старые смещения каретки в новые: каждая строка блока
        // становится короче ровно на снятые с неё пробелы.
        const oldLineStarts: number[] = [];
        let oldOffset = 0;
        for (const line of blockLines) {
          oldLineStarts.push(oldOffset);
          oldOffset += line.length + 1;
        }
        const newLineStarts: number[] = [];
        let newOffset = 0;
        for (let index = 0; index < blockLines.length; index++) {
          newLineStarts.push(newOffset);
          newOffset += blockLines[index].length - removedPerLine[index] + 1;
        }
        const mapOffset = (offset: number): number => {
          const relative = Math.max(0, offset - blockStart);
          const lineIndex = Math.min(
            blockLines.length - 1,
            block.slice(0, relative).split('\n').length - 1,
          );
          const column = relative - oldLineStarts[lineIndex];
          const newColumn = Math.max(0, column - removedPerLine[lineIndex]);
          return blockStart + newLineStarts[lineIndex] + newColumn;
        };

        replaceRange(target, blockStart, shiftEnd, dedented, mapOffset(start), mapOffset(end));
        return;
      }
      if (hasSelection && sourceCode.slice(start, end).includes('\n')) {
        // Indent a whole block when several lines are selected.
        const blockStart = sourceCode.lastIndexOf('\n', start - 1) + 1;
        const block = sourceCode.slice(blockStart, end);
        const pad = ' '.repeat(settings.indentSize);
        const indented = block.split('\n').map((line) => `${pad}${line}`).join('\n');
        replaceRange(target, blockStart, end, indented, start + settings.indentSize, end + settings.indentSize * block.split('\n').length);
        return;
      }
      // Одиночный Tab: отступ задаётся настройкой indentSize, а каретка
      // встаёт сразу после него.
      const tabText = ' '.repeat(settings.indentSize);
      const tabAt = start + settings.indentSize;
      replaceRange(target, start, end, tabText, tabAt, tabAt);
    }
  };

  const gutterWidth = Math.max(46, 18 + String(displayRows).length * 9);

  const editor = (
    <div className="editor-surface">
      <div
        ref={scrollRef}
        className={`code-scroll ${settings.wordWrap ? 'is-wrapped' : ''}`}
        style={{
          '--editor-font-size': `${settings.fontSize}px`,
          '--editor-line-height': `${lineHeight}px`,
          '--gutter-width': `${gutterWidth}px`,
          // Ширина символа табуляции в пробелах — настройка «Ширина табуляции».
          '--editor-tab-size': String(settings.tabSize),
        } as React.CSSProperties}
      >
        <div className="code-inner">
          {settings.lineNumbers && (
            <div aria-hidden="true" className="line-number-gutter">
              {Array.from({ length: displayRows }, (_, index) => {
                const line = index + 1;
                const isActive = activeLine === line;
                return (
                  <div
                    key={line}
                    className={`${errorLines.has(line) ? 'has-error' : ''} ${isActive ? 'is-active' : ''}`}
                  >
                    {line}
                  </div>
                );
              })}
            </div>
          )}
          <div className="code-layer">
            <div aria-hidden="true" className="line-highlights">
              {Array.from({ length: displayRows }, (_, index) => {
                const line = index + 1;
                return (
                  <div
                    key={line}
                    className={`${errorLines.has(line) ? 'has-error' : ''} ${activeLine === line ? 'is-active' : ''}`}
                  />
                );
              })}
            </div>
            <pre aria-hidden="true" className="code-highlight">
              {spans.map((span, index) => <span key={index} className={SPAN_CLASS[span.kind]}>{span.text}</span>)}
              {'\n'}
            </pre>
            <textarea
              ref={textareaRef}
              aria-label="Исходный код программы"
              value={sourceCode}
              onChange={(event) => { onSourceCodeChange(event.target.value); updateCaret(event.currentTarget); }}
              onKeyDown={handleKeyDown}
              onClick={(event) => updateCaret(event.currentTarget)}
              onKeyUp={(event) => updateCaret(event.currentTarget)}
              onSelect={(event) => updateCaret(event.currentTarget)}
              onFocus={() => setCaret((value) => value)}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              rows={displayRows}
              wrap={settings.wordWrap ? 'soft' : 'off'}
              className="code-editor"
            />
          </div>
        </div>
      </div>
      {settings.minimap && (
        <EditorMinimap
          sourceCode={sourceCode}
          spans={spans}
          errorLines={errorLines}
          activeLine={activeLine}
          lineHeight={lineHeight}
        />
      )}
    </div>
  );

  const outputPane = (
    <section className="console" aria-label="Результат выполнения">
      <div className="console-head">
        <div className="console-tabs" role="tablist" aria-label="Результат">
          <button
            type="button"
            role="tab"
            aria-selected={consoleTab === 'output'}
            className={consoleTab === 'output' ? 'is-active' : ''}
            onClick={() => setConsoleTab('output')}
          >
            Вывод
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={consoleTab === 'problems'}
            className={consoleTab === 'problems' ? 'is-active' : ''}
            onClick={() => setConsoleTab('problems')}
          >
            Ошибки{allErrors.length > 0 ? ` · ${allErrors.length}` : ''}
          </button>
        </div>
        <div className="console-tail">
          <span className="editor-caret-readout">Строка {caret.line}, столбец {caret.column}</span>
          {lastRunAt && <span className="console-dot" title="Программа запускалась" />}
          <button type="button" className="icon-button" onClick={onCopyOutput} disabled={!hasOutput} aria-label="Копировать вывод">
            <Clipboard size={13} />
          </button>
        </div>
      </div>

      <div className="console-body" role="tabpanel">
        {consoleTab === 'problems' ? (
          allErrors.length > 0 ? (
            <div className="problem-list">
              {allErrors.map((error, index) => (
                <button type="button" key={`${error.code}-${index}`} onClick={() => error.line > 0 && jumpToLine(error.line)} className="problem-row">
                  <AlertCircle size={13} />
                  <span className="problem-code">{error.code}</span>
                  <span className="problem-message">{error.message}</span>
                  {error.line > 0 && <span className="problem-line">{error.line}</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="console-note"><CheckCircle2 size={13} /> Ошибок нет</p>
          )
        ) : hasOutput ? (
          <div className="output-list">
            {interpreter!.output.map((value, index) => (
              <div key={index} className="output-row">{value}</div>
            ))}
          </div>
        ) : (
          <p className="console-note">
            {allErrors.length > 0 ? 'Выполнение остановлено' : interpreter ? 'Без вывода' : 'Здесь появится результат'}
          </p>
        )}
      </div>
    </section>
  );

  const lowerDeck = (
    <div className="editor-deck">
      <div className="input-bar">
        <label htmlFor="read-inputs">Ввод</label>
        <input
          id="read-inputs"
          type="text"
          value={inputText}
          onChange={(event) => onInputTextChange(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') onRun(); }}
          placeholder="значения через пробел"
          autoComplete="off"
        />
      </div>
      {outputPane}
    </div>
  );

  return (
    <section aria-label="Редактор и консоль" className="editor-pane">
      <SplitPane
        start={editor}
        end={lowerDeck}
        anchor="end"
        initialSize={188}
        minSize={132}
        maxSize={420}
        label="Изменить высоту панели результата"
      />
    </section>
  );
};
