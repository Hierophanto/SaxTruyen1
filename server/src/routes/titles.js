import { Router } from 'express';
import { query } from '../db.js';
import { requireAdmin } from '../auth.js';
import { textError, parseId } from '../validate.js';

const router = Router();
const notFound = (res) => res.status(404).json({ error: 'Not found' });

// CAST: mysql2 returns DECIMAL as a string, DOUBLE as a number (or null when no ratings).
const SELECT_TITLE = `
  SELECT t.*, CAST(ROUND(AVG(c.rating), 1) AS DOUBLE) AS avg_rating
  FROM titles t LEFT JOIN comments c ON c.title_id = t.id`;

const findTitle = async (id) => (await query(`${SELECT_TITLE} WHERE t.id = ? GROUP BY t.id`, [id]))[0];

router.get('/titles', async (req, res) => {
  const { type } = req.query;
  const filter = type === 'comic' || type === 'book';
  res.json(await query(
    `${SELECT_TITLE} ${filter ? 'WHERE t.type = ?' : ''} GROUP BY t.id ORDER BY t.created_at DESC, t.id DESC`,
    filter ? [type] : [],
  ));
});

// Registered before /titles/:id so "featured" isn't read as an id.
router.get('/titles/featured', async (req, res) => {
  const title = await findTitle(parseId(process.env.FEATURED_TITLE_ID));
  title ? res.json(title) : notFound(res);
});

router.get('/titles/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  await query('UPDATE titles SET views = views + 1 WHERE id = ?', [id]);
  const title = await findTitle(id);
  if (!title) return notFound(res);
  // ENUM order puts 'vi' before 'en'.
  title.chapters = await query('SELECT id, number, name, language FROM chapters WHERE title_id = ? ORDER BY language, number', [id]);
  res.json(title);
});

router.get('/chapters/:id', async (req, res) => {
  const [chapter] = await query(
    `SELECT ch.*, t.type, t.name AS title_name,
       (SELECT id FROM chapters WHERE title_id = ch.title_id AND language = ch.language AND number < ch.number ORDER BY number DESC LIMIT 1) AS prev_id,
       (SELECT id FROM chapters WHERE title_id = ch.title_id AND language = ch.language AND number > ch.number ORDER BY number LIMIT 1) AS next_id
     FROM chapters ch JOIN titles t ON t.id = ch.title_id WHERE ch.id = ?`,
    [parseId(req.params.id)],
  );
  chapter ? res.json(chapter) : notFound(res);
});

// ---- Admin writes ----

function titleError(b) {
  if (b.type !== 'comic' && b.type !== 'book') return 'type must be comic or book';
  return textError(b, { name: [1, 200], author: [0, 255], description: [0, 5000], cover_url: [0, 255] });
}

function chapterError(b) {
  if (!Number.isInteger(b.number) || b.number < 1) return 'number must be a positive integer';
  return textError(b, { name: [1, 200], content: [1, 1_000_000] });
}

router.post('/titles', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = titleError(b);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO titles (type, name, author, description, cover_url) VALUES (?, ?, ?, ?, ?)',
    [b.type, b.name, b.author, b.description, b.cover_url],
  );
  res.status(201).json({ id: result.insertId });
});

router.put('/titles/:id', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = titleError(b);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'UPDATE titles SET type = ?, name = ?, author = ?, description = ?, cover_url = ? WHERE id = ?',
    [b.type, b.name, b.author, b.description, b.cover_url, parseId(req.params.id)],
  );
  result.affectedRows ? res.json({ ok: true }) : notFound(res);
});

router.delete('/titles/:id', requireAdmin, async (req, res) => {
  const result = await query('DELETE FROM titles WHERE id = ?', [parseId(req.params.id)]);
  result.affectedRows ? res.status(204).end() : notFound(res);
});

// Unknown title -> foreign key error -> 404 (handled in app.js).
router.post('/titles/:id/chapters', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = chapterError(b);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO chapters (title_id, number, name, content) VALUES (?, ?, ?, ?)',
    [parseId(req.params.id), b.number, b.name, b.content],
  );
  res.status(201).json({ id: result.insertId });
});

router.put('/chapters/:id', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = chapterError(b);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'UPDATE chapters SET number = ?, name = ?, content = ? WHERE id = ?',
    [b.number, b.name, b.content, parseId(req.params.id)],
  );
  result.affectedRows ? res.json({ ok: true }) : notFound(res);
});

router.delete('/chapters/:id', requireAdmin, async (req, res) => {
  const result = await query('DELETE FROM chapters WHERE id = ?', [parseId(req.params.id)]);
  result.affectedRows ? res.status(204).end() : notFound(res);
});

export default router;
