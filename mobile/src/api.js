// The laptop running `server/` (npm start), as the phone sees it on the same Wi-Fi.
// Change this before a demo: run `ipconfig` on the laptop and use the Wi-Fi IPv4 address.
export const BASE_URL = 'http://192.168.110.178:3000';

// JSON in/out; throws Error with .status (0 = can't reach the server) and a readable message.
// Times out after 10 s: React Native's fetch has no timeout, and a firewall that drops packets would spin ~2 min.
export async function api(path, { method = 'GET', body, token, timeout = 10000 } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch {
    throw Object.assign(new Error(`Không kết nối được máy chủ (${BASE_URL})`), { status: 0 });
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error ?? 'Lỗi máy chủ'), { status: res.status });
  return data;
}

// Server image paths are relative ("/images/cover-1.png"); <Image> needs a full URL.
export function imageUrl(path) {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : BASE_URL + path;
}
