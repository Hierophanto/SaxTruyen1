import { Router } from 'express';
import { query } from '../db.js';
import { parseId } from '../validate.js';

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

export default router;
