import React, { useMemo } from 'react';
import { HighlightKind } from './syntaxHighlight';

interface EditorMinimapProps {
  sourceCode: string;
  spans: Array<{ kind: HighlightKind; text: string }>;
  errorLines: Set<number>;
  activeLine: number;
  lineHeight: number;
}

/** One colour per token class, matching the editor palette through CSS variables. */
const TONE: Record<HighlightKind, string> = {
  keyword: 'var(--code-keyword)',
  type: 'var(--code-type)',
  bool: 'var(--code-bool)',
  number: 'var(--code-number)',
  comment: 'var(--code-comment)',
  operator: 'var(--code-operator)',
  identifier: 'var(--code-identifier)',
  plain: 'var(--code-foreground)',
};

const MAX_LINES = 220;
const BARS_PER_LINE = 2;

/**
 * A compact overview of the program, drawn as coloured bars the way an IDE
 * minimap summarises a file. It is decorative but readable: each source line
 * becomes a short bar tinted by the token colours on that line.
 */
export const EditorMinimap: React.FC<EditorMinimapProps> = ({
  sourceCode,
  spans,
  errorLines,
  activeLine,
}) => {
  const lines = useMemo(() => sourceCode.split('\n').slice(0, MAX_LINES), [sourceCode]);

  const rendered = useMemo(() => {
    // Rebuild per-line colour runs from the flat span list.
    const perLine: Array<Array<{ kind: HighlightKind; length: number }>> = [];
    let current: Array<{ kind: HighlightKind; length: number }> = [];

    for (const ch of sourceCode) {
      if (ch === '\n') {
        perLine.push(current);
        current = [];
        if (perLine.length >= MAX_LINES) break;
        continue;
      }
      const last = current[current.length - 1];
      // Whitespace is skipped so bars read as words, not noise.
      if (ch === ' ' || ch === '\t') continue;
      if (last) last.length += 1;
      else current.push({ kind: 'plain', length: 1 });
    }
    if (perLine.length < MAX_LINES) perLine.push(current);
    return perLine;
  }, [sourceCode]);

  // Colour each word by looking it up in the token stream order.
  const coloured = useMemo(() => {
    const flat: HighlightKind[] = [];
    for (const span of spans) {
      for (const ch of span.text) {
        if (ch !== '\n' && ch !== ' ' && ch !== '\t') flat.push(span.kind);
      }
    }
    let cursor = 0;
    return rendered.map((runs) => runs.map((run) => {
      const kind = flat[cursor] ?? 'plain';
      cursor += run.length;
      return { kind, length: run.length };
    }));
  }, [rendered, spans]);

  return (
    <div className="editor-minimap" aria-hidden="true">
      {coloured.map((runs, lineIndex) => {
        const line = lineIndex + 1;
        return (
          <div
            key={line}
            className={`minimap-line ${errorLines.has(line) ? 'has-error' : ''} ${activeLine === line ? 'is-active' : ''}`}
            style={{ height: 2 }}
          >
            {runs.slice(0, BARS_PER_LINE).map((run, index) => (
              <span
                key={index}
                className="minimap-bar"
                style={{
                  background: TONE[run.kind],
                  width: `${Math.min(100, run.length * 4)}%`,
                }}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
};
