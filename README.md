# SaxTruyen

A website for reading comics (truyện tranh) and books (truyện chữ), plus a mobile app. Course project (bài tập lớn).

| Folder | Part | Stack |
|---|---|---|
| `server/` | Backend: REST API + database | Node 24, Express 5, MySQL 8 (`mysql2`) |
| `web/` | Web frontend | React + Vite |
| `mobile/` | App frontend | React Native (Expo) + React Navigation |

Design: `docs/superpowers/specs/2026-12-20-saxtruyen-design.md`

## Features

- **Reading:**
  - comics (image pages) and books (text), with ‹ › and ←/→ navigation
  - a chapter dropdown
  - Vietnamese and English chapters, with a language switch
  - for comics, a data-saver mode (`high.png | saver.jpg` per page line)
  - for comics, "Cuộn dọc" (long strip) or "Từng trang" (one page at a time: click the left or right half of the page, or ←/→; past the last page opens the next chapter)
  - for comics, fit to width, fit to height, or a zoom %
  - for books, a font size setting and a paper-coloured background
- **Series pages:**
  - genre tags; click one to filter Home
  - a chapter list with a language filter
  - chapters you've read are dimmed (saved to your account, or the browser for guests)
- **Light and dark theme:** the sun/moon button in the top bar. The choice is saved in the browser; until then the site follows the system setting.
- **Profile** (`#/profile`, from the account menu):
  - a profile picture (JPEG, PNG, WebP or GIF), shown in the top bar
  - reading stats: chapters and titles read, library counts, ratings, comments
  - change password, which logs out the account's other devices
- **Library** (`#/library`): Đang đọc / Dự định đọc / Đã đọc xong / Bỏ dở, with the last chapter read and "+N chương mới", a link to the next chapter.
- **Ratings:** each account rates a series from 0.5 to 5 stars in half steps (click the left half of a star for a half) once and can change it. The site shows the average of all accounts in half stars.
- **Comments** on a series and on each chapter (posting needs login). Search, sorting, a "Chia sẻ" button (share sheet on phones, copies the link elsewhere), and a back-to-top button.
- **Ads** (house ads for our own titles only): a big ad with the most viewed titles when the site opens (once per tab; ✕, Esc or a click outside closes it), and the rubric's popup on Home after 1 minute, which never shows again once closed (cookie).
- **Admin area** (`#/admin`), with its own layout:
  - overview stats
  - titles with tags, and chapters with a language
  - "Đăng truyện" (`#/admin/upload`): a new title with its cover, plus chapter 1, from image files on your computer (pages sorted by file name) or pasted text. Files go to `server/public/images/uploads/`, which is not committed.
  - comments
  - contact messages

## Prerequisites

- Node 24+
- MySQL 8 running. On Windows, run `net start MySQL80` in an Administrator terminal.

## Server

```
cd server
npm install
cp .env.example .env        # then set DB_PASS
cp .env.example .env.test   # then set DB_PASS and DB_NAME=saxtruyen_test (tests wipe this DB)
npm run demo                # the demo: accounts + 20 real manga (MangaDex) + 20 novels (Project Gutenberg), needs internet
# or: npm run seed          # accounts + 6 made-up sample titles (what the tests use), no internet
npm start                   # http://localhost:3000
npm test                    # refuses to run unless DB_NAME ends in _test
```

Sample logins: `admin / admin123` (admin), `user / user123` (user).

`npm run seed` resets **all** data: titles, comments, library and read marks, and the admin password, which goes back to `admin123`.

**Database from an older version?** `schema.sql` has changed: titles have a `source` column, and chapters have new indexes. Run `npm run seed` again (it rebuilds the tables) before `npm run import`.

### Real content (`npm run import`)

- **Manga:** the 20 most-followed safe titles on [MangaDex](https://mangadex.org) that still have readable Vietnamese or English chapters. Their chapter lists are stored, but the pages are not. They are read live through the server (`/api/mangadex/...`, full quality or data-saver), so reading them needs internet. The title page credits MangaDex, and chapter names credit the translation group.
- **Novels:** 20 public-domain classics from [Project Gutenberg](https://www.gutenberg.org), with the full text stored and split into chapters.
- **Covers** are saved under `server/public/images/imported/`, which is not committed.
- **Running it again** adds nothing. `npm run seed` and `npm run demo` remove the imported titles; `npm run demo` imports them again.
- **MangaDex's rules:** credit MangaDex and the groups, and no ads that earn money. The homepage popup only promotes our own titles. Keep the site private rather than publishing other people's translations.

## Web (dev)

```
cd web && npm install && npm run dev      # http://localhost:5173, proxies /api to :3000
```

`npm run build` writes `web/dist`. The server then serves the website on :3000 as well.

## Mobile

1. Install **Expo Go** on the phone (Play Store / App Store).
2. Run `ipconfig` on the laptop and copy the Wi-Fi adapter's IPv4 address. Put it in `BASE_URL` in `mobile/src/api.js`, for example `http://192.168.1.5:3000`.
3. Start the server (`cd server && npm start`), then:

```
cd mobile && npm install && npx expo start
```

4. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

If the phone can't connect ("Không kết nối được máy chủ"):

- Allow Node.js through Windows Defender Firewall on **Private** networks, and make sure the Wi-Fi is set to Private.
- Keep the phone and the laptop on the same Wi-Fi. Open `http://<IP>:3000/api/titles` in the phone's browser to test.
- School Wi-Fi often isolates devices from each other. Use the phone's hotspot instead, and update the IP.

`npm test` runs the mobile unit tests. The login is kept in memory, so it is lost when the app restarts.
