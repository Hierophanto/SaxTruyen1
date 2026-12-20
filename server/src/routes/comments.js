import { Router } from 'express';
import { query } from '../db.js';
import { requireUser } from '../auth.js';
import { checkText, isEmail, parseId } from '../validate.js';

const router = Router();

async function titleExists(id) {
  return id && (await query('SELECT id FROM titles WHERE id = ?', [id])).length > 0;
}

// Public list: email is deliberately not exposed.
router.get('/titles/:id/comments', async (req, res) => {
  const id = parseId(req.params.id);
  if (!(await titleExists(id))) return res.status(404).json({ error: 'Not found' });
  res.json(await query(
    'SELECT id, name, content, rating, created_at FROM comments WHERE title_id = ? ORDER BY created_at DESC, id DESC',
    [id],
  ));
});

router.post('/titles/:id/comments', requireUser, async (req, res) => {
  const id = parseId(req.params.id);
  if (!(await titleExists(id))) return res.status(404).json({ error: 'Not found' });
  const { name, email, content, rating } = req.body ?? {};
  const cleanName = checkText(name, 100);
  const cleanContent = checkText(content, 2000);
  if (!cleanName) return res.status(400).json({ error: 'Name is required (max 100 characters)' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Invalid email' });
  if (!cleanContent) return res.status(400).json({ error: 'Comment is required (max 2000 characters)' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be 1-5' });
  }
  const result = await query(
    'INSERT INTO comments (title_id, user_id, name, email, content, rating) VALUES (?, ?, ?, ?, ?, ?)',
    [id, req.user.id, cleanName, email.trim(), cleanContent, rating],
  );
  res.status(201).json({ id: result.insertId });
});

export default router;
