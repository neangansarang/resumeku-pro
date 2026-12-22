# RESUMEKU

[![Deploy to GitHub Pages](https://github.com/neangansarang/resumeku-pro/actions/workflows/deploy.yml/badge.svg)](https://github.com/neangansarang/resumeku-pro/actions/workflows/deploy.yml)
![Version](https://img.shields.io/badge/version-2.0.0-blue)

Personal CV & Blog website — vanilla HTML, CSS, and JavaScript for the public site, with a Node.js admin dashboard for managing all content. Built as a single-page application with page-switching navigation, a two-column CV layout, an expandable blog & achievement section, and a SQLite-backed admin panel.

<img width="1774" alt="image" src="https://github.com/user-attachments/assets/787999b0-9eca-4d61-9afd-f45fb04372be" />

## Features

- **Curriculum Vitae** — Two-column layout with sidebar (photo, contact, skills) and main content (experience, education, projects)
- **Blog & Achievements** — Card grid with inline detail panel, filters, and badges, powered by a client-side data array
- **Admin Dashboard** — Manage profile, experiences, education, projects, blog, achievements, awards, and personal data from the browser
- **Content Management** — Add, edit, delete (including bulk delete), upload attachments, and preview the profile photo
- **Project Detail Modal** — Project popup with image zoom
- **Latest Post Card** — Quick link to the newest article
- **Data Sync Pipeline** — Admin edits are stored in SQLite, exported to `data/data.json`, and inlined into `index.html`
- **Responsive design** — Works across desktop viewports
- **No frontend framework** — Pure vanilla HTML/CSS/JS for the public site

## Tech Stack

**Public site**
- HTML5
- CSS3 (custom properties, Grid, Flexbox, animations)
- Vanilla JavaScript (ES6+)
- Google Fonts (Inter, Lora)
- Font Awesome 6.5

**Admin dashboard**
- Node.js + Express
- SQLite (`better-sqlite3`)
- `express-session` + `bcryptjs` (auth)
- `multer` (file upload)

## Quick Start

### Public site

```bash
git clone https://github.com/neangansarang/resumeku-pro.git
cd resume-asep
open index.html
```

No build step required — just open `index.html` in any browser.

### Admin dashboard

```bash
cd admin
npm install
npm run seed   # isi database dengan data awal (sekali saja)
npm start      # http://localhost:3001/admin/login
```

Admin panel berjalan di `http://localhost:3001/admin/login`, dan situs publik dapat diakses di `http://localhost:3001`.

### Build

```bash
node build.js
```

Perintah ini meng-inline `data/data.json` ke `index.html` dan menyinkronkan aset (`css`, `js`, `src`) ke folder `publish/`.

## Project Structure

```
resume-asep/
├── index.html                  Entry point (data di-inline di sini)
├── build.js                    Inline data.json & sinkronisasi ke publish/
├── css/
│   ├── style.css               Stylesheet situs publik
│   └── admin-modern.css        Stylesheet dashboard admin
├── js/
│   ├── script.js               Logika UI & navigasi
│   └── cv-renderer.js          Render data CV, blog & achievement
├── data/
│   ├── data.json               Sumber data tunggal untuk situs publik
│   └── resume.db               Database SQLite (lokal, tidak di-commit)
├── admin/                      Dashboard admin (Express + SQLite)
│   ├── server.js               Entry point admin
│   ├── db.js                   Koneksi & skema database
│   ├── sync-json.js            Export DB -> data/data.json
│   ├── routes/                 Auth, API & halaman admin
│   └── views/                  Template halaman admin
├── publish/                    Staging konten publik untuk GitHub Pages
├── src/
│   ├── images/                 Foto profil & thumbnail
│   └── attachments/            Lampiran award / achievement
├── .github/workflows/          CI/CD pipeline
└── know-me/
    ├── SKILL.md                Maintenance guide
    ├── ARCHITECTURE.md         Architecture documentation
    └── DOCS.md                 Documentation
```

## Data Flow

```
Admin Dashboard  ->  SQLite (data/resume.db)
                 ->  sync-json.js
                 ->  data/data.json
                 ->  build.js (inline)
                 ->  index.html + publish/
                 ->  GitHub Pages
```

Setiap perubahan dari admin akan tersimpan di SQLite, lalu diekspor ke `data/data.json` dan di-inline ke `index.html` agar situs langsung ikut ter-update.

## Deployment

Deployed automatically to **GitHub Pages** via GitHub Actions on every push to `master`. The workflow stages the public site into `publish/` and uploads it as the Pages artifact.

**Live URL:** [https://neangansarang.github.io/resumeku-pro/](https://neangansarang.github.io/resumeku-pro/)

### One-time repo setup

1. Go to **Settings → Pages**
2. Set **Source** to **GitHub Actions**

## Version History

- **v2.0.0** — Admin dashboard, content management, project modal & zoom, filters, build pipeline
- **v1.0** — Initial release

See the [Releases](https://github.com/neangansarang/resumeku-pro/releases) page for details.

---

Copyright &copy; Asep Septiadi. All rights reserved.
