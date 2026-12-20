import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('register validates and creates user role only', async () => {
  let r = await api(base, 'POST', '/api/auth/register', { body: { username: 'ab', email: 'a@b', password: '123456' } });
  assert.equal(r.status, 400);
  r = await api(base, 'POST', '/api/auth/register', { body: { username: 'reader2', email: 'nope', password: '123456' } });
  assert.equal(r.status, 400);
  r = await api(base, 'POST', '/api/auth/register', { body: { username: 'reader2', email: 'r@x.vn', password: '12345' } });
  assert.equal(r.status, 400);
  r = await api(base, 'POST', '/api/auth/register', { body: { username: 'reader1', email: 'r@x.vn', password: '123456', role: 'admin' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'user');
  assert.equal(r.body.user.password_hash, undefined);
  r = await api(base, 'POST', '/api/auth/register', { body: { username: 'reader1', email: 'r@x.vn', password: '123456' } });
  assert.equal(r.status, 409);
});

test('login wrong password 401, injection attempt 401', async () => {
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: { username: 'admin', password: 'nope' } })).status, 401);
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: { username: "' OR 1=1 -- ", password: 'x' } })).status, 401);
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: {} })).status, 401);
});

test('login returns token + HttpOnly cookie; me works with both', async () => {
  const r = await api(base, 'POST', '/api/auth/login', { body: { username: 'user', password: 'user123' } });
  assert.equal(r.status, 200);
  assert.match(r.body.token, /^[0-9a-f]{64}$/);
  assert.equal(r.body.user.password_hash, undefined);
  assert.match(r.headers.get('set-cookie'), /sid=[0-9a-f]{64}.*HttpOnly/i);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token: r.body.token })).body.user.username, 'user');
  assert.equal((await api(base, 'GET', '/api/auth/me', { cookie: `sid=${r.body.token}` })).body.user.username, 'user');
  assert.equal((await api(base, 'GET', '/api/auth/me')).body.user, null);
});

test('logout kills the session', async () => {
  const token = await login(base, 'user', 'user123');
  assert.equal((await api(base, 'POST', '/api/auth/logout', { token })).status, 204);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token })).body.user, null);
  assert.equal((await api(base, 'POST', '/api/auth/logout', { token })).status, 401);
});

test('malformed JSON is 400 JSON', async () => {
  const r = await fetch(base + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad',
  });
  assert.equal(r.status, 400);
  assert.ok((await r.json()).error);
});
