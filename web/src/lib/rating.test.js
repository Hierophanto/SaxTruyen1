import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starParts } from './rating.js';

test('starParts rounds to the nearest half star', () => {
  assert.deepEqual(starParts(4.25), { full: 4, half: 1, empty: 0 });
  assert.deepEqual(starParts(4.24), { full: 4, half: 0, empty: 1 });
  assert.deepEqual(starParts(4.75), { full: 5, half: 0, empty: 0 });
  assert.deepEqual(starParts(1), { full: 1, half: 0, empty: 4 });
  assert.deepEqual(starParts(0.3), { full: 0, half: 1, empty: 4 });
  assert.equal(starParts(null), null);
});
