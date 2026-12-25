import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterTitles, orderChapters } from './search.js';

const titles = [
  { id: 1, type: 'comic', name: 'Mèo Con Phiêu Lưu Ký', tags: ['Hài hước'] },
  { id: 2, type: 'book', name: 'Người Gác Hải Đăng', tags: [] },
  { id: 3, type: 'comic', name: 'Kiếm Sĩ Bóng Đêm', tags: ['Hành động'] },
];
const ids = (list) => list.map((t) => t.id);

test('no filter returns all', () => assert.deepEqual(ids(filterTitles(titles, '')), [1, 2, 3]));
test('case-insensitive', () => assert.deepEqual(ids(filterTitles(titles, 'MÈO')), [1]));
test('accent-insensitive, đ matches d', () => {
  assert.deepEqual(ids(filterTitles(titles, 'meo con')), [1]);
  assert.deepEqual(ids(filterTitles(titles, 'hai dang')), [2]);
});
test('type filter combines with search', () => {
  assert.deepEqual(ids(filterTitles(titles, '', 'comic')), [1, 3]);
  assert.deepEqual(ids(filterTitles(titles, 'dem', 'book')), []);
});

test('sortTitles: new keeps server order, views and rating sort descending, unrated last', async () => {
  const { sortTitles } = await import('./search.js');
  const list = [
    { id: 1, views: 5, avg_rating: null },
    { id: 2, views: 9, avg_rating: 3.5 },
    { id: 3, views: 1, avg_rating: 4.5 },
  ];
  assert.deepEqual(ids(sortTitles(list, 'new')), [1, 2, 3]);
  assert.deepEqual(ids(sortTitles(list, 'views')), [2, 1, 3]);
  assert.deepEqual(ids(sortTitles(list, 'rating')), [3, 2, 1]);
  assert.deepEqual(ids(list), [1, 2, 3]); // input not mutated
});

test('filter by tag, combined with type, title without tags field', () => {
  assert.deepEqual(ids(filterTitles(titles, '', undefined, 'Hành động')), [3]);
  assert.deepEqual(ids(filterTitles(titles, '', 'book', 'Hành động')), []);
  assert.deepEqual(ids(filterTitles([{ id: 9, type: 'book', name: 'X' }], '', undefined, 'Hành động')), []);
});

test('sortTitles: updated (newest chapter first, no chapters last) and az (Vietnamese order)', async () => {
  const { sortTitles } = await import('./search.js');
  const list = [
    { id: 1, name: 'Bé', updated_at: '2026-01-01T00:00:00Z' },
    { id: 2, name: 'An', updated_at: null },
    { id: 3, name: 'Ánh', updated_at: '2026-06-01T00:00:00Z' },
  ];
  assert.deepEqual(ids(sortTitles(list, 'updated')), [3, 1, 2]);
  assert.deepEqual(ids(sortTitles(list, 'az')), [2, 3, 1]);
});

test('tagFilter: every included tag, no excluded tag', async () => {
  const { tagFilter } = await import('./search.js');
  const list = [
    { id: 1, tags: ['A', 'B'] },
    { id: 2, tags: ['A'] },
    { id: 3, tags: ['B', 'C'] },
  ];
  assert.deepEqual(ids(tagFilter(list)), [1, 2, 3]);
  assert.deepEqual(ids(tagFilter(list, ['A'])), [1, 2]);
  assert.deepEqual(ids(tagFilter(list, ['A'], ['B'])), [2]);
  assert.deepEqual(ids(tagFilter(list, [], ['C'])), [1, 2]);
});

test('paginate: 24 per page, page clamped', async () => {
  const { paginate } = await import('./search.js');
  const items = Array.from({ length: 50 }, (_, i) => i);
  assert.deepEqual(paginate(items, 3), { items: [48, 49], page: 3, pages: 3 });
  assert.deepEqual(paginate(items, 1).items.length, 24);
  assert.equal(paginate(items, 9).page, 3);
  assert.deepEqual(paginate([], 5), { items: [], page: 1, pages: 1 });
});

test('filterChapters: by number or accent-insensitive name', async () => {
  const { filterChapters } = await import('./search.js');
  const chapters = [
    { id: 1, number: 1, name: 'Khởi đầu' },
    { id: 2, number: 12, name: 'Đêm trăng' },
    { id: 3, number: 2, name: 'Chapter 1 recap' },
  ];
  assert.deepEqual(ids(filterChapters(chapters, '')), [1, 2, 3]);
  assert.deepEqual(ids(filterChapters(chapters, ' 1 ')), [1, 3]);
  assert.deepEqual(ids(filterChapters(chapters, 'dem')), [2]);
});

test('sourceLink: MangaDex and Gutenberg credits', async () => {
  const { sourceLink } = await import('./search.js');
  assert.deepEqual(sourceLink('mangadex:abc-1'), { label: 'MangaDex', url: 'https://mangadex.org/title/abc-1' });
  assert.deepEqual(sourceLink('gutenberg:1342'), { label: 'Project Gutenberg', url: 'https://www.gutenberg.org/ebooks/1342' });
  assert.equal(sourceLink(null), null);
  assert.equal(sourceLink('other:1'), null);
});

test('orderChapters: newest first within each language, language order kept', () => {
  const list = [['vi', 1], ['vi', 2], ['en', 1], ['en', 2], ['en', 3]].map(([language, number]) => ({ language, number }));
  assert.deepEqual(orderChapters(list, false), list);
  assert.deepEqual(orderChapters(list, true).map((c) => c.language + c.number), ['vi2', 'vi1', 'en3', 'en2', 'en1']);
});
