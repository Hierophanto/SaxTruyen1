import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';

// Re-seeds the test DB, then starts the app on a random free port.
export async function startServer() {
  // seed() drops all tables: never let tests touch the real database.
  if (!process.env.DB_NAME?.endsWith('_test')) throw new Error(`refusing to seed non-test DB "${process.env.DB_NAME}"`);
  await seed();
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    base: `http://localhost:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export async function api(base, method, path, { body, token, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

export async function login(base, username, password) {
  const r = await api(base, 'POST', '/api/auth/login', { body: { username, password } });
  if (r.status !== 200) throw new Error(`login ${username} failed: ${r.status}`);
  return r.body.token;
}
