import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api } from './helpers.js';
import { pool } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('list all and by type', async () => {
  const all = (await api(base, 'GET', '/api/titles')).body;
  assert.equal(all.length, 6);
  assert.ok('avg_rating' in all[0]);
  assert.equal(all.find((t) => t.id === 1).avg_rating, 4.5);
  assert.equal(all.find((t) => t.id === 2).avg_rating, null);
  const comics = (await api(base, 'GET', '/api/titles?type=comic')).body;
  assert.equal(comics.length, 3);
  assert.ok(comics.every((t) => t.type === 'comic'));
});

test('featured is title 1', async () => {
  assert.equal((await api(base, 'GET', '/api/titles/featured')).body.id, 1);
});

test('detail lists chapters without content and counts a view', async () => {
  const a = (await api(base, 'GET', '/api/titles/1')).body;
  const b = (await api(base, 'GET', '/api/titles/1')).body;
  assert.equal(b.views, a.views + 1);
  assert.ok(a.description);
  assert.equal(a.avg_rating, 4.5);
  assert.ok(a.chapters.length >= 2);
  assert.equal(a.chapters[0].content, undefined);
  assert.deepEqual(a.chapters.map((c) => c.number), [1, 2, 3]);
});

test('bad ids are 404', async () => {
  for (const p of ['/api/titles/abc', '/api/titles/999999', '/api/titles/0', '/api/chapters/abc', '/api/chapters/999999']) {
    assert.equal((await api(base, 'GET', p)).status, 404, p);
  }
});

test('chapter has content, type and neighbours', async () => {
  const t = (await api(base, 'GET', '/api/titles/1')).body;
  const first = (await api(base, 'GET', `/api/chapters/${t.chapters[0].id}`)).body;
  assert.equal(first.type, 'comic');
  assert.equal(first.title_name, t.name);
  assert.match(first.content, /\/images\//);
  assert.equal(first.prev_id, null);
  assert.equal(first.next_id, t.chapters[1].id);
  const last = (await api(base, 'GET', `/api/chapters/${t.chapters.at(-1).id}`)).body;
  assert.equal(last.next_id, null);
  assert.equal(last.prev_id, t.chapters.at(-2).id);
});
