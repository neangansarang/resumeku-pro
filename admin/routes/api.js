const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { getDb } = require('../db');
const { syncJson } = require('../sync-json');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

function touchProfile() {
  getDb().prepare("UPDATE profile SET updated_at = datetime('now') WHERE id = 1").run();
}

// ─── Profile ───
router.get('/profile', (req, res) => {
  const p = getDb().prepare('SELECT * FROM profile LIMIT 1').get() || {};
  res.json(p);
});

router.put('/profile', (req, res) => {
  const { name, title, bio, photo_path } = req.body;
  const db = getDb();
  const existing = db.prepare('SELECT id FROM profile LIMIT 1').get();
  if (existing) {
    db.prepare('UPDATE profile SET name = ?, title = ?, bio = ?, photo_path = ?, updated_at = datetime(\'now\') WHERE id = 1')
      .run(name, title, bio, photo_path || '');
  } else {
    db.prepare('INSERT INTO profile (name, title, bio, photo_path) VALUES (?, ?, ?, ?)')
      .run(name, title, bio, photo_path || '');
  }
  syncJson();
  res.json({ success: true });
});

// ─── Contact ───
router.get('/contact', (req, res) => {
  const c = getDb().prepare('SELECT * FROM contact LIMIT 1').get() || {};
  res.json(c);
});

router.put('/contact', (req, res) => {
  const { phone, email, location, whatsapp, telegram } = req.body;
  const db = getDb();
  const existing = db.prepare('SELECT id FROM contact LIMIT 1').get();
  if (existing) {
    db.prepare('UPDATE contact SET phone = ?, email = ?, location = ?, whatsapp = ?, telegram = ? WHERE id = 1')
      .run(phone, email, location, whatsapp || '', telegram || '');
  } else {
    db.prepare('INSERT INTO contact (phone, email, location, whatsapp, telegram) VALUES (?, ?, ?, ?, ?)')
      .run(phone, email, location, whatsapp || '', telegram || '');
  }
  syncJson();
  res.json({ success: true });
});

// ─── Social Media ───
router.get('/social-media', (req, res) => {
  const items = getDb().prepare('SELECT * FROM social_media ORDER BY sort_order').all();
  res.json(items);
});

router.post('/social-media', (req, res) => {
  const { platform, url, icon } = req.body;
  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM social_media').get().next;
  db.prepare('INSERT INTO social_media (platform, url, icon, sort_order) VALUES (?, ?, ?, ?)')
    .run(platform, url, icon || '', maxOrder);
  syncJson();
  res.json({ success: true });
});

router.put('/social-media/:id', (req, res) => {
  const { platform, url, icon } = req.body;
  getDb().prepare('UPDATE social_media SET platform = ?, url = ?, icon = ? WHERE id = ?')
    .run(platform, url, icon || '', req.params.id);
  syncJson();
  res.json({ success: true });
});

router.delete('/social-media/:id', (req, res) => {
  getDb().prepare('DELETE FROM social_media WHERE id = ?').run(req.params.id);
  syncJson();
  res.json({ success: true });
});

// ─── Skills ───
router.get('/skills', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM skills ORDER BY sort_order').all());
});

router.post('/skills', (req, res) => {
  const { name, percentage } = req.body;
  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM skills').get().next;
  db.prepare('INSERT INTO skills (name, percentage, sort_order) VALUES (?, ?, ?)')
    .run(name, percentage, maxOrder);
  syncJson();
  res.json({ success: true });
});

router.put('/skills/:id', (req, res) => {
  const { name, percentage } = req.body;
  getDb().prepare('UPDATE skills SET name = ?, percentage = ? WHERE id = ?')
    .run(name, percentage, req.params.id);
  syncJson();
  res.json({ success: true });
});

router.delete('/skills/:id', (req, res) => {
  getDb().prepare('DELETE FROM skills WHERE id = ?').run(req.params.id);
  syncJson();
  res.json({ success: true });
});

// ─── Abilities ───
router.get('/abilities', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM abilities ORDER BY id').all());
});

router.post('/abilities', (req, res) => {
  const { name } = req.body;
  getDb().prepare('INSERT INTO abilities (name) VALUES (?)').run(name);
  syncJson();
  res.json({ success: true });
});

router.put('/abilities/:id', (req, res) => {
  getDb().prepare('UPDATE abilities SET name = ? WHERE id = ?').run(req.body.name, req.params.id);
  syncJson();
  res.json({ success: true });
});

router.delete('/abilities/:id', (req, res) => {
  getDb().prepare('DELETE FROM abilities WHERE id = ?').run(req.params.id);
  syncJson();
  res.json({ success: true });
});

// ─── Experiences ───
router.get('/experiences', (req, res) => {
  const db = getDb();
  const items = db.prepare('SELECT * FROM experiences ORDER BY sort_order ASC').all();
  const getJobDesk = db.prepare('SELECT * FROM experience_job_desk WHERE experience_id = ? ORDER BY sort_order');
  const getAchievements = db.prepare('SELECT * FROM experience_achievements WHERE experience_id = ? ORDER BY sort_order');
  const result = items.map(item => ({
    ...item,
    job_desk: getJobDesk.all(item.id),
    achievements: getAchievements.all(item.id)
  }));
  res.json(result);
});

router.post('/experiences', (req, res) => {
  const { role, company, period_start, period_end, description, job_desk, achievements } = req.body;
  const db = getDb();
  const minOrder = db.prepare('SELECT COALESCE(MIN(sort_order), 0) - 1 AS next FROM experiences').get().next;
  const result = db.prepare('INSERT INTO experiences (role, company, period_start, period_end, description, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .run(role, company, period_start || '', period_end || '', description || '', minOrder);
  const expId = result.lastInsertRowid;

  if (job_desk && job_desk.length) {
    const insertJobDesk = db.prepare('INSERT INTO experience_job_desk (experience_id, text, sort_order) VALUES (?, ?, ?)');
    job_desk.forEach((text, i) => insertJobDesk.run(expId, text, i));
  }
  if (achievements && achievements.length) {
    const insertAchievement = db.prepare('INSERT INTO experience_achievements (experience_id, text, sort_order) VALUES (?, ?, ?)');
    achievements.forEach((text, i) => insertAchievement.run(expId, text, i));
  }
  syncJson();
  res.json({ success: true, id: expId });
});

router.put('/experiences/reorder', (req, res) => {
  const { ids } = req.body;
  const db = getDb();
  const stmt = db.prepare('UPDATE experiences SET sort_order = ? WHERE id = ?');
  const tx = db.transaction(() => {
    ids.forEach((id, i) => stmt.run(i + 1, id));
  });
  tx();
  syncJson();
  res.json({ success: true });
});

router.put('/experiences/:id', (req, res) => {
  const { role, company, period_start, period_end, description, job_desk, achievements } = req.body;
  const db = getDb();
  db.prepare('UPDATE experiences SET role = ?, company = ?, period_start = ?, period_end = ?, description = ? WHERE id = ?')
    .run(role, company, period_start || '', period_end || '', description || '', req.params.id);

  db.prepare('DELETE FROM experience_job_desk WHERE experience_id = ?').run(req.params.id);
  if (job_desk && job_desk.length) {
    const insertJobDesk = db.prepare('INSERT INTO experience_job_desk (experience_id, text, sort_order) VALUES (?, ?, ?)');
    job_desk.forEach((text, i) => insertJobDesk.run(req.params.id, text, i));
  }

  db.prepare('DELETE FROM experience_achievements WHERE experience_id = ?').run(req.params.id);
  if (achievements && achievements.length) {
    const insertAchievement = db.prepare('INSERT INTO experience_achievements (experience_id, text, sort_order) VALUES (?, ?, ?)');
    achievements.forEach((text, i) => insertAchievement.run(req.params.id, text, i));
  }
  syncJson();
  res.json({ success: true });
});

router.delete('/experiences/:id', (req, res) => {
  getDb().prepare('DELETE FROM experiences WHERE id = ?').run(req.params.id);
  syncJson();
  res.json({ success: true });
});

// ─── Education ───
router.get('/education', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM education ORDER BY sort_order').all());
});

router.post('/education', (req, res) => {
  const { degree, institution, gpa, period, description } = req.body;
  console.log('[POST /education] creating new:', { degree, institution });
  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM education').get().next;
  const result = db.prepare('INSERT INTO education (degree, institution, gpa, period, description, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .run(degree, institution, gpa || '', period || '', description || '', maxOrder);
  console.log('[POST /education] inserted id:', result.lastInsertRowid);
  syncJson();
  res.json({ success: true });
});

router.put('/education/:id', (req, res) => {
  const { degree, institution, gpa, period, description } = req.body;
  console.log('[PUT /education/:id] updating id:', req.params.id, { degree, institution });
  getDb().prepare('UPDATE education SET degree = ?, institution = ?, gpa = ?, period = ?, description = ? WHERE id = ?')
    .run(degree, institution, gpa || '', period || '', description || '', req.params.id);
  syncJson();
  res.json({ success: true });
});

router.delete('/education/:id', (req, res) => {
  getDb().prepare('DELETE FROM education WHERE id = ?').run(req.params.id);
  syncJson();
  res.json({ success: true });
});

// ─── Projects ───
const projectImageDir = path.join(__dirname, '..', '..', 'src', 'images', 'project-uploads');
if (!fs.existsSync(projectImageDir)) fs.mkdirSync(projectImageDir, { recursive: true });

const ALLOWED_PROJECT_IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/bmp': '.bmp'
};
const ALLOWED_PROJECT_IMAGE_EXT = ['.jpg', '.jpeg', '.jfif', '.png', '.gif', '.webp', '.avif', '.bmp'];

const projectImageUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, projectImageDir),
    filename: (req, file, cb) => {
      const ext = ALLOWED_PROJECT_IMAGE_TYPES[file.mimetype] || path.extname(file.originalname).toLowerCase();
      cb(null, `project-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_PROJECT_IMAGE_TYPES[file.mimetype] && ALLOWED_PROJECT_IMAGE_EXT.includes(ext)) cb(null, true);
    else cb(new Error('Format gambar tidak didukung. Gunakan JPG, PNG, GIF, WebP, AVIF, atau BMP.'));
  }
});

function splitProjectImages(value) {
  return String(value || '').split(',').map(p => p.trim()).filter(Boolean);
}

function removeProjectImageFiles(value) {
  const root = path.resolve(projectImageDir);
  splitProjectImages(value).forEach(relativePath => {
    const target = path.resolve(__dirname, '..', '..', relativePath);
    if (target.startsWith(root + path.sep) && fs.existsSync(target)) {
      try {
        fs.unlinkSync(target);
      } catch (e) {
        console.warn('[projects] gagal menghapus gambar lama:', e.message);
      }
    }
  });
}

function projectImageValue(images) {
  return Array.isArray(images) ? images.join(',') : (images || '');
}

// Gambar carousel proyek: maks. 5 file, maks. 10 MB per file
router.post('/projects/upload-images', (req, res) => {
  projectImageUpload.array('images', 5)(req, res, err => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran gambar maksimal 10 MB.'
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Maksimal 5 gambar per proyek.'
          : (err.message || 'Gagal mengunggah gambar.');
      return res.status(400).json({ success: false, error: message });
    }
    const imagePaths = (req.files || []).map(f => 'src/images/project-uploads/' + f.filename);
    res.json({ success: true, image_paths: imagePaths });
  });
});

router.get('/projects', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM projects ORDER BY sort_order').all());
});

router.post('/projects', (req, res) => {
  const { name, system_info, description, tech_stack, images, problem, solution, link } = req.body;
  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM projects').get().next;
  db.prepare('INSERT INTO projects (name, system_info, description, tech_stack, images, problem, solution, link, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(name, system_info || '', description || '', tech_stack || '', projectImageValue(images), problem || '', solution || '', link || '', maxOrder);
  syncJson();
  res.json({ success: true });
});

router.put('/projects/:id', (req, res) => {
  const { name, system_info, description, tech_stack, images, problem, solution, link } = req.body;
  const db = getDb();
  const current = db.prepare('SELECT images FROM projects WHERE id = ?').get(req.params.id);
  if (!current) {
    return res.status(404).json({ success: false, error: 'Project tidak ditemukan.' });
  }
  const imageValue = projectImageValue(images);
  db.prepare('UPDATE projects SET name = ?, system_info = ?, description = ?, tech_stack = ?, images = ?, problem = ?, solution = ?, link = ? WHERE id = ?')
    .run(name, system_info || '', description || '', tech_stack || '', imageValue, problem || '', solution || '', link || '', req.params.id);
  const kept = splitProjectImages(imageValue);
  const removed = splitProjectImages(current.images).filter(p => !kept.includes(p));
  removeProjectImageFiles(removed.join(','));
  syncJson();
  res.json({ success: true });
});

router.delete('/projects/:id', (req, res) => {
  const db = getDb();
  const current = db.prepare('SELECT images FROM projects WHERE id = ?').get(req.params.id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  if (current) removeProjectImageFiles(current.images);
  syncJson();
  res.json({ success: true });
});

// ─── Awards ───
router.get('/awards', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM awards ORDER BY sort_order').all());
});

router.post('/awards', (req, res) => {
  const { name, issuer, year, year_start, year_end, attachment_path } = req.body;
  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM awards').get().next;
  db.prepare('INSERT INTO awards (name, issuer, year, year_start, year_end, attachment_path, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(name, issuer || '', year || '', year_start || '', year_end || '', attachment_path || '', maxOrder);
  syncJson();
  res.json({ success: true });
});

router.put('/awards/:id', (req, res) => {
  const { name, issuer, year, year_start, year_end, attachment_path } = req.body;
  const db = getDb();
  const current = db.prepare('SELECT attachment_path FROM awards WHERE id = ?').get(req.params.id);
  const nextPath = attachment_path || '';
  db.prepare('UPDATE awards SET name = ?, issuer = ?, year = ?, year_start = ?, year_end = ?, attachment_path = ? WHERE id = ?')
    .run(name, issuer || '', year || '', year_start || '', year_end || '', nextPath, req.params.id);
  if (current && current.attachment_path && current.attachment_path !== nextPath) {
    removeAttachmentFile(current.attachment_path);
  }
  syncJson();
  res.json({ success: true });
});

router.delete('/awards/:id', (req, res) => {
  const db = getDb();
  const current = db.prepare('SELECT attachment_path FROM awards WHERE id = ?').get(req.params.id);
  db.prepare('DELETE FROM awards WHERE id = ?').run(req.params.id);
  if (current) removeAttachmentFile(current.attachment_path);
  syncJson();
  res.json({ success: true });
});

// Lampiran award: PDF / gambar, maks. 10 MB, disimpan di src/attachments
const attachmentDir = path.join(__dirname, '..', '..', 'src', 'attachments');
if (!fs.existsSync(attachmentDir)) fs.mkdirSync(attachmentDir, { recursive: true });

const ALLOWED_ATTACHMENT_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/bmp': '.bmp'
};
const ALLOWED_ATTACHMENT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.jfif', '.png', '.gif', '.webp', '.avif', '.bmp'];

const attachmentUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, attachmentDir),
    filename: (req, file, cb) => {
      const ext = ALLOWED_ATTACHMENT_TYPES[file.mimetype] || path.extname(file.originalname).toLowerCase();
      const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      cb(null, `award-${unique}${ext}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_ATTACHMENT_TYPES[file.mimetype] && ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext)) cb(null, true);
    else cb(new Error('Format tidak didukung. Gunakan PDF atau gambar (JPG, PNG, GIF, WebP, AVIF, BMP).'));
  }
});

function removeAttachmentFile(relativePath) {
  if (!relativePath) return;
  const root = path.resolve(attachmentDir);
  const target = path.resolve(__dirname, '..', '..', relativePath);
  if (target.startsWith(root + path.sep) && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch (e) {
      console.warn('[awards] gagal menghapus lampiran lama:', e.message);
    }
  }
}

router.post('/awards/upload-attachment', (req, res) => {
  attachmentUpload.single('attachment')(req, res, err => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file maksimal 10 MB.'
        : (err.message || 'Gagal mengunggah file.');
      return res.status(400).json({ success: false, error: message });
    }
    if (!req.file) return res.status(400).json({ success: false, error: 'File belum dipilih.' });
    res.json({ success: true, attachment_path: 'src/attachments/' + req.file.filename });
  });
});

// ─── Blog Posts ───

// Validasi relasi induk: tolak diri sendiri, induk yang tidak ada, dan siklus.
function resolveParentId(db, rawParentId, selfId) {
  if (rawParentId === undefined) return undefined;
  if (rawParentId === null || rawParentId === '') return null;

  const parentId = Number(rawParentId);
  if (!Number.isInteger(parentId) || parentId <= 0) {
    const err = new Error('Tulisan induk tidak valid.');
    err.status = 400;
    throw err;
  }
  if (selfId && parentId === Number(selfId)) {
    const err = new Error('Tulisan tidak bisa menjadi induk dirinya sendiri.');
    err.status = 400;
    throw err;
  }

  const getPost = db.prepare('SELECT id, parent_id FROM blog_posts WHERE id = ?');
  let cursor = getPost.get(parentId);
  if (!cursor) {
    const err = new Error('Tulisan induk tidak ditemukan.');
    err.status = 400;
    throw err;
  }

  const seen = new Set();
  while (cursor) {
    if (selfId && Number(cursor.id) === Number(selfId)) {
      const err = new Error('Relasi induk membentuk siklus.');
      err.status = 400;
      throw err;
    }
    if (seen.has(cursor.id)) break;
    seen.add(cursor.id);
    cursor = cursor.parent_id ? getPost.get(cursor.parent_id) : null;
  }
  return parentId;
}

router.get('/posts', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM blog_posts ORDER BY sort_order').all());
});

router.post('/posts', (req, res) => {
  const { title, category, excerpt, date, read_time, image_path, content } = req.body;
  const db = getDb();
  try {
    const parentId = resolveParentId(db, req.body.parent_id, null) ?? null;
    const minOrder = db.prepare('SELECT COALESCE(MIN(sort_order), 0) - 1 AS next FROM blog_posts').get().next;
    db.prepare('INSERT INTO blog_posts (title, category, excerpt, date, read_time, image_path, content, sort_order, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(title, category || '', excerpt || '', date || '', read_time || '', image_path || '', content || '', minOrder, parentId);
    syncJson();
    res.json({ success: true });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, error: err.message });
  }
});

router.put('/posts/:id', (req, res) => {
  const { title, category, excerpt, date, read_time, image_path, content } = req.body;
  const db = getDb();
  try {
    const current = db.prepare('SELECT image_path, parent_id FROM blog_posts WHERE id = ?').get(req.params.id);
    if (!current) return res.status(404).json({ success: false, error: 'Artikel tidak ditemukan.' });
    const resolvedParent = resolveParentId(db, req.body.parent_id, req.params.id);
    const nextParent = resolvedParent === undefined ? current.parent_id : resolvedParent;
    const nextPath = image_path || '';
    db.prepare('UPDATE blog_posts SET title = ?, category = ?, excerpt = ?, date = ?, read_time = ?, image_path = ?, content = ?, parent_id = ? WHERE id = ?')
      .run(title, category || '', excerpt || '', date || '', read_time || '', nextPath, content || '', nextParent, req.params.id);
    if (current.image_path && current.image_path !== nextPath) removeBlogImageFile(current.image_path);
    syncJson();
    res.json({ success: true });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, error: err.message });
  }
});

// Harus didaftarkan SEBELUM '/posts/:id' agar tidak tertangkap sebagai id = "bulk"
router.delete('/posts/bulk', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ success: false, error: 'IDS kosong' });
  }
  const db = getDb();
  const tx = db.transaction(() => {
    ids.forEach((id) => {
      const current = db.prepare('SELECT image_path FROM blog_posts WHERE id = ?').get(id);
      // Lepaskan sub-tulisan agar tidak ikut terhapus dan tidak menjadi yatim.
      db.prepare('UPDATE blog_posts SET parent_id = NULL WHERE parent_id = ?').run(id);
      db.prepare('DELETE FROM blog_posts WHERE id = ?').run(id);
      if (current) removeBlogImageFile(current.image_path);
    });
  });
  tx();
  syncJson();
  res.json({ success: true, deleted: ids.length });
});

router.delete('/posts/:id', (req, res) => {
  const db = getDb();
  const current = db.prepare('SELECT image_path FROM blog_posts WHERE id = ?').get(req.params.id);
  db.prepare('UPDATE blog_posts SET parent_id = NULL WHERE parent_id = ?').run(req.params.id);
  db.prepare('DELETE FROM blog_posts WHERE id = ?').run(req.params.id);
  if (current) removeBlogImageFile(current.image_path);
  syncJson();
  res.json({ success: true });
});

// Gambar artikel (thumbnail & isi konten), maks. 10 MB
const blogImageDir = path.join(__dirname, '..', '..', 'src', 'images', 'blog-uploads');
if (!fs.existsSync(blogImageDir)) fs.mkdirSync(blogImageDir, { recursive: true });

const ALLOWED_BLOG_IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/bmp': '.bmp'
};
const ALLOWED_BLOG_IMAGE_EXT = ['.jpg', '.jpeg', '.jfif', '.png', '.gif', '.webp', '.avif', '.bmp'];

const blogImageUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, blogImageDir),
    filename: (req, file, cb) => {
      const ext = ALLOWED_BLOG_IMAGE_TYPES[file.mimetype] || path.extname(file.originalname).toLowerCase();
      cb(null, `blog-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_BLOG_IMAGE_TYPES[file.mimetype] && ALLOWED_BLOG_IMAGE_EXT.includes(ext)) cb(null, true);
    else cb(new Error('Format gambar tidak didukung. Gunakan JPG, PNG, GIF, WebP, AVIF, atau BMP.'));
  }
});

function removeBlogImageFile(relativePath) {
  if (!relativePath) return;
  const root = path.resolve(blogImageDir);
  const target = path.resolve(__dirname, '..', '..', relativePath);
  if (target.startsWith(root + path.sep) && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch (e) {
      console.warn('[posts] gagal menghapus gambar lama:', e.message);
    }
  }
}

function uploadContentImage(req, res) {
  blogImageUpload.single('image')(req, res, err => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran gambar maksimal 10 MB.'
        : (err.message || 'Gagal mengunggah gambar.');
      return res.status(400).json({ success: false, error: message });
    }
    if (!req.file) return res.status(400).json({ success: false, error: 'Gambar belum dipilih.' });
    res.json({ success: true, image_path: 'src/images/blog-uploads/' + req.file.filename });
  });
}
router.post('/posts/upload-image', uploadContentImage);
router.post('/upload-image', uploadContentImage);

// ─── Achieve & Contribute ───
router.get('/achievements', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM achievements ORDER BY sort_order').all());
});

router.post('/achievements', (req, res) => {
  const { title, category, icon, excerpt, date, read_time, content, image_path } = req.body;
  const db = getDb();
  const minOrder = db.prepare('SELECT COALESCE(MIN(sort_order), 0) - 1 AS next FROM achievements').get().next;
  db.prepare('INSERT INTO achievements (title, category, icon, excerpt, date, read_time, content, image_path, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(title, category || '', icon || '', excerpt || '', date || '', read_time || '', content || '', image_path || '', minOrder);
  syncJson();
  res.json({ success: true });
});

router.put('/achievements/:id', (req, res) => {
  const { title, category, icon, excerpt, date, read_time, content, image_path } = req.body;
  const db = getDb();
  const current = db.prepare('SELECT image_path FROM achievements WHERE id = ?').get(req.params.id);
  const nextPath = image_path || '';
  db.prepare('UPDATE achievements SET title = ?, category = ?, icon = ?, excerpt = ?, date = ?, read_time = ?, content = ?, image_path = ? WHERE id = ?')
    .run(title, category || '', icon || '', excerpt || '', date || '', read_time || '', content || '', nextPath, req.params.id);
  if (current && current.image_path && current.image_path !== nextPath) removeAchieveImageFile(current.image_path);
  syncJson();
  res.json({ success: true });
});

// Harus didaftarkan SEBELUM '/achievements/:id' agar tidak tertangkap sebagai id = "bulk"
router.delete('/achievements/bulk', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ success: false, error: 'IDS kosong' });
  }
  const db = getDb();
  const tx = db.transaction(() => {
    ids.forEach((id) => {
      const current = db.prepare('SELECT image_path FROM achievements WHERE id = ?').get(id);
      db.prepare('DELETE FROM achievements WHERE id = ?').run(id);
      if (current) removeAchieveImageFile(current.image_path);
    });
  });
  tx();
  syncJson();
  res.json({ success: true, deleted: ids.length });
});

router.delete('/achievements/:id', (req, res) => {
  const db = getDb();
  const current = db.prepare('SELECT image_path FROM achievements WHERE id = ?').get(req.params.id);
  db.prepare('DELETE FROM achievements WHERE id = ?').run(req.params.id);
  if (current) removeAchieveImageFile(current.image_path);
  syncJson();
  res.json({ success: true });
});

// Thumbnail Achieve & Contribute, maks. 10 MB
const achieveThumbDir = path.join(__dirname, '..', '..', 'src', 'images', 'achievements');
if (!fs.existsSync(achieveThumbDir)) fs.mkdirSync(achieveThumbDir, { recursive: true });

const achieveThumbUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, achieveThumbDir),
    filename: (req, file, cb) => {
      const ext = ALLOWED_BLOG_IMAGE_TYPES[file.mimetype] || path.extname(file.originalname).toLowerCase();
      cb(null, `achieve-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_BLOG_IMAGE_TYPES[file.mimetype] && ALLOWED_BLOG_IMAGE_EXT.includes(ext)) cb(null, true);
    else cb(new Error('Format gambar tidak didukung. Gunakan JPG, PNG, GIF, WebP, AVIF, atau BMP.'));
  }
});

function removeAchieveImageFile(relativePath) {
  if (!relativePath) return;
  const root = path.resolve(achieveThumbDir);
  const target = path.resolve(__dirname, '..', '..', relativePath);
  if (target.startsWith(root + path.sep) && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch (e) {
      console.warn('[achievements] gagal menghapus thumbnail lama:', e.message);
    }
  }
}

router.post('/achievements/upload-thumbnail', (req, res) => {
  achieveThumbUpload.single('image')(req, res, err => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran gambar maksimal 10 MB.'
        : (err.message || 'Gagal mengunggah gambar.');
      return res.status(400).json({ success: false, error: message });
    }
    if (!req.file) return res.status(400).json({ success: false, error: 'Gambar belum dipilih.' });
    res.json({ success: true, image_path: 'src/images/achievements/' + req.file.filename });
  });
});

// ─── Personal Data (Data Saya) ───
router.get('/personal-data', (req, res) => {
  res.json(getDb().prepare('SELECT * FROM personal_data ORDER BY sort_order').all());
});

router.post('/personal-data', (req, res) => {
  const { label, value, icon, type } = req.body;
  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM personal_data').get().next;
  db.prepare('INSERT INTO personal_data (label, value, icon, type, sort_order) VALUES (?, ?, ?, ?, ?)')
    .run(label, value || '', icon || '', type || 'text', maxOrder);
  syncJson();
  res.json({ success: true });
});

router.put('/personal-data/:id', (req, res) => {
  const { label, value, icon, type } = req.body;
  getDb().prepare('UPDATE personal_data SET label = ?, value = ?, icon = ?, type = ? WHERE id = ?')
    .run(label, value || '', icon || '', type || 'text', req.params.id);
  syncJson();
  res.json({ success: true });
});

router.delete('/personal-data/:id', (req, res) => {
  getDb().prepare('DELETE FROM personal_data WHERE id = ?').run(req.params.id);
  syncJson();
  res.json({ success: true });
});

// ─── Photo Upload ───
const uploadDir = path.join(__dirname, '..', '..', 'src', 'images');
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    cb(null, 'photo_profile' + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

router.post('/upload-photo', upload.single('photo'), (req, res) => {
  res.json({ success: true, photo_path: 'src/images/photo_profile' + path.extname(req.file.originalname) });
});

// ─── Manual Sync ───
router.post('/sync', (req, res) => {
  syncJson();
  res.json({ success: true, message: 'Sync completed' });
});

module.exports = router;
