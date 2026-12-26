const SIMPLE = ['about', 'login', 'register', 'library', 'history', 'profile'];
const ADMIN_SECTIONS = ['titles', 'upload', 'comments', 'contacts'];

// "#/title/12" -> { page: 'title', id: 12 }. Anything unknown -> { page: 'notfound' }.
export function matchRoute(hash) {
  const [path, queryString = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path ? path.split('/') : [];

  if (parts.length === 0) {
    const params = new URLSearchParams(queryString);
    const route = { page: 'home' };
    const type = params.get('type');
    if (type === 'comic' || type === 'book') route.type = type;
    if (params.get('tag')) route.tag = params.get('tag');
    return route;
  }
  if (parts[0] === 'admin') {
    if (parts.length === 1) return { page: 'admin', section: 'overview' };
    if (parts.length === 2 && ADMIN_SECTIONS.includes(parts[1])) return { page: 'admin', section: parts[1] };
    return { page: 'notfound' };
  }
  if (parts.length === 1 && SIMPLE.includes(parts[0])) return { page: parts[0] };
  if (parts.length === 2 && (parts[0] === 'title' || parts[0] === 'read') && /^[1-9]\d*$/.test(parts[1])) {
    return { page: parts[0], id: Number(parts[1]) };
  }
  return { page: 'notfound' };
}
