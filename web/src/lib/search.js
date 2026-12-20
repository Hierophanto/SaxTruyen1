// Lowercase and strip Vietnamese accents, so "meo" finds "Mèo" and "dang" finds "Đăng".
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export function filterTitles(titles, search = '', type) {
  const q = fold(search.trim());
  return titles.filter((t) => (!type || t.type === type) && fold(t.name).includes(q));
}
