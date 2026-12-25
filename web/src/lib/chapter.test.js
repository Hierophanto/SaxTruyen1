import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterPages, paragraphs, chapterName, chapterTitle } from './chapter.js';

test('chapterPages: hq | saver pairs, saver falls back to hq, blanks and missing hq dropped, CRLF', () => {
  assert.deepEqual(chapterPages(' a.png \r\n\r\nb.png | b-s.jpg\n c.png| \n | x.jpg\n'), [
    { hq: 'a.png', saver: 'a.png' },
    { hq: 'b.png', saver: 'b-s.jpg' },
    { hq: 'c.png', saver: 'c.png' },
  ]);
  assert.deepEqual(chapterPages('a.png|b.jpg'), [{ hq: 'a.png', saver: 'b.jpg' }]);
});

test('paragraphs splits on blank lines', () => {
  assert.deepEqual(paragraphs('Một.\r\n\r\nHai\ndòng.\n\n\n'), ['Một.', 'Hai\ndòng.']);
});

test('chapterName: hides a name that only repeats the number', () => {
  assert.equal(chapterName({ number: 5, name: 'Chương 5' }), '');
  assert.equal(chapterName({ number: 5, name: 'Nhóm dịch: ABC' }), 'Nhóm dịch: ABC');
  assert.equal(chapterName({ number: 5, name: 'Chương 6' }), 'Chương 6');
  assert.equal(chapterTitle({ number: 5, name: 'Chương 5' }), 'Chương 5');
  assert.equal(chapterTitle({ number: 5, name: 'Mở đầu' }), 'Chương 5: Mở đầu');
});
