11# SaxTruyen — Design

Date: 2026-12-20

## Intent

SaxTruyen is the "bài tập lớn" (big project) for the web programming course: a site for reading comics (truyện tranh) and books (truyện chữ), plus a mobile app that uses the site's API. It's graded against the rubric in `Yeu cau BTL.pdf`. Success means every rubric line works in the demo and nothing triggers the −10 "copy / ready-made library" penalty, on either the website or the app.

## Goals (one per rubric line)

Website
- All data is stored in MySQL.
- Login and logout with username and password; two roles: `admin` and `user`. Registration is included so `user` accounts can exist.
- A detail page per title, addressed by its id (`#/title/:id`), showing info, a chapter list, and a reader for each chapter.
- A comment and rating form on the detail page (name, email, content, rating 1–5). **Posting requires login** (decided by the user). Name and email are pre-filled from the account. Comments show publicly to everyone, guests included, as soon as they're posted, with no moderation queue. Guests see "Đăng nhập để bình luận" ("Log in to comment") in place of the form.
- Home page: 60 s after it opens, a popup advertises one predefined title. Closing it sets a cookie, and the popup never shows again in that browser.
- An About page with contact info and a contact form; messages are stored in the database.
- Admin panel: total site views; create, edit and delete titles and chapters; a list of all comments with a delete button; a list of contact messages.
- Responsive layout with three bands: `< 800px`, `800–1199px`, `≥ 1200px`.

Mobile app
- Talks to the website only through the REST API.
- Screens: Home, Login, Title detail (with chapter reading and the comment/rating form), Contact.

## Non-goals

Search, genres/tags, bookmarks/follow, reading history, password reset, file uploads, pagination, push notifications.
Add any of these only if time remains after every rubric line is done.

## Anti-goals

- No UI kits, CSS frameworks, component libraries, templates or copied themes (Bootstrap, Tailwind, MUI, AntD, react-router, axios, js-cookie, etc.). Anything not taught in the course is a penalty risk.
- No cramming everything into one file. "Tổ chức project" (project organization) is graded.

## Constraints

- Node 24 (installed), MySQL 8 (installed as the `MySQL80` service, which has to be started for the demo).
- Allowed dependencies, and the full list:
  - server: `express`, `mysql2`
  - web: `react`, `react-dom`, `vite`, `@vitejs/plugin-react`
  - mobile: whatever the Expo blank template brings, plus `@react-navigation/native`, `@react-navigation/stack`, `@react-navigation/drawer` and their required peers (`react-native-gesture-handler`, `react-native-reanimated`, `react-native-screens`, `react-native-safe-area-context`). These were all taught in the course.
- Everything else is handwritten: routing, cookie helpers, the popup, the star rating, all CSS.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Express + MySQL (`mysql2`), random session tokens stored in the DB, password hashing with built-in `crypto.scrypt` | MySQL must be running for the demo; it's what graders expect, and it uses the fewest libraries |
| B | Express + built-in `node:sqlite` | No database install, but the module is still experimental and may look like "not a real database" |
| C | Express + MongoDB + JWT | More libraries (penalty risk); relational data (title → chapter → comment) fits SQL better |

The user picked A.

## Project layout

```
SaxTruyen/
  server/
    package.json
    .env.example          DB_HOST, DB_USER, DB_PASS, DB_NAME, PORT, FEATURED_TITLE_ID
    schema.sql            CREATE TABLEs
    seed.js               runs schema.sql, creates admin + sample data (needs crypto to hash)
    src/
      index.js            app setup, static files, mounts routes
      db.js               mysql2 pool
      auth.js             hash/verify password, create session, middleware: loadUser, requireUser, requireAdmin
      routes/
        auth.js
        titles.js         titles + chapters (public GET, admin write)
        comments.js
        contact.js
        admin.js          stats, comment list, contact list
    public/images/        cover and page images served at /images/...
  web/
    package.json, vite.config.js (proxy /api and /images → :3000), index.html
    src/
      main.jsx, App.jsx  (hash router + layout)
      api.js              fetch wrapper
      cookie.js           getCookie / setCookie
      components/         Header, TitleCard, StarRating, CommentForm, CommentList, AdPopup
      pages/              Home, TitleDetail, Reader, About, Login, Register, Admin
      styles.css          one file, mobile-first, media queries at 800px and 1200px
  mobile/
    App.js                NavigationContainer → Drawer(Home stack, Contact, Login)
    src/
      api.js              BASE_URL constant (laptop LAN IP), fetch wrapper, token held in memory
      AuthContext.js
      screens/            HomeScreen, TitleScreen, ChapterScreen, LoginScreen, ContactScreen
      components/         TitleCard, StarRating, CommentForm
```

## Database (MySQL, `utf8mb4`)

```sql
users    (id PK AI, username VARCHAR(50) UNIQUE, email VARCHAR(100), password_hash VARCHAR(255), role ENUM('admin','user') DEFAULT 'user', created_at)
sessions (token CHAR(64) PK, user_id FK→users ON DELETE CASCADE, created_at)
titles   (id PK AI, type ENUM('comic','book'), name, author, description TEXT, cover_url, views INT DEFAULT 0, created_at)
chapters (id PK AI, title_id FK→titles ON DELETE CASCADE, number INT, name, content MEDIUMTEXT, created_at)
comments (id PK AI, title_id FK→titles ON DELETE CASCADE, user_id FK→users ON DELETE CASCADE, name, email, content TEXT, rating TINYINT CHECK (rating BETWEEN 1 AND 5), created_at)
contacts (id PK AI, name, email, message TEXT, created_at)
site_stats (id TINYINT PK = 1, views BIGINT DEFAULT 0)
```

- `chapters.content`: for a **comic**, one image URL per line; for a **book**, the chapter text. The title's `type` says which. This avoids a separate pages table.
- `password_hash` is stored as `salt:hash` (hex), from `crypto.scryptSync(password, salt, 64)`, and checked with `crypto.timingSafeEqual`.
- `seed.js` creates `admin / admin123` and `user / user123`, plus about 6 sample titles (3 comic, 3 book), each with 2–3 chapters. It uses placeholder images in `server/public/images/`.

## Auth

- `POST /api/auth/login` checks the password, then inserts `crypto.randomBytes(32).toString('hex')` into `sessions` and returns `{ token, user }`. It also sets the cookie `sid=<token>; HttpOnly; SameSite=Lax; Path=/`.
- `loadUser` middleware reads the token from the `Authorization: Bearer` header (mobile) or the `sid` cookie (web). The Cookie header is parsed by hand in a few lines. It looks up the session and sets `req.user`.
- `POST /api/auth/logout` deletes the session row and clears the cookie.
- The website gets the current user on load from `GET /api/auth/me`.
- `requireAdmin` returns 403 unless `req.user.role === 'admin'`. The Admin link shows only for admins.

## API

All requests and responses are JSON. Errors come back as `{ error: "message" }` with a 4xx/5xx status.

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /api/auth/register | – | username + email + password; role is always `user` |
| POST | /api/auth/login | – | |
| POST | /api/auth/logout | user | |
| GET | /api/auth/me | – | `{ user }` or `{ user: null }` |
| POST | /api/visit | – | `site_stats.views += 1` |
| GET | /api/titles?type=comic\|book | – | list, newest first, includes avg rating |
| GET | /api/titles/featured | – | the title with `FEATURED_TITLE_ID` (popup ad) |
| GET | /api/titles/:id | – | title + chapter list (no content) + avg rating; `titles.views += 1` |
| GET | /api/chapters/:id | – | full chapter, plus prev/next chapter ids |
| GET | /api/titles/:id/comments | – | newest first |
| POST | /api/titles/:id/comments | user | name, email, content, rating; validated server-side; `user_id` taken from the session |
| POST | /api/contact | – | name, email, message |
| POST/PUT/DELETE | /api/titles[/:id] | admin | |
| POST | /api/titles/:id/chapters | admin | |
| PUT/DELETE | /api/chapters/:id | admin | |
| GET | /api/admin/stats | admin | site views, counts of titles/users/comments, top 5 titles by views |
| GET | /api/admin/comments | admin | all comments joined with title name |
| DELETE | /api/comments/:id | admin | |
| GET | /api/admin/contacts | admin | |

All SQL uses `mysql2` placeholders (`?`). No string concatenation.
Validation: required fields present, email contains `@`, rating is an integer from 1 to 5, length caps on text fields.

## Website

**Routing:** a handwritten hash router (`window.location.hash` plus the `hashchange` event, about 20 lines) in `App.jsx`.
Routes: `#/`, `#/title/:id`, `#/read/:chapterId`, `#/about`, `#/login`, `#/register`, `#/admin`.
Hash routing means Express never needs an SPA fallback.

**Views:** `App` calls `POST /api/visit` once on mount, i.e. once per page load (one count per full page load, not per hash change).

**Pages**
- *Home:* tabs for All / Truyện tranh / Truyện chữ; a grid of `TitleCard`s (cover, name, type, average stars); plus `AdPopup`.
- *TitleDetail:* cover, info, average rating, chapter list linking to the reader, `CommentForm` (name, email, content, `StarRating` input; name and email pre-filled from the account; guests get a login link instead), and `CommentList`. A new comment appears right after it's posted (re-fetch the list).
- *Reader:* comic shows a vertical column of `<img>`; book shows the text in a readable column (max-width around 70ch). Prev/next and back-to-title buttons.
- *About:* project description, contact info (email, phone, address), contact form, and a success message after sending.
- *Login / Register:* simple forms with error messages.
- *Admin* (sections inside one page): stats cards; titles table with add/edit/delete, where each title opens a chapter editor (number, name, and a content textarea holding image URLs one per line, or the chapter text); comments table with delete; contact messages table.

**AdPopup:** on Home mount, if `getCookie('hideAd') !== '1'`, call `setTimeout(show, 60_000)` and clear it on unmount. The popup shows the featured title's cover, name and a "Đọc ngay" (Read now) link. Only the close (✕) button sets `hideAd=1; max-age=31536000; path=/`. Following the link doesn't set the cookie.

**Responsive** (`styles.css`, mobile-first)
- `< 800px`: header collapses into a menu button that toggles the nav; title grid has 2 columns; detail page stacks cover above info; admin tables scroll horizontally.
- `800–1199px`: nav inline; grid has 4 columns; detail page puts cover and info side by side.
- `≥ 1200px`: content max-width 1200px centered; grid has 6 columns; Home gets a right sidebar "Xem nhiều" (most viewed, top 5).

Layout uses Flexbox and Grid. `position: fixed` is used for the popup overlay and the sticky header.

## HTML

React pages are written in JSX, which compiles to HTML. There's no separate `.html` file per page.
- `web/index.html` is the one real HTML file. It sets `<html lang="vi">`, `<meta charset="UTF-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">` (without it the 800/1200px breakpoints don't work on phones), and `<title>`. It loads `<script type="module" src="/src/main.jsx">` at the end of `<body>`. Module scripts are deferred, so they don't block HTML parsing; this matches the course's script-placement point.
- JSX uses semantic elements: `<header>`, `<nav>`, `<main>`, `<section>`, `<article>` (title card, comment), `<aside>` (most-viewed sidebar), `<footer>`, `<form>` with `<label>` + `<input required>`/`<textarea>`, `<input type="email">`, `<dialog>`-style popup with `role="dialog"`, and `<img alt>` everywhere.
- Native form validation (`required`, `type="email"`, `maxLength`) is used in the browser; the server validates again.

## Mobile app (Expo, React Native)

- Demoed with **Expo Go on a real phone** (decided by the user), pinned to the Expo SDK version that the current Expo Go supports.
- `BASE_URL` in `src/api.js` is the laptop's LAN IP (e.g. `http://192.168.1.10:3000`), the one setting to change before a demo. The phone and the laptop must be on the same Wi-Fi. If the school Wi-Fi blocks device-to-device traffic, connect both to a phone hotspot.
- The token is kept in `AuthContext` memory and sent as `Authorization: Bearer`. It's lost when the app restarts, and the user logs in again.
- Navigation: a Drawer (Trang chủ, Liên hệ, Đăng nhập/Đăng xuất) wraps a Stack (Home → Title → Chapter). `headerRight` on Home shows the username or a login button.
- *HomeScreen:* `FlatList` of `TitleCard`s with type filter buttons. It refreshes on the `focus` event.
- *TitleScreen:* info, chapter list, `CommentForm` (with `StarRating` built from `Pressable` stars), and a comments list.
- *ChapterScreen:* comic shows a `FlatList` of `Image`s; book shows a `ScrollView` of `Text`. Prev/next uses `navigation.replace`.
- *LoginScreen:* username and password; on success, `goBack()`. TitleScreen shows a "log in to comment" button for guests that opens it.
- *ContactScreen:* contact info plus a form posting to `/api/contact`.
- All styles use `StyleSheet.create`. A small `Animated.timing` fade-in on cards is a course-technique bonus.

## Running it

```
# server
cd server && npm install && cp .env.example .env && npm run seed && npm start   # :3000
# web (dev)
cd web && npm install && npm run dev                                          # :5173, proxies to :3000
# mobile
cd mobile && npm install && npx expo start
```

For the demo, `npm run build` in `web/` produces `web/dist`. Express serves that folder statically, so a single port works too.

## Work split (group project, three parts)

The work is split into three parts with one owner each: **Backend** (`server/`), **Web frontend** (`web/`) and **App frontend** (`mobile/`). The API table above is the contract between them. Build order: backend first (seeded and testable with plain `fetch`/browser), then web, then app. Web and app depend only on the API, never on each other.

## Rubric priority (from `Yeu cau BTL.pdf`)

If time runs short, build in weight order. The highest weights are: mobile API communication (2); website DB, login (2 roles), detail page by id, popup, admin page, and responsive layout (1 each); and mobile Home, Login and Contact screens (1 each). The 0.5 items come after those. Anything outside the rubric comes last or is skipped (see Non-goals).

## Calls made by Claude (not decided by the user)

- Hash router instead of react-router (avoids the penalty risk). Detail URL is `#/title/:id`, which satisfies "hiển thị nội dung theo mã" (show content by its id).
- Site views = website full page loads only. The mobile app doesn't count.
- Ratings go from 1 to 5. The rubric says "điểm đánh giá", which sets no range.
- Chapter content is stored as image URLs or text, instead of file uploads (no multer).
- The featured title for the popup is set in `.env`, not editable in admin.
- The mobile token isn't persisted (AsyncStorage would be an extra library).
- Expo is the React Native toolchain.

## Left to the builder

Visual style (colors, fonts, spacing), sample content and images, exact Vietnamese UI wording, and the admin form layout.
