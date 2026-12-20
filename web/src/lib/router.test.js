import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchRoute } from './router.js';

test('routes', () => {
  assert.deepEqual(matchRoute(''), { page: 'home' });
  assert.deepEqual(matchRoute('#/'), { page: 'home' });
  assert.deepEqual(matchRoute('#/title/12'), { page: 'title', id: 12 });
  assert.deepEqual(matchRoute('#/read/7'), { page: 'read', id: 7 });
  for (const p of ['about', 'login', 'register', 'admin']) assert.deepEqual(matchRoute(`#/${p}`), { page: p });
});

test('home with type filter', () => {
  assert.deepEqual(matchRoute('#/?type=comic'), { page: 'home', type: 'comic' });
  assert.deepEqual(matchRoute('#/?type=book'), { page: 'home', type: 'book' });
  assert.deepEqual(matchRoute('#/?type=xyz'), { page: 'home' });
});

test('junk is notfound', () => {
  for (const h of ['#/title/abc', '#/title/', '#/title/0', '#/read/', '#/nope', '#/title/1/x', '#/about/x']) {
    assert.equal(matchRoute(h).page, 'notfound', h);
  }
});
