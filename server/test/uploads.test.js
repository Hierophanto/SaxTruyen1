import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { startServer, login } from './helpers.js';
import { pool } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

const upload = (token, type, body) => fetch(base + '/api/uploads', {
  method: 'POST',
  headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(type && { 'Content-Type': type }) },
  body,
});

test('upload needs an admin', async () => {
  const bytes = Buffer.from('img');
  assert.equal((await upload(null, 'image/png', bytes)).status, 401);
  assert.equal((await upload(await login(base, 'user', 'user123'), 'image/png', bytes)).status, 403);
});

test('upload takes jpeg, png, webp or gif only, and not empty', async () => {
  const token = await login(base, 'admin', 'admin123');
  assert.equal((await upload(token, 'text/html', '<script>alert(1)</script>')).status, 400);
  assert.equal((await upload(token, 'image/svg+xml', '<svg/>')).status, 400); // SVG can carry scripts
  assert.equal((await upload(token, 'image/png', Buffer.alloc(0))).status, 400);
  assert.equal((await upload(token, undefined, Buffer.from('x'))).status, 400);
});

test('an uploaded image is saved and served at the returned url', async () => {
  const token = await login(base, 'admin', 'admin123');
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const r = await upload(token, 'image/png', bytes);
  assert.equal(r.status, 201);
  const { url } = await r.json();
  assert.match(url, /^\/images\/uploads\/[0-9a-f-]{36}\.png$/);
  try {
    const got = await fetch(base + url);
    assert.equal(got.status, 200);
    assert.equal(got.headers.get('content-type'), 'image/png');
    assert.equal(got.headers.get('x-content-type-options'), 'nosniff'); // the browser never guesses another type from the bytes
    assert.deepEqual(Buffer.from(await got.arrayBuffer()), bytes);
    const jpg = await (await upload(token, 'image/jpeg', bytes)).json();
    assert.match(jpg.url, /\.jpg$/);
    await unlink(path.join(import.meta.dirname, '../public', jpg.url));
  } finally {
    await unlink(path.join(import.meta.dirname, '../public', url));
  }
});
