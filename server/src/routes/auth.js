import { Router } from 'express';
import { query } from '../db.js';
import { hashPassword, verifyPassword, createSession, requireUser } from '../auth.js';
import { checkText, isEmail } from '../validate.js';

const router = Router();
const COOKIE = 'HttpOnly; SameSite=Lax; Path=/';

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body ?? {};
  const name = checkText(username, 50);
  if (!name || name.length < 3) return res.status(400).json({ error: 'Username must be 3-50 characters' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Invalid email' });
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  try {
    const result = await query('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [
      name, email.trim(), hashPassword(password),
    ]);
    res.status(201).json({ user: { id: result.insertId, username: name, email: email.trim(), role: 'user' } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Username taken' });
    throw err;
  }
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body ?? {};
  const [row] = typeof username === 'string'
    ? await query('SELECT * FROM users WHERE username = ?', [username.trim()])
    : [];
  if (!row || typeof password !== 'string' || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Wrong username or password' });
  }
  const token = await createSession(row.id);
  res.set('Set-Cookie', `sid=${token}; ${COOKIE}`);
  res.json({ token, user: { id: row.id, username: row.username, email: row.email, role: row.role } });
});

router.post('/logout', requireUser, async (req, res) => {
  await query('DELETE FROM sessions WHERE token = ?', [req.token]);
  res.set('Set-Cookie', `sid=; Max-Age=0; ${COOKIE}`);
  res.status(204).end();
});

router.get('/me', (req, res) => res.json({ user: req.user }));

export default router;
