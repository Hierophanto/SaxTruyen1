import { Router } from 'express';
import { pool, query } from '../db.js';
import { saveRating, isStars } from './titles.js';
import { requireUser } from '../auth.js';
import { textError, isEmail, parseId } from '../validate.js';

const router = Router();
const notFound = (res) => res.status(404).json({ error: 'Not found' });

// Name, email and content: the same rules for series and chapter comments.
const commentError = (b) =>
  textError(b, { name: [1, 100], email: [3, 100], content: [1, 2000] }) || (!isEmail(b.email) && 'Invalid email');

// Public list: email is deliberately not exposed.
router.get('/titles/:id/comments', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  res.json(await query(
    // Series comments only; each shows the writer's current rating of the series.
    `SELECT c.id, c.name, c.content, r.stars AS rating, c.created_at
     FROM comments c LEFT JOIN ratings r ON r.user_id = c.user_id AND r.title_id = c.title_id
     WHERE c.title_id = ? AND c.chapter_id IS NULL ORDER BY c.created_at DESC, c.id DESC`,
    [id],
  ));
});

// Unknown title -> foreign key error -> 404 (handled in app.js).
router.post('/titles/:id/comments', requireUser, async (req, res) => {
  const b = req.body ?? {};
  const error = commentError(b) || (!isStars(b.rating) && 'rating must be 0.5-5 in steps of 0.5');
  if (error) return res.status(400).json({ error });
  const titleId = parseId(req.params.id);
  // The comment's stars are the user's one rating of the series: both saved, or neither.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO comments (title_id, user_id, name, email, content) VALUES (?, ?, ?, ?, ?)',
      [titleId, req.user.id, b.name, b.email, b.content],
    );
    await saveRating(conn, req.user.id, titleId, b.rating);
    await conn.commit();
    res.status(201).json({ id: result.insertId });
  } catch (e) {
    await conn.rollback();
    throw e; // unknown title -> foreign key error -> 404 (app.js)
  } finally {
    conn.release();
  }
});

// Chapter comments: no stars.
router.get('/chapters/:id/comments', async (req, res) => {
  const id = parseId(req.params.id);
  const [chapter] = id ? await query('SELECT id FROM chapters WHERE id = ?', [id]) : [];
  if (!chapter) return notFound(res);
  res.json(await query(
    'SELECT id, name, content, created_at FROM comments WHERE chapter_id = ? ORDER BY created_at DESC, id DESC',
    [id],
  ));
});

router.post('/chapters/:id/comments', requireUser, async (req, res) => {
  const b = req.body ?? {};
  const error = commentError(b);
  if (error) return res.status(400).json({ error });
  const id = parseId(req.params.id);
  const [chapter] = id ? await query('SELECT title_id FROM chapters WHERE id = ?', [id]) : [];
  if (!chapter) return notFound(res);
  const result = await query(
    'INSERT INTO comments (title_id, chapter_id, user_id, name, email, content) VALUES (?, ?, ?, ?, ?, ?)',
    [chapter.title_id, id, req.user.id, b.name, b.email, b.content],
  );
  res.status(201).json({ id: result.insertId });
});

export default router;
