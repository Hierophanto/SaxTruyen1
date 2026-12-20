import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { dbConfig, pool } from './db.js';
import { hashPassword } from './auth.js';

const pages = (n) => Array.from({ length: n }, (_, i) => `/images/page-${i + 1}.svg`).join('\n');

const lorem = (topic) =>
  `${topic} bắt đầu vào một buổi sáng đầy sương. Mọi người trong làng đều tò mò về những chuyện sắp xảy ra.\n\n` +
  `Con đường đất đỏ dẫn ra bến sông vẫn còn ướt sau cơn mưa đêm qua. Tiếng gà gáy xa xa hòa cùng tiếng chuông chùa.\n\n` +
  `Không ai biết rằng hôm nay sẽ là ngày thay đổi tất cả.`;

const titles = [
  { type: 'comic', name: 'Kiếm Sĩ Bóng Đêm', author: 'Trần Minh', description: 'Hành trình của một kiếm sĩ trẻ đi tìm sự thật về gia tộc mình.', chapters: 3 },
  { type: 'comic', name: 'Học Viện Phép Thuật', author: 'Lê An', description: 'Những học sinh mới nhập học tại ngôi trường phép thuật bí ẩn nhất vương quốc.', chapters: 3 },
  { type: 'comic', name: 'Mèo Con Phiêu Lưu Ký', author: 'Nguyễn Hà', description: 'Chú mèo nhỏ rời nhà để khám phá thành phố lớn.', chapters: 3 },
  { type: 'book', name: 'Chuyện Làng Ven Sông', author: 'Phạm Thu', description: 'Những câu chuyện bình dị về một làng quê bên dòng sông lớn.', chapters: 3 },
  { type: 'book', name: 'Người Gác Hải Đăng', author: 'Võ Quang', description: 'Cuộc sống cô độc nhưng đầy ý nghĩa của người gác ngọn hải đăng cuối cùng.', chapters: 3 },
  { type: 'book', name: 'Mùa Hoa Gạo', author: 'Đỗ Lan', description: 'Mối tình đầu trong sáng nở rộ cùng mùa hoa gạo đỏ.', chapters: 2 },
];

export async function seed() {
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

    for (const [i, t] of titles.entries()) {
      const [res] = await conn.query(
        'INSERT INTO titles (type, name, author, description, cover_url) VALUES (?, ?, ?, ?, ?)',
        [t.type, t.name, t.author, t.description, `/images/cover-${i + 1}.svg`],
      );
      for (let n = 1; n <= t.chapters; n++) {
        await conn.query('INSERT INTO chapters (title_id, number, name, content) VALUES (?, ?, ?, ?)', [
          res.insertId, n, `Chương ${n}`, t.type === 'comic' ? pages(3) : lorem(`Chương ${n} của "${t.name}"`),
        ]);
      }
    }

    await conn.query('INSERT INTO comments (title_id, user_id, name, email, content, rating) VALUES ?', [[
      [1, 2, 'user', 'user@saxtruyen.local', 'Truyện hay, nét vẽ đẹp!', 5],
      [1, 2, 'user', 'user@saxtruyen.local', 'Mong ra chương mới sớm.', 4],
      [4, 2, 'user', 'user@saxtruyen.local', 'Văn phong nhẹ nhàng, dễ đọc.', 4],
    ]]);
  } finally {
    await conn.end();
  }
}

if (import.meta.main) {
  await seed();
  await pool.end();
  console.log(`Seeded database "${process.env.DB_NAME}". Logins: admin/admin123, user/user123`);
}
