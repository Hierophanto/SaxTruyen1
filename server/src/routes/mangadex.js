import { Router } from 'express';
import { query } from '../db.js';
import { knownPages, pageList, fetchPage } from '../mangadex.js';

const router = Router();
const UUID = /^[0-9a-f-]{36}$/;
const LIST = { data: 'data', 'data-saver': 'dataSaver' };

// Page images of imported MangaDex chapters. Not an open proxy: only files listed for a chapter stored in our DB.
router.get('/:uuid/:quality/:file', async (req, res) => {
  const { uuid, quality, file } = req.params;
  const notFound = () => res.status(404).json({ error: 'Not found' });
  if (!UUID.test(uuid) || !LIST[quality]) return notFound();
  let pages = knownPages(uuid);
  if (!pages) {
    // ponytail: unindexed lookup on chapter content; fine for a few thousand chapters.
    const [known] = await query('SELECT 1 FROM chapters WHERE content = ? LIMIT 1', [`mangadex:${uuid}`]);
    if (!known) return notFound();
    try { pages = await pageList(uuid); } catch { return res.status(502).json({ error: 'Không tải được trang từ MangaDex' }); }
  }
  if (!pages[LIST[quality]].includes(file)) return notFound();
  try {
    const page = await fetchPage(uuid, quality, file);
    res.set('Cache-Control', 'public, max-age=86400').type(page.type).send(page.bytes);
  } catch {
    res.status(502).json({ error: 'Không tải được trang từ MangaDex' });
  }
});

export default router;
