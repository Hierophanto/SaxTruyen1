import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterPages, paragraphs } from './chapter.js';

test('chapterPages keeps the hq part of "hq | saver" lines', () => {
  assert.deepEqual(chapterPages(' a.png \r\n\r\nb.png | b-s.jpg\n c.png| \n | x.jpg\n'), ['a.png', 'b.png', 'c.png']);
});

test('chapterPages trims and drops blanks, handles CRLF', () => {
  assert.deepEqual(chapterPages(' /images/a.svg \r\n\r\n/images/b.svg\n  \n'), ['/images/a.svg', '/images/b.svg']);
});

test('paragraphs splits on blank lines', () => {
  assert.deepEqual(paragraphs('Một.\r\n\r\nHai\ndòng.\n\n\n'), ['Một.', 'Hai\ndòng.']);
});
