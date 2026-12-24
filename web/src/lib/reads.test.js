import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReads } from './reads.js';

test('parseReads keeps positive integer ids, anything else reads as empty', () => {
  assert.deepEqual(parseReads(null), []);
  assert.deepEqual(parseReads('x'), []);
  assert.deepEqual(parseReads('{"a":1}'), []);
  assert.deepEqual(parseReads('[1,"2",-3,4]'), [1, 4]);
});
