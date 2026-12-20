import { Router } from 'express';
import { query } from '../db.js';
import { requireUser } from '../auth.js';
import { textError, isEmail, parseId } from '../validate.js';

const router = Router();

// Public list: email is deliberately not exposed.
router.get('/titles/:id/comments', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Not found' });
  res.json(await query(
    'SELECT id, name, content, rating, created_at FROM comments WHERE title_id = ? ORDER BY created_at DESC, id DESC',
    [id],
  ));
});

// Unknown title -> foreign key error -> 404 (handled in app.js).
router.post('/titles/:id/comments', requireUser, async (req, res) => {
  const b = req.body ?? {};
  const error = textError(b, { name: [1, 100], email: [3, 100], content: [1, 2000] })
    || (!isEmail(b.email) && 'Invalid email')
    || ((!Number.isInteger(b.rating) || b.rating < 1 || b.rating > 5) && 'rating must be 1-5');
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO comments (title_id, user_id, name, email, content, rating) VALUES (?, ?, ?, ?, ?, ?)',
    [parseId(req.params.id), req.user.id, b.name, b.email, b.content, b.rating],
  );
  res.status(201).json({ id: result.insertId });
});

export default router;
