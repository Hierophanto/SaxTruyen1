import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('rating needs login', async () => {
  assert.equal((await api(base, 'PUT', '/api/titles/1/rating', { body: { stars: 5 } })).status, 401);
});

test('rating validation', async () => {
  const token = await login(base, 'user', 'user123');
  for (const stars of [0, 6, 4.5, '5', undefined]) {
    assert.equal((await api(base, 'PUT', '/api/titles/1/rating', { token, body: { stars } })).status, 400, String(stars));
  }
  assert.equal((await api(base, 'PUT', '/api/titles/999999/rating', { token, body: { stars: 5 } })).status, 404);
  assert.equal((await api(base, 'PUT', '/api/titles/abc/rating', { token, body: { stars: 5 } })).status, 404);
});

test('one rating per user; average of all users', async () => {
  const token = await login(base, 'user', 'user123');
  const before = (await api(base, 'GET', '/api/titles/1')).body;
  assert.equal(before.avg_rating, 4.5);
  assert.equal(before.rating_count, 2);
  const r = await api(base, 'PUT', '/api/titles/1/rating', { token, body: { stars: 2 } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { avg_rating: 3.5, rating_count: 2, my_rating: 2 });
  const again = (await api(base, 'PUT', '/api/titles/1/rating', { token, body: { stars: 3 } })).body;
  assert.equal(again.rating_count, 2);
  assert.equal(again.avg_rating, 4);
  assert.equal((await api(base, 'GET', '/api/titles/1', { token })).body.my_rating, 3);
  assert.equal((await api(base, 'GET', '/api/titles/1')).body.my_rating, null);
});
