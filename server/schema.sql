-- SaxTruyen schema. Re-runnable: drops everything first (child tables first).
DROP TABLE IF EXISTS chapter_reads;
DROP TABLE IF EXISTS library;
DROP TABLE IF EXISTS title_tags;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS ratings;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS chapters;
DROP TABLE IF EXISTS titles;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS contacts;
DROP TABLE IF EXISTS site_stats;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','user') NOT NULL DEFAULT 'user',
  avatar_url VARCHAR(255) NOT NULL DEFAULT '', -- '' = show the first letter
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  token CHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE titles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type ENUM('comic','book') NOT NULL,
  name VARCHAR(200) NOT NULL,
  author VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT,
  cover_url VARCHAR(255) NOT NULL DEFAULT '',
  views INT NOT NULL DEFAULT 0,
  source VARCHAR(64) NULL UNIQUE, -- 'mangadex:<uuid>' / 'gutenberg:<id>' for imported titles (npm run import)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- content: comic = one image URL per line; book = chapter text.
CREATE TABLE chapters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title_id INT NOT NULL,
  number INT NOT NULL,
  name VARCHAR(200) NOT NULL,
  language ENUM('vi','en') NOT NULL DEFAULT 'vi', -- ENUM order: ORDER BY language puts vi first
  content MEDIUMTEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY (title_id, language, number), -- keeps prev/next within a language unambiguous
  INDEX (title_id, created_at), -- newest chapter per title (updated_at, latest_chapter)
  INDEX (content(45)), -- imported chapter lookup by 'mangadex:<uuid>'
  FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tags (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE title_tags (
  title_id INT NOT NULL,
  tag_id INT NOT NULL,
  PRIMARY KEY (title_id, tag_id),
  FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- A user's personal library: one status per title.
CREATE TABLE library (
  user_id INT NOT NULL,
  title_id INT NOT NULL,
  status ENUM('reading','plan','completed','dropped') NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, title_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Chapters a logged-in user has opened (dimmed in the chapter list).
CREATE TABLE chapter_reads (
  user_id INT NOT NULL,
  chapter_id INT NOT NULL,
  read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, chapter_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title_id INT NOT NULL,
  chapter_id INT NULL, -- NULL = a comment on the whole series
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE,
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One rating per user per series; the series score is the average of these.
CREATE TABLE ratings (
  user_id INT NOT NULL,
  title_id INT NOT NULL,
  stars DECIMAL(2,1) NOT NULL CHECK (stars BETWEEN 0.5 AND 5 AND stars * 2 = FLOOR(stars * 2)), -- 0.5 steps
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, title_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE contacts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_stats (
  id TINYINT PRIMARY KEY,
  views BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

INSERT INTO site_stats (id, views) VALUES (1, 0);
