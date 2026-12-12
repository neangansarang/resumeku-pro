const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname);
const publishDir = path.join(rootDir, 'publish');

// Daftar folder aset yang akan disinkronkan dari root ke publish/
const assetFolders = ['css', 'js', 'src'];

/* ------------------------------------------------------------------ */
/* 1. Baca data.json sebagai sumber data tunggal                      */
/* ------------------------------------------------------------------ */
const dataJsonPath = path.join(rootDir, 'data', 'data.json');
let dataJson;
try {
  dataJson = fs.readFileSync(dataJsonPath, 'utf8');
  JSON.parse(dataJson); // validasi JSON
} catch (err) {
  console.error('Gagal membaca/validasi data/data.json:', err.message);
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* 2. Baca index.html sebagai sumber struktural HTML/CSS/JS           */
/* ------------------------------------------------------------------ */
const indexHtmlPath = path.join(rootDir, 'index.html');
let html;
try {
  html = fs.readFileSync(indexHtmlPath, 'utf8');
} catch (err) {
  console.error('Gagal membaca index.html:', err.message);
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* 3. Ganti blok JSON di antara <script id="resume-data"> dan </script> */
/* ------------------------------------------------------------------ */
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

/* ------------------------------------------------------------------ */
/* 4. Pastikan folder publish dan subfolder aset ada                  */
/* ------------------------------------------------------------------ */
if (!fs.existsSync(publishDir)) {
  fs.mkdirSync(publishDir, { recursive: true });
}

assetFolders.forEach(folder => {
  const target = path.join(publishDir, folder);
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }
});

/* ------------------------------------------------------------------ */
/* 5. Tulis ke index.html dan publish/index.html                      */
/* ------------------------------------------------------------------ */
fs.writeFileSync(indexHtmlPath, newHtml, 'utf8');
fs.writeFileSync(path.join(publishDir, 'index.html'), newHtml, 'utf8');

/* ------------------------------------------------------------------ */
/* 6. Salin aset tampilan (CSS, JS, src) ke publish/                  */
/* ------------------------------------------------------------------ */
function copyRecursive(srcDir, destDir) {
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  entries.forEach(entry => {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      if (!fs.existsSync(destPath)) {
        fs.mkdirSync(destPath, { recursive: true });
      }
      copyRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  });
}

assetFolders.forEach(folder => {
  const srcFolder = path.join(rootDir, folder);
  const destFolder = path.join(publishDir, folder);
  if (fs.existsSync(srcFolder)) {
    copyRecursive(srcFolder, destFolder);
  }
});

/* ------------------------------------------------------------------ */
/* 7. Selesai                                                         */
/* ------------------------------------------------------------------ */
console.log('Sinkronisasi selesai:');
console.log('  - index.html        -> diperbarui dengan data dari data/data.json');
console.log('  - publish/index.html -> disalin dari index.html');
assetFolders.forEach(folder => {
  console.log(`  - ${folder}/*     -> disalin ke publish/${folder}/`);
});
