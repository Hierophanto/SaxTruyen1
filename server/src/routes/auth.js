import { Router } from 'express';
import { query } from '../db.js';
import { hashPassword, verifyPassword, createSession, requireUser } from '../auth.js';
import { textError, isEmail } from '../validate.js';

const router = Router();
const COOKIE = 'HttpOnly; SameSite=Lax; Path=/';

// Duplicate username -> ER_DUP_ENTRY -> 409 (handled in app.js).
router.post('/register', async (req, res) => {
  const b = req.body ?? {};
  const error = textError(b, { username: [3, 50], email: [3, 100] })
    || (!isEmail(b.email) && 'Invalid email')
    || ((typeof b.password !== 'string' || b.password.length < 6) && 'password must be at least 6 characters');
  if (error) return res.status(400).json({ error });
  const result = await query('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [
    b.username, b.email, hashPassword(b.password),
  ]);
  res.status(201).json({ user: { id: result.insertId, username: b.username, email: b.email, role: 'user', avatar_url: '' } });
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
  res.json({ token, user: { id: row.id, username: row.username, email: row.email, role: row.role, avatar_url: row.avatar_url } });
});

router.post('/logout', requireUser, async (req, res) => {
  await query('DELETE FROM sessions WHERE token = ?', [req.token]);
  res.set('Set-Cookie', `sid=; Max-Age=0; ${COOKIE}`);
  res.status(204).end();
});

// { current, password }. Ends the user's other sessions (e.g. a phone left logged in), keeps this one.
router.put('/password', requireUser, async (req, res) => {
  const { current, password } = req.body ?? {};
  if (typeof password !== 'string' || password.length < 6) return res.status(400).json({ error: 'password must be at least 6 characters' });
  const [row] = await query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (typeof current !== 'string' || !verifyPassword(current, row.password_hash)) {
    return res.status(400).json({ error: 'Wrong current password' });
  }
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(password), req.user.id]);
  await query('DELETE FROM sessions WHERE user_id = ? AND token <> ?', [req.user.id, req.token]);
  res.status(204).end();
});

router.get('/me', (req, res) => res.json({ user: req.user }));

export default router;
