const path = require('path');
const Database = require('better-sqlite3');
const blogSeed = require('./blog-seed-data');
const achievementSeed = require('./achievement-seed-data');

const DB_PATH = path.join(__dirname, '..', 'data', 'resume.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initTables();
  }
  return db;
}

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      photo_path TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS social_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      url TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      percentage INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS abilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL,
      company TEXT NOT NULL,
      period_start TEXT NOT NULL DEFAULT '',
      period_end TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS experience_job_desk (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      experience_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (experience_id) REFERENCES experiences(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS experience_achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      experience_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (experience_id) REFERENCES experiences(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS education (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      degree TEXT NOT NULL,
      institution TEXT NOT NULL,
      gpa TEXT NOT NULL DEFAULT '',
      period TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      system_info TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      tech_stack TEXT NOT NULL DEFAULT '',
      images TEXT NOT NULL DEFAULT '',
      problem TEXT NOT NULL DEFAULT '',
      solution TEXT NOT NULL DEFAULT '',
      link TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS awards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      issuer TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      year_start TEXT NOT NULL DEFAULT '',
      year_end TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS personal_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      value TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'text',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL DEFAULT '',
      read_time TEXT NOT NULL DEFAULT '',
      image_path TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      parent_id INTEGER DEFAULT NULL REFERENCES blog_posts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL DEFAULT '',
      read_time TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Seed: section "Data Saya" (hanya sekali, jika tabel masih kosong)
  const pdCount = db.prepare('SELECT COUNT(*) AS n FROM personal_data').get().n;
  if (pdCount === 0) {
    const seedPd = db.prepare('INSERT INTO personal_data (label, value, icon, type, sort_order) VALUES (?, ?, ?, ?, ?)');
    seedPd.run('Tanggal Lahir', '1994-09-21', 'fas fa-cake-candles', 'date', 1);
    seedPd.run('Umur', '', 'fas fa-hourglass-half', 'age', 2);
    seedPd.run('Tempat Lahir', 'Indramayu, Jawa Barat', 'fas fa-map-marker-alt', 'text', 3);
    seedPd.run('Domisili', 'Bekasi', 'fas fa-house', 'text', 4);
  }

  // Migrasi: tambahkan kolom whatsapp & telegram jika belum ada
  const cols = db.prepare("PRAGMA table_info(contact)").all().map(c => c.name);
  if (!cols.includes('whatsapp')) {
    db.exec("ALTER TABLE contact ADD COLUMN whatsapp TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('telegram')) {
    db.exec("ALTER TABLE contact ADD COLUMN telegram TEXT NOT NULL DEFAULT ''");
  }

  // Migrasi: tambahkan kolom tahun mulai/selesai jika belum ada
  let awardsPeriodBaru = false;
  const awardsCols = db.prepare('PRAGMA table_info(awards)').all().map(c => c.name);
  ['year_start', 'year_end'].forEach(column => {
    if (!awardsCols.includes(column)) {
      db.exec(`ALTER TABLE awards ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
      if (column === 'year_start') awardsPeriodBaru = true;
    }
  });

  // Isi awal: tahun mulai mengikuti field year lama (hanya saat kolom baru dibuat)
  if (awardsPeriodBaru) {
    db.exec("UPDATE awards SET year_start = year WHERE year_start = '' AND year <> ''");
  }

  // Migrasi: tambahkan kolom attachment_path untuk lampiran award
  const attachmentCols = db.prepare('PRAGMA table_info(awards)').all().map(c => c.name);
  if (!attachmentCols.includes('attachment_path')) {
    db.exec("ALTER TABLE awards ADD COLUMN attachment_path TEXT NOT NULL DEFAULT ''");
  }

  // Migrasi: field detail proyek (info sistem, carousel gambar, problem & solusi)
  const projectCols = db.prepare('PRAGMA table_info(projects)').all().map(c => c.name);
  ['system_info', 'images', 'problem', 'solution'].forEach(column => {
    if (!projectCols.includes(column)) {
      db.exec(`ALTER TABLE projects ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
    }
  });

  // Isi awal: artikel blog yang sebelumnya tersimpan di js/script.js
  const blogCount = db.prepare('SELECT COUNT(*) AS n FROM blog_posts').get().n;
  if (blogCount === 0 && blogSeed.length) {
    const insPost = db.prepare('INSERT INTO blog_posts (title, category, excerpt, date, read_time, image_path, content, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    blogSeed.forEach((p, i) => {
      insPost.run(p.title, p.category, p.excerpt, p.date, p.read_time, p.image_path, p.content, i + 1);
    });
  }

  // Migrasi: relasi sub-tulisan (parent) pada blog
  const blogCols = db.prepare('PRAGMA table_info(blog_posts)').all().map(c => c.name);
  if (!blogCols.includes('parent_id')) {
    db.exec('ALTER TABLE blog_posts ADD COLUMN parent_id INTEGER REFERENCES blog_posts(id) ON DELETE SET NULL');
  }

  // Migrasi: tambahkan kolom image_path untuk thumbnail achieve
  const achieveCols = db.prepare('PRAGMA table_info(achievements)').all().map(c => c.name);
  if (!achieveCols.includes('image_path')) {
    db.exec("ALTER TABLE achievements ADD COLUMN image_path TEXT NOT NULL DEFAULT ''");
  }

  // Isi awal: artikel Achieve & Contribute yang sebelumnya ada di js/script.js
  const achieveCount = db.prepare('SELECT COUNT(*) AS n FROM achievements').get().n;
  if (achieveCount === 0 && achievementSeed.length) {
    const insAchieve = db.prepare('INSERT INTO achievements (title, category, icon, excerpt, date, read_time, content, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    achievementSeed.forEach((a, i) => {
      insAchieve.run(a.title, a.category, a.icon, a.excerpt, a.date, a.read_time, a.content, i + 1);
    });
  }

  // Migrasi: hapus tabel certifications yang sudah tidak dipakai
  db.exec('DROP TABLE IF EXISTS certifications');

  // Migrasi: hapus experience_bullets lama jika ada
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);
  if (tables.includes('experience_bullets')) {
    db.exec("DROP TABLE IF EXISTS experience_bullets");
  }
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = { getDb, closeDb, initTables };
