// MangaDex client: API calls (with the required User-Agent and a small gap between calls) and chapter page lists.
// Rules: https://api.mangadex.org/docs/2-limitations/ and /docs/04-chapter/retrieving-chapter/
const API = 'https://api.mangadex.org';
export const USER_AGENT = 'SaxTruyen-course-demo/1.0';
const GAP_MS = 250; // stay under the ~5 requests/second global limit
const PAGES_TTL_MS = 10 * 60_000; // at-home base URLs are guaranteed for 15 minutes
const TIMEOUT_MS = 10_000; // a stalled MangaDex answers 502 instead of hanging the reader
const timeout = () => AbortSignal.timeout(TIMEOUT_MS);

let nextSlot = 0;
async function throttle() {
  const wait = nextSlot - Date.now();
  nextSlot = Math.max(Date.now(), nextSlot) + GAP_MS;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

export async function mdGet(path) {
  await throttle();
  const res = await fetch(API + path, { headers: { 'User-Agent': USER_AGENT }, signal: timeout() });
  if (!res.ok) throw Object.assign(new Error(`MangaDex ${res.status} for ${path}`), { status: res.status });
  return res.json();
}

// ponytail: in-memory cache, lost on restart (the next read just asks MangaDex again).
// It holds the promise, so simultaneous requests for one chapter share a single /at-home call.
const cache = new Map(); // uuid -> { pages: Promise, expires }

export function isKnown(uuid) {
  const hit = cache.get(uuid);
  return !!hit && hit.expires > Date.now();
}

function forget(uuid, pages) {
  if (cache.get(uuid)?.pages === pages) cache.delete(uuid); // never drop a newer list
}

export function pageList(uuid) {
  if (isKnown(uuid)) return cache.get(uuid).pages;
  const pages = mdGet(`/at-home/server/${uuid}`).then(({ baseUrl, chapter }) => ({
    baseUrl, hash: chapter.hash, data: chapter.data, dataSaver: chapter.dataSaver,
  }));
  cache.set(uuid, { pages, expires: Date.now() + PAGES_TTL_MS });
  pages.catch(() => forget(uuid, pages));
  return pages;
}

// "hq | saver" lines, the format the website reader and the mobile app already read.
export const pageLines = (uuid, pages) =>
  pages.data.map((file, i) => `/api/mangadex/${uuid}/data/${file} | /api/mangadex/${uuid}/data-saver/${pages.dataSaver[i] ?? file}`).join('\n');

// MangaDex@Home asks clients to report every image load from a node that isn't mangadex.org itself.
function report(pages, body) {
  if (pages.baseUrl.includes('mangadex.org')) return;
  fetch('https://api.mangadex.network/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
    body: JSON.stringify(body),
    signal: timeout(),
  }).catch(() => {});
}

export async function fetchPage(uuid, quality, file) {
  const listed = pageList(uuid);
  const pages = await listed;
  const url = `${pages.baseUrl}/${quality}/${pages.hash}/${file}`;
  const start = Date.now();
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: timeout() });
    if (!res.ok) throw new Error(`image ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    report(pages, { url, success: true, cached: (res.headers.get('x-cache') ?? '').startsWith('HIT'), bytes: bytes.length, duration: Date.now() - start });
    return { type: res.headers.get('content-type') ?? 'image/jpeg', bytes };
  } catch (e) {
    report(pages, { url, success: false, cached: false, bytes: 0, duration: Date.now() - start });
    forget(uuid, listed); // the next request gets a fresh base URL
    throw e;
  }
}
