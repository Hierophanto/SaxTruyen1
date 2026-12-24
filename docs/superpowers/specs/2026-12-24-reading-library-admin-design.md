# SaxTruyen: Reading, Library & Separate Admin (Design)

Adds four things to the **website** (`web/` + `server/`):
- tags
- chapter languages
- a data-saver toggle in the reader
- a personal library with read-chapter tracking

It also moves the admin pages into an admin area of their own.

Base spec: `docs/superpowers/specs/2026-12-20-saxtruyen-design.md`. All its constraints still hold:
- Express 5 + MySQL 8 + React/Vite
- no extra libraries (the rubric takes off 10 points for "ready-made libraries")
- exactly 3 layouts, split at 800px and 1200px
- Vietnamese UI
- dark theme, accent `#f97316`

**Base:** branch `reading-library`, cut from `mobile` at 7416707. That commit holds the font, icons, orange accent, reader shortcuts, book settings and sorting this design builds on. Nothing is pushed without asking.

## Why

To make SaxTruyen feel closer to MangaDex for the course demo. That means:
- series pages with tags
- a reader with language and quality options
- a library where logged-in users track what they read
- a visible split between the reader-facing site and the admin side

## Goals

1. **Series page** (`#/title/:id`):
   - cover, tags shown as chips, and the chapter list
   - a language filter on the chapter list
   - a library button with a status menu
   - **chapters already read are dimmed**, as on other comic sites
2. **Reader** (`#/read/:id`):
   - a chapter dropdown
   - ‹ › buttons and the ←/→ keys, both staying within the current language
   - a language switch to the same chapter number in another language
   - a data-saver / high-quality toggle for comics
   - opening a chapter marks it as read
3. **Library** (`#/library`, logged-in only): tabs by status, and each entry shows the last chapter read.
4. **Read marks:** logged-in users' read marks are stored in the database and follow the account. Guests' are kept in the browser.
5. **Admin area:** `#/admin…` renders in its own layout. It has its own sidebar and none of the client header or side menu.

## Non-goals

- Mobile app features. The mobile app only gets the small compatibility fixes described under Compatibility.
- Merging guest read marks into the account on login.
- "Mark as unread" or "mark all as read".
- Image upload or server-side image resizing, since that would need an image library.
- Languages other than Vietnamese and English, and user-created tags.

## Anti-goals

- Anything that breaks the existing rubric features: comments and ratings, the ad popup, the contact form, the admin requirements (site views, content updates, comment list and delete), or the 3 layouts.
- An existing comic chapter, or a chapter without `|` lines, rendering differently from today.

## Decisions (made with the user)

- **Admin separation:** option A, an admin area of its own in the same SPA and the same build at `#/admin`. Same login, with an admin-only layout.
- **Data-saver storage:** option 1. Each line of a comic chapter's `content` is either `hq_url`, or `hq_url | saver_url`. A line without `|` uses the same URL in both modes.
- **"Đọc tiếp" is removed:**
  - the Home row, the title-page button and `web/src/lib/progress.js` with its test all go
  - they are replaced by dimmed read chapters, as the user asked
- **Read marks:** stored in the account (new `chapter_reads` table) for logged-in users, and in the browser for guests.
- **Languages:** `vi` and `en` only. Labels: "Tiếng Việt" and "English". Badges: "VI" and "EN".
- **Tags:** a fixed, seeded list (Hành động, Phiêu lưu, Hài hước, Tình cảm, Giả tưởng, Đời thường, Học đường, Kinh dị). The admin assigns them with checkboxes on the title form.
- **Library statuses:** `reading` Đang đọc, `plan` Dự định đọc, `completed` Đã đọc xong, `dropped` Bỏ dở. Reading a chapter does **not** add a title to the library: only the status menu does, as on MangaDex.

## Approaches considered (data-saver)

1. **Two URLs per content line (chosen).** No schema change for pages, outside URLs work, and it is edited in the existing textarea.
2. **A `pages` table** with `hq_url` and `saver_url`. Cleaner data, but needs a new page editor.
3. **A folder convention** (`/images/saver/<name>`). Nothing extra to type, but it only works for local files and needs fallback code.

## Data model (changes to `server/schema.sql`)

- **`tags`**:
  - `id` INT PK AUTO_INCREMENT
  - `name` VARCHAR(50) UNIQUE NOT NULL
- **`title_tags`**:
  - `title_id`, `tag_id`
  - PK (`title_id`, `tag_id`)
  - both FKs `ON DELETE CASCADE`
- **`chapters`**:
  - add `language ENUM('vi','en') NOT NULL DEFAULT 'vi'`
  - replace `UNIQUE (title_id, number)` with `UNIQUE (title_id, language, number)`
- **`library`**:
  - `user_id` FK → users, cascade
  - `title_id` FK → titles, cascade
  - `status ENUM('reading','plan','completed','dropped') NOT NULL`
  - `updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`
  - PK (`user_id`, `title_id`)
- **`chapter_reads`**:
  - `user_id` FK → users, cascade
  - `chapter_id` FK → chapters, cascade
  - `read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`
  - PK (`user_id`, `chapter_id`)

Schema changes go in `schema.sql` (it drops and recreates everything), and `npm run seed` rebuilds the database. No migration scripts are needed, because the data is sample data.

## API (changes)

The API stays public unless marked otherwise. `loadUser` already sets `req.user` on every `/api` route.

**Public:**
- `GET /api/tags` → `[{ id, name }]` ordered by name.
- `GET /api/titles`: each title gains `tags: string[]`, built with GROUP_CONCAT and split in JS. Filtering by tag happens on the client, like search does today.
- `GET /api/titles/:id`:
  - gains `tags: [{ id, name }]`
  - `chapters` rows gain `language`, ordered with Vietnamese first, then by number
  - gains `my: { status } | null`: the logged-in user's library row, `null` for guests or when the title isn't in the library
  - gains `read_ids: number[]`: ids of this title's chapters the logged-in user has read, `[]` for guests
- `GET /api/chapters/:id`:
  - gains `language`
  - `prev_id`/`next_id` only look at the same `title_id` **and** `language`
  - gains `siblings: [{ id, number, name }]`: chapters of the same title and language, for the dropdown
  - gains `translations: [{ language, id }]`: chapters of the same title and number in other languages

**User (`requireUser`):**
- `GET /api/library` → the user's library rows:
  - `{ title_id, name, type, cover_url, status, updated_at }`
  - plus the most recently read chapter of that title: `last_chapter_id`, `last_chapter_number`, `last_chapter_language`, all `null` if none has been read
  - newest `updated_at` first
- `PUT /api/library/:titleId` with body `{ status }`:
  - `status` is one of the four values, or `null` to remove the title from the library
  - an upsert with INSERT … ON DUPLICATE KEY UPDATE; `null` deletes the row
  - returns `{ status }`
  - an unknown title gives 404 through the existing FK error mapping
  - a bad status gives 400
- `POST /api/chapters/:id/read`:
  - upserts the `chapter_reads` row (refreshing `read_at`)
  - an unknown chapter gives 404
  - returns 204

**Admin:**
- `POST /api/titles` and `PUT /api/titles/:id` accept `tag_ids: number[]`.
  - Optional on POST.
  - On PUT, the given list replaces the set; leaving it out keeps the current tags.
  - The delete and insert may run in one transaction or as two statements (builder's call).
  - Unknown tag ids give 400.
- Chapter POST/PUT accept `language` (`vi` | `en`, default `vi`). A duplicate (title, language, number) gives 409, as today.
- The existing admin endpoints (stats, comments, contacts) stay unchanged.

## Web (client side)

- **`lib/chapter.js`:** `chapterPages(content)` returns `[{ hq, saver }]`. It splits each line on `|` and trims both parts; `saver` falls back to `hq`. Tests cover a plain line, a pair, extra spaces, blank lines and CRLF.
- **`lib/reads.js`** (replaces `lib/progress.js`) holds guest read marks in `localStorage` under `readChapters`, as an array of chapter ids:
  - `markRead(id)`, `readIds()`
  - plus a pure helper with a test, so a corrupt value reads as empty
- **Series page (`TitleDetail.jsx`):**
  - **Tag chips** link to `#/?tag=<name>`. Home filters by tag, and `filterTitles` gains a `tag` argument, with a test. The router reads `tag` next to `type`.
  - **No tag picker on Home (builder's call):** a tag filter is reached by clicking a chip on a series page. The filtered Home shows the heading "Thể loại: <tag>" and a "Bỏ lọc" link back to `#/`. `GET /api/tags` serves the admin checkboxes.
  - **Language filter:** chips (Tất cả / Tiếng Việt / English), shown only if the title has chapters in more than one language. Each chapter row shows a VI/EN badge.
  - **Read chapters:**
    - The chapter rows whose id is in `read_ids` (logged in) or `readIds()` (guest) get a `read` class.
    - It dims them with a muted text colour and lower opacity, and adds a small "Đã đọc" label for screen readers and clarity.
  - **Library button:**
    - Logged in: a `<select>` with "Thêm vào thư viện" (no status) plus the four statuses, which calls `PUT /api/library/:id`.
    - Logged out: links to login.
  - **"Đọc từ đầu":** the first chapter in Vietnamese if there is one, otherwise the first chapter overall. It is the only "read" button.
- **Reader (`Reader.jsx`):**
  - **Top bar:** ‹, a chapter `<select>` (siblings), a language `<select>` (shown when `translations` is not empty; picking one navigates to that chapter id), and ›. The arrow keys work as today.
  - **Data-saver toggle** for comics: "Tiết kiệm dữ liệu" / "Chất lượng cao". It is stored in `localStorage` under `readerPrefs.saver` and picks `saver` or `hq` per page. It defaults to high quality.
  - **On load:**
    - logged in → `POST /api/chapters/:id/read` (errors are ignored)
    - guest → `markRead(id)`
  - The reader needs the user, so `App.jsx` passes `user` to `Reader`.
- **Home:** the "Đọc tiếp" row is removed. The sorting and the rest stay.
- **Library page (`#/library`, new `Library.jsx`):**
  - status tabs with counts
  - a grid of covers, each with the title name, "Đã đọc: Chương N (VI)" linking to that chapter (or "Chưa đọc chương nào"), and a status `<select>` to change or remove
  - logged out: a prompt to log in
  - added to the client side menu as "Thư viện", with an outline icon in the same style as the others

## Web (admin side)

- **Routing:** `App.jsx` renders `<AdminLayout>` instead of the client `Header`/side menu/footer when the route starts with `admin`. Routes:
  - `#/admin`: Tổng quan (stat cards plus the most-viewed list)
  - `#/admin/titles`: the existing AdminTitles, with tag checkboxes on the title form and a language select on the chapter form
  - `#/admin/comments`: the comment table with delete
  - `#/admin/contacts`: the contact messages
- **`AdminLayout`:**
  - a top bar: "SaxTruyen Admin", the username, "Về trang đọc" (back to `#/`) and "Đăng xuất"
  - a sidebar with the four sections
  - non-admins see the existing "Bạn không có quyền truy cập" screen inside a minimal layout
- **Splitting `Admin.jsx`:** it splits into one component per section, either in one file or several (builder's call). Behaviour is unchanged.
- **Layout breakpoints:**
  - under 800px, the admin sidebar becomes a horizontal scrolling tab bar
  - from 800px, the sidebar is pinned on the left
  - from 1200px, the content area is wider
- **Visibility:** the client side menu's "Quản trị" link stays, for admins only. The ad popup doesn't appear in the admin area.

## Seed

- Insert the 8 tags and assign 1–3 to each of the 6 titles.
- Add English chapters 1–2 for one comic and one book, to demo the language switch.
- **Saver images:** add small JPEG versions of `page-1..3` under `server/public/images/saver/` (made once with headless Chrome or any tool, then committed). Seed comic chapter 1 uses `hq | saver` lines, and the other chapters stay plain (to demo the fallback).
- Give `user` a library row (status `reading`) and read marks for chapter 1 of that title, so the dimmed chapter and the library both show in the demo.

## Compatibility

- **Mobile `chapterPages`:** the mobile app copies `lib/chapter.js`. Its version must take the part before `|` so comic pages still load. It is a one-line change plus a test, and the mobile reader always uses HQ.
- **Mobile chapter list (builder's call):** `TitleScreen` shows only the Vietnamese chapters, falling back to all chapters if a title has none in Vietnamese. Otherwise the list would show "Chương 1, 2, 3, 1, 2". It is a one-line filter.
- The mobile app ignores the other new fields. `prev_id`/`next_id` become per-language, which is correct for mobile too.

## Testing

- **Server:** `node:test` against `saxtruyen_test`, as today:
  - tags in the list and detail
  - `my` and `read_ids` for a guest and for a user
  - prev/next staying within the language
  - `translations` and `siblings`
  - library PUT (each status, `null` removes, a bad status → 400, an unknown title → 404, logged out → 401)
  - read POST (inserts, then a repeat refreshes `read_at`; unknown chapter → 404; logged out → 401)
  - library GET last-read fields
  - admin `tag_ids` replace
  - chapter `language` and the per-language duplicate → 409
- **Web lib:** `chapterPages` pairs, `filterTitles` by tag, and parsing in `reads.js`.
- **Browser check** (headless Chrome, as for the last features):
  - a read chapter row is dimmed after reading, for a guest and for a logged-in user (and for the user, it survives clearing `localStorage`)
  - the language switch
  - the data-saver toggle changes `img.src`
  - the library select persists across a reload
  - the admin layout shows no client header
  - a non-admin at `#/admin` sees the "no access" screen

## Left to the builder

- Component and file split, CSS details, exact SQL.
- Whether the tag replace is transactional.
- How the saver JPEGs are produced.
- Wording of empty states.
