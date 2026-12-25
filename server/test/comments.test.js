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
    { rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: '5' },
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
  await api(base, 'POST', '/api/titles/2/comments', { token, body: { ...good, rating: 2 } });
  t = (await api(base, 'GET', '/api/titles/2')).body;
  assert.equal(t.rating_count, 1);
  const mine = (await api(base, 'GET', '/api/titles/2/comments')).body.filter((c) => c.name === 'Lan');
  assert.ok(mine.length >= 2);
  assert.ok(mine.every((c) => c.rating === 2));
});

test('contact form', async () => {
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'Góp ý' } })).status, 201);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'bad', message: 'x' } })).status, 400);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn' } })).status, 400);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'x'.repeat(2001) } })).status, 400);
});
