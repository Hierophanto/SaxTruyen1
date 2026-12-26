import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { startServer, api, login } from './helpers.js';
import { pool, query } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

const newUser = async (username, password = 'secret1') => {
  await api(base, 'POST', '/api/auth/register', { body: { username, email: `${username}@x.vn`, password } });
  return login(base, username, password);
};
const avatar = (token, method, type, body) => fetch(base + '/api/auth/avatar', {
  method,
  headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(type && { 'Content-Type': type }) },
  body,
});
const publicFile = (url) => path.join(import.meta.dirname, '../public', url);

test('change password: login needed, checks the current one, logs out other sessions', async () => {
  assert.equal((await api(base, 'PUT', '/api/auth/password', { body: { current: 'x', password: 'newpass1' } })).status, 401);
  const token = await newUser('pw1');
  const other = await login(base, 'pw1', 'secret1');
  const put = (body) => api(base, 'PUT', '/api/auth/password', { token, body });
  assert.equal((await put({ current: 'wrong', password: 'newpass1' })).status, 400);
  assert.equal((await put({ current: 'secret1', password: '123' })).status, 400);
  assert.equal((await put({ password: 'newpass1' })).status, 400);
  assert.equal((await put({ current: 'secret1', password: 'newpass1' })).status, 204);
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: { username: 'pw1', password: 'secret1' } })).status, 401);
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: { username: 'pw1', password: 'newpass1' } })).status, 200);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token })).body.user.username, 'pw1', 'this session stays');
  assert.equal((await api(base, 'GET', '/api/auth/me', { token: other })).body.user, null, 'other sessions end');
});

test('avatar: upload an image, it shows in /me and login, delete clears it', async () => {
  assert.equal((await avatar(null, 'PUT', 'image/png', Buffer.from('x'))).status, 401);
  const token = await newUser('av1');
  assert.equal((await api(base, 'GET', '/api/auth/me', { token })).body.user.avatar_url, '');
  assert.equal((await avatar(token, 'PUT', 'image/svg+xml', '<svg/>')).status, 400);
  assert.equal((await avatar(token, 'PUT', 'image/png', Buffer.alloc(0))).status, 400);

  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 9]);
  const first = await (await avatar(token, 'PUT', 'image/png', bytes)).json();
  assert.match(first.avatar_url, /^\/images\/uploads\/[0-9a-f-]{36}\.png$/);
  assert.deepEqual(Buffer.from(await (await fetch(base + first.avatar_url)).arrayBuffer()), bytes);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token })).body.user.avatar_url, first.avatar_url);

  const second = await (await avatar(token, 'PUT', 'image/webp', bytes)).json();
  assert.equal((await fetch(base + first.avatar_url)).status, 404, 'the old picture is removed');
  const r = await api(base, 'POST', '/api/auth/login', { body: { username: 'av1', password: 'secret1' } });
  assert.equal(r.body.user.avatar_url, second.avatar_url);

  assert.equal((await avatar(token, 'DELETE')).status, 204);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token })).body.user.avatar_url, '');
  assert.equal((await fetch(base + second.avatar_url)).status, 404);
  await unlink(publicFile(second.avatar_url)).catch(() => {});
});

test('reading stats count what the user did', async () => {
  assert.equal((await api(base, 'GET', '/api/stats')).status, 401);
  const token = await newUser('st1');
  const empty = (await api(base, 'GET', '/api/stats', { token })).body;
  assert.deepEqual({ ...empty, joined: undefined }, {
    chapters_read: 0, comic_chapters: 0, book_chapters: 0, titles_read: 0,
    reading: 0, plan: 0, completed: 0, dropped: 0, ratings: 0, avg_stars: null, comments: 0, joined: undefined,
  });
  assert.ok(empty.joined);

  const [comic] = await query("SELECT id FROM titles WHERE type = 'comic' ORDER BY id LIMIT 1");
  const [book] = await query("SELECT id FROM titles WHERE type = 'book' ORDER BY id LIMIT 1");
  const chapters = await query('SELECT id FROM chapters WHERE title_id = ? ORDER BY id LIMIT 2', [comic.id]);
  const [bookChapter] = await query('SELECT id FROM chapters WHERE title_id = ? LIMIT 1', [book.id]);
  for (const c of [...chapters, bookChapter]) await api(base, 'POST', `/api/chapters/${c.id}/read`, { token });
  await api(base, 'PUT', `/api/library/${comic.id}`, { token, body: { status: 'reading' } });
  await api(base, 'PUT', `/api/library/${book.id}`, { token, body: { status: 'completed' } });
  await api(base, 'PUT', `/api/titles/${comic.id}/rating`, { token, body: { stars: 4 } });
  await api(base, 'PUT', `/api/titles/${book.id}/rating`, { token, body: { stars: 2.5 } });
  await api(base, 'POST', `/api/titles/${comic.id}/comments`, { token, body: { name: 'S', email: 's@x.vn', content: 'Hay', rating: 4 } });

  const s = (await api(base, 'GET', '/api/stats', { token })).body;
  assert.deepEqual({ ...s, joined: undefined }, {
    chapters_read: 3, comic_chapters: 2, book_chapters: 1, titles_read: 2,
    reading: 1, plan: 0, completed: 1, dropped: 0, ratings: 2, avg_stars: 3.3, comments: 1, joined: undefined,
  });
});
