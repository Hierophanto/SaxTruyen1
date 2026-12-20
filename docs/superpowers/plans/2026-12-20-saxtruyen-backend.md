# SaxTruyen Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Express + MySQL REST API that serves both the SaxTruyen website and the mobile app.

**Architecture:** An Express 5 app (`createApp()`) mounts one router per area (auth, titles/chapters, comments, contact, admin). Data lives in MySQL through a single `mysql2/promise` pool. Login uses random session tokens stored in the `sessions` table and read from either a `Bearer` header (mobile) or an HttpOnly `sid` cookie (web). Passwords are hashed with Node's built-in `crypto.scrypt`.

**Tech Stack:** Node 24 (ESM), `express@5`, `mysql2`, built-in `node:test` + global `fetch` for tests, built-in `--env-file` for config.

**Spec:** `docs/superpowers/specs/2026-12-20-saxtruyen-design.md`

## Global Constraints

- The only runtime dependencies are `express` and `mysql2`. No dev dependencies at all: tests use `node:test`, `node:assert/strict` and global `fetch`.
- ESM throughout: `"type": "module"` in `server/package.json`.
- All SQL uses `?` placeholders via `pool.query(sql, params)`. Never build SQL by concatenating strings.
- The database uses `utf8mb4` / `utf8mb4_unicode_ci`.
- The error response shape is always `{ "error": "<message>" }` with a 4xx/5xx status.
- Validation limits:
  - username: 3–50 chars
  - password: ≥ 6 chars
  - email: ≤ 100 chars and contains `@`
  - name: 1–100 chars
  - comment content and contact message: 1–2000 chars
  - rating: an integer 1–5
  - title name: 1–200 chars
  - title type: `comic` or `book`
- Session token: `crypto.randomBytes(32).toString('hex')` (64 hex chars).
- Cookie: `sid=<token>; HttpOnly; SameSite=Lax; Path=/`.
- Stored password format: `salt:hash` (both hex), from `scryptSync(password, salt, 64)` with a 16-byte salt, checked with `timingSafeEqual`.
- Seed accounts: `admin / admin123` (role `admin`, `admin@saxtruyen.local`) and `user / user123` (role `user`, `user@saxtruyen.local`).
- `FEATURED_TITLE_ID=1` in `.env.example`.
- Tests run against a separate database, `saxtruyen_test` (set in `.env.test`), and are re-seeded before each test file.

## Review Focus

1. **Vietnamese and emoji text:** a comment containing `Truyện hay quá 😀` must come back byte-identical. Tested in Task 5.
2. **Non-numeric or missing ids** (`/api/titles/abc`, `/api/chapters/999999`) must return 404, not 500. Tested in Task 4.
3. **Over-long text** (a comment of 2001 chars) must return 400, not a MySQL truncation error. Tested in Task 5.
4. **Malformed JSON body** must return 400 `{error}`, not a 500 or an HTML error page. Tested in Task 3.
5. **Deleting a title that has chapters and comments** must succeed (cascade) and leave no orphan rows. Tested in Task 6.

---

## Prerequisites (manual, once)

- Start MySQL: in an **Administrator** terminal, run `net start MySQL80`.
- Know your MySQL root password. It goes into `server/.env` and `server/.env.test`.

## File map

```
server/
  package.json            scripts: start, seed, test
  .env.example            DB_HOST, DB_USER, DB_PASS, DB_NAME, PORT, FEATURED_TITLE_ID
  schema.sql              DROP + CREATE all tables
  public/images/          cover-1..6.svg, page-1..3.svg (placeholder art)
  src/
    index.js              listens on PORT
    app.js                createApp(): middleware, routers, static, error handler
    db.js                 pool + query()
    seed.js               seed(): create DB, run schema.sql, insert sample data; runs when executed directly
    auth.js               hashing, sessions, cookie parsing, middleware
    routes/auth.js
    routes/titles.js      titles + chapters (public reads, admin writes)
    routes/comments.js
    routes/contact.js
    routes/admin.js       stats, comment list/delete, contact list
  test/
    helpers.js            startServer(), api(), login()
    auth-utils.test.js
    seed.test.js
    auth.test.js
    titles.test.js
    comments.test.js
    admin.test.js
README.md                 (repo root) how to run all three parts
.gitignore                node_modules, .env, .env.test, dist
```

---

### Task 1: Project scaffold + password/cookie utilities

**Files:**
- Create: `.gitignore`, `server/package.json`, `server/.env.example`, `server/src/auth.js` (utilities only for now)
- Test: `server/test/auth-utils.test.js`

**Interfaces:**
- Produces (in `server/src/auth.js`):
  - `hashPassword(password: string): string` → `"salt:hash"`
  - `verifyPassword(password: string, stored: string): boolean`
  - `parseCookies(header: string | undefined): Record<string, string>`

- [ ] **Step 1: Scaffold.** `git init` at the repo root. Add `.gitignore` (`node_modules/`, `.env`, `.env.test`, `dist/`). In `server/`, run `npm init -y`, then set `"type": "module"` and these scripts:
  - `"start": "node --env-file=.env src/index.js"`
  - `"seed": "node --env-file=.env src/seed.js"`
  - `"test": "node --env-file=.env.test --test --test-concurrency=1 test/*.test.js"` (Node expands the glob itself, so this works under cmd.exe too)

  Then run `npm install express@5 mysql2`. Write `.env.example` with `DB_HOST=localhost`, `DB_USER=root`, `DB_PASS=`, `DB_NAME=saxtruyen`, `PORT=3000`, `FEATURED_TITLE_ID=1`. Copy it to `.env` and to `.env.test` (with `DB_NAME=saxtruyen_test`), filling in the password.

- [ ] **Step 2: Write the failing test** in `test/auth-utils.test.js`:

```js
test('hash then verify', () => {
  const h = hashPassword('admin123');
  assert.match(h, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(verifyPassword('admin123', h), true);
  assert.equal(verifyPassword('wrong', h), false);
  assert.notEqual(hashPassword('admin123'), h); // salted
});
test('verify rejects malformed stored value', () => {
  assert.equal(verifyPassword('x', 'garbage'), false);
});
test('parseCookies', () => {
  assert.deepEqual(parseCookies('a=1; sid=abc'), { a: '1', sid: 'abc' });
  assert.deepEqual(parseCookies(undefined), {});
  assert.deepEqual(parseCookies('x=a%20b'), { x: 'a b' });
});
```

- [ ] **Step 3: Run it.** `npm test`. Expected: FAIL (module/exports not found).
- [ ] **Step 4: Implement the three functions in `src/auth.js`** using `node:crypto` (`randomBytes`, `scryptSync`, `timingSafeEqual`). `verifyPassword` returns `false` instead of throwing when the stored value has the wrong shape or length. `parseCookies` splits on `;`, trims, splits each pair on the first `=`, and calls `decodeURIComponent`.
- [ ] **Step 5: Run it.** `npm test`. Expected: PASS (3 tests, 0 fail).
- [ ] **Step 6: Commit.** `git add -A && git commit -m "chore: scaffold server, add password hashing and cookie parsing"`

---

### Task 2: Database schema, seed, app skeleton, test harness

**Files:**
- Create: `server/schema.sql`, `server/src/db.js`, `server/src/seed.js`, `server/src/app.js`, `server/src/index.js`, `server/public/images/*.svg`, `server/test/helpers.js`, `README.md`
- Test: `server/test/seed.test.js`

**Interfaces:**
- Consumes: `hashPassword` (Task 1)
- Produces:
  - `db.js`: `pool` (mysql2/promise pool, `charset: 'utf8mb4'`); `query(sql: string, params?: any[]): Promise<any>`, which returns `rows` from `pool.query`.
  - `seed.js`: `seed(): Promise<void>`. It opens a connection without a database, runs `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`, runs `schema.sql` with `multipleStatements: true`, then inserts the seed data. When run directly (`if (import.meta.main)`), it seeds and then calls `pool.end()`.
  - `app.js`: `createApp(): express.Application`.
  - `test/helpers.js`:
    - `startServer(): Promise<{ base: string, close(): Promise<void> }>` calls `seed()`, then `createApp().listen(0)`.
    - `api(base, method, path, { body, token, cookie } = {}): Promise<{ status, body, headers }>` sends a JSON body, plus a `Authorization: Bearer` header or a `Cookie` header when given. Its `body` is the parsed JSON, or `null` for an empty response.
    - `login(base, username, password): Promise<string>` returns the token.
    - `close()` closes the server only. The pool is ended by an `after()` in each test file via `pool.end()`, and then the process exits.

- [ ] **Step 1: Write `schema.sql`** with `DROP TABLE IF EXISTS` (in child-first order), then `CREATE TABLE` for `users`, `sessions`, `titles`, `chapters`, `comments`, `contacts` and `site_stats`, exactly as the spec's Database section lists them, including `users.email` and `comments.user_id`. Use `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4` and `created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`. End with `INSERT INTO site_stats (id, views) VALUES (1, 0);`.
- [ ] **Step 2: Write the failing test** in `test/seed.test.js` (use `startServer` in `before`):

```js
test('seed creates sample data', async () => {
  const [u] = await query('SELECT COUNT(*) n FROM users');            assert.equal(u.n, 2);
  const [t] = await query('SELECT COUNT(*) n FROM titles');           assert.equal(t.n, 6);
  const [c] = await query("SELECT COUNT(*) n FROM titles WHERE type='comic'"); assert.equal(c.n, 3);
  const [ch] = await query('SELECT COUNT(*) n FROM chapters');        assert.ok(ch.n >= 12);
  const [admin] = await query("SELECT * FROM users WHERE username='admin'");
  assert.equal(admin.role, 'admin');
  assert.equal(verifyPassword('admin123', admin.password_hash), true);
});
test('seed is repeatable', async () => { await seed(); await seed(); });
test('static images served', async () => {
  const r = await fetch(base + '/images/cover-1.svg'); assert.equal(r.status, 200);
});
test('unknown api route is JSON 404', async () => {
  const r = await api(base, 'GET', '/api/nope');
  assert.equal(r.status, 404); assert.ok(r.body.error);
});
```

- [ ] **Step 3: Run it.** `npm test`. Expected: FAIL.
- [ ] **Step 4: Implement `db.js`, `seed.js`, `app.js`, `index.js` and the placeholder SVGs.**
  - **Seed data:** title id 1 is a comic (the featured one). Ids 1–3 are comics and 4–6 are books, each with 2–3 chapters and Vietnamese names and descriptions. Comic chapter content is image URLs, one per line (`/images/page-1.svg`, …). Book chapter content is a few paragraphs of text. Add 3 sample comments from `user`.
  - **SVGs:** a 300×420 colored rectangle with the title name as text.
  - **`createApp`, in this order:**
    1. `express.json({ limit: '1mb' })`
    2. `express.static('public')`, resolved relative to `server/` via `import.meta.dirname`
    3. `express.static` for `../web/dist` (harmless if missing)
    4. `/api` routers (added in later tasks)
    5. an `/api` catch-all that returns 404 `{error:'Not found'}`
    6. an error handler: `res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Server error' })`, logging 500s with `console.error`.
- [ ] **Step 5: Run it.** `npm test`. Expected: PASS.
- [ ] **Step 6: Write `README.md`** with the prerequisites above and the spec's "Running it" block. Then run `npm run seed && npm start`, open `http://localhost:3000/images/cover-1.svg`, and check that it renders.
- [ ] **Step 7: Commit.** `git add -A && git commit -m "feat(server): schema, seed data, app skeleton, test harness"`

---

### Task 3: Auth routes and middleware

**Files:**
- Modify: `server/src/auth.js`, `server/src/app.js`
- Create: `server/src/routes/auth.js`
- Test: `server/test/auth.test.js`

**Interfaces:**
- Consumes: `query`, `hashPassword`, `verifyPassword`, `parseCookies`
- Produces:
  - `auth.js` middleware:
    - `loadUser(req, res, next)` sets `req.user = { id, username, email, role } | null` and `req.token`. It's mounted app-wide before the routers.
    - `requireUser` returns 401 `{error:'Login required'}` when there's no user.
    - `requireAdmin` returns 401 for no user, or 403 `{error:'Admin only'}` for a non-admin.
  - `createSession(userId: number): Promise<string>`
  - Routes (mounted at `/api/auth`):
    - `POST /register {username, email, password}` → 201 `{user}`
    - `POST /login {username, password}` → 200 `{token, user}` plus `Set-Cookie`
    - `POST /logout` (requireUser) → 204, deletes the session and sends `Set-Cookie: sid=; Max-Age=0; Path=/`
    - `GET /me` → `{user}` or `{user:null}`
  - `user` objects never include `password_hash`.

- [ ] **Step 1: Write the failing tests** in `test/auth.test.js`:

```js
test('register validates and creates user role only', async () => {
  let r = await api(base, 'POST', '/api/auth/register', { body: { username: 'ab', email: 'a@b', password: '123456' } });
  assert.equal(r.status, 400);
  r = await api(base, 'POST', '/api/auth/register', { body: { username: 'reader1', email: 'r@x.vn', password: '123456', role: 'admin' } });
  assert.equal(r.status, 201); assert.equal(r.body.user.role, 'user'); assert.equal(r.body.user.password_hash, undefined);
  r = await api(base, 'POST', '/api/auth/register', { body: { username: 'reader1', email: 'r@x.vn', password: '123456' } });
  assert.equal(r.status, 409);
});
test('login wrong password 401, injection attempt 401', async () => {
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: { username: 'admin', password: 'nope' } })).status, 401);
  assert.equal((await api(base, 'POST', '/api/auth/login', { body: { username: "' OR 1=1 -- ", password: 'x' } })).status, 401);
});
test('login returns token + HttpOnly cookie; me works with both', async () => {
  const r = await api(base, 'POST', '/api/auth/login', { body: { username: 'user', password: 'user123' } });
  assert.equal(r.status, 200); assert.match(r.body.token, /^[0-9a-f]{64}$/);
  assert.match(r.headers.get('set-cookie'), /sid=[0-9a-f]{64}.*HttpOnly/i);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token: r.body.token })).body.user.username, 'user');
  assert.equal((await api(base, 'GET', '/api/auth/me', { cookie: `sid=${r.body.token}` })).body.user.username, 'user');
  assert.equal((await api(base, 'GET', '/api/auth/me')).body.user, null);
});
test('logout kills the session', async () => {
  const token = await login(base, 'user', 'user123');
  assert.equal((await api(base, 'POST', '/api/auth/logout', { token })).status, 204);
  assert.equal((await api(base, 'GET', '/api/auth/me', { token })).body.user, null);
});
test('malformed JSON is 400 JSON', async () => {
  const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(r.status, 400); assert.ok((await r.json()).error);
});
```

- [ ] **Step 2: Run it.** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the middleware, `createSession` and the router; mount them in `app.js`.** Treat a duplicate username as `ER_DUP_ENTRY` → 409 `{error:'Username taken'}`. Make the token lookup a single `JOIN` of `sessions` and `users`.
- [ ] **Step 4: Run it.** `npm test`. Expected: PASS (all files).
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(server): register, login, logout, me with token + cookie sessions"`

---

### Task 4: Public reading API (titles, featured, chapters)

**Files:**
- Create: `server/src/routes/titles.js`
- Modify: `server/src/app.js`
- Test: `server/test/titles.test.js`

**Interfaces:**
- Produces (router mounted at `/api`):
  - `GET /titles?type=comic|book` → `[{ id, type, name, author, cover_url, views, avg_rating, created_at }]`, newest first. `avg_rating` is a `Number` rounded to 1 decimal, or `null`.
  - `GET /titles/featured` → the title row for `process.env.FEATURED_TITLE_ID`, or 404. It must be registered before `/titles/:id`.
  - `GET /titles/:id` → `{ ...title, description, avg_rating, chapters: [{ id, number, name }] }` ordered by `number`. It runs `UPDATE titles SET views = views + 1` first. Unknown or non-numeric id → 404.
  - `GET /chapters/:id` → `{ id, title_id, number, name, content, type, title_name, prev_id, next_id }`. `prev_id` and `next_id` are the neighbouring chapter ids by `number` within the same title, or `null`.
  - Helper exported for Task 6: `parseId(value): number | null`, which returns a positive integer or `null`.

- [ ] **Step 1: Write the failing tests:**

```js
test('list all and by type', async () => {
  const all = (await api(base, 'GET', '/api/titles')).body;  assert.equal(all.length, 6);
  assert.ok('avg_rating' in all[0]);
  const comics = (await api(base, 'GET', '/api/titles?type=comic')).body;
  assert.equal(comics.length, 3); assert.ok(comics.every(t => t.type === 'comic'));
});
test('featured is title 1', async () => {
  assert.equal((await api(base, 'GET', '/api/titles/featured')).body.id, 1);
});
test('detail lists chapters without content and counts a view', async () => {
  const a = (await api(base, 'GET', '/api/titles/1')).body;
  const b = (await api(base, 'GET', '/api/titles/1')).body;
  assert.equal(b.views, a.views + 1);
  assert.ok(a.chapters.length >= 2); assert.equal(a.chapters[0].content, undefined);
});
test('bad ids are 404', async () => {
  for (const p of ['/api/titles/abc', '/api/titles/999999', '/api/chapters/abc', '/api/chapters/999999'])
    assert.equal((await api(base, 'GET', p)).status, 404, p);
});
test('chapter has content, type and neighbours', async () => {
  const t = (await api(base, 'GET', '/api/titles/1')).body;
  const first = (await api(base, 'GET', `/api/chapters/${t.chapters[0].id}`)).body;
  assert.equal(first.type, 'comic'); assert.match(first.content, /\/images\//);
  assert.equal(first.prev_id, null); assert.equal(first.next_id, t.chapters[1].id);
});
```

- [ ] **Step 2: Run it.** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the router.** Compute `avg_rating` with `LEFT JOIN comments ... GROUP BY titles.id` and `ROUND(AVG(rating),1)`. Wrap the result in `Number()`, because mysql2 returns decimals as strings. Find `prev_id` and `next_id` with two small queries (`number < ? ORDER BY number DESC LIMIT 1`, and the reverse).
- [ ] **Step 4: Run it.** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(server): public titles, featured, chapter reading API"`

---

### Task 5: Comments + contact (public writes)

**Files:**
- Create: `server/src/routes/comments.js`, `server/src/routes/contact.js`
- Modify: `server/src/app.js`
- Test: `server/test/comments.test.js`

**Interfaces:**
- Consumes: `requireUser`, `parseId`
- Produces:
  - `GET /api/titles/:id/comments` → `[{ id, name, content, rating, created_at }]`, newest first. Email is **not** exposed publicly.
  - `POST /api/titles/:id/comments` (requireUser) with `{ name, email, content, rating }` → 201 `{ id }`. `user_id` is set to `req.user.id`. Unknown title → 404.
  - `POST /api/contact` with `{ name, email, message }` → 201 `{ id }`. No login needed.
  - Helper in `comments.js`, also used by `contact.js`: `checkText(value, max): string | null`, which returns the trimmed string when its length is between 1 and max, else `null`. Also `isEmail(value): boolean`.

- [ ] **Step 1: Write the failing tests:**

```js
const good = { name: 'Lan', email: 'lan@x.vn', content: 'Truyện hay quá 😀', rating: 5 };
test('posting needs login', async () => {
  assert.equal((await api(base, 'POST', '/api/titles/1/comments', { body: good })).status, 401);
});
test('validation', async () => {
  const token = await login(base, 'user', 'user123');
  for (const bad of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { email: 'nope' }, { content: '  ' }, { content: 'x'.repeat(2001) }, { name: '' }])
    assert.equal((await api(base, 'POST', '/api/titles/1/comments', { token, body: { ...good, ...bad } })).status, 400, JSON.stringify(bad));
  assert.equal((await api(base, 'POST', '/api/titles/999999/comments', { token, body: good })).status, 404);
});
test('valid comment is public immediately, unicode intact, no email leak', async () => {
  const token = await login(base, 'user', 'user123');
  assert.equal((await api(base, 'POST', '/api/titles/2/comments', { token, body: good })).status, 201);
  const list = (await api(base, 'GET', '/api/titles/2/comments')).body;
  assert.equal(list[0].content, 'Truyện hay quá 😀'); assert.equal(list[0].rating, 5);
  assert.equal(list[0].email, undefined);
});
test('contact form', async () => {
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'Góp ý' } })).status, 201);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'bad', message: 'x' } })).status, 400);
  assert.equal((await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn' } })).status, 400);
});
```

- [ ] **Step 2: Run it.** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement both routers and mount them.** Check ratings with `Number.isInteger(rating) && rating >= 1 && rating <= 5`. Treat a non-string field as invalid.
- [ ] **Step 4: Run it.** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(server): comments with ratings, contact form"`

---

### Task 6: Admin content management (titles + chapters CRUD)

**Files:**
- Modify: `server/src/routes/titles.js`
- Test: `server/test/titles.test.js` (append an admin `describe`)

**Interfaces:**
- Consumes: `requireAdmin`, `parseId`, `checkText`
- Produces (all `requireAdmin`):
  - `POST /api/titles {type, name, author, description, cover_url}` → 201 `{id}`
  - `PUT /api/titles/:id` (same body) → 200 `{ok:true}`, or 404
  - `DELETE /api/titles/:id` → 204, or 404
  - `POST /api/titles/:id/chapters {number, name, content}` → 201 `{id}`
  - `PUT /api/chapters/:id` (same body) → 200 `{ok:true}`
  - `DELETE /api/chapters/:id` → 204
  - Limits: `author` and `cover_url` ≤ 255 chars (may be empty); `description` ≤ 5000; chapter `name` 1–200; `number` a positive integer; `content` 1–1,000,000 chars.

- [ ] **Step 1: Write the failing tests:**

```js
test('only admin can write', async () => {
  const body = { type: 'book', name: 'Mới', author: 'A', description: '', cover_url: '' };
  assert.equal((await api(base, 'POST', '/api/titles', { body })).status, 401);
  const userTok = await login(base, 'user', 'user123');
  assert.equal((await api(base, 'POST', '/api/titles', { token: userTok, body })).status, 403);
});
test('admin CRUD title + chapter, delete cascades', async () => {
  const token = await login(base, 'admin', 'admin123');
  assert.equal((await api(base, 'POST', '/api/titles', { token, body: { type: 'video', name: 'x' } })).status, 400);
  const { id } = (await api(base, 'POST', '/api/titles', { token, body: { type: 'book', name: 'Mới', author: 'A', description: 'd', cover_url: '' } })).body;
  assert.equal((await api(base, 'PUT', `/api/titles/${id}`, { token, body: { type: 'book', name: 'Đổi tên', author: 'A', description: 'd', cover_url: '' } })).status, 200);
  assert.equal((await api(base, 'GET', `/api/titles/${id}`)).body.name, 'Đổi tên');
  const ch = (await api(base, 'POST', `/api/titles/${id}/chapters`, { token, body: { number: 1, name: 'C1', content: 'Nội dung' } })).body;
  assert.equal((await api(base, 'PUT', `/api/chapters/${ch.id}`, { token, body: { number: 1, name: 'C1b', content: 'Mới' } })).status, 200);
  const userTok = await login(base, 'user', 'user123');
  await api(base, 'POST', `/api/titles/${id}/comments`, { token: userTok, body: { name: 'u', email: 'u@x', content: 'ok', rating: 4 } });
  assert.equal((await api(base, 'DELETE', `/api/titles/${id}`, { token })).status, 204);
  assert.equal((await api(base, 'GET', `/api/titles/${id}`)).status, 404);
  assert.equal((await api(base, 'GET', `/api/chapters/${ch.id}`)).status, 404);
  const [orphans] = await query('SELECT COUNT(*) n FROM comments WHERE title_id = ?', [id]);
  assert.equal(orphans.n, 0);
});
```

- [ ] **Step 2: Run it.** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the six handlers.** Use one shared `readTitleBody(req.body)` and one shared `readChapterBody(req.body)`. Each returns `{ value }` or `{ error }`, so that create and update validate the same way.
- [ ] **Step 4: Run it.** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(server): admin CRUD for titles and chapters"`

---

### Task 7: Admin dashboard API + site view counter

**Files:**
- Create: `server/src/routes/admin.js`
- Modify: `server/src/app.js`
- Test: `server/test/admin.test.js`

**Interfaces:**
- Produces:
  - `POST /api/visit` (public) → 204, runs `UPDATE site_stats SET views = views + 1 WHERE id = 1`.
  - `GET /api/admin/stats` (admin) → `{ views, titles, users, comments, top: [{ id, name, views }] }`. `top` holds the 5 titles with the most views. All counts are `Number`.
  - `GET /api/admin/comments` (admin) → `[{ id, title_id, title_name, name, email, content, rating, created_at }]`, newest first.
  - `DELETE /api/comments/:id` (admin) → 204, or 404.
  - `GET /api/admin/contacts` (admin) → `[{ id, name, email, message, created_at }]`, newest first.

- [ ] **Step 1: Write the failing tests:**

```js
test('visit increments site views', async () => {
  const token = await login(base, 'admin', 'admin123');
  const before = (await api(base, 'GET', '/api/admin/stats', { token })).body.views;
  await api(base, 'POST', '/api/visit'); await api(base, 'POST', '/api/visit');
  const s = (await api(base, 'GET', '/api/admin/stats', { token })).body;
  assert.equal(s.views, before + 2); assert.equal(s.titles, 6); assert.ok(s.top.length <= 5);
});
test('admin endpoints reject user', async () => {
  const token = await login(base, 'user', 'user123');
  for (const p of ['/api/admin/stats', '/api/admin/comments', '/api/admin/contacts'])
    assert.equal((await api(base, 'GET', p, { token })).status, 403, p);
  assert.equal((await api(base, 'DELETE', '/api/comments/1', { token })).status, 403);
});
test('list and delete comments, list contacts', async () => {
  const token = await login(base, 'admin', 'admin123');
  const list = (await api(base, 'GET', '/api/admin/comments', { token })).body;
  assert.ok(list.length >= 3 && list[0].title_name && list[0].email);
  assert.equal((await api(base, 'DELETE', `/api/comments/${list[0].id}`, { token })).status, 204);
  assert.equal((await api(base, 'DELETE', `/api/comments/${list[0].id}`, { token })).status, 404);
  await api(base, 'POST', '/api/contact', { body: { name: 'An', email: 'an@x.vn', message: 'Hi' } });
  assert.equal((await api(base, 'GET', '/api/admin/contacts', { token })).body[0].message, 'Hi');
});
```

- [ ] **Step 2: Run it.** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the router and mount it.** `POST /api/visit` can sit in `admin.js` without `requireAdmin` on that one route.
- [ ] **Step 4: Run the full suite.** `npm test`. Expected: PASS, every file green.
- [ ] **Step 5: Manual smoke test.** Run `npm run seed && npm start`. Then `curl http://localhost:3000/api/titles` should return 6 titles with Vietnamese text intact.
- [ ] **Step 6: Commit.** `git add -A && git commit -m "feat(server): admin stats, comment moderation, contact list, site view counter"`
