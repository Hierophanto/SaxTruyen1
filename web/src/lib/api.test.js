import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { api } from './api.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const respond = (status, text, type = 'application/json') =>
  async () => new Response(status === 204 ? null : text, { status, headers: { 'Content-Type': type } });

test('returns JSON and sends a JSON body', async () => {
  let seen;
  globalThis.fetch = async (url, opts) => { seen = { url, opts }; return respond(200, '{"a":1}')(); };
  assert.deepEqual(await api('/api/x', { method: 'POST', body: { b: 2 } }), { a: 1 });
  assert.equal(seen.url, '/api/x');
  assert.equal(seen.opts.method, 'POST');
  assert.equal(seen.opts.headers['Content-Type'], 'application/json');
  assert.equal(seen.opts.body, '{"b":2}');
});

test('204 -> null', async () => {
  globalThis.fetch = respond(204);
  assert.equal(await api('/api/visit', { method: 'POST' }), null);
});

test('throws server error message with status', async () => {
  globalThis.fetch = respond(409, '{"error":"Already exists"}');
  await assert.rejects(api('/api/x'), { status: 409, message: 'Already exists' });
});

test('non-JSON error body -> Lỗi máy chủ', async () => {
  globalThis.fetch = respond(502, '<html>Bad Gateway</html>', 'text/html');
  await assert.rejects(api('/api/x'), { status: 502, message: 'Lỗi máy chủ' });
});

test('network failure -> Không kết nối được máy chủ', async () => {
  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(api('/api/x'), { status: 0, message: 'Không kết nối được máy chủ' });
});
