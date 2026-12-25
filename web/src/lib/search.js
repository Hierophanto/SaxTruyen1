// Lowercase and strip Vietnamese accents, so "meo" finds "Mèo" and "dang" finds "Đăng".
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export function filterTitles(titles, search = '', type, tag) {
  const q = fold(search.trim());
  return titles.filter((t) => (!type || t.type === type) && (!tag || t.tags?.includes(tag)) && fold(t.name).includes(q));
}

// 'new' = API order (newest first); 'views' and 'rating' descending, unrated titles last;
// 'updated' = newest chapter first (titles without chapters last); 'az' = Vietnamese alphabetical.
export function sortTitles(titles, sort) {
  if (sort === 'views') return [...titles].sort((a, b) => b.views - a.views);
  if (sort === 'rating') return [...titles].sort((a, b) => (b.avg_rating ?? -1) - (a.avg_rating ?? -1));
  if (sort === 'updated') return [...titles].sort((a, b) => (b.updated_at ? Date.parse(b.updated_at) : 0) - (a.updated_at ? Date.parse(a.updated_at) : 0));
  if (sort === 'az') return [...titles].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  return titles;
}

export const tagFilter = (titles, include = [], exclude = []) =>
  titles.filter((t) => include.every((g) => t.tags?.includes(g)) && !exclude.some((g) => t.tags?.includes(g)));

export function paginate(items, page, size = 24) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { items: items.slice((p - 1) * size, p * size), page: p, pages };
}

// Chapter search: the exact number, or part of the name (accents ignored).
export function filterChapters(chapters, q) {
  const query = q.trim();
  if (!query) return chapters;
  return chapters.filter((c) => String(c.number) === query || fold(c.name).includes(fold(query)));
}

// Credit line for imported titles ("mangadex:<uuid>", "gutenberg:<id>").
export function sourceLink(source) {
  const [kind, id] = (source ?? '').split(':');
  if (kind === 'mangadex' && id) return { label: 'MangaDex', url: `https://mangadex.org/title/${id}` };
  if (kind === 'gutenberg' && id) return { label: 'Project Gutenberg', url: `https://www.gutenberg.org/ebooks/${id}` };
  return null;
}

// Newest first keeps each language together (in its original order), numbers descending inside each.
export function orderChapters(chapters, newestFirst) {
  if (!newestFirst) return chapters;
  const langs = [...new Set(chapters.map((c) => c.language))];
  return [...chapters].sort((a, b) => langs.indexOf(a.language) - langs.indexOf(b.language) || b.number - a.number);
}
