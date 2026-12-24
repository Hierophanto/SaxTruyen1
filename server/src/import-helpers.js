// Pure helpers for `npm run import`: turn MangaDex and Project Gutenberg data into our titles/chapters.

// MangaDex tag (English name) -> our tag. Tags we don't have are dropped.
export const TAG_MAP = {
  Action: 'Hành động',
  Adventure: 'Phiêu lưu',
  Comedy: 'Hài hước',
  Romance: 'Tình cảm',
  Fantasy: 'Giả tưởng',
  'Slice of Life': 'Đời thường',
  'School Life': 'Học đường',
  Horror: 'Kinh dị',
};

export const mapTags = (mdTags = []) => [...new Set(mdTags.map((t) => TAG_MAP[t.attributes?.name?.en]).filter(Boolean))];

// MangaDex descriptions are Markdown, often with a "---" block of links at the end.
export function cleanDescription(text = '') {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const cut = lines.findIndex((l) => l.trim() === '---');
  return (cut < 0 ? lines : lines.slice(0, cut))
    .join('\n')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 5000);
}

// Readable vi/en chapters with whole numbers (our chapter numbers are integers), one per language and number.
export function pickChapters(feed) {
  const seen = new Set();
  const picked = [];
  for (const c of feed) {
    const a = c.attributes;
    if (!['vi', 'en'].includes(a.translatedLanguage) || !a.pages || a.externalUrl || !/^\d+$/.test(a.chapter ?? '')) continue;
    const number = Number(a.chapter);
    const key = `${a.translatedLanguage}:${number}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const group = c.relationships?.find((r) => r.type === 'scanlation_group')?.attributes?.name;
    picked.push({
      uuid: c.id,
      language: a.translatedLanguage,
      number,
      name: ([a.title, group && `Nhóm dịch: ${group}`].filter(Boolean).join(' · ') || `Chương ${number}`).slice(0, 200),
      created_at: new Date(a.readableAt || a.publishAt),
    });
  }
  return picked;
}

// Paragraphs are separated by blank lines; lines inside a paragraph are hard-wrapped at ~70 chars.
const unwrap = (text) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');

const HEADING = /^(?:CHAPTER|Chapter)\s+([IVXLCDM]+|\d+)\b[.:]?\s*(.*)$/;
const FRONT_MIN = 500; // shorter front matter (title page, contents) isn't worth a "Mở đầu" chapter
const PART = 20_000; // fallback part size in characters

// A Gutenberg plain-text book -> chapters, or ~20,000-char parts when there are no usable CHAPTER headings.
export function gutenbergChapters(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((l) => /^\*\*\* ?START OF/.test(l));
  const end = lines.findIndex((l) => /^\*\*\* ?END OF/.test(l));
  const body = lines.slice(start + 1, end < 0 ? undefined : end);

  const all = body.flatMap((l, i) => {
    const m = l.trim().match(HEADING);
    if (!m) return [];
    const title = m[2].replace(/^[\s.:\]-]+|[\s.\]]+$/g, ''); // "CHAPTER I.]" (illustration caption) -> ""
    return [{ i, key: m[1].toUpperCase(), name: (/\p{L}/u.test(title) ? title : `Chapter ${m[1]}`).slice(0, 200) }];
  });
  // A number seen twice (contents, then the chapter itself): only its last heading is the chapter.
  // ponytail: assumes chapters are numbered once through the book (true for the 15 imported novels).
  const heads = all.filter((h, k) => !all.slice(k + 1).some((later) => later.key === h.key));
  const sections = heads
    .map((h, k) => ({ name: h.name, text: body.slice(h.i + 1, heads[k + 1]?.i ?? body.length).join('\n') }))
    .filter((s) => s.text.trim());
  if (sections.length >= 3) {
    // Title page, contents, preface, letters...: kept as "Mở đầu" when there's real text before chapter 1.
    const front = unwrap(body.slice(0, heads[0].i).join('\n'));
    if (front.length >= FRONT_MIN) sections.unshift({ name: 'Mở đầu', text: front });
    return sections.map((s, i) => ({ number: i + 1, name: s.name, content: unwrap(s.text) }));
  }

  const parts = [];
  let current = [];
  let size = 0;
  for (const p of unwrap(body.join('\n')).split('\n\n')) {
    if (current.length && size + p.length > PART) {
      parts.push(current);
      current = [];
      size = 0;
    }
    current.push(p);
    size += p.length + 2;
  }
  if (current.length) parts.push(current);
  return parts.map((ps, i) => ({ number: i + 1, name: `Phần ${i + 1}`, content: ps.join('\n\n') }));
}
