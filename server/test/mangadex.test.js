import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool, query } from '../src/db.js';

const UUID = '11111111-1111-1111-1111-111111111111';
const DOWN = '22222222-2222-2222-2222-222222222222';
const realFetch = globalThis.fetch;
const THREE = '33333333-aaaa-4aaa-8aaa-333333333333';
const calls = { image: 0, report: 0, atHome: {}, unsignalled: 0 };
let failImage = false;

// Stub MangaDex: at-home page lists, image bytes and the report endpoint. Everything else (our test server) is real.
globalThis.fetch = async (url, opts) => {
  const u = String(url);
  if (new URL(u).hostname === 'localhost') return realFetch(url, opts); // our test server
  if (!(opts?.signal instanceof AbortSignal)) calls.unsignalled++;
  if (u.includes(`/at-home/server/${DOWN}`)) throw new TypeError('fetch failed');
  if (u.includes('/at-home/server/')) {
    const id = u.split('/at-home/server/')[1];
    calls.atHome[id] = (calls.atHome[id] ?? 0) + 1;
    return Response.json({ result: 'ok', baseUrl: 'https://node.example', chapter: { hash: 'h', data: ['a.png', 'b.png'], dataSaver: ['a.jpg', 'b.jpg'] } });
  }
  if (u.includes('api.mangadex.network/report')) { calls.report++; return new Response('{}'); }
  calls.image++;
  if (failImage) { failImage = false; return new Response('gone', { status: 500 }); }
  return new Response('PNG!', { headers: { 'content-type': 'image/png', 'x-cache': 'MISS' } });
};

let base, close, titleId, chapterId, downId;
before(async () => {
  ({ base, close } = await startServer());
  titleId = (await query("INSERT INTO titles (type, name) VALUES ('comic', 'MD test')")).insertId;
  chapterId = (await query("INSERT INTO chapters (title_id, language, number, name, content) VALUES (?, 'en', 1, 'Test', ?)", [titleId, `mangadex:${UUID}`])).insertId;
  await query("INSERT INTO chapters (title_id, language, number, name, content) VALUES (?, 'en', 3, 'Three', ?)", [titleId, `mangadex:${THREE}`]);
  downId = (await query("INSERT INTO chapters (title_id, language, number, name, content) VALUES (?, 'en', 2, 'Down', ?)", [titleId, `mangadex:${DOWN}`])).insertId;
});
after(async () => { globalThis.fetch = realFetch; await close(); await pool.end(); });

test('mangadex chapter returns proxied page lines', async () => {
  const r = await api(base, 'GET', `/api/chapters/${chapterId}`);
  assert.equal(r.status, 200);
  const p = `/api/mangadex/${UUID}`;
  assert.equal(r.body.content, `${p}/data/a.png | ${p}/data-saver/a.jpg\n${p}/data/b.png | ${p}/data-saver/b.jpg`);
});

test('image route serves a listed file with cache header', async () => {
  const res = await fetch(`${base}/api/mangadex/${UUID}/data/a.png`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'PNG!');
  assert.match(res.headers.get('content-type'), /image\/png/);
  assert.match(res.headers.get('cache-control'), /max-age=86400/);
  await new Promise((r) => setTimeout(r, 50)); // the report is fire-and-forget
  assert.equal(calls.report, 1, 'base URL is not mangadex.org, so the load is reported');
});

test('image route 404s for unknown chapter or file without calling upstream', async () => {
  const before = calls.image;
  for (const path of [
    '/api/mangadex/33333333-3333-3333-3333-333333333333/data/a.png',
    `/api/mangadex/${UUID}/data/c.png`,
    `/api/mangadex/${UUID}/data-saver/a.png`,
    `/api/mangadex/${UUID}/original/a.png`,
    `/api/mangadex/${UUID}/constructor/a.png`, // inherited object key, not a quality
    '/api/mangadex/not-a-uuid/data/a.png',
  ]) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
  assert.equal(calls.image, before);
});

test('MangaDex down → 502', async () => {
  const r = await api(base, 'GET', `/api/chapters/${downId}`);
  assert.equal(r.status, 502);
  assert.deepEqual(r.body, { error: 'Không tải được trang từ MangaDex' });
});

test('title API returns source', async () => {
  await query("UPDATE titles SET source = 'mangadex:abc' WHERE id = ?", [titleId]);
  assert.equal((await api(base, 'GET', `/api/titles/${titleId}`)).body.source, 'mangadex:abc');
});

test('admin gets the stored marker (?raw=1), even with MangaDex down; others get page lines', async () => {
  const admin = await login(base, 'admin', 'admin123');
  assert.equal((await api(base, 'GET', `/api/chapters/${downId}?raw=1`, { token: admin })).body.content, `mangadex:${DOWN}`);
  assert.equal((await api(base, 'GET', `/api/chapters/${chapterId}?raw=1`, { token: admin })).body.content, `mangadex:${UUID}`);
  assert.match((await api(base, 'GET', `/api/chapters/${chapterId}?raw=1`)).body.content, /^\/api\/mangadex\//, 'guests ignore raw');
});

test('every upstream call carries a timeout signal', () => {
  assert.equal(calls.unsignalled, 0);
});

test('concurrent misses share one page-list call; a failed image refetches it once', async () => {
  const many = () => Promise.all(Array.from({ length: 5 }, () => fetch(`${base}/api/mangadex/${THREE}/data/a.png`).then((r) => r.status)));
  assert.deepEqual(await many(), [200, 200, 200, 200, 200]);
  assert.equal(calls.atHome[THREE], 1, 'cold cache: one call');
  failImage = true;
  assert.equal((await fetch(`${base}/api/mangadex/${THREE}/data/b.png`)).status, 502);
  assert.deepEqual(await many(), [200, 200, 200, 200, 200]);
  assert.equal(calls.atHome[THREE], 2, 'after the failure: exactly one refetch');
});
