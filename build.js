const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname);
const publishDir = path.join(rootDir, 'publish');

// Daftar folder aset yang akan disinkronkan dari root ke publish/
const assetFolders = ['css', 'js', 'src'];

/* ------------------------------------------------------------------ */
/* Salin folder aset secara rekursif ke publish/                       */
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

/**
 * Inline data/data.json ke index.html (dan publish/index.html bila diminta).
 * @param {object} [options]
 * @param {boolean} [options.copyAssets=true] Salin juga folder css/js/src ke publish.
 * @param {boolean} [options.writePublish=true] Tulis juga publish/index.html.
 * @param {boolean} [options.log=true] Tampilkan ringkasan ke console.
 */
function build(options = {}) {
  const { copyAssets = true, writePublish = true, log = true } = options;

  /* ---------------------------------------------------------------- */
  /* 1. Baca data.json sebagai sumber data tunggal                     */
  /* ---------------------------------------------------------------- */
  const dataJsonPath = path.join(rootDir, 'data', 'data.json');
  let dataJson;
  try {
    dataJson = fs.readFileSync(dataJsonPath, 'utf8');
    JSON.parse(dataJson); // validasi JSON
  } catch (err) {
    throw new Error('Gagal membaca/validasi data/data.json: ' + err.message);
  }

  /* ---------------------------------------------------------------- */
  /* 2. Baca index.html sebagai sumber struktural HTML/CSS/JS         */
  /* ---------------------------------------------------------------- */
  const indexHtmlPath = path.join(rootDir, 'index.html');
  let html;
  try {
    html = fs.readFileSync(indexHtmlPath, 'utf8');
  } catch (err) {
    throw new Error('Gagal membaca index.html: ' + err.message);
  }

  /* ---------------------------------------------------------------- */
  /* 3. Ganti blok JSON di antara <script id="resume-data"> dan </script> */
  /* ---------------------------------------------------------------- */
  const startTag = '<script id="resume-data" type="application/json">';
  const endTag = '</script>';

  const startIdx = html.indexOf(startTag);
  const endIdx = html.indexOf(endTag, startIdx);

  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Tag <script id="resume-data"> tidak ditemukan di index.html');
  }

  const before = html.slice(0, startIdx + startTag.length);
  const after = html.slice(endIdx);
  const newHtml = before + '\n' + dataJson + '\n' + after;

  /* ---------------------------------------------------------------- */
  /* 4. Pastikan folder publish ada (hanya jika akan dipakai)          */
  /* ---------------------------------------------------------------- */
  if ((writePublish || copyAssets) && !fs.existsSync(publishDir)) {
    fs.mkdirSync(publishDir, { recursive: true });
  }

  /* ---------------------------------------------------------------- */
  /* 5. Tulis ke index.html dan (opsional) publish/index.html         */
  /* ---------------------------------------------------------------- */
  fs.writeFileSync(indexHtmlPath, newHtml, 'utf8');
  if (writePublish) {
    fs.writeFileSync(path.join(publishDir, 'index.html'), newHtml, 'utf8');
  }

  /* ---------------------------------------------------------------- */
  /* 6. Salin aset tampilan (CSS, JS, src) ke publish/                 */
  /* ---------------------------------------------------------------- */
  if (copyAssets) {
    assetFolders.forEach(folder => {
      const srcFolder = path.join(rootDir, folder);
      const destFolder = path.join(publishDir, folder);
      if (!fs.existsSync(destFolder)) {
        fs.mkdirSync(destFolder, { recursive: true });
      }
      if (fs.existsSync(srcFolder)) {
        copyRecursive(srcFolder, destFolder);
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* 7. Selesai                                                       */
  /* ---------------------------------------------------------------- */
  if (log) {
    console.log('Sinkronisasi selesai:');
    console.log('  - index.html        -> diperbarui dengan data dari data/data.json');
    if (writePublish) {
      console.log('  - publish/index.html -> disalin dari index.html');
    }
    if (copyAssets) {
      assetFolders.forEach(folder => {
        console.log(`  - ${folder}/*     -> disalin ke publish/${folder}/`);
      });
    }
  }
}

if (require.main === module) {
  try {
    build();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { build };
