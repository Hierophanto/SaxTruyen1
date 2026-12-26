import express from 'express';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { requireAdmin } from '../auth.js';

const router = express.Router();
const DIR = path.join(import.meta.dirname, '../../public/images/uploads');
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }; // no SVG: it can carry scripts

// One image per request, the raw file as the body. Returns { url } for a cover or a comic page.
router.post('/uploads', requireAdmin, express.raw({ type: Object.keys(EXT), limit: '10mb' }), async (req, res) => {
  const ext = EXT[req.get('Content-Type')?.split(';')[0].trim().toLowerCase()];
  if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Send one JPEG, PNG, WebP or GIF image' });
  const file = `${randomUUID()}.${ext}`;
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, file), req.body);
  res.status(201).json({ url: `/images/uploads/${file}` });
});

export default router;
