// npm run import — adds 20 real MangaDex manga and 20 Project Gutenberg novels as ordinary titles.
// Safe to run again: titles already imported (same `source`) are skipped. `npm run seed` wipes them.
// Manga pages are not stored: chapters hold "mangadex:<uuid>" and are read live through /api/mangadex.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pool, query } from './db.js';
import { mdGet, USER_AGENT } from './mangadex.js';
import { mapTags, cleanDescription, pickChapters, gutenbergChapters } from './import-helpers.js';

const WANT = 20;
const MAX_CANDIDATES = 300;
const COVER_DIR = path.join(import.meta.dirname, '../public/images/imported');

// Project Gutenberg (public domain): id, name, author, Vietnamese one-liner, our tags.
const NOVELS = [
  [1342, 'Pride and Prejudice', 'Jane Austen', 'Cô Elizabeth Bennet sắc sảo và chàng Darcy kiêu ngạo: chuyện tình kinh điển nước Anh thế kỷ 19.', ['Tình cảm', 'Đời thường']],
  [84, 'Frankenstein', 'Mary Shelley', 'Nhà khoa học trẻ tạo ra sự sống từ xác chết và phải trả giá cho tham vọng của mình.', ['Kinh dị', 'Giả tưởng']],
  [11, "Alice's Adventures in Wonderland", 'Lewis Carroll', 'Alice đuổi theo chú thỏ trắng, rơi xuống hang và lạc vào xứ sở thần tiên kỳ quặc.', ['Giả tưởng', 'Phiêu lưu']],
  [345, 'Dracula', 'Bram Stoker', 'Bá tước ma cà rồng rời Transylvania đến London, và cuộc săn đuổi bắt đầu.', ['Kinh dị']],
  [43, 'The Strange Case of Dr Jekyll and Mr Hyde', 'Robert Louis Stevenson', 'Một bác sĩ đáng kính và kẻ tàn ác bí ẩn: hai con người trong cùng một thân xác.', ['Kinh dị']],
  [1260, 'Jane Eyre', 'Charlotte Brontë', 'Cô gia sư mồ côi Jane Eyre và bí mật khép kín trong lâu đài Thornfield.', ['Tình cảm']],
  [120, 'Treasure Island', 'Robert Louis Stevenson', 'Cậu bé Jim Hawkins, tấm bản đồ kho báu và gã hải tặc chân gỗ Long John Silver.', ['Phiêu lưu', 'Hành động']],
  [35, 'The Time Machine', 'H. G. Wells', 'Nhà phát minh du hành tới năm 802.701 và chứng kiến tương lai của loài người.', ['Giả tưởng', 'Phiêu lưu']],
  [36, 'The War of the Worlds', 'H. G. Wells', 'Người sao Hỏa đổ bộ xuống nước Anh cùng những cỗ máy ba chân khổng lồ.', ['Giả tưởng', 'Hành động']],
  [16, 'Peter Pan', 'J. M. Barrie', 'Cậu bé không bao giờ lớn đưa Wendy và các em bay tới vùng đất Neverland.', ['Giả tưởng', 'Phiêu lưu']],
  [174, 'The Picture of Dorian Gray', 'Oscar Wilde', 'Chàng trai mãi trẻ trung, còn bức chân dung thì già nua theo từng tội lỗi của anh.', ['Kinh dị', 'Giả tưởng']],
  [103, 'Around the World in Eighty Days', 'Jules Verne', 'Quý ông Phileas Fogg đặt cược sẽ đi vòng quanh thế giới chỉ trong 80 ngày.', ['Phiêu lưu']],
  [74, 'The Adventures of Tom Sawyer', 'Mark Twain', 'Những trò nghịch ngợm và cuộc phiêu lưu của cậu bé Tom bên dòng sông Mississippi.', ['Phiêu lưu', 'Hài hước']],
  [55, 'The Wonderful Wizard of Oz', 'L. Frank Baum', 'Cô bé Dorothy bị lốc cuốn tới xứ Oz và lên đường tìm gặp phù thủy vĩ đại.', ['Giả tưởng', 'Phiêu lưu']],
  [2852, 'The Hound of the Baskervilles', 'Arthur Conan Doyle', 'Sherlock Holmes điều tra lời nguyền con chó săn ma trên vùng đồng hoang Devon.', ['Kinh dị', 'Phiêu lưu']],
  [76, 'Adventures of Huckleberry Finn', 'Mark Twain', 'Huck trốn nhà, cùng Jim bỏ trốn khỏi kiếp nô lệ xuôi dòng Mississippi trên một chiếc bè.', ['Phiêu lưu', 'Hài hước']],
  [2701, 'Moby Dick', 'Herman Melville', 'Thuyền trưởng Ahab cuồng nộ truy đuổi con cá voi trắng khổng lồ đã cướp đi một chân của ông.', ['Phiêu lưu', 'Hành động']],
  [768, 'Wuthering Heights', 'Emily Brontë', 'Tình yêu dữ dội và hận thù giữa Heathcliff và Catherine trên vùng đồi lộng gió.', ['Tình cảm', 'Kinh dị']],
  [1400, 'Great Expectations', 'Charles Dickens', 'Cậu bé mồ côi Pip bỗng được một ân nhân bí ẩn giúp trở thành quý ông ở London.', ['Đời thường', 'Tình cảm']],
  [45, 'Anne of Green Gables', 'L. M. Montgomery', 'Cô bé mồ côi tóc đỏ lắm lời Anne đến sống ở trang trại Green Gables và làm đảo lộn cả làng.', ['Đời thường', 'Hài hước']],
];

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res;
}

// Covers are kept on our server so the home page doesn't depend on MangaDex during the demo.
async function saveCover(url, file) {
  try {
    await writeFile(path.join(COVER_DIR, file), Buffer.from(await (await get(url)).arrayBuffer()));
    return `/images/imported/${file}`;
  } catch (e) {
    console.log(`  (no cover: ${e.message})`);
    return '';
  }
}

// One transaction per title: a failure never leaves a half-imported title behind.
async function insertTitle(title, tagIds, chapters) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [res] = await conn.query(
      'INSERT INTO titles (type, name, author, description, cover_url, source) VALUES (?, ?, ?, ?, ?, ?)',
      [title.type, title.name, title.author, title.description, title.cover_url, title.source],
    );
    if (tagIds.length) await conn.query('INSERT INTO title_tags (title_id, tag_id) VALUES ?', [tagIds.map((t) => [res.insertId, t])]);
    await conn.query('INSERT INTO chapters (title_id, language, number, name, content, created_at) VALUES ?', [
      chapters.map((c) => [res.insertId, c.language, c.number, c.name, c.content, c.created_at]),
    ]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function importManga(have, tagId) {
  // Manga already imported count toward the 20, so running the import again adds nothing.
  let total = [...have].filter((s) => s.startsWith('mangadex:')).length;
  let added = 0;
  for (let offset = 0; total < WANT && offset < MAX_CANDIDATES; offset += 30) {
    const list = await mdGet(`/manga?limit=30&offset=${offset}&order[followedCount]=desc&contentRating[]=safe&hasAvailableChapters=true&includes[]=cover_art&includes[]=author`);
    for (const m of list.data) {
      if (total >= WANT) break;
      const source = `mangadex:${m.id}`;
      const a = m.attributes;
      const name = (a.title.en ?? Object.values(a.title)[0] ?? m.id).slice(0, 200);
      if (have.has(source)) continue;
      try {
        const feed = await mdGet(`/manga/${m.id}/feed?limit=500&translatedLanguage[]=vi&translatedLanguage[]=en&order[chapter]=asc&includes[]=scanlation_group&contentRating[]=safe&contentRating[]=suggestive&includeFuturePublishAt=0`);
        const chapters = pickChapters(feed.data).map((c) => ({ ...c, content: `mangadex:${c.uuid}` }));
        if (!chapters.length) { console.log(`- skip ${name}: no readable vi/en chapters`); continue; }
        const cover = m.relationships.find((r) => r.type === 'cover_art')?.attributes?.fileName;
        await insertTitle({
          type: 'comic',
          name,
          author: (m.relationships.find((r) => r.type === 'author')?.attributes?.name ?? '').slice(0, 255),
          description: cleanDescription(a.description?.vi || a.description?.en),
          cover_url: cover ? await saveCover(`https://uploads.mangadex.org/covers/${m.id}/${cover}.512.jpg`, `md-${m.id}.jpg`) : '',
          source,
        }, mapTags(a.tags).map((t) => tagId[t]).filter(Boolean), chapters);
        added++;
        total++;
        console.log(`+ manga ${name} (${chapters.length} chapters)`);
      } catch (e) {
        console.log(`- skip ${name}: ${e.message}`);
      }
    }
  }
  return added;
}

async function importNovels(have, tagId) {
  let added = 0;
  for (const [id, name, author, description, tags] of NOVELS) {
    const source = `gutenberg:${id}`;
    if (have.has(source)) continue;
    try {
      const text = await (await get(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`)).text();
      const chapters = gutenbergChapters(text).map((c) => ({ ...c, language: 'en', created_at: new Date() }));
      await insertTitle({
        type: 'book', name, author, description, source,
        cover_url: await saveCover(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`, `gb-${id}.jpg`),
      }, tags.map((t) => tagId[t]).filter(Boolean), chapters);
      added++;
      console.log(`+ novel ${name} (${chapters.length} chapters)`);
    } catch (e) {
      console.log(`- skip ${name}: ${e.message}`);
    }
  }
  return added;
}

export async function runImport() {
  await mkdir(COVER_DIR, { recursive: true });
  const have = new Set((await query('SELECT source FROM titles WHERE source IS NOT NULL')).map((r) => r.source));
  const tagId = Object.fromEntries((await query('SELECT id, name FROM tags')).map((t) => [t.name, t.id]));
  const manga = await importManga(have, tagId);
  const novels = await importNovels(have, tagId);
  console.log(`Imported ${manga} manga, ${novels} novels`);
}

if (import.meta.main) {
  try {
    await runImport();
  } finally {
    await pool.end();
  }
}
