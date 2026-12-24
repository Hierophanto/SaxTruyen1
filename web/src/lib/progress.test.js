import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withProgress, recentProgress } from './progress.js';

const ch = (id, title_id, number, at) => ({ id, title_id, number, name: `Chương ${number}`, title_name: `T${title_id}`, at });

test('records the last chapter read per title', () => {
  let map = withProgress({}, ch(1, 7, 1), 100);
  map = withProgress(map, ch(2, 7, 2), 200);
  assert.deepEqual(map[7], { chapterId: 2, number: 2, name: 'Chương 2', at: 200 });
});

test('recent lists titles newest first, limited', () => {
  let map = withProgress({}, ch(1, 1, 1), 100);
  map = withProgress(map, ch(5, 2, 3), 300);
  map = withProgress(map, ch(9, 3, 1), 200);
  assert.deepEqual(recentProgress(map, 2).map((p) => [p.titleId, p.chapterId]), [[2, 5], [3, 9]]);
});

test('recent tolerates garbage from storage', () => {
  assert.deepEqual(recentProgress(null), []);
  assert.deepEqual(recentProgress('x'), []);
});
