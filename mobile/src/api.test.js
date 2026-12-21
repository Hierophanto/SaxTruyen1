import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { api, imageUrl, BASE_URL } from './api.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const respond = (status, text, type = 'application/json') =>
  async () => new Response(status === 204 ? null : text, { status, headers: { 'Content-Type': type } });

test('returns JSON and sends a JSON body to BASE_URL', async () => {
  let seen;
  globalThis.fetch = async (url, opts) => { seen = { url, opts }; return respond(200, '{"a":1}')(); };
  assert.deepEqual(await api('/api/x', { method: 'POST', body: { b: 2 } }), { a: 1 });
  assert.equal(seen.url, `${BASE_URL}/api/x`);
  assert.equal(seen.opts.method, 'POST');
  assert.equal(seen.opts.headers['Content-Type'], 'application/json');
  assert.equal(seen.opts.body, '{"b":2}');
  assert.equal(seen.opts.headers.Authorization, undefined);
});

test('sends bearer token when given', async () => {
  let seen;
  globalThis.fetch = async (url, opts) => { seen = opts; return respond(200, '{}')(); };
  await api('/api/auth/me', { token: 'abc' });
  assert.equal(seen.headers.Authorization, 'Bearer abc');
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

test('network failure names the server', async () => {
  globalThis.fetch = async () => { throw new TypeError('Network request failed'); };
  await assert.rejects(api('/api/x'), { status: 0, message: `Không kết nối được máy chủ (${BASE_URL})` });
});

test('a server that never answers times out as a network failure', async () => {
  // Like a firewall silently dropping packets: fetch only settles when aborted.
  globalThis.fetch = (url, { signal }) => new Promise((_, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))));
  await assert.rejects(api('/api/x', { timeout: 20 }), { status: 0 });
});

test('imageUrl', () => {
  assert.equal(imageUrl('/images/cover-1.png'), `${BASE_URL}/images/cover-1.png`);
  assert.equal(imageUrl('https://x.vn/a.png'), 'https://x.vn/a.png');
  assert.equal(imageUrl('http://x.vn/a.png'), 'http://x.vn/a.png');
  assert.equal(imageUrl(''), null);
  assert.equal(imageUrl(null), null);
  assert.equal(imageUrl(undefined), null);
});
