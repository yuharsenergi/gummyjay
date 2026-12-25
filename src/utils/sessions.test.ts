import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCodeSession,
  createCompareSession,
  getNextSessionName,
  removeSessionById,
  renameSessionById,
} from './sessions';

test('getNextSessionName finds first unused numbered name', () => {
  assert.equal(getNextSessionName(['session-1.json', 'session-3.json'], 'session-', '.json'), 'session-2.json');
  assert.equal(getNextSessionName(['Compare 1', 'Compare 2'], 'Compare '), 'Compare 3');
});

test('renameSessionById trims name and ignores blank input', () => {
  const s1 = createCodeSession({ id: 'a', name: 'first.json' });
  const renamed = renameSessionById([s1], 'a', '  updated.json  ');
  assert.equal(renamed[0].name, 'updated.json');

  const unchanged = renameSessionById(renamed, 'a', '   ');
  assert.equal(unchanged[0].name, 'updated.json');
});

test('removeSessionById selects neighbor when closing active tab and resets last tab', () => {
  const s1 = createCompareSession({ id: 'c1', name: 'Compare 1' });
  const s2 = createCompareSession({ id: 'c2', name: 'Compare 2' });
  const s3 = createCompareSession({ id: 'c3', name: 'Compare 3' });

  const afterCloseMiddle = removeSessionById([s1, s2, s3], 'c2', 'c2', () =>
    createCompareSession({ id: 'fallback', name: 'Compare 1' }),
  );
  assert.deepEqual(
    afterCloseMiddle.sessions.map((s) => s.id),
    ['c1', 'c3'],
  );
  assert.equal(afterCloseMiddle.activeId, 'c3');

  const afterCloseLast = removeSessionById([s1], 'c1', 'c1', () =>
    createCompareSession({ id: 'fresh', name: 'Compare 1' }),
  );
  assert.deepEqual(
    afterCloseLast.sessions.map((s) => s.id),
    ['fresh'],
  );
  assert.equal(afterCloseLast.activeId, 'fresh');
});
