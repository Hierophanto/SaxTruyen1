// Reader settings saved in localStorage. mode: 'strip' (long strip) | 'page' (one page at a time).
// fit: '' (zoom %) | 'width' | 'height'. Older saves had fit: true = fit width.
const DEFAULTS = { size: 19, paper: false, saver: false, zoom: 100, mode: 'strip', fit: '', grey: false, dim: 0 };

export function readerPrefs(saved) {
  const p = { ...DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (p.fit === true) p.fit = 'width';
  if (!['', 'width', 'height'].includes(p.fit)) p.fit = '';
  if (!['strip', 'page'].includes(p.mode)) p.mode = 'strip';
  return p;
}

// Next page index (0-based), or 'prev' / 'next' when it runs off the chapter.
export function turnPage(page, count, step) {
  const to = page + step;
  return to < 0 ? 'prev' : to >= count ? 'next' : to;
}
