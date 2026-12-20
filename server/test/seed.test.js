import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api } from './helpers.js';
import { query, pool } from '../src/db.js';
import { seed } from '../src/seed.js';
import { verifyPassword } from '../src/auth.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('seed creates sample data', async () => {
  const [u] = await query('SELECT COUNT(*) n FROM users'); assert.equal(u.n, 2);
  const [t] = await query('SELECT COUNT(*) n FROM titles'); assert.equal(t.n, 6);
  const [c] = await query("SELECT COUNT(*) n FROM titles WHERE type='comic'"); assert.equal(c.n, 3);
  const [ch] = await query('SELECT COUNT(*) n FROM chapters'); assert.ok(ch.n >= 12);
  const [admin] = await query("SELECT * FROM users WHERE username='admin'");
  assert.equal(admin.role, 'admin');
  assert.equal(verifyPassword('admin123', admin.password_hash), true);
});

test('seed is repeatable', async () => { await seed(); await seed(); });

test('static images served', async () => {
  const r = await fetch(base + '/images/cover-1.png');
  assert.equal(r.status, 200);
});

test('unknown api route is JSON 404', async () => {
  const r = await api(base, 'GET', '/api/nope');
  assert.equal(r.status, 404);
  assert.ok(r.body.error);
});

test('test harness refuses a non-test database', async () => {
  const saved = process.env.DB_NAME;
  process.env.DB_NAME = 'saxtruyen';
  try {
    await assert.rejects(startServer(), /non-test/);
  } finally {
    process.env.DB_NAME = saved;
  }
});
