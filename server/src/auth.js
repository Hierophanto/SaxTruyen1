import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { query } from './db.js';

// Stored format: "salt:hash" (hex). Built-in scrypt, no bcrypt dependency.
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !/^[0-9a-f]{128}$/.test(hash ?? '')) return false;
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

export function parseCookies(header) {
  const cookies = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) cookies[part.slice(0, i).trim()] = safeDecode(part.slice(i + 1).trim());
  }
  return cookies;
}

function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  await query('INSERT INTO sessions (token, user_id) VALUES (?, ?)', [token, userId]);
  return token;
}

// Token from "Authorization: Bearer" (mobile) or the "sid" cookie (web).
export async function loadUser(req, res, next) {
  const bearer = req.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
  req.token = bearer ?? parseCookies(req.get('cookie')).sid ?? null;
  req.user = null;
  if (req.token) {
    const [row] = await query(
      'SELECT u.id, u.username, u.email, u.role, u.avatar_url FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?',
      [req.token],
    );
    req.user = row ?? null;
  }
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Login required' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Login required' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}
