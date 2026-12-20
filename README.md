# SaxTruyen

A website for reading comics (truyện tranh) and books (truyện chữ), plus a mobile app. Course project (bài tập lớn).

| Folder | Part | Stack |
|---|---|---|
| `server/` | Backend: REST API + database | Node 24, Express 5, MySQL 8 (`mysql2`) |
| `web/` | Web frontend | React + Vite |
| `mobile/` | App frontend | React Native (Expo) + React Navigation |

Design: `docs/superpowers/specs/2026-12-20-saxtruyen-design.md`

## Prerequisites

- Node 24+
- MySQL 8 running. On Windows, run `net start MySQL80` in an Administrator terminal.

## Server

```
cd server
npm install
cp .env.example .env        # then set DB_PASS
cp .env.example .env.test   # then set DB_PASS and DB_NAME=saxtruyen_test (tests wipe this DB)
npm run seed                # creates DB "saxtruyen" + sample data
npm start                   # http://localhost:3000
npm test                    # refuses to run unless DB_NAME ends in _test
```

Sample logins: `admin / admin123` (admin), `user / user123` (user).

## Web (dev)

```
cd web && npm install && npm run dev      # http://localhost:5173, proxies /api to :3000
```

`npm run build` writes `web/dist`. The server then serves the website on :3000 as well.

## Mobile

```
cd mobile && npm install && npx expo start
```

Set `BASE_URL` in `mobile/src/api.js` to the laptop's LAN IP. The phone (Expo Go) and the laptop must be on the same Wi-Fi.
