import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, parseCookies } from '../src/auth.js';

test('hash then verify', () => {
  const h = hashPassword('admin123');
  assert.match(h, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(verifyPassword('admin123', h), true);
  assert.equal(verifyPassword('wrong', h), false);
  assert.notEqual(hashPassword('admin123'), h); // salted
});

test('verify rejects malformed stored value', () => {
  assert.equal(verifyPassword('x', 'garbage'), false);
  assert.equal(verifyPassword('x', 'ab:cd'), false);
  assert.equal(verifyPassword('x', 'ab:' + 'z'.repeat(128)), false);
});

test('parseCookies', () => {
  assert.deepEqual(parseCookies('a=1; sid=abc'), { a: '1', sid: 'abc' });
  assert.deepEqual(parseCookies(undefined), {});
  assert.deepEqual(parseCookies('x=a%20b'), { x: 'a b' });
  assert.deepEqual(parseCookies('bad=%E0; sid=abc'), { bad: '%E0', sid: 'abc' });
});
