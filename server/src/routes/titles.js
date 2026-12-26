import { Router } from 'express';
import { pool, query } from '../db.js';
import { requireAdmin, requireUser } from '../auth.js';
import { textError, parseId } from '../validate.js';
import { pageList, pageLines } from '../mangadex.js';

const router = Router();
const notFound = (res) => res.status(404).json({ error: 'Not found' });

// CAST: mysql2 returns DECIMAL as a string, DOUBLE as a number (or null when no ratings).
// tag_list: tag names joined with '|' (split into an array by withTags).
// avg_rating / rating_count: every user's one rating (ratings table).
// updated_at / latest_chapter: the newest chapter (null when the title has none).
const SELECT_TITLE = `
  SELECT t.*, CAST(ROUND(AVG(r.stars), 1) AS DOUBLE) AS avg_rating, COUNT(r.user_id) AS rating_count,
    (SELECT GROUP_CONCAT(g.name ORDER BY g.name SEPARATOR '|') FROM title_tags tt JOIN tags g ON g.id = tt.tag_id
     WHERE tt.title_id = t.id) AS tag_list,
    (SELECT MAX(ch.created_at) FROM chapters ch WHERE ch.title_id = t.id) AS updated_at,
    (SELECT ch.number FROM chapters ch WHERE ch.title_id = t.id ORDER BY ch.created_at DESC, ch.id DESC LIMIT 1) AS latest_chapter
  FROM titles t LEFT JOIN ratings r ON r.title_id = t.id`;

const withTags = ({ tag_list, ...t }) => ({ ...t, tags: tag_list ? tag_list.split('|') : [] });

const findTitle = async (id) => {
  const [row] = await query(`${SELECT_TITLE} WHERE t.id = ? GROUP BY t.id`, [id]);
  return row && withTags(row);
};

router.get('/tags', async (req, res) => {
  res.json(await query('SELECT id, name FROM tags ORDER BY name'));
});

router.get('/titles', async (req, res) => {
  const { type } = req.query;
  const filter = type === 'comic' || type === 'book';
  const rows = await query(
    `${SELECT_TITLE} ${filter ? 'WHERE t.type = ?' : ''} GROUP BY t.id ORDER BY t.created_at DESC, t.id DESC`,
    filter ? [type] : [],
  );
  res.json(rows.map(withTags));
});

// Registered before /titles/:id so "featured" isn't read as an id.
router.get('/titles/featured', async (req, res) => {
  // The configured title, or the most viewed one if that title was deleted (the home popup ad needs one).
  const title = await findTitle(parseId(process.env.FEATURED_TITLE_ID))
    ?? await findTitle((await query('SELECT id FROM titles ORDER BY views DESC, id LIMIT 1'))[0]?.id);
  title ? res.json(title) : notFound(res);
});

// db: the pool, or a connection inside a transaction. A second rating by the same user replaces the first.
export const saveRating = (db, userId, titleId, stars) =>
  db.query('INSERT INTO ratings (user_id, title_id, stars) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE stars = VALUES(stars)', [userId, titleId, stars]);

const myRating = async (userId, titleId) =>
  (await query('SELECT stars FROM ratings WHERE user_id = ? AND title_id = ?', [userId, titleId]))[0]?.stars ?? null;

export const isStars = (n) => typeof n === 'number' && Number.isInteger(n * 2) && n >= 0.5 && n <= 5; // 0.5, 1, ... 5

router.put('/titles/:id/rating', requireUser, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { stars } = req.body ?? {};
  if (!isStars(stars)) return res.status(400).json({ error: 'stars must be 0.5-5 in steps of 0.5' });
  await saveRating(pool, req.user.id, id, stars); // unknown title -> foreign key error -> 404 (app.js)
  const [sum] = await query('SELECT CAST(ROUND(AVG(stars), 1) AS DOUBLE) AS avg_rating, COUNT(*) AS rating_count FROM ratings WHERE title_id = ?', [id]);
  res.json({ ...sum, my_rating: stars });
});

router.get('/titles/random', async (req, res) => {
  // ?not=<id>: skip the title already open, so the button always goes somewhere.
  const [row] = await query('SELECT id FROM titles WHERE id <> ? ORDER BY RAND() LIMIT 1', [parseId(req.query.not) ?? 0]);
  row ? res.json({ id: row.id }) : notFound(res);
});

router.get('/titles/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  await query('UPDATE titles SET views = views + 1 WHERE id = ?', [id]);
  const title = await findTitle(id);
  if (!title) return notFound(res);
  // ENUM order puts 'vi' before 'en'.
  title.chapters = await query('SELECT id, number, name, language, created_at FROM chapters WHERE title_id = ? ORDER BY language, number', [id]);
  // Up to 6 titles sharing the most tags with this one.
  title.similar = await query(
    `SELECT t.id, t.name, t.type, t.cover_url,
       (SELECT CAST(ROUND(AVG(stars), 1) AS DOUBLE) FROM ratings WHERE title_id = t.id) AS avg_rating
     FROM title_tags mine
     JOIN title_tags other ON other.tag_id = mine.tag_id AND other.title_id <> mine.title_id
     JOIN titles t ON t.id = other.title_id
     WHERE mine.title_id = ?
     GROUP BY t.id ORDER BY COUNT(*) DESC, t.views DESC, t.id LIMIT 6`,
    [id],
  );
  title.tags = await query(
    'SELECT g.id, g.name FROM title_tags tt JOIN tags g ON g.id = tt.tag_id WHERE tt.title_id = ? ORDER BY g.name', [id],
  );
  // The logged-in reader's library status and read chapters (dimmed in the chapter list).
  title.my = null;
  title.read_ids = [];
  title.my_rating = req.user ? await myRating(req.user.id, id) : null;
  if (req.user) {
    const [lib] = await query('SELECT status FROM library WHERE user_id = ? AND title_id = ?', [req.user.id, id]);
    title.my = lib ? { status: lib.status } : null;
    const reads = await query(
      'SELECT r.chapter_id FROM chapter_reads r JOIN chapters c ON c.id = r.chapter_id WHERE r.user_id = ? AND c.title_id = ?',
      [req.user.id, id],
    );
    title.read_ids = reads.map((r) => r.chapter_id);
  }
  res.json(title);
});

router.get('/chapters/:id', async (req, res) => {
  const [chapter] = await query(
    `SELECT ch.*, t.type, t.name AS title_name,
       (SELECT id FROM chapters WHERE title_id = ch.title_id AND language = ch.language AND number < ch.number ORDER BY number DESC LIMIT 1) AS prev_id,
       (SELECT id FROM chapters WHERE title_id = ch.title_id AND language = ch.language AND number > ch.number ORDER BY number LIMIT 1) AS next_id
     FROM chapters ch JOIN titles t ON t.id = ch.title_id WHERE ch.id = ?`,
    [parseId(req.params.id)],
  );
  if (!chapter) return notFound(res);
  // Imported MangaDex chapter: swap the marker for proxied page lines (the links expire, so they're never stored).
  // ?raw=1 (admins) keeps the marker, so editing a chapter's name never saves expiring page links.
  if (chapter.content.startsWith('mangadex:') && !(req.query.raw && req.user?.role === 'admin')) {
    const uuid = chapter.content.slice('mangadex:'.length);
    try {
      chapter.content = pageLines(uuid, await pageList(uuid));
    } catch {
      return res.status(502).json({ error: 'Không tải được trang từ MangaDex' });
    }
  }
  chapter.siblings = await query(
    'SELECT id, number, name FROM chapters WHERE title_id = ? AND language = ? ORDER BY number',
    [chapter.title_id, chapter.language],
  );
  chapter.translations = await query(
    'SELECT language, id FROM chapters WHERE title_id = ? AND number = ? AND language <> ? ORDER BY language',
    [chapter.title_id, chapter.number, chapter.language],
  );
  res.json(chapter);
});

// ---- Admin writes ----

function titleError(b) {
  if (b.type !== 'comic' && b.type !== 'book') return 'type must be comic or book';
  return textError(b, { name: [1, 200], author: [0, 255], description: [0, 5000], cover_url: [0, 255] });
}

// tag_ids: optional array of existing tag ids (undefined = leave the title's tags alone).
async function tagIdsError(tagIds) {
  if (tagIds === undefined) return null;
  if (!Array.isArray(tagIds) || !tagIds.every((n) => Number.isInteger(n) && n > 0)) return 'tag_ids must be an array of ids';
  const ids = [...new Set(tagIds)];
  if (!ids.length) return null;
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM tags WHERE id IN (?)', [ids]);
  return n === ids.length ? null : 'Unknown tag';
}

// ponytail: delete + insert without a transaction; a crash in between leaves the title untagged, re-save fixes it.
async function setTags(titleId, tagIds) {
  if (tagIds === undefined) return;
  const ids = [...new Set(tagIds)];
  await query('DELETE FROM title_tags WHERE title_id = ?', [titleId]);
  if (ids.length) await query('INSERT INTO title_tags (title_id, tag_id) VALUES ?', [ids.map((tagId) => [titleId, tagId])]);
}

function chapterError(b) {
  if (!Number.isInteger(b.number) || b.number < 1) return 'number must be a positive integer';
  if (b.language !== undefined && b.language !== 'vi' && b.language !== 'en') return 'language must be vi or en';
  return textError(b, { name: [1, 200], content: [1, 1_000_000] });
}

router.post('/titles', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = titleError(b) || (await tagIdsError(b.tag_ids));
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO titles (type, name, author, description, cover_url) VALUES (?, ?, ?, ?, ?)',
    [b.type, b.name, b.author, b.description, b.cover_url],
  );
  await setTags(result.insertId, b.tag_ids);
  res.status(201).json({ id: result.insertId });
});

router.put('/titles/:id', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = titleError(b) || (await tagIdsError(b.tag_ids));
  if (error) return res.status(400).json({ error });
  const id = parseId(req.params.id);
  const result = await query(
    'UPDATE titles SET type = ?, name = ?, author = ?, description = ?, cover_url = ? WHERE id = ?',
    [b.type, b.name, b.author, b.description, b.cover_url, id],
  );
  if (!result.affectedRows) return notFound(res);
  await setTags(id, b.tag_ids);
  res.json({ ok: true });
});

router.delete('/titles/:id', requireAdmin, async (req, res) => {
  const result = await query('DELETE FROM titles WHERE id = ?', [parseId(req.params.id)]);
  result.affectedRows ? res.status(204).end() : notFound(res);
});

// Unknown title -> foreign key error -> 404 (handled in app.js).
router.post('/titles/:id/chapters', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = chapterError(b);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'INSERT INTO chapters (title_id, language, number, name, content) VALUES (?, ?, ?, ?, ?)',
    [parseId(req.params.id), b.language ?? 'vi', b.number, b.name, b.content],
  );
  res.status(201).json({ id: result.insertId });
});

router.put('/chapters/:id', requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const error = chapterError(b);
  if (error) return res.status(400).json({ error });
  const result = await query(
    'UPDATE chapters SET language = COALESCE(?, language), number = ?, name = ?, content = ? WHERE id = ?',
    [b.language ?? null, b.number, b.name, b.content, parseId(req.params.id)],
  );
  result.affectedRows ? res.json({ ok: true }) : notFound(res);
});

router.delete('/chapters/:id', requireAdmin, async (req, res) => {
  const result = await query('DELETE FROM chapters WHERE id = ?', [parseId(req.params.id)]);
  result.affectedRows ? res.status(204).end() : notFound(res);
});

export default router;
