import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateJson,
  beautifyJson,
  minifyJson,
  formatAndSortJson,
  computeFoldRanges,
  getHiddenLines,
  tokenizeJsonLine,
  computeJsonStats,
  formatJsonPath,
  setValueAtPath,
  deleteAtPath,
  addChildAtPath,
  collectSearchMatches,
  sanitizeFilename,
} from './jsonEngine';

test('validateJson accepts valid JSON and flags empty or malformed input with line/col', () => {
  const ok = validateJson('{"a": 1, "b": [true, null]}');
  assert.equal(ok.ok, true);

  const empty = validateJson('   \n  ');
  assert.equal(empty.ok, false);
  if (!empty.ok) {
    assert.equal(empty.isEmpty, true);
  }

  const bad = validateJson('{\n  "a": 1,\n  "b": \n}');
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.equal(bad.isEmpty, false);
    assert.ok(bad.line >= 3);
  }

  // Regression: typoed literal "tre" inside nested object (exact bug reported from screenshot)
  const lines = Array.from({ length: 14 }, (_, idx) => (idx === 0 ? '{' : `  "k${idx}": ${idx},`));
  lines.push('  "features": {');
  lines.push('    "enableWebhooks": tre,');
  lines.push('    "strict": true');
  lines.push('  }');
  lines.push('}');
  const typo = validateJson(lines.join('\n'));
  assert.equal(typo.ok, false);
  if (!typo.ok) {
    assert.equal(typo.line, 16);
    assert.equal(typo.column, 25); // points directly to 'e' in "tre"
  }

  const missingComma = validateJson('{\n  "a": 1\n  "b": 2\n}');
  assert.equal(missingComma.ok, false);
  if (!missingComma.ok) {
    assert.equal(missingComma.line, 3);
  }

  const leadingZero = validateJson('{\n  "num": 01\n}');
  assert.equal(leadingZero.ok, false);
  if (!leadingZero.ok) {
    assert.equal(leadingZero.line, 2);
  }
});

test('beautifyJson and minifyJson format reliably with all indent modes', () => {
  const raw = '{"z":1,"a":"hello   world"}';
  const pretty2 = beautifyJson(raw, 2);
  assert.equal(pretty2, '{\n  "z": 1,\n  "a": "hello   world"\n}');

  const pretty4 = beautifyJson(raw, 4);
  assert.equal(pretty4, '{\n    "z": 1,\n    "a": "hello   world"\n}');

  const prettyTab = beautifyJson(raw, 'tab');
  assert.equal(prettyTab, '{\n\t"z": 1,\n\t"a": "hello   world"\n}');

  const minified = minifyJson(pretty2);
  assert.equal(minified, '{"z":1,"a":"hello   world"}');
});

test('formatAndSortJson recursively sorts object keys without reordering arrays', () => {
  const input = JSON.stringify({ z: 1, a: { d: 4, b: [3, 1, 2] } });
  const sorted = formatAndSortJson(input, 2);
  assert.equal(
    sorted,
    '{\n  "a": {\n    "b": [\n      3,\n      1,\n      2\n    ],\n    "d": 4\n  },\n  "z": 1\n}',
  );
});

test('computeFoldRanges detects nested blocks, ignores braces in strings, and computes hidden lines', () => {
  const text = [
    '{',
    '  "note": "keep { braces } inside strings",',
    '  "nested": {',
    '    "x": 1,',
    '    "y": 2',
    '  },',
    '  "items": [',
    '    "one",',
    '    "two"',
    '  ]',
    '}',
  ].join('\n');

  const ranges = computeFoldRanges(text);
  assert.equal(ranges.get(0)?.preview, '3 keys');
  assert.equal(ranges.get(0)?.endLine, 10);
  assert.equal(ranges.get(2)?.preview, '2 keys');
  assert.equal(ranges.get(2)?.endLine, 5);
  assert.equal(ranges.get(6)?.preview, '2 items');
  assert.equal(ranges.get(6)?.endLine, 9);

  const hidden = getHiddenLines(ranges, new Set([2]));
  assert.deepEqual([...hidden].sort((a, b) => a - b), [3, 4, 5]);
});

test('tokenizeJsonLine preserves exact text and distinguishes keys from strings', () => {
  const line = '  "name": "Alice", "count": 42, "ok": true, "empty": null';
  const tokens = tokenizeJsonLine(line);
  assert.equal(tokens.map((t) => t.value).join(''), line);
  assert.ok(tokens.some((t) => t.type === 'key' && t.value === '"name"'));
  assert.ok(tokens.some((t) => t.type === 'string' && t.value === '"Alice"'));
  assert.ok(tokens.some((t) => t.type === 'number' && t.value === '42'));
  assert.ok(tokens.some((t) => t.type === 'boolean' && t.value === 'true'));
  assert.ok(tokens.some((t) => t.type === 'null' && t.value === 'null'));
});

test('computeJsonStats counts lines, bytes, keys, and depth', () => {
  const text = '{\n  "a": {\n    "b": [1, 2]\n  }\n}';
  const parsed = JSON.parse(text);
  const stats = computeJsonStats(text, parsed);
  assert.equal(stats.lines, 5);
  assert.equal(stats.keys, 2);
  assert.equal(stats.depth, 3);
  assert.ok(stats.bytes > 0);
});

test('immutable path helpers update, add, delete, and format JSON paths', () => {
  const root = { service: { port: 8080, tags: ['a', 'b'] } };
  assert.equal(formatJsonPath(['service', 'tags', 1]), '$.service.tags[1]');
  assert.equal(formatJsonPath(['a-b', 0]), '$["a-b"][0]');

  const updated = setValueAtPath(root, ['service', 'port'], 9090);
  assert.deepEqual(updated, { service: { port: 9090, tags: ['a', 'b'] } });
  assert.equal(root.service.port, 8080);

  const addedObj = addChildAtPath(updated, ['service'], 'env', 'staging');
  assert.deepEqual(addedObj, { service: { port: 9090, tags: ['a', 'b'], env: 'staging' } });

  const addedArr = addChildAtPath(addedObj, ['service', 'tags'], null, 'c');
  assert.deepEqual(addedArr, { service: { port: 9090, tags: ['a', 'b', 'c'], env: 'staging' } });

  const deleted = deleteAtPath(addedArr, ['service', 'tags', 1]);
  assert.deepEqual(deleted, { service: { port: 9090, tags: ['a', 'c'], env: 'staging' } });
});

test('collectSearchMatches finds nested matches and marks ancestors for expansion', () => {
  const root = { app: { server: { port: 8080 }, name: 'demo' } };
  const result = collectSearchMatches(root, '8080');
  assert.equal(result.matchCount, 1);
  assert.equal(result.matchedPaths.has(JSON.stringify(['app', 'server', 'port'])), true);
  assert.equal(result.ancestorPaths.has(JSON.stringify(['app'])), true);
  assert.equal(result.ancestorPaths.has(JSON.stringify(['app', 'server'])), true);
});

test('sanitizeFilename ensures safe .json output name', () => {
  assert.equal(sanitizeFilename('staging config'), 'staging-config.json');
  assert.equal(sanitizeFilename('report.JSON'), 'report.JSON');
  assert.equal(sanitizeFilename('   '), 'data.json');
  assert.equal(sanitizeFilename('bad/file:name*'), 'bad-file-name-.json');
});
