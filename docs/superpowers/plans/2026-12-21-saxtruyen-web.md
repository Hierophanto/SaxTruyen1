# SaxTruyen Web Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SaxTruyen website: a React + Vite single-page app that talks to the existing Express API on the `backend` branch.

**Architecture:** A handwritten hash router in `App.jsx` picks a page component. Pages call a tiny `fetch` wrapper (`lib/api.js`). The login session is the server's HttpOnly `sid` cookie, so the website never touches a token. The Vite dev server proxies `/api` and `/images` to `:3000`. In production, Express serves `web/dist`. All CSS is one handwritten mobile-first file with breakpoints at 800px and 1200px.

**Tech Stack:** React, Vite, plain CSS, `node:test` for the pure-logic modules.

**Spec:** `docs/superpowers/specs/2026-12-20-saxtruyen-design.md` (sections "Website", "HTML", "Responsive"). The backend API it consumes is described in `docs/superpowers/plans/2026-12-20-saxtruyen-backend.md` and implemented in `server/src/routes/`.

## Global Constraints

- Dependencies are **only** `react`, `react-dom`, `vite` and `@vitejs/plugin-react`. Strip anything else the Vite template adds (eslint and its plugins, globals). No router, axios, cookie, UI or icon libraries.
- One stylesheet, `src/styles.css`. It's mobile-first, with exactly two breakpoints: `@media (min-width: 800px)` and `@media (min-width: 1200px)`. No CSS framework.
- `index.html` has `<html lang="vi">`, `<meta charset="UTF-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<title>SaxTruyen</title>`, and the module script at the end of `<body>`.
- Use semantic elements: `header`, `nav`, `main`, `section`, `article` (title card, comment), `aside` (most-viewed), `footer`. Every input has a `<label>`, every `<img>` has `alt`, and forms use `required`, `type="email"` and `maxLength`, matching the server limits:
  - name 100, email 100, comment and message 2000
  - username 3–50, password ≥ 6
  - title name 200, author and cover_url 255, description 5000
- Routes:
  - `#/` Home
  - `#/title/:id` Title detail
  - `#/read/:id` Reader
  - `#/about` About
  - `#/login` Login
  - `#/register` Register
  - `#/admin` Admin
- Ad popup: shows `60_000` ms after Home mounts, unless the cookie `hideAd=1` is set. Only the ✕ button sets `hideAd=1; max-age=31536000; path=/`.
- Site views: `POST /api/visit` runs once per full page load, from `App`'s mount effect. **No `<React.StrictMode>`**: it double-runs effects in dev, which would double-count visits and title views.
- **Visual style (decided by the user): MangaDex-like layout and feel. Copy no logo, name, icons or assets.**
  - Dark theme: background `#191a1c`, surfaces `#2c2c2c`, text `#e6e6e6`, muted `#a0a0a0`, and SaxTruyen's own accent, violet `#8b5cf6`.
  - System font stack. Cards with 4–6px radius.
  - **Top bar:** ☰ button, the "SaxTruyen" text logo, a search box (filters titles by name on Home), and the user button or login.
  - **Left side menu:** Trang chủ, Truyện tranh, Truyện chữ, Giới thiệu, Quản trị (admins only).
    - Below 1200px it's an overlay drawer opened by ☰, with a dim backdrop.
    - From 1200px it's pinned open at 240px and ☰ is hidden.
  - **Cover cards:** 5:7 cover, the title clamped to 2 lines under it, and a small type badge in the corner.
  - **Title page:** a banner whose background is the title's own cover, blurred and darkened (`filter: blur(...)`, gradient overlay), with the sharp cover and large title on top. Tabs below: Chương / Bình luận.
- Copy: the UI text is Vietnamese. Nav labels are `Trang chủ`, `Truyện tranh`, `Truyện chữ`, `Giới thiệu`, `Đăng nhập`, `Đăng ký`, `Đăng xuất`, `Quản trị`.
- Status codes: a 409 from `/api/auth/register` is shown as "Tên đăng nhập đã tồn tại". A 409 from the chapter endpoints is shown as "Số chương đã tồn tại".
- Testing: the pure modules in `src/lib/` get `node:test` tests (`npm test`). Components are verified with `npm run build` plus the manual check steps, which run against the real backend (`cd server && npm start`).

## Review Focus

1. **Leaving Home before 60 s** (going to a title page) must never pop the ad on another page. The timer is cleared on unmount. Checked manually in Task 3.
2. **Junk hashes** (`#/title/abc`, `#/nope`, `#/read/`) show a "Không tìm thấy" page, not a blank screen or a crash. Tested by `matchRoute` in Task 1.
3. **Non-JSON or failed responses** (backend down → the Vite proxy returns a 502 HTML page, or a network error) show a readable error, not an uncaught exception. Tested in `api.test.js` in Task 1.
4. **Comic content with CRLF line endings, blank lines or stray spaces** (an admin pasting from Windows) renders no broken `<img>`. Tested by `chapterPages` in Task 1.
5. **Long Vietnamese title names** don't break the grid at any breakpoint: names are clamped to 2 lines with an ellipsis. Checked manually in Task 3.

---

## File map

```
web/
  package.json        scripts: dev, build, preview, test
  vite.config.js      react plugin; proxy /api + /images -> http://localhost:3000
  index.html
  src/
    main.jsx          createRoot(...).render(<App />)  (no StrictMode)
    App.jsx           hash routing, current user, visit counter, layout
    styles.css
    lib/
      router.js       matchRoute
      cookie.js       getCookie, setCookie
      api.js          api
      chapter.js      chapterPages, paragraphs
      *.test.js       node:test tests for the four modules above
    components/
      Header.jsx      top bar (☰, logo, search, user/logout) + left side menu (drawer/pinned)
      Spotlight.jsx   home hero carousel (auto-rotates)
      TitleCard.jsx
      StarRating.jsx  display mode and input mode
      CommentSection.jsx  comment form + comment list (they share the reload)
      AdPopup.jsx
    pages/
      Home.jsx  TitleDetail.jsx  Reader.jsx  About.jsx  Login.jsx  Register.jsx
      Admin.jsx         stats, comments table, contacts table, mounts AdminTitles
      AdminTitles.jsx   title CRUD + chapter editor
      NotFound.jsx
```

Ruling in this plan: the spec's separate `CommentForm` and `CommentList` are merged into `CommentSection.jsx`, because the form must reload the list after posting. Admin is split into two files to keep each one small.

---

### Task 1: Scaffold + pure logic modules

**Files:**
- Create: everything under `web/` that the Vite react template makes, then trim it. Create `vite.config.js`, `index.html`, `src/main.jsx` and the four `src/lib/*.js` files with their tests.
- Delete from the template: `src/App.css`, `src/index.css`, `src/assets/`, `public/vite.svg`, and the eslint config and dependencies.

**Interfaces (all produced here, used by every later task):**
- `matchRoute(hash: string): { page: 'home'|'title'|'read'|'about'|'login'|'register'|'admin'|'notfound', id?: number, type?: 'comic'|'book' }`. `type` comes from `#/?type=...` on Home only, and any other value is ignored.
- `getCookie(name: string, cookieString = document.cookie): string | null`
- `setCookie(name: string, value: string, maxAgeSeconds: number): void`, which writes `${name}=${encodeURIComponent(value)}; max-age=${maxAgeSeconds}; path=/`
- `api(path: string, { method = 'GET', body } = {}): Promise<any>`
  - Sends a JSON body when `body` is given and returns the parsed JSON, or `null` on 204.
  - On a non-2xx response it throws `Error` with `.status` set. `.message` is the server's `{error}`, or `'Lỗi máy chủ'` when the body isn't JSON.
  - On a network failure it throws `Error('Không kết nối được máy chủ')` with `.status = 0`.
- `chapterPages(content: string): string[]` returns trimmed, non-empty lines, splitting on `\r?\n`.
- `paragraphs(content: string): string[]` returns trimmed, non-empty blocks, splitting on blank lines (`/\r?\n\s*\r?\n/`).

- [ ] **Step 1: Scaffold.** From the repo root, on a new branch `web` cut from `backend`, run `npm create vite@latest web -- --template react`, then `cd web && npm install`. Remove the template extras listed above, and remove the eslint dependencies with `npm uninstall`. In `package.json`, add `"test": "node --test src/lib/*.test.js"`. Write `vite.config.js` with `server.proxy` set to `{ '/api': 'http://localhost:3000', '/images': 'http://localhost:3000' }`. Write `index.html` per Global Constraints. In `main.jsx`, import `./styles.css` and render `<App />` without StrictMode; `App.jsx` returns a placeholder `<main>SaxTruyen</main>` for now.
- [ ] **Step 2: Write the failing tests.**

```js
// src/lib/router.test.js
test('routes', () => {
  assert.deepEqual(matchRoute(''), { page: 'home' });
  assert.deepEqual(matchRoute('#/'), { page: 'home' });
  assert.deepEqual(matchRoute('#/title/12'), { page: 'title', id: 12 });
  assert.deepEqual(matchRoute('#/read/7'), { page: 'read', id: 7 });
  for (const p of ['about', 'login', 'register', 'admin']) assert.deepEqual(matchRoute(`#/${p}`), { page: p });
});
test('home with type filter', () => {
  assert.deepEqual(matchRoute('#/?type=comic'), { page: 'home', type: 'comic' });
  assert.deepEqual(matchRoute('#/?type=book'), { page: 'home', type: 'book' });
  assert.deepEqual(matchRoute('#/?type=xyz'), { page: 'home' });
});
test('junk is notfound', () => {
  for (const h of ['#/title/abc', '#/title/', '#/title/0', '#/read/', '#/nope', '#/title/1/x'])
    assert.equal(matchRoute(h).page, 'notfound', h);
});

// src/lib/cookie.test.js
test('getCookie', () => {
  assert.equal(getCookie('hideAd', 'a=1; hideAd=1'), '1');
  assert.equal(getCookie('hideAd', 'xhideAd=1'), null);
  assert.equal(getCookie('hideAd', ''), null);
});

// src/lib/chapter.test.js
test('chapterPages trims and drops blanks, handles CRLF', () => {
  assert.deepEqual(chapterPages(' /images/a.svg \r\n\r\n/images/b.svg\n  \n'), ['/images/a.svg', '/images/b.svg']);
});
test('paragraphs splits on blank lines', () => {
  assert.deepEqual(paragraphs('Một.\r\n\r\nHai\ndòng.\n\n\n'), ['Một.', 'Hai\ndòng.']);
});

// src/lib/api.test.js  (stub globalThis.fetch per test)
test('returns JSON, null on 204, sends JSON body', async () => { /* stub fetch: assert method, Content-Type, body; respond 200 {a:1} then 204 */ });
test('throws server error message with status', async () => { /* respond 409 {"error":"Already exists"} -> rejects { status: 409, message: 'Already exists' } */ });
test('non-JSON error body -> Lỗi máy chủ', async () => { /* respond 502 '<html>' -> rejects { status: 502, message: 'Lỗi máy chủ' } */ });
test('network failure -> Không kết nối được máy chủ', async () => { /* fetch rejects TypeError -> rejects { status: 0 } */ });
```

- [ ] **Step 3: Run the tests.** `npm test`. Expected: FAIL (the modules are missing).
- [ ] **Step 4: Implement the four modules.**
  - In `matchRoute`, strip the leading `#/`, split on `/`, and accept ids only via `/^[1-9]\d*$/`.
  - In `getCookie`, split on `;`, then compare the exact name after trimming.
- [ ] **Step 5: Run.** Run `npm test`; expected: all pass. Then run `npm run build`; expected: `✓ built`.
- [ ] **Step 6: Commit.** `git add -A && git commit -m "feat(web): scaffold Vite app, router/cookie/api/chapter helpers"`

---

### Task 2: App shell, header, auth pages, responsive base

**Files:** create `src/App.jsx`, `src/components/Header.jsx`, `src/pages/{Login,Register,NotFound}.jsx` and `src/styles.css`.

**Interfaces:**
- Consumes: `matchRoute`, `api`
- Produces:
  - `App` state: `user` (`{id, username, email, role} | null`) and `setUser`. Pages receive `user` and, where they need it, `setUser` as props.
  - Each page receives `id` from the route when it has one.
  - CSS class names that later tasks reuse:
    - layout: `.container`, `.grid`
    - cards: `.card`
    - buttons: `.btn`, `.btn-primary`, `.btn-danger`
    - forms: `.form`, `.error`, `.success`
    - tables: `.table-wrap`

- [ ] **Step 1: App.**
  - It keeps `hash` and `search` (a string) in state. On the `hashchange` event it updates `hash`, calls `window.scrollTo(0, 0)` and closes the drawer.
  - On mount it runs `api('/api/visit', { method: 'POST' })` once and loads `api('/api/auth/me')` into `user`.
  - It renders `<Header search setSearch user setUser>`, then `<main className="container">` holding the page chosen by `matchRoute(hash).page`, then a `<footer>` with © SaxTruyen.
  - Home receives `search`.
  - From 1200px, `main` and `footer` get `margin-left: 240px` to make room for the pinned menu.
- [ ] **Step 2: Header** (top bar plus side menu, in one component).
  - **Top bar** (sticky):
    - A `☰` button (`aria-expanded`, `aria-controls="sidemenu"`).
    - The "SaxTruyen" text logo linking to `#/`.
    - `<input type="search" placeholder="Tìm truyện...">` bound to `search`. Typing while not on Home sets `location.hash = '#/'`.
    - On the right: Đăng nhập / Đăng ký for logged-out users, or the username plus a Đăng xuất button for logged-in users.
  - **Side menu:** `<nav id="sidemenu">` with links to Trang chủ, `#/?type=comic` Truyện tranh, `#/?type=book` Truyện chữ, Giới thiệu, and Quản trị (admins only).
    - Below 1200px it's an off-canvas drawer (`position: fixed; transform: translateX(-100%)`, plus `.open`) with a backdrop `<div>` that closes it on click.
    - From 1200px it's always visible and ☰ is hidden.
  - **Đăng xuất** runs `api('/api/auth/logout', {method:'POST'})`, then `setUser(null)` and `location.hash = '#/'`.
- [ ] **Step 3: Login and Register.**
  - Login posts `{username, password}`. On 200 it sets the user and redirects to `#/`. On error it shows `err.message` in `.error`.
  - Register posts `{username, email, password}`. On 201 it logs in automatically with the same credentials, then sets the user and redirects to `#/`. A 409 shows "Tên đăng nhập đã tồn tại".
- [ ] **Step 4: NotFound:** a heading reading "Không tìm thấy trang" and a link home.
- [ ] **Step 5: styles.css (base and breakpoints).**
  - The dark theme uses CSS variables (see Global Constraints).
  - The top bar is `position: sticky; top: 0`.
  - **Below 800px:** the search box drops to its own row under the logo, and the user area shrinks to an icon-sized button.
  - **800–1199px:** everything in the top bar sits on one row, and the side menu is still a drawer.
  - **From 1200px:** the side menu is pinned and the content is offset.
  - `.container` uses `max-width: 1400px; margin: 0 auto; padding`.
  - Forms are full width on mobile and `max-width: 420px` from 800px.
  - `.table-wrap` uses `overflow-x: auto`.
- [ ] **Step 6: Verify.** Run `npm test && npm run build`; expected: pass and `✓ built`. Then do a manual check with `server` running and `npm run dev`:
  - Log in as `user/user123`: the header shows `user` and Đăng xuất.
  - Log out: back to the logged-out state.
  - Register a new user: you land logged in. Registering the same name again shows "Tên đăng nhập đã tồn tại".
  - `#/nope` shows the NotFound page.
  - At 375px and 1000px, `☰` opens the drawer and the backdrop closes it. At 1300px the menu is pinned and there's no ☰.
- [ ] **Step 7: Commit.** `git add -A && git commit -m "feat(web): app shell, hash routing, header, login/register, base responsive CSS"`

---

### Task 3: Home (spotlight carousel, sections, grid, ad popup)

**Files:** create `src/pages/Home.jsx`, `src/components/{TitleCard,StarRating,AdPopup,Spotlight}.jsx`, and extend `styles.css`.

**Interfaces:**
- Consumes: `api`, `getCookie`, `setCookie`
- Produces:
  - `<StarRating value={number|null} />` (display) renders 5 stars, with `value` filled after rounding, plus the number. For `null` it renders "Chưa có đánh giá".
  - `<StarRating value={n} onChange={fn} />` (input) renders 5 `<button type="button" aria-label="n sao">`.
  - `<TitleCard title={t} />` is an `<article>` linking to `#/title/{id}`, showing the cover, name, a type badge (Truyện tranh / Truyện chữ) and the star display.

- [ ] **Step 1: Spotlight** (`<Spotlight titles={t[]} />`, MangaDex-style "popular new titles" hero).
  - It shows one slide at a time: the cover as a blurred, darkened full-width background, with the sharp cover, the large name, the type badge, a 3-line description and a "Đọc ngay" link to `#/title/{id}` on top.
  - It auto-advances every 5 s (`setInterval` in `useEffect`, cleared on unmount). ‹ › buttons and dot indicators allow manual navigation.
  - Height is about 240px below 800px and about 320px from 800px. Below 800px the description is hidden.
- [ ] **Step 2: Home** (`<Home search type />`).
  - It fetches `/api/titles` **once**. Filtering by `type` (from the route) and by `search` (case-insensitive, matched against the name) happens on the client.
  - With no search and no type, the sections in order are:
    - `<Spotlight>`: the top 5 by `views`.
    - "Mới cập nhật": the newest 6, in a horizontal row that scrolls (`overflow-x: auto; scroll-snap-type: x mandatory`).
    - "Tất cả truyện": a `.grid` of `TitleCard`s.
  - With a search or type active, only the filtered grid shows, under a heading: "Kết quả cho "{search}"", "Truyện tranh" or "Truyện chữ". An empty result shows "Không tìm thấy truyện".
  - An `<aside className="sidebar">` "Xem nhiều" (top 5 by views, small cover, name, views) appears next to the content from 1200px.
  - It renders `<AdPopup />`.
  - Loading and error states are shown as text.
- [ ] **Step 3: AdPopup.**
  - It does nothing if `getCookie('hideAd') === '1'`.
  - Otherwise it fetches `/api/titles/featured` and starts `setTimeout(() => setShow(true), 60_000)`. The cleanup clears the timeout.
  - When shown, it's an overlay (`position: fixed; inset: 0`) holding a `role="dialog" aria-modal="true"` box with the cover, the name, a "Đọc ngay" link to `#/title/{id}` and a ✕ button (`aria-label="Đóng"`).
  - ✕ runs `setCookie('hideAd', '1', 31536000)` and hides the popup. "Đọc ngay" only hides it, without setting the cookie.
- [ ] **Step 4: CSS.**
  - `.grid` has 2 columns, then 4 from 800px and 6 from 1200px. With the sidebar present from 1200px the content is narrower, so use 5 columns there if the cards fall below about 140px wide.
  - From 1200px, Home is a two-column layout (`1fr 260px`) with the sidebar visible. Below 1200px the sidebar is hidden.
  - Covers use `aspect-ratio: 5/7; object-fit: cover`. Card names are clamped to 2 lines (`-webkit-line-clamp: 2`).
  - On hover, cards lift slightly (`transform: translateY(-2px)`).
- [ ] **Step 5: Verify.** Run `npm run build` → `✓ built`. Then check manually:
  - The spotlight rotates every 5 s, and ‹ › and the dots work.
  - Typing "mèo" in the top-bar search filters to "Mèo Con Phiêu Lưu Ký". The side menu's Truyện tranh link shows only comics.
  - Card names longer than 2 lines show an ellipsis. Test with an admin-created title of about 150 characters.
  - The grid has 2, 4 and 6 columns at 375, 1000 and 1300px, and the sidebar appears only at 1300px.
  - For the popup check, temporarily change `60_000` to `3_000`. The popup appears; ✕ closes it; after a reload it never appears again; after deleting the `hideAd` cookie in devtools it's back.
  - Leaving Home before the timer fires means no popup on the next page.
  - Restore `60_000` afterwards.
- [ ] **Step 6: Commit.** `git add -A && git commit -m "feat(web): home spotlight, sections, search/type filter, ad popup with cookie"`

---

### Task 4: Title detail, comments, reader

**Files:** create `src/pages/{TitleDetail,Reader}.jsx` and `src/components/CommentSection.jsx`, and extend `styles.css`.

**Interfaces:**
- Consumes: `api`, `StarRating`, `chapterPages`, `paragraphs`
- Produces: `<CommentSection titleId={number} user={user|null} />`

- [ ] **Step 1: TitleDetail.**
  - It fetches `/api/titles/{id}` and shows a 404 as the NotFound content.
  - **Banner:** the cover as a blurred, darkened background. On top: the sharp cover, the large name, the author, a type badge, the stats row (★ average, 👁 views, 💬 comment count from the comments list), a description clamped to 4 lines with a "Xem thêm" toggle, and a "Đọc từ đầu" button linking to the first chapter (hidden if there are no chapters).
  - **Tabs:** "Chương ({n})" and "Bình luận ({n})" (state, no route change).
    - The chapter tab lists rows ("Chương {number} — {name}") linking to `#/read/{chapterId}`, or says "Chưa có chương".
    - The comment tab renders `<CommentSection>`.
  - **Layout:**
    - Below 800px: the banner is stacked, with the cover centred at 140px wide.
    - From 800px: cover (200px) and info side by side.
    - From 1200px: the description sits beside the cover with no clamping.
- [ ] **Step 2: CommentSection.**
  - The list comes from `GET /api/titles/{id}/comments`. Each comment is an `<article>` with the name, the stars, the date (`toLocaleString('vi-VN')`) and the content (`white-space: pre-wrap`).
  - Logged-out users see "Đăng nhập để bình luận" linking to `#/login` in place of the form.
  - Logged-in users see a form whose name and email are pre-filled from `user` and editable. It has a content textarea with `maxLength` 2000 and a `StarRating` input (the default rating is 5).
  - Submit sends a POST. On success it clears the content and reloads the list. On error it shows `.error`.
- [ ] **Step 3: Reader.**
  - It fetches `/api/chapters/{id}`, and a 404 shows NotFound.
  - The header line is "{title_name} — {name}", with a link back to `#/title/{title_id}`.
  - Comics render `chapterPages(content)` as a column of `<img loading="lazy" alt="Trang {n}">`, each at `width: 100%; max-width: 800px`.
  - Books render `paragraphs(content)` as `<p>` elements inside a 70ch-wide column.
  - Prev/next links (`#/read/{prev_id}` and `#/read/{next_id}`) are rendered only when not null, both above and below the content.
  - The reader uses MangaDex-style long-strip reading: comic pages are stacked with no gaps on the dark background. A slim sticky bar at the top holds ‹ chương trước | {title_name} — {name} | chương sau ›.
- [ ] **Step 4: Verify.** Run `npm run build` → `✓ built`. Then check manually as `user`:
  - Post a comment containing `Truyện hay quá 😀` with 4 stars. It appears at the top immediately, and the average on reload reflects it.
  - Logged out, the form is replaced by the login link.
  - Reading comic chapter 1 → next → next reaches chapter 3, and prev works.
  - A book chapter shows paragraphs.
  - `#/title/999999` shows not-found.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(web): title detail with comments and ratings, chapter reader"`

---

### Task 5: About + contact form

**Files:** create `src/pages/About.jsx`.

- [ ] **Step 1: About.**
  - A `<section>` introduces SaxTruyen (a few sentences).
  - A contact-info list gives the email `lienhe@saxtruyen.local`, the phone `0123 456 789` and the address "Hà Nội, Việt Nam". These are placeholders the team replaces.
  - The contact form has name, email and a message textarea (`maxLength` 2000), and posts to `/api/contact`.
  - On 201 it clears the form and shows `.success` "Cảm ơn bạn đã góp ý!". On error it shows `.error`.
- [ ] **Step 2: Verify.** Run `npm run build` → `✓ built`. Then check manually: send a message, see the success text. As admin, `GET /api/admin/contacts` lists it; Task 6 shows this in the UI.
- [ ] **Step 3: Commit.** `git add -A && git commit -m "feat(web): about page with contact form"`

---

### Task 6: Admin page

**Files:** create `src/pages/{Admin,AdminTitles}.jsx`, and extend `styles.css` with the stat cards and tables.

**Interfaces:**
- Consumes: `api`, `user`
- Produces: `<AdminTitles />`, which has no props and owns its own data.

- [ ] **Step 1: Admin.**
  - A user who isn't `role === 'admin'` sees "Bạn không có quyền truy cập", and nothing else is fetched.
  - Admins see:
    - **Stats:** four cards (Lượt xem website, Truyện, Người dùng, Bình luận) from `/api/admin/stats`, plus a top-5 titles list with view counts.
    - **Comments:** a `.table-wrap` table (title, name, email, content, stars, date, and a Xoá button). Xoá runs `confirm()`, then `DELETE /api/comments/{id}`, then reloads the comments and the stats.
    - **Contacts:** a table of name, email, message and date.
    - `<AdminTitles />`
- [ ] **Step 2: AdminTitles.**
  - **Title table:** columns name, type and views, with the actions Sửa, Chương and Xoá.
  - **Title form:** add mode or edit mode (filled from the row). Fields: a type `<select>` (comic or book), name, author, cover_url (with the hint "VD: /images/cover-1.svg"), and a description textarea.
  - **Saving a title:** sends `POST /api/titles` or `PUT /api/titles/{id}`, then reloads.
  - **Deleting a title:** Xoá runs `confirm('Xoá truyện và toàn bộ chương, bình luận?')`, then `DELETE`.
  - **Chương:** opens the chapter panel for that title. The panel lists chapters from `GET /api/titles/{id}`, with Sửa and Xoá on each, plus a chapter form.
  - **Chapter form:** number (`type="number" min="1"`), name, and a content textarea. The placeholder depends on the type: "Mỗi dòng một đường dẫn ảnh" for comics, "Nội dung chương" for books.
  - **Editing a chapter:** loads the content via `GET /api/chapters/{id}`. Saving sends `POST /api/titles/{id}/chapters` or `PUT /api/chapters/{id}`, with `number` sent as a Number.
  - **Duplicate chapter number:** a 409 shows "Số chương đã tồn tại".
- [ ] **Step 3: Verify.** Run `npm run build` → `✓ built`. Then check manually:
  - As `user`, `#/admin` shows the no-permission text.
  - As `admin`, the stats show, and the site views go up by 1 per page reload.
  - Delete a comment: it disappears from both the admin table and the title page.
  - Create a book title, add chapter 1, and try to add chapter 1 again (409 message). Edit the chapter text. Read it on the site. Delete the title.
  - At 375px, the tables scroll sideways inside `.table-wrap`.
- [ ] **Step 4: Commit.** `git add -A && git commit -m "feat(web): admin dashboard, comment moderation, contacts, title and chapter editor"`

---

### Task 7: Production build served by Express + full demo pass

**Files:** modify `README.md`, only if a step below finds a gap.

- [ ] **Step 1: Build.** Run `cd web && npm run build`, then `cd ../server && npm start`. Open `http://localhost:3000/`: the site loads from `web/dist` (Express already serves it), and `#/title/1` works on a hard reload.
- [ ] **Step 2: Rubric walk-through** at 375, 1000 and 1300px:
  - log in and out as `admin` and as `user`
  - title page by id
  - comment and rating, public immediately
  - popup after 1 minute (the real 60 s, once), then ✕, reload, and the popup is gone
  - About and the contact form
  - Admin: views, edit content, list and delete comments
  - three distinct layouts

  Write down any failure, fix it, and re-run `npm test && npm run build`.
- [ ] **Step 3: Commit.** `git add -A && git commit -m "chore(web): production build check"` (only if anything changed).
