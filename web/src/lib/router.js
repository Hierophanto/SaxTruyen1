const SIMPLE = ['about', 'login', 'register', 'admin'];

// "#/title/12" -> { page: 'title', id: 12 }. Anything unknown -> { page: 'notfound' }.
export function matchRoute(hash) {
  const [path, queryString = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path ? path.split('/') : [];

  if (parts.length === 0) {
    const type = new URLSearchParams(queryString).get('type');
    return type === 'comic' || type === 'book' ? { page: 'home', type } : { page: 'home' };
  }
  if (parts.length === 1 && SIMPLE.includes(parts[0])) return { page: parts[0] };
  if (parts.length === 2 && (parts[0] === 'title' || parts[0] === 'read') && /^[1-9]\d*$/.test(parts[1])) {
    return { page: parts[0], id: Number(parts[1]) };
  }
  return { page: 'notfound' };
}
