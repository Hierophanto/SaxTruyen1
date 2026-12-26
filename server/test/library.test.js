import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool, query } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

const chapterId = async (titleId, language, number) =>
  (await query('SELECT id FROM chapters WHERE title_id = ? AND language = ? AND number = ?', [titleId, language, number]))[0].id;
const library = async (token) => (await api(base, 'GET', '/api/library', { token })).body;

test('logged out is 401', async () => {
  assert.equal((await api(base, 'GET', '/api/library')).status, 401);
  assert.equal((await api(base, 'PUT', '/api/library/1', { body: { status: 'plan' } })).status, 401);
  assert.equal((await api(base, 'POST', '/api/chapters/1/read')).status, 401);
});

test('seeded library for user', async () => {
  const lib = await library(await login(base, 'user', 'user123'));
  assert.equal(lib.length, 1);
  assert.equal(lib[0].title_id, 1);
  assert.equal(lib[0].name, 'Kiếm Sĩ Bóng Đêm');
  assert.equal(lib[0].status, 'reading');
  assert.equal(lib[0].last_chapter_id, await chapterId(1, 'vi', 1));
  assert.equal(lib[0].last_chapter_number, 1);
  assert.equal(lib[0].last_chapter_language, 'vi');
  // Title 1 has Vietnamese chapters 1-3: two came after the one read; the next is chapter 2.
  assert.equal(lib[0].new_chapters, 2);
  assert.equal(lib[0].next_chapter_id, await chapterId(1, 'vi', 2));
});

test('put each status, null removes, bad status 400, unknown title 404', async () => {
  const token = await login(base, 'user', 'user123');
  for (const status of ['reading', 'plan', 'completed', 'dropped']) {
    const r = await api(base, 'PUT', '/api/library/2', { token, body: { status } });
    assert.equal(r.status, 200, status);
    assert.deepEqual(r.body, { status });
    assert.equal((await library(token)).find((e) => e.title_id === 2).status, status);
  }
  const entry2 = (await library(token)).find((e) => e.title_id === 2);
  assert.equal(entry2.last_chapter_id, null, 'nothing read yet');
  assert.equal(entry2.new_chapters, 0);
  assert.equal(entry2.next_chapter_id, null);
  const removed = await api(base, 'PUT', '/api/library/2', { token, body: { status: null } });
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body, { status: null });
  assert.equal((await library(token)).some((e) => e.title_id === 2), false);
  assert.equal((await api(base, 'PUT', '/api/library/2', { token, body: { status: 'x' } })).status, 400);
  assert.equal((await api(base, 'PUT', '/api/library/2', { token, body: {} })).status, 400);
  assert.equal((await api(base, 'PUT', '/api/library/999999', { token, body: { status: 'plan' } })).status, 404);
  assert.equal((await api(base, 'PUT', '/api/library/abc', { token, body: { status: 'plan' } })).status, 404);
});

test('read marks: insert, repeat is fine, last chapter follows latest read, unknown 404', async () => {
  const token = await login(base, 'user', 'user123');
  const [ch1, ch2] = [await chapterId(4, 'vi', 1), await chapterId(4, 'vi', 2)];
  await api(base, 'PUT', '/api/library/4', { token, body: { status: 'plan' } });
  assert.equal((await api(base, 'POST', `/api/chapters/${ch2}/read`, { token })).status, 204);
  await new Promise((r) => setTimeout(r, 1100)); // read_at has 1-second resolution
  assert.equal((await api(base, 'POST', `/api/chapters/${ch1}/read`, { token })).status, 204);
  assert.equal((await library(token)).find((e) => e.title_id === 4).last_chapter_number, 1, 'latest read wins');
  assert.equal((await api(base, 'POST', `/api/chapters/${ch1}/read`, { token })).status, 204);
  assert.equal((await api(base, 'POST', '/api/chapters/999999/read', { token })).status, 404);
  assert.equal((await api(base, 'POST', '/api/chapters/abc/read', { token })).status, 404);
  const detail = (await api(base, 'GET', '/api/titles/4', { token })).body;
  assert.deepEqual([...detail.read_ids].sort((a, b) => a - b), [ch1, ch2]);
});

test('cascades: deleting a chapter or title cleans reads and library', async () => {
  const admin = await login(base, 'admin', 'admin123');
  const user = await login(base, 'user', 'user123');
  const ch2 = await chapterId(4, 'vi', 2);
  assert.equal((await api(base, 'DELETE', `/api/chapters/${ch2}`, { token: admin })).status, 204);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM chapter_reads WHERE chapter_id = ?', [ch2]);
  assert.equal(n, 0);
  assert.equal((await api(base, 'DELETE', '/api/titles/4', { token: admin })).status, 204);
  assert.equal((await library(user)).some((e) => e.title_id === 4), false);
});

test('history lists the user reads newest first', async () => {
  assert.equal((await api(base, 'GET', '/api/history')).status, 401);
  const token = await login(base, 'user', 'user123');
  const a = await chapterId(2, 'vi', 1);
  const b = await chapterId(6, 'vi', 2); // (title 4 is deleted by the cascade test above)
  await api(base, 'POST', `/api/chapters/${a}/read`, { token });
  await new Promise((r) => setTimeout(r, 1100)); // read_at has 1-second precision
  await api(base, 'POST', `/api/chapters/${b}/read`, { token });
  const history = (await api(base, 'GET', '/api/history', { token })).body;
  assert.equal(history[0].chapter_id, b);
  assert.equal(history[0].name, 'Mùa Hoa Gạo');
  assert.equal(history[0].number, 2);
  assert.equal(history[1].chapter_id, a);
  assert.deepEqual(Object.keys(history[0]).sort(), ['chapter_id', 'chapter_name', 'cover_url', 'language', 'name', 'number', 'read_at', 'title_id', 'type']);
});
