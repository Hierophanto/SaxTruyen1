import express from 'express';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { requireAdmin, requireUser } from '../auth.js';
import { query } from '../db.js';

const router = express.Router();
const PUBLIC = path.join(import.meta.dirname, '../../public');
const DIR = path.join(PUBLIC, 'images/uploads');
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }; // no SVG: it can carry scripts

const raw = express.raw({ type: Object.keys(EXT), limit: '10mb' });

// Saves the raw image body and returns its URL, or sends 400 and returns null.
async function save(req, res) {
  const ext = EXT[req.get('Content-Type')?.split(';')[0].trim().toLowerCase()];
  if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) {
    res.status(400).json({ error: 'Send one JPEG, PNG, WebP or GIF image' });
    return null;
  }
  const file = `${randomUUID()}.${ext}`;
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, file), req.body);
  return `/images/uploads/${file}`;
}

async function setAvatar(user, url) {
  const [{ avatar_url: old }] = await query('SELECT avatar_url FROM users WHERE id = ?', [user.id]);
  await query('UPDATE users SET avatar_url = ? WHERE id = ?', [url, user.id]);
  if (old.startsWith('/images/uploads/')) await unlink(path.join(PUBLIC, old)).catch(() => {}); // old picture: no longer used
}

// One image per request, the raw file as the body. Returns { url } for a cover or a comic page.
router.post('/uploads', requireAdmin, raw, async (req, res) => {
  const url = await save(req, res);
  if (url) res.status(201).json({ url });
});

// The user's own profile picture, same raw-image body.
router.put('/auth/avatar', requireUser, raw, async (req, res) => {
  const url = await save(req, res);
  if (!url) return;
  await setAvatar(req.user, url);
  res.json({ avatar_url: url });
});

router.delete('/auth/avatar', requireUser, async (req, res) => {
  await setAvatar(req.user, '');
  res.status(204).end();
});

export default router;
