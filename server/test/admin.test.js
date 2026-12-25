import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('visit increments site views', async () => {
  const token = await login(base, 'admin', 'admin123');
  const before = (await api(base, 'GET', '/api/admin/stats', { token })).body.views;
  assert.equal((await api(base, 'POST', '/api/visit')).status, 204);
  await api(base, 'POST', '/api/visit');
  const s = (await api(base, 'GET', '/api/admin/stats', { token })).body;
  assert.equal(s.views, before + 2);
  assert.equal(s.titles, 6);
  assert.equal(s.users, 2);
  assert.equal(s.comments, 5); // 3 series + 2 chapter comments (seed)
  assert.ok(s.top.length <= 5);
  assert.deepEqual(Object.keys(s.top[0]).sort(), ['id', 'name', 'views']);
});

test('admin endpoints reject user and guest', async () => {
  const token = await login(base, 'user', 'user123');
  for (const p of ['/api/admin/stats', '/api/admin/comments', '/api/admin/contacts']) {
    assert.equal((await api(base, 'GET', p, { token })).status, 403, p);
    assert.equal((await api(base, 'GET', p)).status, 401, p);
  }
  assert.equal((await api(base, 'DELETE', '/api/comments/1', { token })).status, 403);
});

test('list and delete comments, list contacts', async () => {
  const token = await login(base, 'admin', 'admin123');
  const list = (await api(base, 'GET', '/api/admin/comments', { token })).body;
  assert.ok(list.length >= 3);
  assert.ok(list[0].title_name);
  assert.ok(list[0].email);
  assert.ok(list.some((c) => c.chapter_number === 1 && c.chapter_language === 'vi'), 'a chapter comment');
  assert.ok(list.some((c) => c.chapter_id === null), 'a series comment');
  assert.ok(list.every((c) => !('rating' in c)));
  assert.equal((await api(base, 'DELETE', `/api/comments/${list[0].id}`, { token })).status, 204);
  assert.equal((await api(base, 'DELETE', `/api/comments/${list[0].id}`, { token })).status, 404);
  assert.equal((await api(base, 'DELETE', '/api/comments/abc', { token })).status, 404);
  await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'Hi' } });
  const contacts = (await api(base, 'GET', '/api/admin/contacts', { token })).body;
  assert.equal(contacts[0].message, 'Hi');
  assert.equal(contacts[0].email, 'an@x.vn');
});
