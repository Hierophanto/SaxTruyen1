import { Router } from 'express';
import { query } from '../db.js';
import { requireAdmin } from '../auth.js';
import { parseId } from '../validate.js';

const router = Router();

// Public: the website calls this once per page load (site-wide view counter).
router.post('/visit', async (req, res) => {
  await query('UPDATE site_stats SET views = views + 1 WHERE id = 1');
  res.status(204).end();
});

router.get('/admin/stats', requireAdmin, async (req, res) => {
  const [stats] = await query(`SELECT (SELECT views FROM site_stats WHERE id = 1) AS views,
    (SELECT COUNT(*) FROM titles) AS titles,
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM comments) AS comments`);
  stats.top = await query('SELECT id, name, views FROM titles ORDER BY views DESC, id LIMIT 5');
  res.json(stats);
});

router.get('/admin/comments', requireAdmin, async (req, res) => {
  res.json(await query(
    `SELECT c.id, c.title_id, t.name AS title_name, c.chapter_id, ch.number AS chapter_number, ch.language AS chapter_language,
       c.name, c.email, c.content, c.created_at
     FROM comments c JOIN titles t ON t.id = c.title_id LEFT JOIN chapters ch ON ch.id = c.chapter_id
     ORDER BY c.created_at DESC, c.id DESC`,
  ));
});

router.delete('/comments/:id', requireAdmin, async (req, res) => {
  const result = await query('DELETE FROM comments WHERE id = ?', [parseId(req.params.id)]);
  result.affectedRows ? res.status(204).end() : res.status(404).json({ error: 'Not found' });
});

router.get('/admin/contacts', requireAdmin, async (req, res) => {
  res.json(await query('SELECT id, name, email, message, created_at FROM contacts ORDER BY created_at DESC, id DESC'));
});

export default router;
