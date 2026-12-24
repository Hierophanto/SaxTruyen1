import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool, query } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('list all and by type', async () => {
  const all = (await api(base, 'GET', '/api/titles')).body;
  assert.equal(all.length, 6);
  assert.ok('avg_rating' in all[0]);
  assert.equal(all.find((t) => t.id === 1).avg_rating, 4.5);
  assert.equal(all.find((t) => t.id === 2).avg_rating, null);
  const comics = (await api(base, 'GET', '/api/titles?type=comic')).body;
  assert.equal(comics.length, 3);
  assert.ok(comics.every((t) => t.type === 'comic'));
});

test('featured is title 1', async () => {
  assert.equal((await api(base, 'GET', '/api/titles/featured')).body.id, 1);
});

test('detail lists chapters without content and counts a view', async () => {
  const a = (await api(base, 'GET', '/api/titles/1')).body;
  const b = (await api(base, 'GET', '/api/titles/1')).body;
  assert.equal(b.views, a.views + 1);
  assert.ok(a.description);
  assert.equal(a.avg_rating, 4.5);
  assert.ok(a.chapters.length >= 2);
  assert.equal(a.chapters[0].content, undefined);
  assert.deepEqual(a.chapters.filter((c) => c.language === 'vi').map((c) => c.number), [1, 2, 3]);
});

test('bad ids are 404', async () => {
  for (const p of ['/api/titles/abc', '/api/titles/999999', '/api/titles/0', '/api/chapters/abc', '/api/chapters/999999']) {
    assert.equal((await api(base, 'GET', p)).status, 404, p);
  }
});

test('chapter has content, type and neighbours', async () => {
  const t = (await api(base, 'GET', '/api/titles/1')).body;
  const first = (await api(base, 'GET', `/api/chapters/${t.chapters[0].id}`)).body;
  assert.equal(first.type, 'comic');
  assert.equal(first.title_name, t.name);
  assert.match(first.content, /\/images\//);
  assert.equal(first.prev_id, null);
  assert.equal(first.next_id, t.chapters[1].id);
  const last = (await api(base, 'GET', `/api/chapters/${t.chapters.at(-1).id}`)).body;
  assert.equal(last.next_id, null);
  assert.equal(last.prev_id, t.chapters.at(-2).id);
});

const newTitle = { type: 'book', name: 'Mới', author: 'A', description: 'd', cover_url: '' };

test('only admin can write', async () => {
  assert.equal((await api(base, 'POST', '/api/titles', { body: newTitle })).status, 401);
  const userTok = await login(base, 'user', 'user123');
  assert.equal((await api(base, 'POST', '/api/titles', { token: userTok, body: newTitle })).status, 403);
  assert.equal((await api(base, 'PUT', '/api/titles/1', { token: userTok, body: newTitle })).status, 403);
  assert.equal((await api(base, 'DELETE', '/api/titles/1', { token: userTok })).status, 403);
  assert.equal((await api(base, 'POST', '/api/titles/1/chapters', { token: userTok, body: { number: 9, name: 'x', content: 'x' } })).status, 403);
  assert.equal((await api(base, 'DELETE', '/api/chapters/1', { token: userTok })).status, 403);
});

test('admin validation', async () => {
  const token = await login(base, 'admin', 'admin123');
  for (const bad of [{ type: 'video' }, { name: '' }, { name: 'x'.repeat(201) }, { author: 'x'.repeat(256) }, { description: 'x'.repeat(5001) }]) {
    assert.equal((await api(base, 'POST', '/api/titles', { token, body: { ...newTitle, ...bad } })).status, 400, JSON.stringify(bad));
  }
  for (const bad of [{ number: 0 }, { number: 'a' }, { name: '' }, { content: '' }]) {
    const body = { number: 1, name: 'C', content: 'x', ...bad };
    assert.equal((await api(base, 'POST', '/api/titles/1/chapters', { token, body })).status, 400, JSON.stringify(bad));
  }
  assert.equal((await api(base, 'PUT', '/api/titles/999999', { token, body: newTitle })).status, 404);
  assert.equal((await api(base, 'DELETE', '/api/titles/999999', { token })).status, 404);
  assert.equal((await api(base, 'POST', '/api/titles/999999/chapters', { token, body: { number: 1, name: 'C', content: 'x' } })).status, 404);
  assert.equal((await api(base, 'PUT', '/api/chapters/999999', { token, body: { number: 1, name: 'C', content: 'x' } })).status, 404);
  assert.equal((await api(base, 'DELETE', '/api/chapters/999999', { token })).status, 404);
});

test('admin CRUD title + chapter, delete cascades', async () => {
  const token = await login(base, 'admin', 'admin123');
  const created = await api(base, 'POST', '/api/titles', { token, body: newTitle });
  assert.equal(created.status, 201);
  const { id } = created.body;
  const renamed = { ...newTitle, name: 'Đổi tên' };
  assert.equal((await api(base, 'PUT', `/api/titles/${id}`, { token, body: renamed })).status, 200);
  assert.equal((await api(base, 'GET', `/api/titles/${id}`)).body.name, 'Đổi tên');

  const ch = await api(base, 'POST', `/api/titles/${id}/chapters`, { token, body: { number: 1, name: 'C1', content: 'Nội dung' } });
  assert.equal(ch.status, 201);
  assert.equal((await api(base, 'PUT', `/api/chapters/${ch.body.id}`, { token, body: { number: 1, name: 'C1b', content: 'Mới' } })).status, 200);
  const read = (await api(base, 'GET', `/api/chapters/${ch.body.id}`)).body;
  assert.equal(read.name, 'C1b');
  assert.equal(read.content, 'Mới');

  const userTok = await login(base, 'user', 'user123');
  const c = await api(base, 'POST', `/api/titles/${id}/comments`, { token: userTok, body: { name: 'u', email: 'u@x', content: 'ok', rating: 4 } });
  assert.equal(c.status, 201);

  assert.equal((await api(base, 'DELETE', `/api/titles/${id}`, { token })).status, 204);
  assert.equal((await api(base, 'GET', `/api/titles/${id}`)).status, 404);
  assert.equal((await api(base, 'GET', `/api/chapters/${ch.body.id}`)).status, 404);
  const [orphans] = await query('SELECT COUNT(*) n FROM comments WHERE title_id = ?', [id]);
  assert.equal(orphans.n, 0);
});

test('admin deletes a chapter', async () => {
  const token = await login(base, 'admin', 'admin123');
  const ch = await api(base, 'POST', '/api/titles/1/chapters', { token, body: { number: 99, name: 'Tạm', content: '/images/page-1.svg' } });
  assert.equal((await api(base, 'DELETE', `/api/chapters/${ch.body.id}`, { token })).status, 204);
  assert.equal((await api(base, 'GET', `/api/chapters/${ch.body.id}`)).status, 404);
});

test('duplicate chapter number in a title is 409', async () => {
  const token = await login(base, 'admin', 'admin123');
  const body = { number: 1, name: 'Trùng', content: '/images/page-1.svg' };
  assert.equal((await api(base, 'POST', '/api/titles/1/chapters', { token, body })).status, 409);
  const ch2 = (await api(base, 'GET', '/api/titles/1')).body.chapters[1];
  assert.equal((await api(base, 'PUT', `/api/chapters/${ch2.id}`, { token, body })).status, 409);
});
