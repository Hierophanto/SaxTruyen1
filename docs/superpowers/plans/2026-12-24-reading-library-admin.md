# Reading, Library & Separate Admin: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the following to the SaxTruyen website:
- tags
- chapter languages
- a data-saver reader toggle
- dimmed read chapters (account or browser)
- a personal library page
- an admin area of its own

**Architecture:**
- **Server:**
  - Schema and seed changes in `server/schema.sql` and `server/src/seed.js`.
  - New fields on the existing title and chapter routes.
  - A new `server/src/routes/library.js` for the library and read marks.
- **Web:**
  - Pure logic goes in `web/src/lib/*` with `node:test` tests.
  - Pages consume it. `App.jsx` swaps to an `AdminLayout` for `#/admin…`.

**Tech Stack:**
- Node 24 ESM
- Express 5
- mysql2 (`pool.query`, so `IN (?)` and `VALUES ?` expand arrays)
- React 19 + Vite
- `node:test`
- headless Chrome via the scratch CDP harness for browser checks

**Spec:** `docs/superpowers/specs/2026-12-24-reading-library-admin-design.md` (base spec: `docs/superpowers/specs/2026-12-20-saxtruyen-design.md`)

## Global Constraints

- No new dependencies in `server/`, `web/` or `mobile/` (the rubric takes off 10 points for ready-made libraries).
- Exactly 3 layouts: < 800px, 800–1199px, ≥ 1200px. No other breakpoints.
- Vietnamese UI copy. Languages are `vi` and `en` only, with labels "Tiếng Việt" / "English" and badges "VI" / "EN".
- Tag list, exactly: Hành động, Phiêu lưu, Hài hước, Tình cảm, Giả tưởng, Đời thường, Học đường, Kinh dị.
- Library statuses: `reading` Đang đọc, `plan` Dự định đọc, `completed` Đã đọc xong, `dropped` Bỏ dở.
- Comic content line: `hq_url` or `hq_url | saver_url`. A missing or empty saver falls back to hq.
- Dark theme with accent `var(--accent)` (#f97316). Icons are hand-drawn outline SVGs in the style of `Header.jsx`'s `ICONS`.
- Server tests run with `cd server && npm test`, which needs `server/.env.test` with `DB_NAME=saxtruyen_test`. Web tests run with `cd web && npm test`, mobile tests with `cd mobile && npm test`.
- Files are saved with LF line endings. Never write files through Python's text mode on Windows without `newline=''`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.
- **Base:** branch `reading-library` at 10d2c77. `mobile/src/api.js` (Wi-Fi IP) and `docs/superpowers/specs/2026-12-20-saxtruyen-design.md` (the user's stray "11") are never committed.

## Review Focus

1. **Logged-out vs logged-in read marks:** a guest gets `read_ids: []` from the server and uses browser marks. After logging out, the series page falls back to browser marks without crashing. Pinned by the `read_ids` guest test in Task 2 and the browser check in Task 7.
2. **Deletes cascade through the new tables:** deleting a chapter removes its `chapter_reads` rows, and deleting a title removes its `library`, `title_tags` and `chapter_reads` rows, with no FK error to the admin. Pinned by the cascade test in Task 3.
3. **Language switch when the other language lacks that chapter number:** `translations` is `[]` and the language select is hidden. ‹ › never jumps across languages. Pinned by the translations/prev-next tests in Task 2.
4. **Malformed comic lines:** `a.png |`, `a.png|b.jpg`, `  | b.jpg` and blank lines all produce sensible pages, or are skipped when there is no hq. Pinned by the `chapterPages` tests in Task 4.
5. **Admin title PUT without `tag_ids` keeps the tags; `tag_ids: []` clears them;** unknown ids → 400 with nothing changed. Pinned by the tag tests in Task 2.

---

### Task 1: Schema and seed

**Files:**
- Modify: `server/schema.sql`
- Modify: `server/src/seed.js`
- Create: `server/public/images/saver/page-1.jpg`, `page-2.jpg`, `page-3.jpg`
- Test: `server/test/seed.test.js`

**Interfaces:**
- Produces the following tables:
  - `tags(id, name UNIQUE)` and `title_tags(title_id, tag_id)`, PK both columns, FKs cascade
  - `chapters.language ENUM('vi','en') NOT NULL DEFAULT 'vi'`, with `UNIQUE (title_id, language, number)` replacing `UNIQUE (title_id, number)`
  - `library(user_id, title_id, status ENUM(...) NOT NULL, updated_at …ON UPDATE…)`, PK (`user_id`, `title_id`), FKs cascade
  - `chapter_reads(user_id, chapter_id, read_at …ON UPDATE…)`, PK (`user_id`, `chapter_id`), FKs cascade
- Produces this seed data, which later tests rely on:
  - title ids 1–6 as today; title 1 = comic "Kiếm Sĩ Bóng Đêm", title 4 = book "Chuyện Làng Ven Sông"
  - VI chapters as today
  - **English chapters:** title 1 gets EN chapters 1–2, and title 4 gets EN chapters 1–2 (name `Chapter N`, English text)
  - **Saver lines:** title 1 VI chapter 1 content = 3 lines `/images/page-N.png | /images/saver/page-N.jpg`
  - **Tags:** every title has 1–3 tags, and title 1 has "Hành động" and "Phiêu lưu"
  - **User data:** `user` (id 2) has `library(2, 1, 'reading')` and `chapter_reads(2, <title 1 VI ch 1 id>)`
  - `DROP TABLE IF EXISTS` for the new tables comes first in the drop list (children before parents)

- [ ] **Step 1: Write the failing test.** In `seed.test.js`, add `test('seed adds tags, languages, library and reads')` asserting:
  ```js
  const [tg] = await query('SELECT COUNT(*) n FROM tags'); assert.equal(tg.n, 8);
  const t1 = (await query('SELECT g.name FROM title_tags tt JOIN tags g ON g.id = tt.tag_id WHERE tt.title_id = 1 ORDER BY g.name')).map((r) => r.name);
  assert.deepEqual(t1, ['Hành động', 'Phiêu lưu']);
  const [noTag] = await query('SELECT COUNT(*) n FROM titles t WHERE NOT EXISTS (SELECT 1 FROM title_tags tt WHERE tt.title_id = t.id)'); assert.equal(noTag.n, 0);
  const en = await query("SELECT title_id, number FROM chapters WHERE language = 'en' ORDER BY title_id, number");
  assert.deepEqual(en.map((c) => [c.title_id, c.number]), [[1, 1], [1, 2], [4, 1], [4, 2]]);
  const [ch1] = await query("SELECT content FROM chapters WHERE title_id = 1 AND language = 'vi' AND number = 1");
  assert.match(ch1.content.split('\n')[0], /^\/images\/page-1\.png \| \/images\/saver\/page-1\.jpg$/);
  const [lib] = await query('SELECT status FROM library WHERE user_id = 2 AND title_id = 1'); assert.equal(lib.status, 'reading');
  const [rd] = await query('SELECT COUNT(*) n FROM chapter_reads WHERE user_id = 2'); assert.equal(rd.n, 1);
  ```
  Also add `test('saver images served')`: a GET of `/images/saver/page-1.jpg` returns 200, `content-type` `image/jpeg`, and is smaller than `/images/page-1.png`.
- [ ] **Step 2: Run it.** `cd server && npm test`. Expected: the two new tests FAIL (no `tags` table, saver 404). The existing 30 still pass.
- [ ] **Step 3: Implement.**
  - Update `schema.sql` and `seed.js` as in Interfaces. Use the existing `VALUES ?` bulk style.
  - Make the saver JPEGs once with headless Chrome. Open each `page-N.png` and capture with the CDP `Page.captureScreenshot` `{ format: 'jpeg', quality: 35 }` at half size, then commit the files. Any other method without a new dependency is fine.
- [ ] **Step 4: Run it.** `cd server && npm test`. Expected: all pass. The `seed creates sample data` chapter count stays `>= 12`.
- [ ] **Step 5: Re-seed the real DB and commit.**
  - Run `cd server && npm run seed`. This resets the real DB, which is expected per the spec.
  - Then run `git add server && git commit -m "feat(server): tags, chapter languages, library and read tables; seed demo data"`.

### Task 2: Title and chapter API: tags, languages, `my`, `read_ids`, admin writes

**Files:**
- Modify: `server/src/routes/titles.js`
- Test: `server/test/titles.test.js`

**Interfaces:**
- Consumes: the Task 1 tables and seed.
- Produces:
  - `GET /api/tags` → `[{ id, name }]` by name.
  - `GET /api/titles` items gain `tags: string[]` (GROUP_CONCAT with `SEPARATOR '|'` → split; `[]` when there are none).
  - `GET /api/titles/:id` gains:
    - `tags: [{id, name}]`
    - `chapters[].language`, with chapters ordered `language` (ENUM index: vi first), then `number`
    - `my: { status } | null`
    - `read_ids: number[]`
  - `GET /api/chapters/:id` gains:
    - `language`
    - per-language `prev_id` / `next_id`
    - `siblings: [{id, number, name}]` (same title and language, by number)
    - `translations: [{language, id}]` (same title and number, other language)
  - `POST/PUT /api/titles` accept optional `tag_ids` (array of positive ints). On PUT, a missing value keeps the tags and `[]` clears them. Unknown ids → 400 `'Unknown tag'` with nothing written.
  - Chapter POST/PUT accept `language` (`'vi'|'en'`, default `'vi'`, otherwise 400). A duplicate (title, language, number) → 409.

- [ ] **Step 1: Write the failing tests** in `titles.test.js`:
  - **`tags endpoint and tags on titles`:**
    - `/api/tags` has length 8, includes `Hành động`, and every item has a numeric `id`.
    - List title 1 `tags` deep-equals `['Hành động','Phiêu lưu']` in any order (sort before comparing).
    - Detail title 1 `tags.map(t => t.name)` is the same.
  - **`detail: chapters carry language, VI first`:** title 1 chapters map to `[l, n]` equals `[['vi',1],['vi',2],['vi',3],['en',1],['en',2]]`.
  - **`detail: my and read_ids`:**
    - Guest → `my === null`, `read_ids` deep-equals `[]`.
    - `user` token → `my` deep-equals `{ status: 'reading' }` and `read_ids` equals `[<vi ch1 id>]`.
    - `admin` token → `my === null` and `read_ids` equals `[]`.
  - **`chapter: language, siblings, translations, prev/next stay in language`:**
    - VI ch1 of title 1 → `language 'vi'`, `prev_id null`, `next_id` = VI ch2 id, siblings numbers `[1,2,3]`, `translations` deep-equals `[{ language: 'en', id: <EN ch1 id> }]`.
    - EN ch2 → `next_id null`, `prev_id` = EN ch1 id, `translations` = `[{language:'vi', id:<VI ch2 id>}]`.
    - VI ch3 → `translations` deep-equals `[]`.
  - **`admin tag_ids: set, keep on omit, clear on [], unknown 400`** (admin token, title 2):
    - PUT with `tag_ids: [1,2]` → 200, and the detail shows 2 tags.
    - PUT without `tag_ids` → tags unchanged.
    - PUT with `tag_ids: [999]` → 400, and the tags are still 2.
    - PUT with `tag_ids: []` → 0 tags.
    - POST a new title with `tag_ids: [1]` → its detail has 1 tag.
  - **`chapter language: default vi, en allowed, per-language duplicate 409, bad language 400`:**
    - POST to title 2 `{number: 9, name: 'x', content: 'a'}` → 201, and the detail row is `language 'vi'`.
    - The same with `language: 'en'` → 201.
    - The same `en` again → 409.
    - `language: 'fr'` → 400.

  All ids are read from the API or DB in the test, never hard-coded beyond titles 1, 2 and 4.
- [ ] **Step 2: Run it.** `cd server && npm test`. Expected: the new tests FAIL. The old ones still pass, except any that assert the old chapter order or uniqueness. Update those to the per-language rule and note it in the ledger.
- [ ] **Step 3: Implement** in `titles.js`:
  - **Validation:** `tagIdsError(b)` returns `'tag_ids must be an array of ids'` for a non-array or for non-positive-int items. `chapterError` gains the language check.
  - **Tag replace:** a helper `setTags(titleId, ids)` runs `DELETE FROM title_tags WHERE title_id=?`, then an `INSERT … VALUES ?` when `ids.length`.
  - **Unknown tags:** before any write, count `SELECT COUNT(*) n FROM tags WHERE id IN (?)`. If it doesn't match the deduplicated length → 400.
  - **`my` / `read_ids`:** use `req.user` (already set by `loadUser`). Guests skip the two queries.
- [ ] **Step 4: Run it.** `cd server && npm test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git add server && git commit -m "feat(server): tags, chapter languages, my/read_ids, siblings and translations"`

### Task 3: Library and read-mark API

**Files:**
- Create: `server/src/routes/library.js`
- Modify: `server/src/app.js` (mount it under `/api`)
- Test: `server/test/library.test.js`

**Interfaces:**
- Consumes: `requireUser`, `query`, `parseId`, and the Task 1 tables.
- Produces:
  - **`GET /api/library`** (user):
    - Returns `[{ title_id, name, type, cover_url, status, updated_at, last_chapter_id, last_chapter_number, last_chapter_language }]`, newest `updated_at` first.
    - The `last_*` fields are the user's most recent `chapter_reads` row for that title (ties broken by the higher chapter id), or `null`.
  - **`PUT /api/library/:titleId`** with body `{ status }`:
    - A valid status → upsert → 200 `{ status }`.
    - `null` → delete → 200 `{ status: null }`.
    - Anything else → 400 `'Invalid status'`.
    - Unknown title → 404 (FK mapping).
  - **`POST /api/chapters/:id/read`** (user): `INSERT … ON DUPLICATE KEY UPDATE read_at = CURRENT_TIMESTAMP` → 204. Unknown chapter → 404.

- [ ] **Step 1: Write the failing tests** in `library.test.js`, in the same style as `titles.test.js` (`startServer`, `login`):
  - **`logged out is 401`:** GET library, PUT library/1, POST chapters/1/read → all 401.
  - **`seeded library for user`:** GET → length 1, `title_id 1`, `status 'reading'`, `last_chapter_number 1`, `last_chapter_language 'vi'`.
  - **`put each status, null removes, bad status 400, unknown title 404`:**
    - PUT title 2 with each of the four statuses → 200, and the GET shows that status.
    - `{status: null}` → 200, and the title is gone from the GET.
    - `{status: 'x'}` → 400.
    - PUT `/api/library/999999` `{status:'plan'}` → 404.
  - **`read marks: insert, repeat is fine, last chapter follows latest read, unknown 404`:**
    - Add title 4 to the library.
    - POST read for title 4 VI ch2 → 204, then VI ch1 → 204. The GET entry for title 4 has `last_chapter_number 1`, because the latest read wins.
    - POST VI ch1 again → 204.
    - POST `/api/chapters/999999/read` → 404.
    - Title 4 detail `read_ids` (user token) contains both ids.
  - **`cascades: deleting a chapter or title cleans reads and library`** (admin token deletes):
    - Delete title 4 VI ch2 → 204, and `chapter_reads` has no row for it (check through `query`).
    - Delete title 4 → 204, and the user's library GET has no title 4 entry.
- [ ] **Step 2: Run it.** `cd server && npm test`. Expected: the new file FAILS with 404s, because the routes don't exist yet.
- [ ] **Step 3: Implement `library.js`** and mount it in `app.js` next to the other route modules.
- [ ] **Step 4: Run it.** `cd server && npm test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git add server && git commit -m "feat(server): library and read-mark endpoints"`

### Task 4: Web and mobile pure logic

**Files:**
- Modify: `web/src/lib/chapter.js` + `chapter.test.js`
- Modify: `web/src/lib/search.js` + `search.test.js`
- Modify: `web/src/lib/router.js` + `router.test.js`
- Create: `web/src/lib/reads.js` + `reads.test.js`
- Delete: `web/src/lib/progress.js` and `progress.test.js`
- Modify: `mobile/src/lib/chapter.js` + `chapter.test.js`
- Modify: `mobile/src/screens/TitleScreen.js` (VI filter)

**Interfaces:**
- Produces:
  - **web `chapterPages(content) → { hq: string, saver: string }[]`:** split each line at the first `|`, trim both parts, drop lines whose hq is empty, and use hq as the saver when the saver is empty.
  - **mobile `chapterPages(content) → string[]`:** the hq part of each line, with the same rules. `ChapterScreen` is unchanged.
  - **`filterTitles(titles, search = '', type, tag)`:** with `tag`, keeps only `t.tags?.includes(tag)`.
  - **`matchRoute`** gains:
    - `'#/library'` → `{ page: 'library' }`
    - `'#/?tag=Hành%20động'` → `{ page: 'home', tag: 'Hành động' }`. It combines with `type`, e.g. `{ page: 'home', type: 'comic', tag: 'X' }`. An empty tag is ignored.
    - `'#/admin'` → `{ page: 'admin', section: 'overview' }`
    - `'#/admin/titles' | '/comments' | '/contacts'` → `{ page: 'admin', section }`
    - an unknown admin section → `notfound`
  - **`reads.js`:**
    - `parseReads(raw: string|null) → number[]`: invalid JSON, non-array or non-positive-int items → those items are dropped, or `[]`
    - `readIds() → number[]`
    - `markRead(id: number) → void`: dedupes, and keeps the newest 1000 ids (ponytail: cap so localStorage can't grow forever)
  - **mobile `TitleScreen`:** `const list = title.chapters.filter((c) => c.language === 'vi'); const chapters = list.length ? list : title.chapters;` Use `chapters` for the count, the rows and "Đọc từ đầu".

- [ ] **Step 1: Write the failing tests.**
  - **Web `chapter.test.js`:**
    - Replace the `chapterPages` test: `' a.png \r\n\r\nb.png | b-s.jpg\n c.png| \n | x.jpg\n'` → `[{hq:'a.png',saver:'a.png'},{hq:'b.png',saver:'b-s.jpg'},{hq:'c.png',saver:'c.png'}]`.
    - Add `'a.png|b.jpg'` → saver `b.jpg`.
  - **Mobile `chapter.test.js`:** the same input → `['a.png','b.png','c.png']`.
  - **`search.test.js`:** add `tags` to the fixture titles (1: `['Hài hước']`, 2: `[]`, 3: `['Hành động']`). Then:
    - `filterTitles(titles, '', undefined, 'Hành động')` → ids `[3]`.
    - Combined with `type: 'book'` → `[]`.
    - A title without a `tags` field doesn't throw.
  - **`router.test.js`:**
    - library, the tag cases above, the admin sections, `'#/admin/x'` → notfound, `'#/?tag='` → `{ page: 'home' }`.
    - Remove `admin` from the simple-pages loop, since admin now returns a section.
  - **`reads.test.js`:**
    - `parseReads(null)` → `[]`, `parseReads('x')` → `[]`, `parseReads('{"a":1}')` → `[]`, and `parseReads('[1,"2",-3,4]')` → `[1,4]`.
    - Pure tests only: `markRead` and `readIds` touch `localStorage` and are covered by the browser check in Task 7.
- [ ] **Step 2: Run them.** `cd web && npm test`, then `cd mobile && npm test`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement** the web and mobile libs and the mobile `TitleScreen` filter. Delete `progress.js` and its test.
  - `Home.jsx`, `TitleDetail.jsx` and `Reader.jsx` still import `progress.js` at this point. Remove those imports and the code using them in this task, so the build stays green: the Home "Đọc tiếp" row, the title-page `resume` button, and the reader's `saveProgress` call.
  - Also update `Reader.jsx` to the new `chapterPages` shape (`src={p.hq}`).
- [ ] **Step 4: Run them.** `cd web && npm test && npm run build`, then `cd mobile && npm test && npx expo export --platform android --output-dir <scratchpad>/expo-export`. Expected: all pass, and the build and export succeed.
- [ ] **Step 5: Commit.** `git add web mobile/src/lib mobile/src/screens/TitleScreen.js && git commit -m "feat(web): chapter page pairs, tag filter, routes, browser read marks; remove Đọc tiếp"`. Do not stage `mobile/src/api.js`.

### Task 5: Client pages: series page, reader, Home tag filter

**Files:**
- Modify: `web/src/pages/TitleDetail.jsx`
- Modify: `web/src/pages/Reader.jsx`
- Modify: `web/src/pages/Home.jsx`
- Modify: `web/src/App.jsx`
- Modify: `web/src/styles.css`

**Interfaces:**
- Consumes:
  - Tasks 2 and 4 (`my`, `read_ids`, `tags`, `siblings`, `translations`, `chapterPages` pairs, `readIds`/`markRead`, `matchRoute` `tag`)
  - `TYPE_LABEL`
  - the `user` prop (`undefined` = checking, `null` = guest)
- Produces:
  - **`App.jsx`:** passes `user` to `Reader`, and `tag={route.tag}` to `Home`. `Home({ search, type, tag })`.
  - **Series page:**
    - **Tag chips** are `<a className="chip" href={'#/?tag=' + encodeURIComponent(name)}>`.
    - **Language chips** (Tất cả / Tiếng Việt / English) are local state, shown only when there are 2 languages.
    - **Chapter rows:**
      - get `className="read"` when the id is in `user ? title.read_ids : readIds()`
      - show a `<span className="lang">VI|EN</span>` badge
      - include a visually-hidden "Đã đọc" for read rows
    - **Library control:** a `<select className="sort">` when logged in, with options "Thêm vào thư viện" (`''`) and the four statuses. It calls `api('/api/library/' + id, { method:'PUT', body:{ status: v || null } })` and alerts the message on error. When logged out: `<a className="btn btn-ghost" href="#/login">Thêm vào thư viện</a>`.
    - **"Đọc từ đầu":** the first VI chapter, otherwise `chapters[0]`. It is the only read button.
  - **Reader:**
    - **Nav:** ‹ · `<select aria-label="Chọn chương">` over `siblings` (navigates `location.hash`) · `<select aria-label="Ngôn ngữ">` with the current language plus `translations`, shown only when `translations.length` · ›. Both the top and bottom navs.
    - **Comic toggle:** a button "Tiết kiệm dữ liệu" / "Chất lượng cao" bound to `prefs.saver` (default `false`) and stored in the existing `readerPrefs` object. `<img src={prefs.saver ? p.saver : p.hq}>`.
    - **On load:** `user ? api('/api/chapters/' + id + '/read', { method: 'POST' }).catch(() => {}) : markRead(id)`. Skip while `user === undefined` by including `user` in the effect deps and returning early.
  - **Home:**
    - With `tag`, the heading is "Thể loại: {tag}" plus `<a className="link-btn" href="#/">Bỏ lọc</a>`, and `filterTitles(…, tag)`.
    - `filtering` includes `tag`.
  - **CSS:** add `.chip` (pill, `--surface-2` background, accent on hover) and `.chapter-list a.read` (muted colour, `opacity: .55`). Add `.lang` (small muted badge) and `.sr-only`. No new breakpoints.

- [ ] **Step 1: Build.** Implement as in Interfaces. These are UI-only changes; the logic was tested in Task 4 and the browser checks come in Task 7.
- [ ] **Step 2: Verify.**
  - `cd web && npm test && npm run build`. Expected: pass and built.
  - Then a manual smoke run through the scratch CDP harness, against a server started on port 3000 with `cd server && npm start` (the existing server process may already be running):
    - `#/title/1` shows 2 tag chips and the VI/EN chips.
    - `#/read/<vi ch1>` shows the chapter and language selects.
    - No `Runtime.exceptionThrown`.
- [ ] **Step 3: Commit.** `git add web && git commit -m "feat(web): tags, language filter, read chapters dimmed, library button; reader chapter/language selects and data-saver"`

### Task 6: Library page and admin area

**Files:**
- Create: `web/src/pages/Library.jsx`
- Create: `web/src/components/AdminLayout.jsx`
- Modify: `web/src/pages/Admin.jsx` (split into `Overview`, `Comments`, `Contacts` sections; keep it one file)
- Modify: `web/src/pages/AdminTitles.jsx` (tag checkboxes, chapter language select, VI/EN column)
- Modify: `web/src/components/Header.jsx` (a "Thư viện" link with a new `library` outline icon, shown to everyone)
- Modify: `web/src/App.jsx`
- Modify: `web/src/styles.css`

**Interfaces:**
- Consumes:
  - Task 3 (`GET/PUT /api/library`)
  - Task 2 (`/api/tags`, `tag_ids`, chapter `language`)
  - `matchRoute` `{ page: 'admin', section }` and `{ page: 'library' }`
- Produces:
  - **`App.jsx`:** when `route.page === 'admin'`, it returns `<AdminLayout user={user} setUser={setUser} section={route.section} />` alone. There is no client `Header`, `main.container` or footer.
  - **`AdminLayout`:**
    - **Top bar:** "SaxTruyen Admin", the username, `<a href="#/">Về trang đọc</a>`, and a "Đăng xuất" button (the same logout as `Header`).
    - **Sidebar:** links `#/admin`, `#/admin/titles`, `#/admin/comments`, `#/admin/contacts` (Tổng quan / Truyện / Bình luận / Liên hệ), with the active one highlighted.
    - **Content:** `<Admin section=… />`.
    - **Access:** `user === undefined` → "Đang tải..."; a non-admin → the existing no-access screen inside the layout's main area, with no sidebar.
  - **`Admin.jsx`:** `export default function Admin({ section })` renders only that section. Each section fetches only its own endpoint.
  - **`AdminTitles`:**
    - The title form loads `/api/tags` once and shows checkboxes (`name="tag_ids"`, value = id, checked from `editing.tags` when editing, using the detail fetch's `tags`).
    - It sends `tag_ids: f.getAll('tag_ids').map(Number)`.
    - The chapter form gains `<select name="language">` (VI/EN) and sends `language`. The chapter list shows a VI/EN badge.
    - Opening a title to edit fetches `/api/titles/:id`, so `tags` are available.
  - **`Library.jsx`** (`Library({ user })`):
    - Guests get a login prompt.
    - **Tabs:** "Tất cả" plus the 4 statuses, each with a count.
    - **Grid:** cards with the cover, a link to `#/title/:id`, "Đã đọc: Chương N (VI)" linking to `#/read/:last_chapter_id` (or "Chưa đọc chương nào"), and a status `<select>` with a "Xoá khỏi thư viện" option. Changes PUT and update the list in place.
  - **CSS:** `.admin-shell` grid.
    - **< 800px:** the sidebar is a horizontal scrolling tab bar under the admin top bar.
    - **≥ 800px:** the sidebar is a 200px column on the left.
    - **≥ 1200px:** the content `max-width` grows.
    - The colours stay as they are, using the existing breakpoints only.

- [ ] **Step 1: Build** as in Interfaces.
- [ ] **Step 2: Verify.**
  - `cd web && npm test && npm run build`. Expected: pass and built.
  - CDP smoke run:
    - `#/admin` as admin shows `.admin-shell` and no `.topbar` (client header).
    - As a guest, it shows "Bạn không có quyền truy cập".
    - `#/library` as `user` lists "Kiếm Sĩ Bóng Đêm".
    - No `Runtime.exceptionThrown`.
- [ ] **Step 3: Commit.** `git add web && git commit -m "feat(web): library page; separate admin area with its own layout; tags and chapter language in admin"`

### Task 7: Browser checks, README, demo pass

**Files:**
- Create: `<scratchpad>/check-reading.mjs`. This is scratch tooling, not committed; reuse `<scratchpad>/cdp.mjs`.
- Modify: `README.md` (feature list and the "re-seed resets admin password" note)

- [ ] **Step 1: Write `check-reading.mjs`.** Each check runs as `check(name, fn)`, like `check-features.mjs`, in a fresh Chrome profile, against `http://localhost:3000` after `npm run seed`:
  1. **Guest read mark:**
     - Open `#/title/2`: no `.chapter-list a.read`.
     - Open `#/read/<title 2 ch1>`, then `#/title/2`: exactly one `a.read`, and its href is ch1.
  2. **Logged-in read mark is from the account:**
     - Log in as `user` via the login form (`user`/`user123`).
     - Clear `localStorage`.
     - Open `#/title/1`: the VI ch1 row has `.read`.
     - Open `#/read/<vi ch2>`, then `#/title/1`: ch1 and ch2 both have `.read`, even after `localStorage.clear()` and a reload.
  3. **Language switch:**
     - On `#/read/<vi ch1 of title 1>`, the select `[aria-label="Ngôn ngữ"]` exists. Choosing `en` changes the hash to the EN ch1 id.
     - On `#/read/<vi ch3>`, the select is absent.
  4. **Data-saver:** on `#/read/<vi ch1 of title 1>`, the first `img` src ends with `page-1.png`. After clicking "Tiết kiệm dữ liệu" it ends with `saver/page-1.jpg`, and that survives a reload.
  5. **Library persists:** as `user`, set the select on `#/title/2` to `plan`, then reload `#/library`. The "Dự định đọc" tab lists title 2.
  6. **Admin separation:**
     - As `admin` (`admin`/`admin123` after the re-seed), `#/admin/titles` has `.admin-shell` and no `.topbar`.
     - As a guest, `#/admin` shows "Bạn không có quyền truy cập".
  7. **Tag chip:** clicking the "Hành động" chip on `#/title/1` leads to `#/?tag=…`, with the heading "Thể loại: Hành động" and title 1 in the grid.
  8. **Layouts:** at widths 375, 1000 and 1300, `#/admin` and `#/library` have no horizontal overflow (`document.documentElement.scrollWidth <= innerWidth`).
  - Every run ends by reporting page errors, which must be none.
- [ ] **Step 2: Run it.**
  - First reset the DB with `cd server && npm run seed`.
  - Then `cd web && npm run build` (the server serves `web/dist`).
  - Then run `node check-reading.mjs` via PowerShell `Start-Job`, as before, and kill the Chrome processes on port 9333 afterwards.
  - Expected: all PASS and no page errors. Fix any FAIL with a failing check first, then the fix (systematic debugging).
- [ ] **Step 3: Screenshots.** Take screenshots of `#/title/1`, `#/read/<vi ch1>` and `#/admin` at 1300px, plus `#/library` at 375px, and check them by eye.
- [ ] **Step 4: README and commit.**
  - Add a short "Features" list to `README.md`: tags, languages, data-saver, read marks, library, admin area.
  - Note that `npm run seed` resets all data, including the admin password, to `admin123`.
  - Run `git add README.md && git commit -m "docs: README features and seed note"`.
