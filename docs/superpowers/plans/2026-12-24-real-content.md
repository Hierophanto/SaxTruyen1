# Real Content Import + Reading Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run import` adds 15 real MangaDex manga (pages proxied live) and 15 Project Gutenberg novels as normal titles, plus 12 client features picked from MangaDex/Comix (latest updates, random, browse filters/sorts/pages, similar titles, chapter search/sort/time, reader zoom/greyscale/dim/progress/fullscreen, reading history).

**Architecture:** Imported titles are ordinary `titles`/`chapters` rows with a `source` column. A MangaDex chapter's content is `mangadex:<uuid>`; `GET /api/chapters/:id` swaps it for proxied page lines in the existing `hq | saver` format, and `GET /api/mangadex/:uuid/:quality/:file` streams only files of known chapters. Client features are small additions to the existing React pages and pure helpers in `web/src/lib`.

**Tech Stack:** Node 24 (built-in fetch, node:test), Express 5, mysql2, React 19 + Vite, Expo (one line).

**Spec:** `docs/superpowers/specs/2026-12-24-import-real-content-design.md` (including its Addendum)

## Global Constraints

- No new dependencies (course penalty). Node built-in `fetch` only.
- Responsive CSS uses only the existing breakpoints `min-width: 800px` and `min-width: 1200px` (exactly 3 layouts).
- UI text in Vietnamese; files LF line endings, UTF-8 without BOM.
- MangaDex: `User-Agent: SaxTruyen-course-demo/1.0`; ≥ 250 ms between api.mangadex.org calls from the import; never send auth headers to image servers; report image loads when `baseUrl` doesn't contain `mangadex.org`.
- Tests never hit the network: MangaDex is stubbed by replacing `globalThis.fetch` for `mangadex` URLs.
- Never commit `mobile/src/api.js` or `docs/superpowers/specs/2026-12-20-saxtruyen-design.md` (user's uncommitted edits).

## Review Focus

1. MangaDex unreachable or slow while reading → the chapter request answers 502 `Không tải được trang từ MangaDex` and the reader shows it; one failed image drops the cached page list so a retry gets a fresh base URL. (Task 1 test: stubbed failure → 502.)
2. The image route as an open proxy → only a `:file` listed in the page list of a chapter stored as `mangadex:<uuid>` is fetched; anything else 404s, including path tricks. (Task 1 test: unknown uuid / unknown file → 404, upstream never called.)
3. Gutenberg books with a table of contents or no `CHAPTER` headings → TOC entries dropped, fallback to ~20,000-char `Phần N` parts. (Task 2 tests.)
4. A title that fails halfway through import (network error between inserts) → no half-imported title left behind; re-running skips finished ones. (Task 3: one transaction per title; manual re-run check.)
5. Hundreds of chapters on a title → chapter search and sort stay usable, reader chapter select still works. (Task 6 browser check on the longest imported manga.)

---

### Task 1: MangaDex chapter reading (server)

**Files:**
- Modify: `server/schema.sql` (titles: `source VARCHAR(64) NULL UNIQUE`)
- Create: `server/src/mangadex.js`
- Create: `server/src/routes/mangadex.js`
- Modify: `server/src/app.js` (mount image route before `loadUser`)
- Modify: `server/src/routes/titles.js` (`GET /chapters/:id` resolves `mangadex:` content)
- Test: `server/test/mangadex.test.js`

**Interfaces:**
- Produces (`server/src/mangadex.js`):
  - `USER_AGENT = 'SaxTruyen-course-demo/1.0'`
  - `mdGet(path: string): Promise<object>` — GET `https://api.mangadex.org` + path with UA; throws `Error` with `.status` when not ok.
  - `pageList(uuid): Promise<{ baseUrl, hash, data: string[], dataSaver: string[] }>` — from `/at-home/server/:uuid`, cached 10 min.
  - `knownPages(uuid)` → cached entry or `undefined`; `forgetPages(uuid)`.
  - `pageLines(uuid, pages): string` — one line per page: `/api/mangadex/<uuid>/data/<f> | /api/mangadex/<uuid>/data-saver/<g>`.
  - `fetchPage(uuid, quality, file): Promise<{ type: string, bytes: Buffer }>` — fetches `baseUrl/quality/hash/file`, reports to `https://api.mangadex.network/report` when required (fire-and-forget), on failure calls `forgetPages(uuid)` and throws.

- [ ] **Step 1: Write the failing tests** in `server/test/mangadex.test.js`. Setup: `startServer()`; insert a comic title and a chapter `(title_id, 'en', 1, 'Test', 'mangadex:11111111-1111-1111-1111-111111111111')`; stub `globalThis.fetch` so URLs containing `mangadex` return canned responses (at-home JSON `{ result:'ok', baseUrl:'https://node.example', chapter:{ hash:'h', data:['a.png','b.png'], dataSaver:['a.jpg','b.jpg'] } }`, image bytes `PNG!` with `content-type: image/png`, report → 200) and count calls; everything else goes to the real fetch. Tests:
  - `mangadex chapter returns proxied page lines` — `GET /api/chapters/<id>` → 200, `content` equals
    `'/api/mangadex/1111…/data/a.png | /api/mangadex/1111…/data-saver/a.jpg\n/api/mangadex/1111…/data/b.png | /api/mangadex/1111…/data-saver/b.jpg'`.
  - `image route serves a listed file with cache header` — `GET /api/mangadex/<uuid>/data/a.png` → 200, body `PNG!`, `content-type` image/png, `cache-control` contains `max-age=86400`; a report POST to `api.mangadex.network/report` was sent (base URL has no `mangadex.org`).
  - `image route 404s for unknown chapter or file without calling upstream` — unknown uuid → 404; known uuid with `c.png` → 404; `data-saver/a.png` (wrong list) → 404; upstream image calls unchanged.
  - `MangaDex down → 502` — make the stub throw for at-home; new chapter (other uuid) → 502 with `{ error: 'Không tải được trang từ MangaDex' }`.
  - `title API returns source` — set `source='mangadex:abc'` on the inserted title; `GET /api/titles/<id>` → `body.source === 'mangadex:abc'`.

- [ ] **Step 2: Run to see them fail.** Run: `cd server && npm test` — Expected: the 5 new tests FAIL (unknown column / 404 route), the rest pass.

- [ ] **Step 3: Implement** the schema column, `mangadex.js`, the route (validate uuid `/^[0-9a-f-]{36}$/`, quality `data|data-saver`, file ∈ the matching list; when not cached, check `SELECT 1 FROM chapters WHERE content = ? LIMIT 1` with `mangadex:<uuid>` first), mount `app.use('/api/mangadex', mangadexRoutes)` before `app.use('/api', loadUser)`, and the `mangadex:` branch in `GET /chapters/:id` (502 on any error from `pageList`).

- [ ] **Step 4: Run tests.** Run: `cd server && npm test` — Expected: all pass (43 + 5).

- [ ] **Step 5: Commit** `feat(server): read MangaDex chapters through a page proxy; titles.source`.

### Task 2: Import helpers (pure)

**Files:**
- Create: `server/src/import-helpers.js`
- Test: `server/test/import-helpers.test.js`

**Interfaces:**
- Produces:
  - `TAG_MAP` (MangaDex English tag name → our tag name): Action→Hành động, Adventure→Phiêu lưu, Comedy→Hài hước, Romance→Tình cảm, Fantasy→Giả tưởng, Slice of Life→Đời thường, School Life→Học đường, Horror→Kinh dị.
  - `mapTags(mdTags: {attributes:{name:{en}}}[]): string[]` — our names, unique, input order.
  - `cleanDescription(text = ''): string` — `[x](y)` → `x`; drop from the first line that is `---` (after trim) onward; 3+ newlines → 2; trim; max 5000 chars.
  - `pickChapters(feed: object[]): { uuid, language, number, name, created_at: Date }[]` — keeps `translatedLanguage` vi/en, `pages > 0`, no `externalUrl`, `chapter` a whole number string ≥ 0; first per (language, number); name = `[attributes.title, group && 'Nhóm dịch: ' + group].filter(Boolean).join(' · ') || 'Chương ' + number`, max 200; created_at = `readableAt || publishAt`.
  - `gutenbergChapters(text: string): { number, name, content }[]` — keeps text between the `*** START OF` and `*** END OF` lines; headings = lines matching `/^(CHAPTER|Chapter)\s+([IVXLCDM]+|\d+)\b[.:]?\s*(.*)$/`; a section shorter than 500 chars (trimmed) is a TOC entry and dropped; ≥ 3 chapters → name = heading remainder or the heading line, max 200; else parts of ~20,000 chars at paragraph breaks named `Phần N`. Content: paragraphs (split on blank lines) with internal newlines joined by one space, joined by `\n\n`. Numbers 1..n.

- [ ] **Step 1: Write the failing tests** (inline fixtures):
  - `mapTags maps known tags and drops others` — `[Action, Drama, Romance, Action]` → `['Hành động', 'Tình cảm']`.
  - `cleanDescription strips links and the --- tail` — `'A [link](http://x) b\n\n---\n**Links:** ...'` → `'A link b'`; 6000-char input → length 5000.
  - `pickChapters filters, dedupes and names` — feed with: vi ch "1" (pages 20, group "G", title "Start"), vi ch "1" again (other group), en ch "2" (external URL), en ch "2.5", es ch "3", en ch "3" (pages 0), en ch "4" (pages 10, no group, no title) → `[{language:'vi', number:1, name:'Start · Nhóm dịch: G'}, {language:'en', number:4, name:'Chương 4'}]` (compare those fields + uuid), `created_at` a Date equal to `readableAt`.
  - `gutenbergChapters drops TOC entries and splits chapters` — header junk + START line + TOC (`CHAPTER I. One\nCHAPTER II. Two\nCHAPTER III. Three`) + three real chapters each > 500 chars with hard-wrapped lines + END line + license junk → 3 chapters named `One`, `Two`, `Three`; content has no single `\n` inside a paragraph; license text absent.
  - `gutenbergChapters falls back to parts` — 50,000 chars of paragraphs, no headings → 3 parts `Phần 1..3`, each ≤ ~22,000 chars, nothing lost (joined content length equals input paragraphs' length within whitespace).

- [ ] **Step 2: Run to see them fail.** Run: `cd server && node --test test/import-helpers.test.js` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** `server/src/import-helpers.js`.

- [ ] **Step 4: Run tests.** Run: `cd server && npm test` — Expected: all pass.

- [ ] **Step 5: Commit** `feat(server): helpers for importing MangaDex and Gutenberg content`.

### Task 3: Import script

**Files:**
- Create: `server/src/import.js`
- Modify: `server/package.json` (`"import": "node --env-file=.env src/import.js"`)
- Modify: `.gitignore` (`server/public/images/imported/`)
- Modify: `README.md` (how to import; credit; needs internet; seed wipes imports)

**Interfaces:**
- Consumes: Task 1 `mdGet`, `USER_AGENT`; Task 2 helpers; `pool` from `db.js`.
- Produces: `npm run import`.

- [ ] **Step 1: Write the script.** Manga: page `/manga?limit=30&offset=…&order[followedCount]=desc&contentRating[]=safe&hasAvailableChapters=true&includes[]=cover_art&includes[]=author` until 15 imported (stop after 300 candidates); skip `source` already present; feed `/manga/<id>/feed?limit=500&translatedLanguage[]=vi&translatedLanguage[]=en&order[chapter]=asc&includes[]=scanlation_group&contentRating[]=safe&contentRating[]=suggestive` → `pickChapters`; none → skip. Name `title.en` else first title (200), author (255), `cleanDescription(description.vi || description.en)`, tags via `mapTags` → ids by name, cover `https://uploads.mangadex.org/covers/<id>/<file>.512.jpg` → `server/public/images/imported/md-<id>.jpg`. Novels: fixed `NOVELS` list (15 ids from the spec with name, author, Vietnamese one-liner, tags) → `https://www.gutenberg.org/cache/epub/<id>/pg<id>.txt` → `gutenbergChapters`, cover `…/pg<id>.cover.medium.jpg` → `gb-<id>.jpg`, chapters `language='en'`. Each title: one transaction on a pool connection (title, tags, chapters with explicit `created_at` for manga); errors log `- skip <name>: <message>` and continue. Covers that fail to download → `cover_url = ''`. Summary line `Imported N manga, M novels`. `await pool.end()` at the end. Guard with `if (import.meta.main)`.
- [ ] **Step 2: Run it for real.** Run: `cd server && npm run import` — Expected: `Imported 15 manga, 15 novels` (some skip lines are fine).
- [ ] **Step 3: Check the data.** Run a query: 30 titles with `source`; every imported title has ≥ 1 chapter; every novel has ≥ 3 chapters and no chapter content containing `*** START OF`; covers exist on disk. Run `npm run import` again — Expected: `Imported 0 manga, 0 novels`.
- [ ] **Step 4: Check reading.** `GET /api/chapters/<an imported manga chapter>` on a running server returns page lines and one `/api/mangadex/…` image returns 200 image bytes.
- [ ] **Step 5: README + commit** `feat(server): npm run import — 15 MangaDex manga and 15 Gutenberg novels`.

### Task 4: Server endpoints for client features

**Files:**
- Modify: `server/src/routes/titles.js`, `server/src/routes/library.js`
- Test: `server/test/titles.test.js`, `server/test/library.test.js`

**Interfaces:**
- Produces:
  - Every title from `GET /api/titles` and `GET /api/titles/:id`: `updated_at` (newest chapter `created_at`, null if none), `latest_chapter` (number of the newest chapter by `created_at DESC, id DESC`, null if none).
  - `GET /api/titles/random` → `{ id }` (404 when there are no titles). Registered before `/titles/:id`.
  - `GET /api/titles/:id`: `chapters[].created_at`; `similar`: up to 6 `{ id, name, type, cover_url, avg_rating }` sharing ≥ 1 tag, most shared tags first, then views desc, then id.
  - `GET /api/history` (login required) → up to 100 `{ chapter_id, read_at, number, chapter_name, language, title_id, name, type, cover_url }`, newest first.

- [ ] **Step 1: Write the failing tests:**
  - `titles carry updated_at and latest_chapter` — seeded title 1: `latest_chapter` is a number, `updated_at` not null; a new title with no chapters → both null.
  - `random returns an existing title id` — 200, `id` in the list ids.
  - `detail lists chapter times and similar titles` — title 1 (Hành động, Phiêu lưu): every chapter has `created_at`; `similar` includes title 3 (shares Phiêu lưu), excludes title 1 itself, length ≤ 6.
  - `history lists the user's reads newest first` — user reads ch A then ch B (POST read) → `GET /api/history` first entry is B with `name` of its title; logged out → 401.
- [ ] **Step 2: Run to see them fail.** `cd server && npm test` — Expected: 4 new FAIL.
- [ ] **Step 3: Implement** (subqueries in `SELECT_TITLE`; history query joins `chapter_reads → chapters → titles`).
- [ ] **Step 4: Run tests.** `cd server && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(server): latest chapter, random title, similar titles, reading history`.

### Task 5: Web helpers

**Files:**
- Create: `web/src/lib/time.js`, `web/src/lib/time.test.js`
- Modify: `web/src/lib/search.js`, `web/src/lib/search.test.js`, `web/src/lib/router.js`, `web/src/lib/router.test.js`

**Interfaces:**
- Produces:
  - `timeAgo(date: string|Date, now = Date.now()): string` — `vừa xong` (< 1 min), `N phút trước`, `N giờ trước`, `N ngày trước` (< 30 days), `N tháng trước` (< 12 × 30 days), `N năm trước`.
  - `sortTitles(titles, 'updated' | 'az' | …)` — `updated`: `updated_at` desc, nulls last; `az`: `name.localeCompare(b.name, 'vi')`.
  - `tagFilter(titles, include: string[] = [], exclude: string[] = [])` — every include tag present, no exclude tag.
  - `paginate(items, page, size = 24)` → `{ items, page, pages }` (page clamped to 1..pages, pages ≥ 1).
  - `filterChapters(chapters, q)` — `q` empty → all; else `String(number) === q.trim()` or folded name includes folded q.
  - `sourceLink(source)` → `{ label, url }` or null: `mangadex:<id>` → `MangaDex`, `https://mangadex.org/title/<id>`; `gutenberg:<id>` → `Project Gutenberg`, `https://www.gutenberg.org/ebooks/<id>`.
  - `matchRoute('#/history')` → `{ page: 'history' }`.

- [ ] **Step 1: Write the failing tests** with those exact values (e.g. `timeAgo(now - 90_000, now) === '1 phút trước'`, `timeAgo(now - 3 * 3600_000, now) === '3 giờ trước'`, `timeAgo(now - 400 * 86400_000, now) === '1 năm trước'`; `paginate(50 items, 3)` → 2 items, pages 3; `paginate([], 5)` → page 1, pages 1; `tagFilter` include+exclude; `sortTitles az` puts `Ánh` between `An` and `Bé`).
- [ ] **Step 2: Run to see them fail.** `cd web && npm test` — Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** `cd web && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(web): helpers for time ago, sorting, tag filters, pages, chapter search, sources`.

### Task 6: Web pages — home/browse, title page, history, random, credit (+ mobile credit)

**Files:**
- Modify: `web/src/pages/Home.jsx`, `web/src/components/TitleCard.jsx`, `web/src/pages/TitleDetail.jsx`, `web/src/components/Header.jsx`, `web/src/App.jsx`, `web/src/styles.css`
- Create: `web/src/pages/History.jsx`, `web/src/components/Pager.jsx`
- Modify: `mobile/src/screens/TitleScreen.js` (credit line)

**Interfaces:**
- Consumes: Task 4 fields/endpoints, Task 5 helpers.

- [ ] **Step 1: Browser check first (RED).** Scratch `check-real.mjs` against a server running this branch: home card shows `Chương N · … trước`; "Bộ lọc" panel include Hành động + exclude another tag narrows the grid; sort "Tên A–Z" orders names; pager shows and page 2 differs; side menu "Ngẫu nhiên" lands on `#/title/<id>`; title page of an imported manga shows `Nguồn: MangaDex` link, "Truyện tương tự" row, chapter search `1` narrows the list, order toggle reverses it, rows show `… trước`; `#/history` logged in lists the last read chapter first, guest sees a login link. Expected: FAIL.
- [ ] **Step 2: Implement.** TitleCard shows `Chương {latest_chapter} · {timeAgo(updated_at)}` when present. Home: "Mới cập nhật" = `sortTitles(titles, 'updated').slice(0, 12)`; filter panel `<details className="filters">` with tri-state tag chips (`aria-label` = `"<tag>: <Có|Không có|Bất kỳ>"`); include starts from the `tag` route param; sort adds `updated`/`az`; `Pager` (‹ 1 2 … ›, `aria-current="page"`) under the grid and results, page resets when filters/sort/search change. Header side menu: "Ngẫu nhiên" (dice icon) button → `api('/api/titles/random')` → `location.hash`; "Lịch sử" link; avatar menu "Lịch sử đọc". `History.jsx`: user null → login prompt; list rows (cover, title link, `Chương N · name` link to reader, `timeAgo(read_at)`). TitleDetail: source line under author; "Truyện tương tự" `row-scroll` of TitleCards after the description; chapter tools row (search input `aria-label="Tìm chương"`, order button "Cũ nhất trước"/"Mới nhất trước"); each chapter row `<time>` with `timeAgo(created_at)`. Mobile TitleScreen: `Nguồn: MangaDex` / `Nguồn: Project Gutenberg` text when `source` set.
- [ ] **Step 3: Run checks.** `cd web && npm test && npm run build`; `check-real.mjs` — Expected: all PASS, no page errors, no horizontal overflow at 375/1000/1300; `cd mobile && npm test`.
- [ ] **Step 4: Commit** `feat(web): latest updates, browse filters, pages, random, similar titles, chapter tools, history, source credit`.

### Task 7: Reader features

**Files:**
- Modify: `web/src/pages/Reader.jsx`, `web/src/styles.css`

**Interfaces:**
- Consumes: existing `readerPrefs`; adds `zoom` (60/80/100/120/150, default 100), `fit` (false), `grey` (false), `dim` (0–60 step 10).

- [ ] **Step 1: Browser check first (RED).** Add to `check-real.mjs`: comic reader has "Cài đặt đọc" panel; `+` makes page images wider (`max-width` > 800px) and it persists after reload; "Vừa chiều rộng" makes images fill the strip width; "Đen trắng" sets `grayscale` in the image filter; dim 30 sets `brightness(0.7)`; progress bar width grows after scrolling down; page select "Trang" jumps (scrolls so page 3 is near the top); "Toàn màn hình" button exists and `F` calls `requestFullscreen` (stubbed in the check); book reader shows the progress bar. Expected: FAIL.
- [ ] **Step 2: Implement.** Comic settings move into `<details className="reader-panel"><summary>Cài đặt đọc</summary>…</details>` (data-saver, zoom −/value/+, fit toggle, greyscale toggle, dim `<input type="range" aria-label="Làm tối">`). Strip images: `max-width: fit ? none : 800 * zoom / 100 px`, `filter: grayscale(…) brightness(1 - dim/100)`. Fixed `.reader-progress` bar (scroll %), comic page `<select aria-label="Trang">` in a floating pill updated on scroll (requestAnimationFrame), jump via `scrollIntoView`. Fullscreen button + `F` key in the existing key handler (`document.fullscreenElement ? exitFullscreen() : documentElement.requestFullscreen()`).
- [ ] **Step 3: Run checks.** `cd web && npm test && npm run build`; `check-real.mjs` all PASS; earlier `check-reading.mjs` still all PASS.
- [ ] **Step 4: Commit** `feat(web): reader zoom, fit, greyscale, dim, progress, page jump, fullscreen`.
