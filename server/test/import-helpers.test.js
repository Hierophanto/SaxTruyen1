import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapTags, cleanDescription, pickChapters, gutenbergChapters } from '../src/import-helpers.js';

const tag = (en) => ({ attributes: { name: { en } } });

test('mapTags maps known tags and drops others', () => {
  assert.deepEqual(mapTags([tag('Action'), tag('Drama'), tag('Romance'), tag('Action')]), ['Hành động', 'Tình cảm']);
  assert.deepEqual(mapTags(undefined), []);
});

test('cleanDescription strips links and the --- tail', () => {
  assert.equal(cleanDescription('A [link](http://x) b\n\n---\n**Links:** [MAL](http://y)'), 'A link b');
  assert.equal(cleanDescription('a\n\n\n\nb'), 'a\n\nb');
  assert.equal(cleanDescription('x'.repeat(6000)).length, 5000);
  assert.equal(cleanDescription(undefined), '');
});

const ch = (id, lang, chapter, { pages = 10, group, title = null, externalUrl = null } = {}) => ({
  id,
  attributes: { translatedLanguage: lang, chapter, pages, title, externalUrl, readableAt: '2025-03-01T10:00:00+00:00', publishAt: '2025-02-01T10:00:00+00:00' },
  relationships: group ? [{ type: 'scanlation_group', attributes: { name: group } }] : [],
});

test('pickChapters filters, dedupes and names', () => {
  const picked = pickChapters([
    ch('a', 'vi', '1', { pages: 20, group: 'G', title: 'Start' }),
    ch('b', 'vi', '1', { group: 'Other' }),
    ch('c', 'en', '2', { externalUrl: 'https://official.example' }),
    ch('d', 'en', '2.5'),
    ch('e', 'es', '3'),
    ch('f', 'en', '3', { pages: 0 }),
    ch('g', 'en', '4'),
    ch('h', 'en', null),
  ]);
  assert.deepEqual(picked.map(({ uuid, language, number, name }) => ({ uuid, language, number, name })), [
    { uuid: 'a', language: 'vi', number: 1, name: 'Start · Nhóm dịch: G' },
    { uuid: 'g', language: 'en', number: 4, name: 'Chương 4' },
  ]);
  assert.ok(picked[0].created_at instanceof Date);
  assert.equal(picked[0].created_at.toISOString(), '2025-03-01T10:00:00.000Z');
});

const para = (words) => Array.from({ length: words }, (_, i) => `word${i}`).join(' ').replace(/(.{60}) /g, '$1\n');
const chapterText = (n) => `${para(60)}\n\n${para(60)}\n\nEnd of part ${n}.`;

test('gutenbergChapters drops TOC entries and splits chapters', () => {
  const text = [
    'The Project Gutenberg eBook of Test', 'Release date: whenever', '',
    '*** START OF THE PROJECT GUTENBERG EBOOK TEST ***', '', 'Contents', '',
    'CHAPTER I. One', 'CHAPTER II. Two', 'CHAPTER III. Three', '',
    'CHAPTER I. One', '', chapterText(1), '',
    'CHAPTER II. Two', '', chapterText(2), '',
    'CHAPTER III. Three', '', chapterText(3), '',
    '*** END OF THE PROJECT GUTENBERG EBOOK TEST ***', 'Full license text here.',
  ].join('\r\n');
  const chapters = gutenbergChapters(text);
  assert.deepEqual(chapters.map((c) => [c.number, c.name]), [[1, 'One'], [2, 'Two'], [3, 'Three']]);
  for (const c of chapters) {
    assert.ok(!/[^\n]\n[^\n]/.test(c.content), 'no hard-wrapped line inside a paragraph');
    assert.ok(!c.content.includes('license') && !c.content.includes('START OF'));
  }
  assert.match(chapters[2].content, /End of part 3\.$/);
});

test('gutenbergChapters falls back to parts', () => {
  const paragraphs = Array.from({ length: 100 }, (_, i) => `Paragraph ${i} ${'x'.repeat(490)}`);
  const text = `*** START OF THE PROJECT GUTENBERG EBOOK X ***\n\n${paragraphs.join('\n\n')}\n\n*** END OF THE PROJECT GUTENBERG EBOOK X ***`;
  const parts = gutenbergChapters(text);
  assert.deepEqual(parts.map((p) => p.name), ['Phần 1', 'Phần 2', 'Phần 3']);
  assert.ok(parts.every((p) => p.content.length <= 22_000));
  assert.deepEqual(parts.flatMap((p) => p.content.split('\n\n')), paragraphs);
});

test('gutenbergChapters names untitled chapters "Chapter N"', () => {
  const text = ['*** START OF X ***', 'CHAPTER I.]', '', chapterText(1), 'CHAPTER II.', '', chapterText(2), 'Chapter 3', '', chapterText(3), '*** END OF X ***'].join('\n');
  assert.deepEqual(gutenbergChapters(text).map((c) => c.name), ['Chapter I', 'Chapter II', 'Chapter 3']);
});

test('gutenbergChapters: front matter between the contents and chapter 1 becomes "Mở đầu", not a fake chapter', () => {
  const letters = `Letter 1\n\n${para(120)}`; // > 500 chars, like Frankenstein's letters before Chapter 1
  const text = ['*** START OF X ***', 'Contents', 'Chapter 1', 'Chapter 2', 'Chapter 3', '', letters, '',
    'Chapter 1', '', chapterText(1), 'Chapter 2', '', chapterText(2), 'Chapter 3', '', chapterText(3), '*** END OF X ***'].join('\n');
  const chapters = gutenbergChapters(text);
  assert.deepEqual(chapters.map((c) => [c.number, c.name]), [[1, 'Mở đầu'], [2, 'Chapter 1'], [3, 'Chapter 2'], [4, 'Chapter 3']]);
  assert.match(chapters[0].content, /^Contents/);
  assert.match(chapters[0].content, /Letter 1/);
  assert.match(chapters[1].content, /End of part 1\.$/);
});

test('gutenbergChapters keeps a short last chapter (Oz "Home Again" is ~400 chars)', () => {
  const text = ['*** START OF X ***', 'Chapter I. One', 'Chapter II. Two', 'Chapter III. Home Again', '',
    'Chapter I. One', '', chapterText(1), 'Chapter II. Two', '', chapterText(2), 'Chapter III. Home Again', '', 'Aunt Em had just come out of the house.', '*** END OF X ***'].join('\n');
  assert.deepEqual(gutenbergChapters(text).map((c) => c.name), ['One', 'Two', 'Home Again']);
});
