import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCookie } from './cookie.js';

test('getCookie', () => {
  assert.equal(getCookie('hideAd', 'a=1; hideAd=1'), '1');
  assert.equal(getCookie('hideAd', 'xhideAd=1'), null);
  assert.equal(getCookie('hideAd', ''), null);
  assert.equal(getCookie('x', 'x=a%20b'), 'a b');
});
