const path = require('path');
const fs = require('fs');
const { getDb } = require('./db');
const { build } = require('../build');

const JSON_PATH = path.join(__dirname, '..', 'data', 'data.json');

function syncJson() {
  const db = getDb();

  const profile = db.prepare('SELECT * FROM profile LIMIT 1').get() || {};
  const contact = db.prepare('SELECT * FROM contact LIMIT 1').get() || {};
  const socialMedia = db.prepare('SELECT platform, url, icon FROM social_media ORDER BY sort_order').all();
  const skills = db.prepare('SELECT name, percentage FROM skills ORDER BY sort_order').all();
  const abilities = db.prepare('SELECT name FROM abilities ORDER BY id').all().map(a => a.name);
  const projects = db.prepare('SELECT name, system_info, description, tech_stack, images, problem, solution, link FROM projects ORDER BY sort_order').all().map(p => ({
    name: p.name,
    system_info: p.system_info || '',
    description: p.description || '',
    tech_stack: p.tech_stack || '',
    images: String(p.images || '').split(',').map(s => s.trim()).filter(Boolean),
    problem: p.problem || '',
    solution: p.solution || '',
    link: p.link || ''
  }));
  const awards = db.prepare('SELECT name, issuer, year, year_start, year_end, attachment_path FROM awards ORDER BY sort_order').all();
  const personalData = db.prepare('SELECT label, value, icon, type FROM personal_data ORDER BY sort_order').all();
  const posts = db.prepare('SELECT id, parent_id, title, category, excerpt, date, read_time, image_path, content FROM blog_posts ORDER BY sort_order').all().map(p => ({
    id: p.id,
    parent_id: p.parent_id || null,
    img: p.image_path,
    category: p.category,
    title: p.title,
    excerpt: p.excerpt,
    date: p.date,
    readTime: p.read_time,
    content: p.content
  }));
  const achievements = db.prepare('SELECT id, title, category, icon, image_path, excerpt, date, read_time, content FROM achievements ORDER BY sort_order').all().map(a => ({
    id: a.id,
    img: a.image_path,
    icon: a.icon,
    category: a.category,
    title: a.title,
    excerpt: a.excerpt,
    date: a.date,
    readTime: a.read_time,
    content: a.content
  }));

  const educationRows = db.prepare('SELECT * FROM education ORDER BY sort_order').all();
  const education = educationRows.map(e => ({
    degree: e.degree,
    institution: e.institution,
    gpa: e.gpa,
    period: e.period,
    description: e.description
  }));

  const expRows = db.prepare('SELECT * FROM experiences ORDER BY sort_order ASC').all();
  const getJobDesk = db.prepare('SELECT text FROM experience_job_desk WHERE experience_id = ? ORDER BY sort_order');
  const getAchievements = db.prepare('SELECT text FROM experience_achievements WHERE experience_id = ? ORDER BY sort_order');
  const experiences = expRows.map(e => ({
    role: e.role,
    company: e.company,
    period: e.period_end ? `${e.period_start} - ${e.period_end}` : e.period_start,
    period_start: e.period_start,
    period_end: e.period_end,
    description: e.description,
    job_desk: getJobDesk.all(e.id).map(j => j.text),
    achievements: getAchievements.all(e.id).map(a => a.text)
  }));

  const data = {
    profile: {
      name: profile.name || '',
      title: profile.title || '',
      bio: profile.bio || '',
      photo_path: profile.photo_path || ''
    },
    contact: {
      phone: contact.phone || '',
      email: contact.email || '',
      location: contact.location || '',
      whatsapp: contact.whatsapp || '',
      telegram: contact.telegram || ''
    },
    social_media: socialMedia,
    skills: skills,
    abilities: abilities,
    experiences: experiences,
    education: education,
    projects: projects,
    awards: awards,
    personal_data: personalData,
    posts: posts,
    achievements: achievements
  };

  const dir = path.dirname(JSON_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(JSON_PATH, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`[sync] data.json generated at ${JSON_PATH}`);

  // Inline data.json ke index.html supaya halaman resume langsung ikut
  // terupdate. publish/index.html sengaja tidak ditulis di sini agar
  // live-server tidak me-reload berkali-kali; publish diperbarui lewat
  // `npm run build`.
  build({ copyAssets: false, writePublish: false, log: false });

  return data;
}

module.exports = { syncJson };
