import test from 'node:test';
import assert from 'node:assert/strict';
import { diffJsonValues, summarizeDiff, formatDiffValue } from './jsonDiff';

test('diffJsonValues detects added, removed, modified, and unchanged object keys', () => {
  const left = { a: 1, b: 'old', c: true, nested: { x: 10, y: 20 } };
  const right = { a: 1, b: 'new', d: 'added', nested: { x: 10, y: 30 } };

  const entries = diffJsonValues(left, right);
  const summary = summarizeDiff(entries);

  assert.equal(summary.unchanged, 2); // $.a, $.nested.x
  assert.equal(summary.modified, 2); // $.b, $.nested.y
  assert.equal(summary.removed, 1); // $.c
  assert.equal(summary.added, 1); // $.d

  assert.equal(entries.find((e) => e.path === '$.b')?.status, 'modified');
  assert.equal(entries.find((e) => e.path === '$.c')?.status, 'removed');
  assert.equal(entries.find((e) => e.path === '$.d')?.status, 'added');
});

test('diffJsonValues handles array index additions, removals, and updates', () => {
  const left = ['a', 'b', 'c'];
  const right = ['a', 'B'];

  const entries = diffJsonValues(left, right);
  const summary = summarizeDiff(entries);

  assert.equal(summary.unchanged, 1); // $[0]
  assert.equal(summary.modified, 1); // $[1]
  assert.equal(summary.removed, 1); // $[2]
  assert.equal(summary.added, 0);
});

test('diffJsonValues detects type mismatches and root primitive diffs', () => {
  const typeMismatch = diffJsonValues({ v: 42 }, { v: '42' });
  assert.equal(typeMismatch[0].status, 'modified');
  assert.equal(typeMismatch[0].leftValue, 42);
  assert.equal(typeMismatch[0].rightValue, '42');

  const sameEmpty = diffJsonValues({}, {});
  assert.equal(sameEmpty.length, 1);
  assert.equal(sameEmpty[0].status, 'unchanged');

  assert.equal(formatDiffValue(undefined), '—');
  assert.equal(formatDiffValue('hi'), '"hi"');
  assert.equal(formatDiffValue(null), 'null');
});
