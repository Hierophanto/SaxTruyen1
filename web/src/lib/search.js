// Lowercase and strip Vietnamese accents, so "meo" finds "Mèo" and "dang" finds "Đăng".
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export function filterTitles(titles, search = '', type, tag) {
  const q = fold(search.trim());
  return titles.filter((t) => (!type || t.type === type) && (!tag || t.tags?.includes(tag)) && fold(t.name).includes(q));
}

// 'new' = API order (newest first); 'views' and 'rating' descending, unrated titles last.
export function sortTitles(titles, sort) {
  if (sort === 'views') return [...titles].sort((a, b) => b.views - a.views);
  if (sort === 'rating') return [...titles].sort((a, b) => (b.avg_rating ?? -1) - (a.avg_rating ?? -1));
  return titles;
}
