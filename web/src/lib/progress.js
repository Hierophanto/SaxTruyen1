// Reading progress, kept in the browser: { [titleId]: { chapterId, number, name, at } }.
const KEY = 'progress';

export function withProgress(map, chapter, at = Date.now()) {
  return { ...map, [chapter.title_id]: { chapterId: chapter.id, number: chapter.number, name: chapter.name, at } };
}

export function recentProgress(map, limit = 6) {
  if (!map || typeof map !== 'object') return [];
  return Object.entries(map)
    .map(([titleId, p]) => ({ titleId: Number(titleId), ...p }))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}

export function loadProgress() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

export function saveProgress(chapter) {
  localStorage.setItem(KEY, JSON.stringify(withProgress(loadProgress(), chapter)));
}
