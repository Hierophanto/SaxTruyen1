import { Router } from 'express';
import { query } from '../db.js';
import { requireAdmin } from '../auth.js';
import { checkText, parseId } from '../validate.js';

const router = Router();

const SELECT_TITLE = `
  SELECT t.id, t.type, t.name, t.author, t.description, t.cover_url, t.views, t.created_at,
         ROUND(AVG(c.rating), 1) AS avg_rating
  FROM titles t LEFT JOIN comments c ON c.title_id = t.id`;

// mysql2 returns DECIMAL as a string; the API returns a number or null.
const withRating = (t) => ({ ...t, avg_rating: t.avg_rating === null ? null : Number(t.avg_rating) });

async function findTitle(id) {
  const [row] = await query(`${SELECT_TITLE} WHERE t.id = ? GROUP BY t.id`, [id]);
  return row ? withRating(row) : null;
}

router.get('/titles', async (req, res) => {
  const { type } = req.query;
  const filter = type === 'comic' || type === 'book';
  const rows = await query(
    `${SELECT_TITLE} ${filter ? 'WHERE t.type = ?' : ''} GROUP BY t.id ORDER BY t.created_at DESC, t.id DESC`,
    filter ? [type] : [],
  );
  res.json(rows.map(({ description, ...t }) => withRating(t)));
});

// Registered before /titles/:id so "featured" isn't read as an id.
router.get('/titles/featured', async (req, res) => {
  const title = await findTitle(parseId(process.env.FEATURED_TITLE_ID));
  if (!title) return res.status(404).json({ error: 'Not found' });
  res.json(title);
});

router.get('/titles/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Not found' });
  await query('UPDATE titles SET views = views + 1 WHERE id = ?', [id]);
  const title = await findTitle(id);
  if (!title) return res.status(404).json({ error: 'Not found' });
  title.chapters = await query('SELECT id, number, name FROM chapters WHERE title_id = ? ORDER BY number, id', [id]);
  res.json(title);
});

router.get('/chapters/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const [chapter] = id
    ? await query(
      `SELECT ch.id, ch.title_id, ch.number, ch.name, ch.content, t.type, t.name AS title_name
       FROM chapters ch JOIN titles t ON t.id = ch.title_id WHERE ch.id = ?`, [id])
    : [];
  if (!chapter) return res.status(404).json({ error: 'Not found' });
  const [prev] = await query(
    'SELECT id FROM chapters WHERE title_id = ? AND number < ? ORDER BY number DESC LIMIT 1',
    [chapter.title_id, chapter.number],
  );
  const [next] = await query(
    'SELECT id FROM chapters WHERE title_id = ? AND number > ? ORDER BY number LIMIT 1',
    [chapter.title_id, chapter.number],
  );
  res.json({ ...chapter, prev_id: prev?.id ?? null, next_id: next?.id ?? null });
});

// ---- Admin writes ----

// Optional text: missing -> '', otherwise trimmed and at most max chars (else null = invalid).
function optionalText(value, max) {
  if (value === undefined || value === null) return '';
  return typeof value === 'string' && value.trim().length <= max ? value.trim() : null;
}

function readTitleBody(body = {}) {
  const value = {
    type: body.type === 'comic' || body.type === 'book' ? body.type : null,
    name: checkText(body.name, 200),
    author: optionalText(body.author, 255),
    description: optionalText(body.description, 5000),
    cover_url: optionalText(body.cover_url, 255),
  };
  if (!value.type) return { error: 'Type must be comic or book' };
  if (!value.name) return { error: 'Name is required (max 200 characters)' };
  if (value.author === null || value.description === null || value.cover_url === null) {
    return { error: 'Author/cover max 255, description max 5000 characters' };
  }
  return { value };
}

function readChapterBody(body = {}) {
  const value = {
    number: Number.isInteger(body.number) && body.number >= 1 ? body.number : null,
    name: checkText(body.name, 200),
    content: checkText(body.content, 1_000_000),
  };
  if (!value.number) return { error: 'Chapter number must be a positive integer' };
  if (!value.name) return { error: 'Chapter name is required (max 200 characters)' };
  if (!value.content) return { error: 'Chapter content is required' };
  return { value };
}

const notFound = (res) => res.status(404).json({ error: 'Not found' });

router.post('/titles', requireAdmin, async (req, res) => {
  const { value: t, error } = readTitleBody(req.body);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO titles (type, name, author, description, cover_url) VALUES (?, ?, ?, ?, ?)',
    [t.type, t.name, t.author, t.description, t.cover_url],
  );
  res.status(201).json({ id: result.insertId });
});

router.put('/titles/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { value: t, error } = readTitleBody(req.body);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'UPDATE titles SET type = ?, name = ?, author = ?, description = ?, cover_url = ? WHERE id = ?',
    [t.type, t.name, t.author, t.description, t.cover_url, id],
  );
  if (!result.affectedRows) return notFound(res);
  res.json({ ok: true });
});

router.delete('/titles/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  const result = id ? await query('DELETE FROM titles WHERE id = ?', [id]) : null;
  if (!result?.affectedRows) return notFound(res);
  res.status(204).end();
});

router.post('/titles/:id/chapters', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !(await query('SELECT id FROM titles WHERE id = ?', [id])).length) return notFound(res);
  const { value: c, error } = readChapterBody(req.body);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO chapters (title_id, number, name, content) VALUES (?, ?, ?, ?)',
    [id, c.number, c.name, c.content],
  );
  res.status(201).json({ id: result.insertId });
});

router.put('/chapters/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { value: c, error } = readChapterBody(req.body);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'UPDATE chapters SET number = ?, name = ?, content = ? WHERE id = ?',
    [c.number, c.name, c.content, id],
  );
  if (!result.affectedRows) return notFound(res);
  res.json({ ok: true });
});

router.delete('/chapters/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id);
  const result = id ? await query('DELETE FROM chapters WHERE id = ?', [id]) : null;
  if (!result?.affectedRows) return notFound(res);
  res.status(204).end();
});

export default router;
