import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { dbConfig, pool } from './db.js';
import { hashPassword } from './auth.js';

const pages = (n) => Array.from({ length: n }, (_, i) => `/images/page-${i + 1}.png`).join('\n');
// "hq | saver" lines: the reader's data-saver mode loads the small JPEG.
const pagesWithSaver = (n) =>
  Array.from({ length: n }, (_, i) => `/images/page-${i + 1}.png | /images/saver/page-${i + 1}.jpg`).join('\n');

const english = (topic) =>
  `${topic} begins on a misty morning. Everyone in the village wonders what is about to happen.\n\n` +
  `The red dirt road down to the river is still wet from last night's rain.\n\n` +
  `Nobody knows that today will change everything.`;

const TAGS = ['Hành động', 'Phiêu lưu', 'Hài hước', 'Tình cảm', 'Giả tưởng', 'Đời thường', 'Học đường', 'Kinh dị'];

const lorem = (topic) =>
  `${topic} bắt đầu vào một buổi sáng đầy sương. Mọi người trong làng đều tò mò về những chuyện sắp xảy ra.\n\n` +
  `Con đường đất đỏ dẫn ra bến sông vẫn còn ướt sau cơn mưa đêm qua. Tiếng gà gáy xa xa hòa cùng tiếng chuông chùa.\n\n` +
  `Không ai biết rằng hôm nay sẽ là ngày thay đổi tất cả.`;

const titles = [
  { type: 'comic', name: 'Kiếm Sĩ Bóng Đêm', author: 'Trần Minh', description: 'Hành trình của một kiếm sĩ trẻ đi tìm sự thật về gia tộc mình.', chapters: 3, tags: ['Hành động', 'Phiêu lưu'] },
  { type: 'comic', name: 'Học Viện Phép Thuật', author: 'Lê An', description: 'Những học sinh mới nhập học tại ngôi trường phép thuật bí ẩn nhất vương quốc.', chapters: 3, tags: ['Giả tưởng', 'Học đường'] },
  { type: 'comic', name: 'Mèo Con Phiêu Lưu Ký', author: 'Nguyễn Hà', description: 'Chú mèo nhỏ rời nhà để khám phá thành phố lớn.', chapters: 3, tags: ['Phiêu lưu', 'Hài hước'] },
  { type: 'book', name: 'Chuyện Làng Ven Sông', author: 'Phạm Thu', description: 'Những câu chuyện bình dị về một làng quê bên dòng sông lớn.', chapters: 3, tags: ['Đời thường'] },
  { type: 'book', name: 'Người Gác Hải Đăng', author: 'Võ Quang', description: 'Cuộc sống cô độc nhưng đầy ý nghĩa của người gác ngọn hải đăng cuối cùng.', chapters: 3, tags: ['Đời thường', 'Kinh dị'] },
  { type: 'book', name: 'Mùa Hoa Gạo', author: 'Đỗ Lan', description: 'Mối tình đầu trong sáng nở rộ cùng mùa hoa gạo đỏ.', chapters: 2, tags: ['Tình cảm', 'Đời thường'] },
];

// samples: false gives the real demo database: the two accounts and the tags, then `npm run import` adds real titles.
export async function seed({ samples = true } = {}) {
  const conn = await mysql.createConnection({ ...dbConfig, multipleStatements: true });
  try {
    const db = process.env.DB_NAME;
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${db}\``);
    await conn.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));

    await conn.query('INSERT INTO users (username, email, password_hash, role) VALUES ?', [[
      ['admin', 'admin@saxtruyen.local', hashPassword('admin123'), 'admin'],
      ['user', 'user@saxtruyen.local', hashPassword('user123'), 'user'],
    ]]);
    await conn.query('INSERT INTO tags (name) VALUES ?', [TAGS.map((name) => [name])]);
    if (!samples) return;

    for (const [i, t] of titles.entries()) {
      const [res] = await conn.query(
        'INSERT INTO titles (type, name, author, description, cover_url) VALUES (?, ?, ?, ?, ?)',
        [t.type, t.name, t.author, t.description, `/images/cover-${i + 1}.png`],
      );
      for (let n = 1; n <= t.chapters; n++) {
        const comicPages = i === 0 && n === 1 ? pagesWithSaver(3) : pages(3);
        await conn.query('INSERT INTO chapters (title_id, number, name, content) VALUES (?, ?, ?, ?)', [
          res.insertId, n, `Chương ${n}`, t.type === 'comic' ? comicPages : lorem(`Chương ${n} của "${t.name}"`),
        ]);
      }
    }

    // English chapters 1-2 for title 1 (comic) and 4 (book), inserted last so the Vietnamese chapter ids stay 1-17.
    for (const id of [1, 4]) {
      for (let n = 1; n <= 2; n++) {
        await conn.query("INSERT INTO chapters (title_id, language, number, name, content) VALUES (?, 'en', ?, ?, ?)", [
          id, n, `Chapter ${n}`, titles[id - 1].type === 'comic' ? pages(3) : english(`Chapter ${n} of "${titles[id - 1].name}"`),
        ]);
      }
    }

    await conn.query('INSERT INTO title_tags (title_id, tag_id) VALUES ?', [
      titles.flatMap((t, i) => t.tags.map((name) => [i + 1, TAGS.indexOf(name) + 1])),
    ]);

    // Demo data for "user" (id 2): title 1 in the library, its first chapter read.
    await conn.query("INSERT INTO library (user_id, title_id, status) VALUES (2, 1, 'reading')");
    await conn.query("INSERT INTO chapter_reads (user_id, chapter_id) SELECT 2, id FROM chapters WHERE title_id = 1 AND language = 'vi' AND number = 1");

    await conn.query('INSERT INTO comments (title_id, user_id, name, email, content) VALUES ?', [[
      [1, 2, 'user', 'user@saxtruyen.local', 'Truyện hay, nét vẽ đẹp!'],
      [1, 2, 'user', 'user@saxtruyen.local', 'Mong ra chương mới sớm.'],
      [4, 2, 'user', 'user@saxtruyen.local', 'Văn phong nhẹ nhàng, dễ đọc.'],
    ]]);
    await conn.query('INSERT INTO ratings (user_id, title_id, stars) VALUES ?', [[[2, 1, 4], [1, 1, 5], [2, 4, 4]]]);
    // Comments on title 1's Vietnamese chapter 1.
    await conn.query(
      `INSERT INTO comments (title_id, chapter_id, user_id, name, email, content)
       SELECT 1, id, 2, 'user', 'user@saxtruyen.local', c.content FROM chapters,
         (SELECT 'Chương đầu cuốn quá!' AS content UNION ALL SELECT 'Hóng chương 2.') c
       WHERE title_id = 1 AND language = 'vi' AND number = 1`,
    );
  } finally {
    await conn.end();
  }
}

if (import.meta.main) {
  const samples = !process.argv.includes('--no-samples');
  await seed({ samples });
  await pool.end();
  console.log(`Seeded database "${process.env.DB_NAME}"${samples ? '' : ' (no sample titles)'}. Logins: admin/admin123, user/user123`);
}
