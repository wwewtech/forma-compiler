import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_PRESETS } from '../../compiler/presets';
import { tokenizeForHighlight } from './syntaxHighlight';

test('tokenizeForHighlight preserves source characters losslessly on all presets', () => {
  for (const preset of PROGRAM_PRESETS) {
    const spans = tokenizeForHighlight(preset.code);
    const rebuilt = spans.map((s) => s.text).join('');
    assert.equal(rebuilt, preset.code, `Mismatch on preset ${preset.id}`);
  }
});

test('tokenizeForHighlight classifies keywords, types, numbers, and comments accurately', () => {
  const spans = tokenizeForHighlight('dim x int # note # x as 101B + 2.5E-1');
  assert.ok(spans.some((s) => s.kind === 'keyword' && s.text === 'dim'));
  assert.ok(spans.some((s) => s.kind === 'type' && s.text === 'int'));
  assert.ok(spans.some((s) => s.kind === 'comment' && s.text === '# note #'));
  assert.ok(spans.some((s) => s.kind === 'number' && s.text === '101B'));
  assert.ok(spans.some((s) => s.kind === 'number' && s.text === '2.5E-1'));
});
