import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterTitles } from './search.js';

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
