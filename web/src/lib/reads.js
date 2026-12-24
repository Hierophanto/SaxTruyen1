// Chapters a guest has opened, kept in the browser (logged-in users' read marks live in the database).
const KEY = 'readChapters';
const MAX = 1000; // ponytail: keep the newest 1000 ids so localStorage can't grow forever

export function parseReads(raw) {
  try {
    const ids = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter((id) => Number.isInteger(id) && id > 0) : [];
  } catch {
    return [];
  }
}

export const readIds = () => parseReads(localStorage.getItem(KEY));

export function markRead(id) {
  const ids = readIds().filter((n) => n !== id);
  ids.push(id);
  localStorage.setItem(KEY, JSON.stringify(ids.slice(-MAX)));
}
