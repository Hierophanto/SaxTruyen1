import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterTitles } from './search.js';

const titles = [
  { id: 1, type: 'comic', name: 'Mèo Con Phiêu Lưu Ký' },
  { id: 2, type: 'book', name: 'Người Gác Hải Đăng' },
  { id: 3, type: 'comic', name: 'Kiếm Sĩ Bóng Đêm' },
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
