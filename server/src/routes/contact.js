import { Router } from 'express';
import { query } from '../db.js';
import { textError, isEmail } from '../validate.js';

const router = Router();

router.post('/contact', async (req, res) => {
  const b = req.body ?? {};
  const error = textError(b, { name: [1, 100], email: [3, 100], message: [1, 2000] })
    || (!isEmail(b.email) && 'Invalid email');
  if (error) return res.status(400).json({ error });
  const result = await query('INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)', [b.name, b.email, b.message]);
  res.status(201).json({ id: result.insertId });
});

export default router;
