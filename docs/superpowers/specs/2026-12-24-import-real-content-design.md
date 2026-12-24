# Import real content (MangaDex manga + Project Gutenberg novels) — design

## Intent

For the course demo, the site should look like a real reading site: 15 real manga and 15 real novels next to the
hand-made sample titles. Everyday reading of all of MangaDex is **not** the goal.

## Goals

- One command, `npm run import` (in `server/`), adds 15 MangaDex manga and 15 Project Gutenberg novels as ordinary
  rows in `titles` / `chapters`, so every existing feature works on them unchanged: home carousel, tags, search,
  comments, ratings, library, read marks, admin editing, mobile app.
- Manga pages are read live from MangaDex through our server (full quality and data-saver), with no change to the web
  reader or the mobile app.
- Credit the sources as MangaDex requires: "Nguồn: MangaDex" on the title, scanlation group on each chapter.

## Non-goals

- Browsing/searching MangaDex from the site; importing more than 15 + 15; keeping imports in sync with MangaDex.
- Storing manga page images on our server.
- Offline manga reading during the demo (reading manga needs internet).

## Anti-goals (a failure even if it works)

- An open image proxy: the server must only ever fetch pages of chapters that exist in our database.
- Breaking MangaDex's usage rules: no hotlinking from the browser, real User-Agent, under ~5 requests/second,
  report image loads to MangaDex@Home, credit MangaDex and groups.
- Adding dependencies (course penalty): Node's built-in `fetch` only.

## Constraints (from MangaDex docs, checked 2026-12-24)

- No CORS for other sites and hotlinked images get a wrong response → everything goes through Express.
- ~5 req/s per IP globally; `GET /at-home/server/:id` 40/min; at-home base URLs are valid ≥ 15 minutes.
- Page URL = `baseUrl/{data|data-saver}/{hash}/{file}`; when `baseUrl` doesn't contain `mangadex.org`, each image
  load must be reported to `POST https://api.mangadex.network/report` (`url, success, cached, bytes, duration`).
- `availableTranslatedLanguage` on a manga is not reliable: popular licensed titles (e.g. Frieren) list `vi` but
  their vi/en chapters were removed. Readability must be checked on the chapter feed.
- Rubric: exactly 3 layouts (800/1200px) — the only UI change is one credit line, no new layout.

## Approaches

- **A. Import once into the database (chosen).** Titles and chapter lists become normal rows; manga pages resolved
  live; novels' full text stored. Every feature works on them. Cost: manga reading needs internet.
- B. Live only (separate MangaDex page, nothing stored): comments/library/read marks don't work, no novel source.
- C. Download all manga images to disk: works offline, but re-hosts hundreds of MB of fan-translated scans.

Novel source: **Project Gutenberg** (chosen; public domain, plain text, reliable) over Vietnamese Wikisource (messier
markup, unreliable chapters). Novels are in English on a Vietnamese site — accepted.

## Design

### Database

- `titles.source VARCHAR(64) NULL UNIQUE` — `mangadex:<manga uuid>` or `gutenberg:<book id>`; NULL for own titles.
  Used to skip already-imported titles (re-running import is safe) and to show the credit link.
- MangaDex chapter row: `content = 'mangadex:<chapter uuid>'`, `name = 'Chương N · Nhóm dịch: <group>'`
  (or `'Chương N'` with no group).
- `npm run seed` still resets everything, imported titles included.

### Import script — `server/src/import.js`, `npm run import`

- Sends `User-Agent: SaxTruyen-course-demo/1.0`; waits ≥ 250 ms between MangaDex calls.
- **Manga:** page through `GET /manga` ordered by `followedCount` desc, `contentRating[]=safe`, with `cover_art` and
  `author` included. For each candidate not already imported, read its feed (`translatedLanguage[]=vi,en`,
  `order[chapter]=asc`, `includes[]=scanlation_group`, first 500 chapters). Keep chapters with `pages > 0`, no
  `externalUrl`, and a whole-number chapter (10.5 and null are skipped); keep the first per (language, number).
  No chapters left → skip the manga. Stop at 15.
  - name: `title.en`, else the first title; author: first author's name; description: `vi`, else `en`, with
    Markdown links reduced to their text and anything after a `---` line dropped; cut to the API's limits
    (200 / 255 / 5000).
  - tags: MangaDex English tag names mapped to our 8 tags (Action→Hành động, Adventure→Phiêu lưu, Comedy→Hài hước,
    Romance→Tình cảm, Fantasy→Giả tưởng, Slice of Life→Đời thường, School Life→Học đường, Horror→Kinh dị);
    others dropped.
  - cover: the 512px thumbnail `uploads.mangadex.org/covers/<id>/<file>.512.jpg` saved to
    `server/public/images/imported/md-<id>.jpg` (gitignored), `cover_url = /images/imported/md-<id>.jpg`.
- **Novels:** a fixed list in the script of 15 Gutenberg ids with name, author, a one-line Vietnamese description
  and 1–2 of our tags: Pride and Prejudice (1342), Frankenstein (84), Alice's Adventures in Wonderland (11),
  Dracula (345), The Strange Case of Dr Jekyll and Mr Hyde (43), Jane Eyre (1260), Treasure Island (120),
  The Time Machine (35), The War of the Worlds (36), Peter Pan (16), The Picture of Dorian Gray (174),
  Around the World in Eighty Days (103), The Adventures of Tom Sawyer (74), The Wonderful Wizard of Oz (55),
  The Hound of the Baskervilles (2852).
  - text: `gutenberg.org/cache/epub/<id>/pg<id>.txt`; keep only between the `*** START OF` and `*** END OF` lines;
    join hard-wrapped lines inside a paragraph (paragraphs stay separated by blank lines, as the reader expects).
  - chapters: split at lines starting with `CHAPTER`/`Chapter` + a number or Roman numeral; a heading whose text up
    to the next heading is short (< 500 chars) is a table-of-contents entry and is dropped. Fewer than 3 chapters
    found → split into parts of about 20,000 characters at paragraph breaks, named `Phần N`. Chapter names: the
    heading line (or `Phần N`); all chapters `language = 'en'`.
  - cover: `gutenberg.org/cache/epub/<id>/pg<id>.cover.medium.jpg` → `server/public/images/imported/gb-<id>.jpg`.
- One title failing (network, parse) is logged and skipped; the rest continue. Prints a summary at the end.

### Reading MangaDex chapters — server

- `GET /api/chapters/:id`: when `content` starts with `mangadex:`, the server gets the page list from
  `GET /at-home/server/<uuid>` (cached in memory 10 minutes per chapter) and returns `content` as page lines
  `/api/mangadex/<uuid>/data/<file> | /api/mangadex/<uuid>/data-saver/<file>`. The reader and mobile app already
  understand that format. MangaDex unreachable → 502 `Không tải được trang từ MangaDex`.
- `GET /api/mangadex/:uuid/:quality/:file` (`quality` = `data` | `data-saver`): only serves a file listed in the
  cached page list of a chapter whose `content` is `mangadex:<uuid>` in our DB (otherwise 404). Fetches
  `baseUrl/quality/hash/file`, sends the bytes with `Cache-Control: public, max-age=86400`, and reports the load to
  MangaDex@Home when required (fire-and-forget). A failed fetch drops the cached page list so the next request gets
  a fresh base URL. Mounted before `loadUser`, so page images don't each cost a session lookup.

### Website

- Title page: when `source` is set, a line `Nguồn: MangaDex` (link to `https://mangadex.org/title/<uuid>`) or
  `Nguồn: Project Gutenberg` (link to `https://www.gutenberg.org/ebooks/<id>`). The title API returns `source`.
- Nothing else changes: chapter names already carry the group credit.

### Mobile app

- Title screen shows the same `Nguồn: …` line (plain text) when `source` is set — the app also lets people read
  these chapters, so MangaDex's credit rule applies there too. Reader unchanged.

### Tests

- Pure helpers (tag mapping, description cleanup, chapter pick/dedupe, Gutenberg trimming/unwrapping/splitting with
  the < 3 fallback) get unit tests with small inline fixtures — no network in tests.
- Routes: a `mangadex:` chapter returns proxied page lines; the image route 404s for a uuid/file not in our DB;
  MangaDex failure → 502. MangaDex is stubbed by replacing the server's fetch for `*.mangadex.*` URLs in tests.
- A manual run of `npm run import` against the real APIs, then a browser check that a manga chapter and a novel
  chapter render.

## Left to the builder

- Exact module split (e.g. a small `mangadex.js` with the page-list cache next to the routes), function names,
  log format, the Vietnamese one-liners and tag picks for the 15 novels.

## Addendum — client features picked from the MangaDex/Comix comparison (2026-12-24)

The user asked to go ahead without further questions on the recommended picks (numbers from the comparison list).
These are my calls, within the same constraints (no dependencies, 800/1200px only, Vietnamese UI):

- **3 Latest updates by chapter:** titles carry `updated_at` (newest chapter's `created_at`) and `latest_chapter`;
  cards show `Chương N · 2 giờ trước`; "Mới cập nhật" sorts by it. Imported MangaDex chapters keep MangaDex's release
  time as `created_at`, so the dates are real.
- **6 Random title:** `GET /api/titles/random` → `{ id }`; "Ngẫu nhiên" in the side menu opens it.
- **7, 10, 12 Browse:** a "Bộ lọc" panel with tag chips that cycle *any → include → exclude*; sort adds
  "Mới cập nhật" and "Tên A–Z"; lists show 24 titles per page with page buttons.
- **15 Similar titles:** the title API returns up to 6 titles sharing the most tags; shown as a row on the title page.
- **18, 19 Chapter list:** a search box (number or name) and a newest/oldest-first toggle; each row shows its
  upload time. Chapter MangaDex names are the chapter's own title and `Nhóm dịch: <group>` (the list already shows
  `Chương N`), replacing the `Chương N · …` name in the design above.
- **25–27, 31 Reader:** a "Cài đặt đọc" panel (native `<details>`) with data-saver, zoom −/+ and "Vừa chiều rộng",
  greyscale and a dim slider (comics); a thin reading-progress bar; a page counter/jump (comics); a fullscreen button
  and the `F` key. All remembered in `readerPrefs` like the existing settings.
- **38 Reading history:** `GET /api/history` (last 100 reads, newest first) and a `#/history` page "Lịch sử đọc",
  linked from the side menu and the avatar menu; guests are asked to log in.
