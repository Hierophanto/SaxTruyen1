import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool, query } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

const good = { name: 'Lan', email: 'lan@x.vn', content: 'Truyện hay quá 😀', rating: 5 };

test('posting needs login', async () => {
  assert.equal((await api(base, 'POST', '/api/titles/1/comments', { body: good })).status, 401);
});

test('validation', async () => {
  const token = await login(base, 'user', 'user123');
  const bads = [
    { rating: 0 }, { rating: 6 }, { rating: 4.6 }, { rating: '5' },
    { email: 'nope' }, { content: '  ' }, { content: 'x'.repeat(2001) }, { name: '' }, { name: 42 },
  ];
  for (const bad of bads) {
    const r = await api(base, 'POST', '/api/titles/1/comments', { token, body: { ...good, ...bad } });
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
  assert.equal((await api(base, 'POST', '/api/titles/999999/comments', { token, body: good })).status, 404);
  assert.equal((await api(base, 'GET', '/api/titles/abc/comments')).status, 404);
});

test('valid comment is public immediately, unicode intact, no email leak', async () => {
  const token = await login(base, 'user', 'user123');
  const r = await api(base, 'POST', '/api/titles/2/comments', { token, body: good });
  assert.equal(r.status, 201);
  assert.ok(r.body.id);
  const list = (await api(base, 'GET', '/api/titles/2/comments')).body;
  assert.equal(list[0].content, 'Truyện hay quá 😀');
  assert.equal(list[0].rating, 5);
  assert.equal(list[0].email, undefined);
  const [row] = await query('SELECT user_id FROM comments WHERE id = ?', [r.body.id]);
  assert.equal(row.user_id, 2);
});

test('comment stars update the one rating', async () => {
  const token = await login(base, 'user', 'user123');
  await api(base, 'PUT', '/api/titles/2/rating', { token, body: { stars: 3 } });
  assert.equal((await api(base, 'POST', '/api/titles/2/comments', { token, body: good })).status, 201);
  let t = (await api(base, 'GET', '/api/titles/2')).body;
  assert.equal(t.rating_count, 1);
  assert.equal(t.avg_rating, 5);
  await api(base, 'POST', '/api/titles/2/comments', { token, body: { ...good, rating: 2.5 } });
  t = (await api(base, 'GET', '/api/titles/2')).body;
  assert.equal(t.rating_count, 1);
  const mine = (await api(base, 'GET', '/api/titles/2/comments')).body.filter((c) => c.name === 'Lan');
  assert.ok(mine.length >= 2);
  assert.ok(mine.every((c) => c.rating === 2.5));
});

test('chapter comments are separate', async () => {
  const token = await login(base, 'user', 'user123');
  const body = { name: 'Lan', email: 'lan@x.vn', content: 'Chương này hay' };
  assert.equal((await api(base, 'POST', '/api/chapters/1/comments', { body })).status, 401);
  for (const bad of [{ email: 'nope' }, { content: '  ' }, { content: 'x'.repeat(2001) }]) {
    assert.equal((await api(base, 'POST', '/api/chapters/1/comments', { token, body: { ...body, ...bad } })).status, 400, JSON.stringify(bad));
  }
  assert.equal((await api(base, 'POST', '/api/chapters/999999/comments', { token, body })).status, 404);
  assert.equal((await api(base, 'GET', '/api/chapters/999999/comments')).status, 404);
  assert.equal((await api(base, 'GET', '/api/chapters/abc/comments')).status, 404);

  const seeded = (await api(base, 'GET', '/api/chapters/1/comments')).body;
  assert.deepEqual(seeded.map((c) => c.content).sort(), ['Chương đầu cuốn quá!', 'Hóng chương 2.']);

  const r = await api(base, 'POST', '/api/chapters/1/comments', { token, body });
  assert.equal(r.status, 201);
  const list = (await api(base, 'GET', '/api/chapters/1/comments')).body;
  assert.equal(list[0].id, r.body.id);
  assert.equal(list[0].content, 'Chương này hay');
  assert.ok(!('email' in list[0]) && !('rating' in list[0]));

  const series = (await api(base, 'GET', '/api/titles/1/comments')).body;
  assert.ok(!series.some((c) => c.id === r.body.id), 'chapter comment not in the series list');
  assert.ok(series.length > 0 && series.every((c) => !list.some((l) => l.id === c.id)), 'series comments not in the chapter list');
});

test('cascade: deleting a chapter or title removes its comments and ratings', async () => {
  const admin = await login(base, 'admin', 'admin123');
  const token = await login(base, 'user', 'user123');
  const t = await api(base, 'POST', '/api/titles', { token: admin, body: { type: 'book', name: 'Tạm', author: '', description: '', cover_url: '', tag_ids: [] } });
  assert.equal(t.status, 201);
  const id = t.body.id;
  const ch = (await api(base, 'POST', `/api/titles/${id}/chapters`, { token: admin, body: { number: 1, name: 'C1', content: 'x' } })).body.id;
  await api(base, 'PUT', `/api/titles/${id}/rating`, { token, body: { stars: 4 } });
  const onChapter = (await api(base, 'POST', `/api/chapters/${ch}/comments`, { token, body: { name: 'u', email: 'u@x.vn', content: 'a' } })).body.id;
  assert.ok(onChapter, 'chapter comment saved');
  const onSeries = (await api(base, 'POST', `/api/titles/${id}/comments`, { token, body: { name: 'u', email: 'u@x.vn', content: 'b', rating: 4 } })).body.id;

  assert.equal((await api(base, 'DELETE', `/api/chapters/${ch}`, { token: admin })).status, 204);
  const count = async (sql, p) => (await query(sql, p))[0].n;
  assert.equal(await count('SELECT COUNT(*) n FROM comments WHERE id = ?', [onChapter]), 0);
  assert.equal(await count('SELECT COUNT(*) n FROM comments WHERE id = ?', [onSeries]), 1);
  assert.equal(await count('SELECT COUNT(*) n FROM ratings WHERE title_id = ?', [id]), 1);

  assert.equal((await api(base, 'DELETE', `/api/titles/${id}`, { token: admin })).status, 204);
  assert.equal(await count('SELECT COUNT(*) n FROM ratings WHERE title_id = ?', [id]), 0);
});

test('contact form', async () => {
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'Góp ý' } })).status, 201);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'bad', message: 'x' } })).status, 400);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn' } })).status, 400);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'x'.repeat(2001) } })).status, 400);
});
