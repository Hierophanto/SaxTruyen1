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

test('seed without samples: accounts and tags only, for the real demo', async () => {
  await seed({ samples: false });
  try {
    const n = async (table) => (await query(`SELECT COUNT(*) n FROM ${table}`))[0].n;
    assert.equal(await n('users'), 2);
    assert.equal(await n('tags'), 8);
    for (const table of ['titles', 'chapters', 'comments', 'ratings', 'library']) assert.equal(await n(table), 0, table);
  } finally {
    await seed(); // later tests expect the samples
  }
});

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

test('seed adds tags, languages, library and reads', async () => {
  const [tg] = await query('SELECT COUNT(*) n FROM tags'); assert.equal(tg.n, 8);
  const t1 = (await query('SELECT g.name FROM title_tags tt JOIN tags g ON g.id = tt.tag_id WHERE tt.title_id = 1 ORDER BY g.name')).map((r) => r.name);
  assert.deepEqual(t1, ['Hành động', 'Phiêu lưu']);
  const [noTag] = await query('SELECT COUNT(*) n FROM titles t WHERE NOT EXISTS (SELECT 1 FROM title_tags tt WHERE tt.title_id = t.id)');
  assert.equal(noTag.n, 0);
  const en = await query("SELECT title_id, number FROM chapters WHERE language = 'en' ORDER BY title_id, number");
  assert.deepEqual(en.map((c) => [c.title_id, c.number]), [[1, 1], [1, 2], [4, 1], [4, 2]]);
  const [ch1] = await query("SELECT content FROM chapters WHERE title_id = 1 AND language = 'vi' AND number = 1");
  assert.match(ch1.content.split('\n')[0], /^\/images\/page-1\.png \| \/images\/saver\/page-1\.jpg$/);
  const [lib] = await query('SELECT status FROM library WHERE user_id = 2 AND title_id = 1');
  assert.equal(lib.status, 'reading');
  const [rd] = await query('SELECT COUNT(*) n FROM chapter_reads WHERE user_id = 2');
  assert.equal(rd.n, 1);
});

test('saver images served', async () => {
  const saver = await fetch(base + '/images/saver/page-1.jpg');
  assert.equal(saver.status, 200);
  assert.equal(saver.headers.get('content-type'), 'image/jpeg');
  const hq = await fetch(base + '/images/page-1.png');
  assert.ok((await saver.arrayBuffer()).byteLength < (await hq.arrayBuffer()).byteLength);
});
