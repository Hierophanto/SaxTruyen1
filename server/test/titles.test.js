import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, login } from './helpers.js';
import { pool, query } from '../src/db.js';

let base, close;
before(async () => ({ base, close } = await startServer()));
after(async () => { await close(); await pool.end(); });

test('list all and by type', async () => {
  const all = (await api(base, 'GET', '/api/titles')).body;
  assert.equal(all.length, 6);
  assert.ok('avg_rating' in all[0]);
  assert.equal(all.find((t) => t.id === 1).avg_rating, 4.5);
  assert.equal(all.find((t) => t.id === 2).avg_rating, null);
  assert.equal(all.find((t) => t.id === 1).rating_count, 2);
  assert.equal(all.find((t) => t.id === 2).rating_count, 0);
  const comics = (await api(base, 'GET', '/api/titles?type=comic')).body;
  assert.equal(comics.length, 3);
  assert.ok(comics.every((t) => t.type === 'comic'));
});

test('featured is title 1', async () => {
  assert.equal((await api(base, 'GET', '/api/titles/featured')).body.id, 1);
});

test('featured falls back to the most viewed title when the configured one is gone', async () => {
  const saved = process.env.FEATURED_TITLE_ID;
  process.env.FEATURED_TITLE_ID = '999999';
  try {
    const [top] = await query('SELECT id FROM titles ORDER BY views DESC, id LIMIT 1');
    const r = await api(base, 'GET', '/api/titles/featured');
    assert.equal(r.status, 200);
    assert.equal(r.body.id, top.id);
  } finally {
    process.env.FEATURED_TITLE_ID = saved;
  }
});

test('detail lists chapters without content and counts a view', async () => {
  const a = (await api(base, 'GET', '/api/titles/1')).body;
  const b = (await api(base, 'GET', '/api/titles/1')).body;
  assert.equal(b.views, a.views + 1);
  assert.ok(a.description);
  assert.equal(a.avg_rating, 4.5);
  assert.ok(a.chapters.length >= 2);
  assert.equal(a.chapters[0].content, undefined);
  assert.deepEqual(a.chapters.filter((c) => c.language === 'vi').map((c) => c.number), [1, 2, 3]);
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

const newTitle = { type: 'book', name: 'Mới', author: 'A', description: 'd', cover_url: '' };

test('only admin can write', async () => {
  assert.equal((await api(base, 'POST', '/api/titles', { body: newTitle })).status, 401);
  const userTok = await login(base, 'user', 'user123');
  assert.equal((await api(base, 'POST', '/api/titles', { token: userTok, body: newTitle })).status, 403);
  assert.equal((await api(base, 'PUT', '/api/titles/1', { token: userTok, body: newTitle })).status, 403);
  assert.equal((await api(base, 'DELETE', '/api/titles/1', { token: userTok })).status, 403);
  assert.equal((await api(base, 'POST', '/api/titles/1/chapters', { token: userTok, body: { number: 9, name: 'x', content: 'x' } })).status, 403);
  assert.equal((await api(base, 'DELETE', '/api/chapters/1', { token: userTok })).status, 403);
});

test('admin validation', async () => {
  const token = await login(base, 'admin', 'admin123');
  for (const bad of [{ type: 'video' }, { name: '' }, { name: 'x'.repeat(201) }, { author: 'x'.repeat(256) }, { description: 'x'.repeat(5001) }]) {
    assert.equal((await api(base, 'POST', '/api/titles', { token, body: { ...newTitle, ...bad } })).status, 400, JSON.stringify(bad));
  }
  for (const bad of [{ number: 0 }, { number: 'a' }, { name: '' }, { content: '' }]) {
    const body = { number: 1, name: 'C', content: 'x', ...bad };
    assert.equal((await api(base, 'POST', '/api/titles/1/chapters', { token, body })).status, 400, JSON.stringify(bad));
  }
  assert.equal((await api(base, 'PUT', '/api/titles/999999', { token, body: newTitle })).status, 404);
  assert.equal((await api(base, 'DELETE', '/api/titles/999999', { token })).status, 404);
  assert.equal((await api(base, 'POST', '/api/titles/999999/chapters', { token, body: { number: 1, name: 'C', content: 'x' } })).status, 404);
  assert.equal((await api(base, 'PUT', '/api/chapters/999999', { token, body: { number: 1, name: 'C', content: 'x' } })).status, 404);
  assert.equal((await api(base, 'DELETE', '/api/chapters/999999', { token })).status, 404);
});

test('admin CRUD title + chapter, delete cascades', async () => {
  const token = await login(base, 'admin', 'admin123');
  const created = await api(base, 'POST', '/api/titles', { token, body: newTitle });
  assert.equal(created.status, 201);
  const { id } = created.body;
  const renamed = { ...newTitle, name: 'Đổi tên' };
  assert.equal((await api(base, 'PUT', `/api/titles/${id}`, { token, body: renamed })).status, 200);
  assert.equal((await api(base, 'GET', `/api/titles/${id}`)).body.name, 'Đổi tên');

  const ch = await api(base, 'POST', `/api/titles/${id}/chapters`, { token, body: { number: 1, name: 'C1', content: 'Nội dung' } });
  assert.equal(ch.status, 201);
  assert.equal((await api(base, 'PUT', `/api/chapters/${ch.body.id}`, { token, body: { number: 1, name: 'C1b', content: 'Mới' } })).status, 200);
  const read = (await api(base, 'GET', `/api/chapters/${ch.body.id}`)).body;
  assert.equal(read.name, 'C1b');
  assert.equal(read.content, 'Mới');

  const userTok = await login(base, 'user', 'user123');
  const c = await api(base, 'POST', `/api/titles/${id}/comments`, { token: userTok, body: { name: 'u', email: 'u@x', content: 'ok', rating: 4 } });
  assert.equal(c.status, 201);

  assert.equal((await api(base, 'DELETE', `/api/titles/${id}`, { token })).status, 204);
  assert.equal((await api(base, 'GET', `/api/titles/${id}`)).status, 404);
  assert.equal((await api(base, 'GET', `/api/chapters/${ch.body.id}`)).status, 404);
  const [orphans] = await query('SELECT COUNT(*) n FROM comments WHERE title_id = ?', [id]);
  assert.equal(orphans.n, 0);
});

test('admin deletes a chapter', async () => {
  const token = await login(base, 'admin', 'admin123');
  const ch = await api(base, 'POST', '/api/titles/1/chapters', { token, body: { number: 99, name: 'Tạm', content: '/images/page-1.svg' } });
  assert.equal((await api(base, 'DELETE', `/api/chapters/${ch.body.id}`, { token })).status, 204);
  assert.equal((await api(base, 'GET', `/api/chapters/${ch.body.id}`)).status, 404);
});

test('duplicate chapter number in a title is 409', async () => {
  const token = await login(base, 'admin', 'admin123');
  const body = { number: 1, name: 'Trùng', content: '/images/page-1.svg' };
  assert.equal((await api(base, 'POST', '/api/titles/1/chapters', { token, body })).status, 409);
  const ch2 = (await api(base, 'GET', '/api/titles/1')).body.chapters[1];
  assert.equal((await api(base, 'PUT', `/api/chapters/${ch2.id}`, { token, body })).status, 409);
});

// ---- Tags, languages, my / read_ids (reading-library plan, Task 2) ----
const chapterId = async (titleId, language, number) =>
  (await query('SELECT id FROM chapters WHERE title_id = ? AND language = ? AND number = ?', [titleId, language, number]))[0].id;
const tagNames = (tags) => tags.map((t) => (typeof t === 'string' ? t : t.name)).sort();

test('tags endpoint and tags on titles', async () => {
  const tags = (await api(base, 'GET', '/api/tags')).body;
  assert.equal(tags.length, 8);
  assert.ok(tags.some((t) => t.name === 'Hành động'));
  assert.ok(tags.every((t) => Number.isInteger(t.id)));
  const list = (await api(base, 'GET', '/api/titles')).body;
  assert.deepEqual(tagNames(list.find((t) => t.id === 1).tags), ['Hành động', 'Phiêu lưu']);
  assert.ok(list.every((t) => Array.isArray(t.tags)));
  const detail = (await api(base, 'GET', '/api/titles/1')).body;
  assert.deepEqual(tagNames(detail.tags), ['Hành động', 'Phiêu lưu']);
});

test('detail: chapters carry language, VI first', async () => {
  const d = (await api(base, 'GET', '/api/titles/1')).body;
  assert.deepEqual(d.chapters.map((c) => [c.language, c.number]), [['vi', 1], ['vi', 2], ['vi', 3], ['en', 1], ['en', 2]]);
});

test('detail: my and read_ids', async () => {
  const guest = (await api(base, 'GET', '/api/titles/1')).body;
  assert.equal(guest.my, null);
  assert.deepEqual(guest.read_ids, []);
  const user = (await api(base, 'GET', '/api/titles/1', { token: await login(base, 'user', 'user123') })).body;
  assert.deepEqual(user.my, { status: 'reading' });
  assert.deepEqual(user.read_ids, [await chapterId(1, 'vi', 1)]);
  const admin = (await api(base, 'GET', '/api/titles/1', { token: await login(base, 'admin', 'admin123') })).body;
  assert.equal(admin.my, null);
  assert.deepEqual(admin.read_ids, []);
});

test('chapter: language, siblings, translations, prev/next stay in language', async () => {
  const [vi1, vi2, vi3, en1, en2] = [
    await chapterId(1, 'vi', 1), await chapterId(1, 'vi', 2), await chapterId(1, 'vi', 3),
    await chapterId(1, 'en', 1), await chapterId(1, 'en', 2),
  ];
  const a = (await api(base, 'GET', `/api/chapters/${vi1}`)).body;
  assert.equal(a.language, 'vi');
  assert.equal(a.prev_id, null);
  assert.equal(a.next_id, vi2);
  assert.deepEqual(a.siblings.map((s) => s.number), [1, 2, 3]);
  assert.ok(a.siblings.every((s) => s.id && s.name));
  assert.deepEqual(a.translations, [{ language: 'en', id: en1 }]);
  const b = (await api(base, 'GET', `/api/chapters/${en2}`)).body;
  assert.equal(b.next_id, null);
  assert.equal(b.prev_id, en1);
  assert.deepEqual(b.siblings.map((s) => s.id), [en1, en2]);
  assert.deepEqual(b.translations, [{ language: 'vi', id: vi2 }]);
  assert.deepEqual((await api(base, 'GET', `/api/chapters/${vi3}`)).body.translations, []);
});

test('admin tag_ids: set, keep on omit, clear on [], unknown 400', async () => {
  const token = await login(base, 'admin', 'admin123');
  const t2 = (await api(base, 'GET', '/api/titles/2')).body;
  const body = { type: t2.type, name: t2.name, author: t2.author, description: t2.description, cover_url: t2.cover_url };
  const tagsOf2 = async () => (await api(base, 'GET', '/api/titles/2')).body.tags.length;
  assert.equal((await api(base, 'PUT', '/api/titles/2', { token, body: { ...body, tag_ids: [1, 2, 3] } })).status, 200);
  assert.equal(await tagsOf2(), 3);
  assert.equal((await api(base, 'PUT', '/api/titles/2', { token, body })).status, 200);
  assert.equal(await tagsOf2(), 3, 'omitted tag_ids keeps tags');
  assert.equal((await api(base, 'PUT', '/api/titles/2', { token, body: { ...body, tag_ids: [1, 999] } })).status, 400);
  assert.equal(await tagsOf2(), 3, 'unknown tag changes nothing');
  assert.equal((await api(base, 'PUT', '/api/titles/2', { token, body: { ...body, tag_ids: ['x'] } })).status, 400);
  assert.equal((await api(base, 'PUT', '/api/titles/2', { token, body: { ...body, tag_ids: [] } })).status, 200);
  assert.equal(await tagsOf2(), 0);
  const created = await api(base, 'POST', '/api/titles', { token, body: { ...body, name: 'Có thẻ', tag_ids: [1, 1] } });
  assert.equal(created.status, 201);
  assert.equal((await api(base, 'GET', `/api/titles/${created.body.id}`)).body.tags.length, 1);
  assert.equal((await api(base, 'POST', '/api/titles', { token, body: { ...body, tag_ids: [999] } })).status, 400);
});

test('chapter language: default vi, en allowed, per-language duplicate 409, bad language 400, PUT keeps language', async () => {
  const token = await login(base, 'admin', 'admin123');
  const body = { number: 9, name: 'x', content: 'a' };
  const vi = await api(base, 'POST', '/api/titles/2/chapters', { token, body });
  assert.equal(vi.status, 201);
  assert.equal((await api(base, 'GET', `/api/chapters/${vi.body.id}`)).body.language, 'vi');
  const en = await api(base, 'POST', '/api/titles/2/chapters', { token, body: { ...body, language: 'en' } });
  assert.equal(en.status, 201);
  assert.equal((await api(base, 'POST', '/api/titles/2/chapters', { token, body: { ...body, language: 'en' } })).status, 409);
  assert.equal((await api(base, 'POST', '/api/titles/2/chapters', { token, body: { ...body, language: 'fr' } })).status, 400);
  assert.equal((await api(base, 'PUT', `/api/chapters/${en.body.id}`, { token, body: { ...body, name: 'y' } })).status, 200);
  assert.equal((await api(base, 'GET', `/api/chapters/${en.body.id}`)).body.language, 'en', 'PUT without language keeps it');
});

test('titles carry updated_at and latest_chapter', async () => {
  const t1 = (await api(base, 'GET', '/api/titles')).body.find((t) => t.id === 1);
  assert.equal(typeof t1.latest_chapter, 'number');
  assert.ok(t1.updated_at);
  const { insertId } = await query("INSERT INTO titles (type, name) VALUES ('book', 'Empty')");
  const empty = (await api(base, 'GET', '/api/titles')).body.find((t) => t.id === insertId);
  assert.equal(empty.latest_chapter, null);
  assert.equal(empty.updated_at, null);
  await query('DELETE FROM titles WHERE id = ?', [insertId]);
});

test('random returns an existing title id', async () => {
  const ids = (await api(base, 'GET', '/api/titles')).body.map((t) => t.id);
  const r = await api(base, 'GET', '/api/titles/random');
  assert.equal(r.status, 200);
  assert.ok(ids.includes(r.body.id));
});

test('random skips the title given in ?not=', async () => {
  for (let i = 0; i < 40; i++) {
    const r = await api(base, 'GET', '/api/titles/random?not=1');
    assert.notEqual(r.body.id, 1);
  }
});

test('detail lists chapter times and similar titles', async () => {
  const t = (await api(base, 'GET', '/api/titles/1')).body;
  assert.ok(t.chapters.every((c) => c.created_at));
  const ids = t.similar.map((s) => s.id);
  assert.ok(ids.includes(3), 'Mèo Con shares Phiêu lưu');
  assert.ok(!ids.includes(1));
  assert.ok(ids.length <= 6);
  assert.deepEqual(Object.keys(t.similar[0]).sort(), ['avg_rating', 'cover_url', 'id', 'name', 'type']);
});
