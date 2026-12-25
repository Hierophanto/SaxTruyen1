# Series Ratings and Chapter Comments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One 1–5 star rating per user per series, with the all-users average shown in half stars, and comments on both series and chapters (posting needs login), on the website and the app.

**Architecture:** A new `ratings` table (PK user+title) is the only source of `avg_rating` and `rating_count`. `comments` gains a nullable `chapter_id` (NULL = series comment) and loses `rating`. The series comment form's stars upsert the same rating row the new "Đánh giá của bạn" widget writes.

**Tech Stack:** Express 5 + mysql2 (`pool.query`), MySQL 8, React 19 + Vite (hash router, one `styles.css`), Expo (React Native), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-26-ratings-comments-design.md`

## Global Constraints

- No new dependencies (−10 penalty for ready-made libraries).
- Exactly 3 layouts split at 800px and 1200px: add no media queries.
- The series comment form keeps name, email, content and rating (course rubric). Chapter comments have no stars.
- Email is never returned by public comment lists.
- Not logged in → 401 on every POST/PUT here. Unknown title or chapter → 404.
- Simple code (ponytail). LF line endings. Stage files by explicit path. Never commit `mobile/src/api.js` or `docs/superpowers/specs/2026-12-20-saxtruyen-design.md`.
- Vietnamese copy, verbatim: "Đánh giá của bạn", "Đăng nhập để đánh giá", "N đánh giá", "Bình luận chương", "Đăng nhập để bình luận", "Chưa có bình luận nào.", admin column "Chương".

## Review Focus

1. **The same user rates twice**, with the widget and then the series comment form. Expect still one rating: `rating_count` unchanged, and the average reflects the newest stars. Test: Task 1, "comment stars update the one rating".
2. **Chapter and series comments stay separate.** A chapter comment never appears in the series list, and a series comment never appears on a chapter. Test: Task 2, "chapter comments are separate".
3. **Deleting a chapter or title removes its comments and ratings.** Test: Task 2, "cascade".
4. **A guest** sees login links, not forms, on the series widget, the series form and the chapter form. The API returns 401. Tests: Task 1 and Task 2 (401), and Task 4's browser check (guest view).
5. **Half-star rounding edges:** 4.25→4.5, 4.24→4, 4.75→5, 1→1, and `null` shows "Chưa có đánh giá". Test: Task 3, `starParts`.

---

### Task 1: Ratings table, rating API, rating-aware series comments

**Files:**
- Modify: `server/schema.sql` (add `ratings`; `comments` gains `chapter_id`, loses `rating`)
- Modify: `server/src/seed.js` (comments without rating; seed ratings and two chapter comments)
- Modify: `server/src/routes/titles.js` (`SELECT_TITLE`, detail `my_rating`, similar subquery, new `PUT /titles/:id/rating`)
- Modify: `server/src/routes/comments.js` (series GET joins `ratings`; POST saves the rating)
- Test: `server/test/ratings.test.js` (new), `server/test/titles.test.js`, `server/test/comments.test.js`

**Interfaces:**
- Produces: `ratings(user_id, title_id, stars, updated_at)`, `PRIMARY KEY (user_id, title_id)`, both FKs `ON DELETE CASCADE`, `CHECK (stars BETWEEN 1 AND 5)`.
- Produces: `comments.chapter_id INT NULL`, FK to `chapters(id) ON DELETE CASCADE`. The `rating` column is removed.
- Produces: every title object (list, detail, similar) has `avg_rating` (DOUBLE with 1 decimal, or `null`) and `rating_count` (number). The detail also has `my_rating` (stars or `null`).
- Produces: `PUT /api/titles/:id/rating` body `{ stars }` → 200 `{ avg_rating, rating_count, my_rating }`.
- Produces: `export async function saveRating(db, userId, titleId, stars)` in `server/src/routes/titles.js`. `db` is the pool's `query` or a transaction connection. It runs `INSERT … ON DUPLICATE KEY UPDATE stars = VALUES(stars)`.
- Produces: `GET /api/titles/:id/comments` → `[{ id, name, content, rating, created_at }]`, series comments only (`chapter_id IS NULL`). `rating` is the writer's current stars for that title (LEFT JOIN `ratings` on user and title), or `null`.
- Produces: `POST /api/titles/:id/comments` `{ name, email, content, rating }` → 201 `{ id }`. Validation is unchanged. It inserts the comment and calls `saveRating` in one transaction (`pool.getConnection()` with `beginTransaction`/`commit`/`rollback`/`release`, as in `import.js`).
- Seed data:
  - comments, without stars: user 2 on title 1 ("Truyện hay, nét vẽ đẹp!", "Mong ra chương mới sớm."), user 2 on title 4 ("Văn phong nhẹ nhàng, dễ đọc.")
  - ratings: (user 2, title 1, 4), (user 1, title 1, 5), (user 2, title 4, 4)
  - chapter comments: user 2 on title 1's Vietnamese chapter 1, "Chương đầu cuốn quá!" and "Hóng chương 2."

- [ ] **Step 1: Write the failing tests** in `server/test/ratings.test.js`:
  - `rating needs login`: PUT `/api/titles/1/rating` with `{stars:5}` and no token → 401.
  - `rating validation`: logged in, stars `0, 6, 4.5, '5', undefined` → 400 each; title 999999 → 404; title `abc` → 404.
  - `one rating per user; average of all users`: before, title 1 has `avg_rating` 4.5 and `rating_count` 2. User PUTs `{stars:2}` → body `{avg_rating:3.5, rating_count:2, my_rating:2}`. A second PUT `{stars:3}` → `rating_count` still 2 and `avg_rating` 4. The detail with the user's token has `my_rating` 3; without a token, `my_rating` is null.

  - `comment stars update the one rating`, in `comments.test.js`:
    - user rates title 2 with stars 3 (PUT), then posts a series comment on title 2 with `rating: 5`
    - title 2 detail → `rating_count` 1, `avg_rating` 5
    - a second comment with `rating: 2` → `rating_count` still 1, and both of the user's comments on title 2 list `rating` 2

  The existing `comments.test.js` tests stay as they are: a posted comment's list row has `rating` 5. In `server/test/titles.test.js`, the list test asserts `rating_count` 2 for title 1 and 0 for title 2; the existing 4.5/null assertions stay. The similar-titles key list becomes `['avg_rating', 'cover_url', 'id', 'name', 'type']` (unchanged). Line 100's comment body keeps `rating: 4`.

- [ ] **Step 2: Run to verify they fail**
  Run: `cd server && npm test`
  Expected: the ratings tests FAIL (404 or a missing `rating_count`); the others pass.

- [ ] **Step 3: Implement.**
  - **Schema:** add the `ratings` table (created after `titles` and `users`) and add it to the `DROP TABLE IF EXISTS` list, before `titles` and `users`. In `comments`: add `chapter_id INT NULL` plus its FK, and remove `rating`.
  - **`SELECT_TITLE`:**
    - `LEFT JOIN ratings r ON r.title_id = t.id`
    - `CAST(ROUND(AVG(r.stars), 1) AS DOUBLE) AS avg_rating, COUNT(r.user_id) AS rating_count`
  - **Similar subquery** at `titles.js:65`: read from `ratings` (`stars`).
  - **Detail:** add `my_rating` via `SELECT stars FROM ratings WHERE user_id = ? AND title_id = ?` when `req.user` is set, else `null`.
  - **PUT route** (`requireUser`):
    - validate with `Number.isInteger(stars) && stars >= 1 && stars <= 5`, else 400 `'stars must be 1-5'`
    - unknown title → the FK error → 404, as comments do (handled in `app.js`)
    - after `saveRating`, return the fresh `avg_rating`, `rating_count` and `my_rating`.
  - **Comments:** the series GET and POST, as in Interfaces. The admin list stops selecting `c.rating` (Task 2 adds the chapter columns).
  - **Seed:** as in Interfaces.

- [ ] **Step 4: Run to verify they pass**
  Run: `cd server && npm test`
  Expected: all PASS.

- [ ] **Step 5: Commit**
  `git add server/schema.sql server/src/seed.js server/src/routes/titles.js server/src/routes/comments.js server/src/routes/admin.js server/test/ratings.test.js server/test/titles.test.js server/test/comments.test.js`
  `git commit -m "feat(server): one rating per user per series; comment stars are that rating"`

### Task 2: Chapter comments API and admin chapter column

**Files:**
- Modify: `server/src/routes/comments.js`
- Modify: `server/src/routes/admin.js` (`/admin/comments`)
- Test: `server/test/comments.test.js`, `server/test/admin.test.js`

**Interfaces:**
- Consumes: Task 1's schema (`comments.chapter_id`) and its series comment routes.
- Produces: `GET /api/chapters/:id/comments` → `[{ id, name, content, created_at }]`.
- Produces: `POST /api/chapters/:id/comments` `{ name, email, content }` → 201 `{ id }`. It looks up the chapter's `title_id`; unknown chapter → 404.
- Produces: `GET /api/admin/comments` rows gain `chapter_id`, `chapter_number` and `chapter_language` (LEFT JOIN chapters) and drop `rating`.

- [ ] **Step 1: Write the failing tests** (update `comments.test.js`; add to `admin.test.js`):
  - `chapter comments are separate`:
    - no token → POST `/api/chapters/1/comments` returns 401
    - bad email, blank content or a 2001-char content → 400
    - chapter 999999 → 404 (GET and POST); `abc` → 404
    - a valid post → 201
    - GET `/api/chapters/1/comments` lists it first, with no `email` and no `rating` key
    - GET `/api/titles/1/comments` does not include its id
    - a series comment on title 1 is absent from chapter 1's list
    - seed data: `/api/chapters/1/comments` has the 2 seeded comments
  - `cascade`: as admin, create a title, add a chapter, rate it as user, comment on the chapter and the series, then delete the chapter. Its comments are gone and the series comment and rating remain. Delete the title, and its ratings are gone (`SELECT COUNT(*) FROM ratings WHERE title_id = ?` → 0).
  - admin: `/api/admin/comments` contains a row with `chapter_number` 1 and `chapter_language` 'vi', and series rows have `chapter_id` null; no row has a `rating` key.

- [ ] **Step 2: Run to verify they fail**
  Run: `cd server && npm test`
  Expected: the new tests FAIL (404 on the chapter routes; no chapter columns in admin).

- [ ] **Step 3: Implement** the routes in `comments.js` and the admin query, as in Interfaces. Share the name/email/content validation between both POSTs with one local function, `commentError(b)`. The series POST adds the rating check.

- [ ] **Step 4: Run to verify they pass**
  Run: `cd server && npm test`
  Expected: all PASS.

- [ ] **Step 5: Commit**
  `git add server/src/routes/comments.js server/src/routes/admin.js server/test/comments.test.js server/test/admin.test.js`
  `git commit -m "feat(server): comments on chapters; admin shows the chapter"`

### Task 3: Website — half stars, rating widget, series comments

**Files:**
- Create: `web/src/lib/rating.js`, `web/src/lib/rating.test.js`
- Modify: `web/src/components/StarRating.jsx`, `web/src/components/CommentSection.jsx`, `web/src/pages/TitleDetail.jsx`, `web/src/styles.css`

**Interfaces:**
- Consumes: Task 1's `avg_rating`, `rating_count`, `my_rating`, and `PUT /api/titles/:id/rating`; Task 2's comment routes.
- Produces: `export function starParts(value)` in `web/src/lib/rating.js`. It rounds `value` to the nearest half and returns `{ full, half, empty }` (counts summing to 5); `null` → `null`.
- Produces: `CommentSection({ path, user, comments, onPosted, rating })`.
  - `path` is the POST endpoint (`/api/titles/:id/comments` or `/api/chapters/:id/comments`).
  - `rating` is `undefined` for chapters, which hides the stars.
  - For a series, `rating` is the starting stars (`my_rating ?? 5`), and the form sends `rating`.
  - Login link text: "Đăng nhập để bình luận".
  - A comment row shows `StarRating` only when `c.rating` is a number.

- [ ] **Step 1: Write the failing test** in `web/src/lib/rating.test.js`: `starParts`
  - 4.25 → `{full:4,half:1,empty:0}`
  - 4.24 → `{full:4,half:0,empty:1}`
  - 4.75 → `{full:5,half:0,empty:0}`
  - 1 → `{full:1,half:0,empty:4}`
  - 0.3 → `{full:0,half:1,empty:4}`
  - `null` → `null`

- [ ] **Step 2: Run to verify it fails**
  Run: `cd web && npm test`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement.**
  - `starParts`, as specified.
  - **`StarRating` display:**
    - full stars in `.on`; a half star `<span className="half">★</span>` drawn with CSS: `background: linear-gradient(90deg, #f5b301 50%, #555 50%); -webkit-background-clip: text; background-clip: text; color: transparent;`
    - then the empty stars and `<b>{value}</b>`
    - `aria-label` stays `"{value} trên 5 sao"`
  - **TitleDetail:**
    - remove the local `average`
    - the header shows `<StarRating value={title.avg_rating} />` and `<span>{title.rating_count} đánh giá</span>`, plus views and the comment count
    - a widget row labelled "Đánh giá của bạn": `StarRating` in input mode with value `title.my_rating ?? 0`. On change it PUTs and merges the response into `title`.
    - a guest (`user === null`) sees `<a href="#/login">Đăng nhập để đánh giá</a>`
    - posting a series comment reloads both the comments and the title (`api('/api/titles/:id')`), so the header and the widget update. That counts one more view, which is acceptable. Mark it with a `ponytail:` note.

- [ ] **Step 4: Run to verify it passes**
  Run: `cd web && npm test && npm run build`
  Expected: PASS, then a successful build.

- [ ] **Step 5: Commit**
  `git add web/src/lib/rating.js web/src/lib/rating.test.js web/src/components/StarRating.jsx web/src/components/CommentSection.jsx web/src/pages/TitleDetail.jsx web/src/styles.css`
  `git commit -m "feat(web): half-star averages, your rating, rating-aware series comments"`

### Task 4: Website — chapter comments in the reader and the admin column

**Files:**
- Modify: `web/src/pages/Reader.jsx`, `web/src/pages/Admin.jsx`, `web/src/styles.css`, `README.md`
- Test: browser check `check-ratings.mjs` in the scratchpad (not committed)

**Interfaces:**
- Consumes: `CommentSection` from Task 3; `GET/POST /api/chapters/:id/comments` from Task 2; admin row fields from Task 2.

- [ ] **Step 1: Write the failing browser check** `check-ratings.mjs`, using the `cdp.mjs` harness, against a server on the freshly seeded test DB:
  - **Guest:**
    - the title 1 page shows "Đăng nhập để đánh giá" and "Đăng nhập để bình luận"
    - the reader for chapter 1 shows a "Bình luận chương" heading, both seeded chapter comments, and the login link
  - **User:**
    - clicking 2 stars in the widget makes the header read "3.5" and "2 đánh giá"
    - the series form's stars start at 2
    - posting a series comment with 5 stars makes the header read "5" and still "2 đánh giá"
    - posting a chapter comment on chapter 1 puts it first in that list, and it is absent from the series comment tab
  - **Half star:** title 1's header has one `.stars .half` element when the average is 4.5 (seed state).
  - **Admin:** the comment list has a "Chương" column showing "Chương 1 (VI)" for a chapter comment and "—" for a series one.
  - **Layout:** no horizontal overflow at 375, 1000 and 1300px on the title page and the reader.

- [ ] **Step 2: Run to verify it fails**
  Run: `node check-ratings.mjs http://localhost:3002`
  Expected: the reader and admin checks FAIL. The Task 3 checks pass.

- [ ] **Step 3: Implement.**
  - **Reader:**
    - below `.reader-end`, a `<section className="chapter-comments">` with `<h2>Bình luận chương</h2>`
    - it loads `/api/chapters/:id/comments` when the chapter id changes, and renders `CommentSection` with `path=/api/chapters/:id/comments` and no `rating`
  - **Admin:** replace the rating column with "Chương": `Chương {n} ({LANG})`, or "—".
  - **README:** one line in the feature list: "Đánh giá 1–5 sao, mỗi tài khoản một lần mỗi truyện; bình luận theo truyện và theo chương (cần đăng nhập)."

- [ ] **Step 4: Run to verify it passes**
  Run: `cd web && npm test && npm run build`, then `node check-ratings.mjs http://localhost:3002`, `node check-real.mjs http://localhost:3002` and `node check-reading.mjs http://localhost:3002` (after re-seeding the test DB).
  Expected: all PASS. check-real's import-dependent checks need imported data; run them against :3001 after Task 5's re-seed and import.

- [ ] **Step 5: Commit**
  `git add web/src/pages/Reader.jsx web/src/pages/Admin.jsx web/src/styles.css README.md`
  `git commit -m "feat(web): chapter comments in the reader; admin shows the chapter"`

### Task 5: Mobile app — rating row, half stars, chapter comments

**Files:**
- Create: `mobile/src/lib/rating.js`, `mobile/src/lib/rating.test.js` (same `starParts` and test as the web copy; the app keeps its own lib copies, as with `chapter.js`)
- Modify: `mobile/src/components/StarRating.js`, `mobile/src/components/CommentForm.js`, `mobile/src/screens/TitleScreen.js`, `mobile/src/screens/ChapterScreen.js`

**Interfaces:**
- Consumes: Tasks 1 and 2 routes.
- Produces: `CommentForm({ path, rating, onPosted })`. `rating === undefined` hides the stars (chapter); otherwise it is the starting value and the form sends `rating`.

- [ ] **Step 1: Write the failing test** `mobile/src/lib/rating.test.js` (same cases as Task 3).

- [ ] **Step 2: Run to verify it fails**
  Run: `cd mobile && npm test`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement.**
  - `starParts` (copy).
  - **`StarRating` display:** full, half and empty stars. The half star is a grey ★ with an absolutely positioned, `overflow: 'hidden'` view at 50% width holding a gold ★.
  - **`TitleScreen`:**
    - remove the local `average`; the header shows `title.avg_rating` and `"{title.rating_count} đánh giá"`
    - a "Đánh giá của bạn" row: input stars that PUT using the token from `useAuth()` and merge the response into `title`
    - a guest gets a "Đăng nhập để đánh giá" button that navigates to `Login`
    - a series `CommentForm` with `path` and `rating={title.my_rating ?? 5}`; after posting, reload the comments and the title
    - re-fetch the title when the screen regains focus or the user logs in, so `my_rating` appears; use the `useAuth().user` dependency
  - **`ChapterScreen`:** below the footer, "Bình luận chương", the comment list (name, time, content) and a `CommentForm` with `path=/api/chapters/:id/comments` and no `rating`.

- [ ] **Step 4: Run to verify it passes**
  Run: `cd mobile && npm test`
  Expected: PASS. Then check by eye in Expo web if available (`npx expo start --web`): log in, rate, and comment on a chapter. If Expo web can't run here, say so in the ledger.

- [ ] **Step 5: Re-seed and re-import the real DB, then run everything**
  Run, in `server`: `npm run seed && npm run import`. Restart the :3001 server. Then run:
  - `npm test` in server, web and mobile
  - the browser checks against :3001: `check-real.mjs`, `check-minors.mjs`, `check-start.mjs` and `check-ratings.mjs`

  Expected: all PASS. The real DB again has logins admin/admin123 and user/user123.

- [ ] **Step 6: Commit**
  `git add mobile/src/lib/rating.js mobile/src/lib/rating.test.js mobile/src/components/StarRating.js mobile/src/components/CommentForm.js mobile/src/screens/TitleScreen.js mobile/src/screens/ChapterScreen.js`
  `git commit -m "feat(mobile): your rating, half stars, chapter comments"`
