import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readerPrefs, turnPage } from './prefs.js';

test('reader prefs: defaults, saved values kept, old fit=true means fit width, junk ignored', () => {
  const d = readerPrefs(null);
  assert.equal(d.mode, 'strip');
  assert.equal(d.fit, '');
  assert.equal(d.size, 19);
  assert.deepEqual(readerPrefs({ mode: 'page', fit: 'height', zoom: 80 }), { ...d, mode: 'page', fit: 'height', zoom: 80 });
  assert.equal(readerPrefs({ fit: true }).fit, 'width');
  assert.equal(readerPrefs({ fit: false }).fit, '');
  assert.equal(readerPrefs({ mode: 'x', fit: 'x' }).mode, 'strip');
  assert.equal(readerPrefs({ mode: 'x', fit: 'x' }).fit, '');
  assert.deepEqual(readerPrefs('junk'), d);
});

test('turn page: moves inside the chapter, past either end asks for the next or previous chapter', () => {
  assert.equal(turnPage(0, 5, 1), 1);
  assert.equal(turnPage(3, 5, -1), 2);
  assert.equal(turnPage(4, 5, 1), 'next');
  assert.equal(turnPage(0, 5, -1), 'prev');
  assert.equal(turnPage(0, 1, 1), 'next');
});
