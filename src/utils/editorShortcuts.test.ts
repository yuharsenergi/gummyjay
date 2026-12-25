import test from 'node:test';
import assert from 'node:assert/strict';
import {
  moveLinesUp,
  moveLinesDown,
  duplicateLines,
  deleteSelectedLines,
  findAllMatches,
  replaceAllMatches,
  getOffsetForLine,
} from './editorShortcuts';

test('moveLinesUp and moveLinesDown shift single line and preserve selection', () => {
  const text = 'line1\nline2\nline3';
  // Cursor inside line2 (offset 8)
  const up = moveLinesUp(text, 8, 8);
  assert.equal(up.text, 'line2\nline1\nline3');
  assert.equal(up.selStart, 2);

  // Move line1 down
  const down = moveLinesDown(text, 1, 1);
  assert.equal(down.text, 'line2\nline1\nline3');
  assert.equal(down.selStart, 7);

  // Moving top line up or bottom line down is a no-op
  assert.equal(moveLinesUp(text, 0, 0).text, text);
  assert.equal(moveLinesDown(text, text.length, text.length).text, text);
});

test('moveLinesUp and moveLinesDown shift multi-line selection block', () => {
  const text = 'a\nb\nc\nd';
  // Select 'b\nc' (indices 2..5)
  const down = moveLinesDown(text, 2, 5);
  assert.equal(down.text, 'a\nd\nb\nc');
  assert.equal(down.text.slice(down.selStart, down.selEnd), 'b\nc');

  const up = moveLinesUp(text, 2, 5);
  assert.equal(up.text, 'b\nc\na\nd');
  assert.equal(up.text.slice(up.selStart, up.selEnd), 'b\nc');
});

test('duplicateLines and deleteSelectedLines work accurately', () => {
  const text = 'one\ntwo\nthree';
  const dupDown = duplicateLines(text, 5, 5, 'down');
  assert.equal(dupDown.text, 'one\ntwo\ntwo\nthree');
  assert.equal(dupDown.selStart, 9);

  const dupUp = duplicateLines(text, 5, 5, 'up');
  assert.equal(dupUp.text, 'one\ntwo\ntwo\nthree');
  assert.equal(dupUp.selStart, 5);

  const del = deleteSelectedLines(text, 5, 5);
  assert.equal(del.text, 'one\nthree');
  assert.equal(del.selStart, 4);
});

test('findAllMatches and replaceAllMatches respect case sensitivity', () => {
  const text = '{"env": "Staging", "note": "staging ok", "tag": "STAGING"}';
  const ci = findAllMatches(text, 'staging', false);
  assert.equal(ci.length, 3);

  const cs = findAllMatches(text, 'staging', true);
  assert.equal(cs.length, 1);

  const replaced = replaceAllMatches(text, 'staging', 'prod', false);
  assert.equal(replaced.count, 3);
  assert.equal(replaced.text, '{"env": "prod", "note": "prod ok", "tag": "prod"}');
});

test('getOffsetForLine returns clamped start offset for line navigation', () => {
  const text = 'aa\nbbb\nc';
  assert.equal(getOffsetForLine(text, 1), 0);
  assert.equal(getOffsetForLine(text, 2), 3);
  assert.equal(getOffsetForLine(text, 3), 7);
  assert.equal(getOffsetForLine(text, 99), 7);
  assert.equal(getOffsetForLine(text, 0), 0);
});
