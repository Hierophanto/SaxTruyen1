import { Router } from 'express';
import { query } from '../db.js';
import { checkText, isEmail } from '../validate.js';

const router = Router();

router.post('/contact', async (req, res) => {
  const { name, email, message } = req.body ?? {};
  const cleanName = checkText(name, 100);
  const cleanMessage = checkText(message, 2000);
  if (!cleanName) return res.status(400).json({ error: 'Name is required (max 100 characters)' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Invalid email' });
  if (!cleanMessage) return res.status(400).json({ error: 'Message is required (max 2000 characters)' });
  const result = await query('INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)', [
    cleanName, email.trim(), cleanMessage,
  ]);
  res.status(201).json({ id: result.insertId });
});

export default router;
