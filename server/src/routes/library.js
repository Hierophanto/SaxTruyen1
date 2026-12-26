import { Router } from 'express';
import { query } from '../db.js';
import { requireUser } from '../auth.js';
import { parseId } from '../validate.js';

const router = Router();
const STATUSES = ['reading', 'plan', 'completed', 'dropped'];
const notFound = (res) => res.status(404).json({ error: 'Not found' });

// The user's library, each title with the chapter they read most recently (null if none).
router.get('/library', requireUser, async (req, res) => {
  res.json(await query(
    `SELECT l.title_id, t.name, t.type, t.cover_url, l.status, l.updated_at,
       c.id AS last_chapter_id, c.number AS last_chapter_number, c.language AS last_chapter_language,
       -- chapters after the last one read, in its language (MangaDex-style "new chapters"); 0 / NULL if nothing read
       (SELECT COUNT(*) FROM chapters n WHERE n.title_id = l.title_id AND n.language = c.language AND n.number > c.number) AS new_chapters,
       (SELECT n.id FROM chapters n WHERE n.title_id = l.title_id AND n.language = c.language AND n.number > c.number
        ORDER BY n.number LIMIT 1) AS next_chapter_id
     FROM library l
     JOIN titles t ON t.id = l.title_id
     LEFT JOIN chapters c ON c.id = (
       SELECT r.chapter_id FROM chapter_reads r JOIN chapters rc ON rc.id = r.chapter_id
       WHERE r.user_id = l.user_id AND rc.title_id = l.title_id
       ORDER BY r.read_at DESC, r.chapter_id DESC LIMIT 1)
     WHERE l.user_id = ?
     ORDER BY l.updated_at DESC, l.title_id DESC`,
    [req.user.id],
  ));
});

// { status: 'reading' | 'plan' | 'completed' | 'dropped' } adds or changes; { status: null } removes.
// Unknown title -> foreign key error -> 404 (handled in app.js).
router.put('/library/:titleId', requireUser, async (req, res) => {
  const titleId = parseId(req.params.titleId);
  if (!titleId) return notFound(res);
  const { status } = req.body ?? {};
  if (status === null) {
    await query('DELETE FROM library WHERE user_id = ? AND title_id = ?', [req.user.id, titleId]);
    return res.json({ status: null });
  }
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  await query(
    'INSERT INTO library (user_id, title_id, status) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE status = ?',
    [req.user.id, titleId, status, status],
  );
  res.json({ status });
});

// Profile numbers: what the user read, saved, rated and wrote.
router.get('/stats', requireUser, async (req, res) => {
  const [row] = await query(
    `SELECT
       (SELECT COUNT(*) FROM chapter_reads WHERE user_id = u.id) AS chapters_read,
       (SELECT COUNT(*) FROM chapter_reads r JOIN chapters c ON c.id = r.chapter_id JOIN titles t ON t.id = c.title_id
        WHERE r.user_id = u.id AND t.type = 'comic') AS comic_chapters,
       (SELECT COUNT(DISTINCT c.title_id) FROM chapter_reads r JOIN chapters c ON c.id = r.chapter_id WHERE r.user_id = u.id) AS titles_read,
       (SELECT COUNT(*) FROM library WHERE user_id = u.id AND status = 'reading') AS reading,
       (SELECT COUNT(*) FROM library WHERE user_id = u.id AND status = 'plan') AS plan,
       (SELECT COUNT(*) FROM library WHERE user_id = u.id AND status = 'completed') AS completed,
       (SELECT COUNT(*) FROM library WHERE user_id = u.id AND status = 'dropped') AS dropped,
       (SELECT COUNT(*) FROM ratings WHERE user_id = u.id) AS ratings,
       (SELECT ROUND(AVG(stars), 1) FROM ratings WHERE user_id = u.id) AS avg_stars,
       (SELECT COUNT(*) FROM comments WHERE user_id = u.id) AS comments,
       u.created_at AS joined
     FROM users u WHERE u.id = ?`,
    [req.user.id],
  );
  res.json({ ...row, book_chapters: row.chapters_read - row.comic_chapters });
});

// The user's last 100 chapter reads, newest first.
router.get('/history', requireUser, async (req, res) => {
  res.json(await query(
    `SELECT r.chapter_id, r.read_at, c.number, c.name AS chapter_name, c.language,
       t.id AS title_id, t.name, t.type, t.cover_url
     FROM chapter_reads r
     JOIN chapters c ON c.id = r.chapter_id
     JOIN titles t ON t.id = c.title_id
     WHERE r.user_id = ?
     ORDER BY r.read_at DESC, r.chapter_id DESC LIMIT 100`,
    [req.user.id],
  ));
});

// Marks a chapter as read (dimmed in the chapter list). Unknown chapter -> foreign key error -> 404.
router.post('/chapters/:id/read', requireUser, async (req, res) => {
  const chapterId = parseId(req.params.id);
  if (!chapterId) return notFound(res);
  await query(
    'INSERT INTO chapter_reads (user_id, chapter_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE read_at = CURRENT_TIMESTAMP',
    [req.user.id, chapterId],
  );
  res.status(204).end();
});

export default router;
