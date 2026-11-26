export type HighlightKind =
  | 'keyword'
  | 'type'
  | 'bool'
  | 'number'
  | 'comment'
  | 'operator'
  | 'identifier'
  | 'plain';

export interface HighlightSpan {
  kind: HighlightKind;
  text: string;
}

const KEYWORDS = new Set([
  'program',
  'var',
  'dim',
  'begin',
  'end',
  'if',
  'then',
  'else',
  'for',
  'to',
  'do',
  'while',
  'read',
  'write',
  'as',
  'and',
  'or',
  'not',
]);

const TYPES = new Set(['int', 'float', 'bool']);
const BOOLS = new Set(['true', 'false']);
const OPERATOR_WORDS = new Set(['and', 'or', 'not']);

/**
 * Lossless tokenizer for Variant 112315 source highlighting.
 * Guarantees spans.map(s => s.text).join('') === source so caret alignment never drifts.
 */
export function tokenizeForHighlight(source: string): HighlightSpan[] {
  const spans: HighlightSpan[] = [];
  let i = 0;
  const n = source.length;

  const push = (kind: HighlightKind, text: string) => {
    if (!text) return;
    const prev = spans[spans.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      spans.push({ kind, text });
    }
  };

  while (i < n) {
    const ch = source[i];

    // Comments delimited by # ... #
    if (ch === '#') {
      const start = i;
      i++;
      while (i < n && source[i] !== '#' && source[i] !== '\n') {
        i++;
      }
      if (i < n && source[i] === '#') i++;
      push('comment', source.slice(start, i));
      continue;
    }

    // Identifiers and keywords
    if (/[A-Za-z]/.test(ch)) {
      const start = i;
      i++;
      while (i < n && /[A-Za-z0-9]/.test(source[i])) i++;
      const word = source.slice(start, i);
      if (TYPES.has(word)) {
        push('type', word);
      } else if (BOOLS.has(word)) {
        push('bool', word);
      } else if (OPERATOR_WORDS.has(word)) {
        push('operator', word);
      } else if (KEYWORDS.has(word)) {
        push('keyword', word);
      } else if (i < n && source[i] !== '(') {
        // A bare name followed by "(" is a built-in call such as read/write;
        // everything else reads as a user identifier.
        push('identifier', word);
      } else {
        push('plain', word);
      }
      continue;
    }

    // Numbers: bin/oct/dec/hex/real including .5 and 2.5E-1
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < n && /[0-9]/.test(source[i + 1]))) {
      const start = i;
      i++;
      while (i < n && /[0-9A-Fa-fHhOoBbDd.]/.test(source[i])) {
        if ((source[i] === 'E' || source[i] === 'e') && i + 1 < n && /[+\-0-9]/.test(source[i + 1])) {
          i++;
          if (source[i] === '+' || source[i] === '-') i++;
          continue;
        }
        i++;
      }
      push('number', source.slice(start, i));
      continue;
    }

    // Operators and delimiters
    if (/[+\-*/=<>:;(),.]/.test(ch)) {
      push('operator', ch);
      i++;
      continue;
    }

    // Whitespace or any other character
    push('plain', ch);
    i++;
  }

  return spans;
}
