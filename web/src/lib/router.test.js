import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchRoute } from './router.js';

test('routes', () => {
  assert.deepEqual(matchRoute(''), { page: 'home' });
  assert.deepEqual(matchRoute('#/'), { page: 'home' });
  assert.deepEqual(matchRoute('#/title/12'), { page: 'title', id: 12 });
  assert.deepEqual(matchRoute('#/read/7'), { page: 'read', id: 7 });
  for (const p of ['about', 'login', 'register', 'library', 'history', 'profile']) assert.deepEqual(matchRoute(`#/${p}`), { page: p });
});

test('home with type filter', () => {
  assert.deepEqual(matchRoute('#/?type=comic'), { page: 'home', type: 'comic' });
  assert.deepEqual(matchRoute('#/?type=book'), { page: 'home', type: 'book' });
  assert.deepEqual(matchRoute('#/?type=xyz'), { page: 'home' });
});

test('home with tag filter', () => {
  assert.deepEqual(matchRoute('#/?tag=H%C3%A0nh%20%C4%91%E1%BB%99ng'), { page: 'home', tag: 'Hành động' });
  assert.deepEqual(matchRoute('#/?type=comic&tag=X'), { page: 'home', type: 'comic', tag: 'X' });
  assert.deepEqual(matchRoute('#/?tag='), { page: 'home' });
});

test('admin sections', () => {
  assert.deepEqual(matchRoute('#/admin'), { page: 'admin', section: 'overview' });
  for (const s of ['titles', 'upload', 'comments', 'contacts']) assert.deepEqual(matchRoute(`#/admin/${s}`), { page: 'admin', section: s });
  assert.equal(matchRoute('#/admin/x').page, 'notfound');
  assert.equal(matchRoute('#/admin/titles/1').page, 'notfound');
});

test('junk is notfound', () => {
  for (const h of ['#/title/abc', '#/title/', '#/title/0', '#/read/', '#/nope', '#/title/1/x', '#/about/x']) {
    assert.equal(matchRoute(h).page, 'notfound', h);
  }
});
