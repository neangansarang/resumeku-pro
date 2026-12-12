const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname);
const dataJsonPath = path.join(rootDir, 'data', 'data.json');
const indexHtmlPath = path.join(rootDir, 'index.html');
const publishDir = path.join(rootDir, 'publish');
const publishIndexHtmlPath = path.join(publishDir, 'index.html');

// 1. Baca data.json sebagai sumber data tunggal
let dataJson;
try {
  dataJson = fs.readFileSync(dataJsonPath, 'utf8');
  JSON.parse(dataJson); // validasi JSON
} catch (err) {
  console.error('Gagal membaca/validasi data/data.json:', err.message);
  process.exit(1);
}

// 2. Baca index.html sebagai sumber struktural HTML/CSS/JS
let html;
try {
  html = fs.readFileSync(indexHtmlPath, 'utf8');
} catch (err) {
  console.error('Gagal membaca index.html:', err.message);
  process.exit(1);
}

// 3. Ganti blok JSON di antara <script id="resume-data"> dan </script>
const startTag = '<script id="resume-data" type="application/json">';
const endTag = '</script>';

const startIdx = html.indexOf(startTag);
const endIdx = html.indexOf(endTag, startIdx);

if (startIdx === -1 || endIdx === -1) {
  console.error('Tag <script id="resume-data"> tidak ditemukan di index.html');
  process.exit(1);
}

const before = html.slice(0, startIdx + startTag.length);
const after = html.slice(endIdx);
const newHtml = before + '\n' + dataJson + '\n' + after;

// 4. Pastikan folder publish ada
if (!fs.existsSync(publishDir)) {
  fs.mkdirSync(publishDir, { recursive: true });
}

// 5. Tulis ke index.html dan publish/index.html
fs.writeFileSync(indexHtmlPath, newHtml, 'utf8');
fs.writeFileSync(publishIndexHtmlPath, newHtml, 'utf8');

console.log('Sinkronisasi selesai:');
console.log('  - index.html        -> diperbarui dengan data dari data/data.json');
console.log('  - publish/index.html -> disalin dari index.html');
