let awardsData = [];
let projectsData = [];
let projectCarousel = { index: 0, images: [] };

function loadResumeData() {
  const el = document.getElementById('resume-data');
  if (!el) {
    console.warn('[cv] elemen #resume-data tidak ditemukan');
    return null;
  }
  try {
    return JSON.parse(el.textContent);
  } catch (e) {
    console.warn('[cv] gagal memparsing data inline', e);
    return null;
  }
}

async function renderCV() {
  const data = loadResumeData();
  if (!data) {
    console.warn('[cv] data.json not available, rendering empty CV');
    return;
  }
  renderSidebar(data);
  renderMain(data);
  renderRight(data);
}

function formatDateID(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  const hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return `${hari[d.getDay()]}, ${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

function formatPeriod(item) {
  const start = item.year_start || '';
  const end = item.year_end || '';
  if (start && end) return `${start}-${end}`;
  if (start || end) return start || end;
  return item.year || '';
}

const MONTH_INDEX_ID = {
  jan: 0, januari: 0,
  feb: 1, februari: 1, peb: 1,
  mar: 2, maret: 2,
  apr: 3, april: 3,
  mei: 4,
  jun: 5, juni: 5,
  jul: 6, juli: 6,
  agu: 7, ags: 7, agustus: 7, aug: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9,
  nov: 10, november: 10,
  des: 11, desember: 11, dec: 11
};

function parseMonthYear(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim();
  const full = text.match(/([A-Za-z]+)\s+(\d{4})/);
  if (full) {
    const month = MONTH_INDEX_ID[full[1].toLowerCase()];
    if (month !== undefined) return { year: parseInt(full[2], 10), month };
  }
  const yearOnly = text.match(/(\d{4})/);
  if (yearOnly) return { year: parseInt(yearOnly[1], 10), month: 0 };
  return null;
}

function escapeCvHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/**
 * Parse tanggal journal. Mendukung:
 * - "16 Desember 2026" / "16 Dec 2026"
 * - "2026-12-16"
 * - dengan jam opsional: "16 Desember 2026 14:30", "2026-12-16T14:30"
 * @returns {{date: Date, hasTime: boolean}|null}
 */
function parsePostDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim();

  // Format ISO / numerik: 2026-12-16 [14:30]
  const iso = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (iso) {
    const hasTime = iso[4] !== undefined;
    const d = new Date(+iso[1], +iso[2] - 1, +iso[3], +(iso[4] || 0), +(iso[5] || 0), +(iso[6] || 0));
    return isNaN(d.getTime()) ? null : { date: d, hasTime };
  }

  // Format Indonesia: 16 Desember 2026 [14:30]
  const id = text.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[\s,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (id) {
    const month = MONTH_INDEX_ID[id[2].toLowerCase()];
    if (month !== undefined) {
      const hasTime = id[4] !== undefined;
      const d = new Date(+id[3], month, +id[1], +(id[4] || 0), +(id[5] || 0), +(id[6] || 0));
      return isNaN(d.getTime()) ? null : { date: d, hasTime };
    }
  }

  return null;
}

function formatPostDateID(parsed) {
  if (!parsed || !parsed.date) return '';
  const d = parsed.date;
  const base = d.toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  if (!parsed.hasTime) return base;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${base} ${hh}:${mm}`;
}

/**
 * Hitung umur journal dalam bahasa Indonesia.
 * Jika tanggal tidak punya jam, hitungan memakai selisih hari kalender agar
 * tidak menampilkan jam yang menyesatkan.
 */
function formatTimeAgo(parsed, now = new Date()) {
  if (!parsed || !parsed.date) return '';
  const then = parsed.date;
  const diffMs = now.getTime() - then.getTime();
  if (diffMs < 0) return 'baru saja';

  if (!parsed.hasTime) {
    const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(now) - startOfDay(then)) / 86400000);
    if (days <= 0) return 'hari ini';
    if (days < 30) return `${days} hari lalu`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months} bulan lalu`;
    return `${Math.floor(months / 12)} tahun lalu`;
  }

  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 10) return 'baru saja';
  if (seconds < 60) return `${seconds} detik lalu`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} bulan lalu`;
  return `${Math.floor(months / 12)} tahun lalu`;
}

function formatDuration(start, end, fallbackPeriod) {
  let startValue = start;
  let endValue = end;

  if ((!startValue || !endValue) && fallbackPeriod) {
    const parts = String(fallbackPeriod).split(/\s*[-–—]\s*/);
    if (!startValue) startValue = parts[0];
    if (!endValue && parts.length > 1) endValue = parts[parts.length - 1];
  }

  const s = parseMonthYear(startValue);
  if (!s) return '';

  const isPresent = !endValue || /present|sekarang|now|current|saat ini/i.test(String(endValue));
  const e = isPresent
    ? (() => { const now = new Date(); return { year: now.getFullYear(), month: now.getMonth() }; })()
    : parseMonthYear(endValue);
  if (!e) return '';

  const total = (e.year - s.year) * 12 + (e.month - s.month);
  if (total <= 0) return '';

  const years = Math.floor(total / 12);
  const months = total % 12;
  const parts = [];
  if (years) parts.push(`${years} Tahun`);
  if (months) parts.push(`${months} Bulan`);
  return parts.join(' ');
}

function renderSidebar(data) {
  const sidebar = document.getElementById('cv-sidebar');
  const p = data.profile || {};
  const c = data.contact || {};
  const sm = data.social_media || [];
  const skills = data.skills || [];
  const abilities = data.abilities || [];

  let html = '';

  // Profile photo
  const photoSrc = resolveAssetPath(p.photo_path || 'src/images/photo_profile.jpg');
  html += `<div><div class="profile-photo-wrap"><img src="${photoSrc}" alt="${p.name || 'Profile'}" class="profile-photo"></div></div>`;

  // Contact
  if (c.phone || c.email || c.location || c.whatsapp || c.telegram) {
    html += `<div class="sidebar-section"><div class="sidebar-section-title">// Kontak</div>`;
    if (c.phone) html += `<div class="contact-item"><i class="fas fa-phone"></i> ${c.phone}</div>`;
    if (c.whatsapp) {
      const waUrl = /^https?:\/\//i.test(c.whatsapp) ? c.whatsapp : `https://${c.whatsapp}`;
      html += `<a class="contact-item contact-link" href="${waUrl}" target="_blank" rel="noopener noreferrer"><i class="fab fa-whatsapp"></i> ${c.whatsapp}</a>`;
    }
    if (c.telegram) {
      const tg = String(c.telegram).trim();
      const tgUrl = /^https?:\/\//i.test(tg)
        ? tg
        : /^@/.test(tg)
          ? `https://t.me/${tg.slice(1)}`
          : `https://t.me/${tg}`;
      html += `<a class="contact-item contact-link" href="${tgUrl}" target="_blank" rel="noopener noreferrer"><i class="fab fa-telegram"></i> ${c.telegram}</a>`;
    }
    if (c.email) html += `<a class="contact-item contact-link" href="mailto:${c.email}"><i class="fas fa-envelope"></i> ${c.email}</a>`;
    if (c.location) html += `<div class="contact-item"><i class="fas fa-map-marker-alt"></i> ${c.location}</div>`;
    html += `</div>`;
  }

  // Personal Data (Data Saya)
  const pd = data.personal_data || [];
  if (pd.length) {
    const birthRow = pd.find(r => r.type === 'date');
    const ageText = (() => {
      if (!birthRow || !birthRow.value) return '';
      const y = parseInt(String(birthRow.value).slice(0, 4), 10);
      return isNaN(y) ? '' : (new Date().getFullYear() - y) + ' Tahun';
    })();
    html += `<div class="sidebar-section"><div class="sidebar-section-title">// Data Saya</div>`;
    pd.forEach(r => {
      let val = '';
      if (r.type === 'age') val = ageText;
      else if (r.type === 'date') val = formatDateID(r.value);
      else val = r.value || '';
      if (!val) return;
      html += `<div class="contact-item"><i class="${r.icon || 'fas fa-info-circle'}"></i> <span>${val}</span></div>`;
    });
    html += `</div>`;
  }

  // Social Media
  if (sm.length) {
    html += `<div class="sidebar-section"><div class="sidebar-section-title">// Sosial Media</div><div class="social-grid">`;
    sm.forEach(s => {
      html += `<a class="social-item" href="${s.url}" target="_blank" rel="noopener noreferrer"><i class="${s.icon || 'fas fa-link'}"></i> ${s.url.replace(/https?:\/\/(www\.)?/,'')}</a>`;
    });
    html += `</div></div>`;
  }

  // Skills
  if (skills.length) {
    html += `<div class="sidebar-section"><div class="sidebar-section-title">// Keahlian Teknis</div>`;
    skills.forEach(s => {
      html += `<div class="skill-item"><div class="skill-label"><span>${s.name}</span><span>${s.percentage}%</span></div><div class="skill-bar"><div class="skill-fill" style="width:${s.percentage}%"></div></div></div>`;
    });
    html += `</div>`;
  }

  // Abilities
  if (abilities.length) {
    html += `<div class="sidebar-section"><div class="sidebar-section-title">// Kemampuan</div><div class="ability-tags">`;
    abilities.forEach(a => {
      html += `<span class="ability-tag">${a}</span>`;
    });
    html += `</div></div>`;
  }

  sidebar.innerHTML = html;
}

function renderMain(data) {
  const main = document.getElementById('cv-main');
  const p = data.profile || {};
  const exps = data.experiences || [];
  const edu = data.education || [];
  const projects = data.projects || [];

  let html = '';

  // Header
  const name = p.name || 'Your Name';
  const nameParts = name.split(' ');
  const lastName = nameParts.pop() || '';
  const firstName = nameParts.join(' ');
  html += `<div class="main-header">
    <div class="main-header-name"><strong>${firstName} </strong>${lastName}</div>
    <div class="main-header-role">// ${p.title || 'Software Engineer'}</div>
  </div>`;

  // Profile
  if (p.bio) {
    html += `<div><div class="main-section-title">// Profil Profesional</div><p class="profile-text">${p.bio}</p></div>`;
  }

  // Experience
  if (exps.length) {
    html += `<div><div class="main-section-title">// Pengalaman Kerja</div>`;
    exps.forEach((e, i) => {
      const isPresent = e.period_end === 'Present';
      const periodText = e.period || (e.period_start ? e.period_start + (e.period_end ? ' – ' + e.period_end : '') : '');
      const duration = formatDuration(e.period_start, e.period_end, periodText);
      html += `<div class="exp-item${isPresent ? ' expanded' : ''}">
        <div class="exp-header" onclick="toggleExp(this)" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleExp(this);}">
          <div class="exp-role">${e.role}</div>
          <div class="exp-right">
            ${isPresent ? '<div class="exp-badge">ACTIVE</div>' : ''}
            <div class="exp-period">${periodText}</div>
            <div class="exp-toggle"><i class="fas fa-chevron-${isPresent ? 'up' : 'down'}"></i></div>
          </div>
        </div>
        <div class="exp-company">${e.company}${duration ? ` - ${duration}` : ''}</div>
        <div class="exp-detail">`;
      if (e.job_desk && e.job_desk.length) {
        html += `<div class="exp-sub-title">Responsibilities</div>
        <ul class="exp-bullets">`;
        e.job_desk.forEach(j => {
          html += `<li>${j}</li>`;
        });
        html += `</ul>`;
      }
      if (e.achievements && e.achievements.length) {
        html += `<div class="exp-sub-title">Key Contributions / Achievements</div>
        <ul class="exp-bullets">`;
        e.achievements.forEach(a => {
          html += `<li>${a}</li>`;
        });
        html += `</ul>`;
      }
      html += `</div></div>`;
      if (i < exps.length - 1) html += `<hr class="exp-divider">`;
    });
    html += `</div>`;
  }

  // Education
  if (edu.length) {
    html += `<div><div class="main-section-title" style="margin-bottom: 30px;">// Pendidikan</div>`;
    edu.forEach(e => {
      html += `<div class="edu-item">
        <span class="edu-year">${e.period || ''}</span>
        <div class="edu-content">
          <div class="edu-header">
            <span class="edu-school">${e.institution}</span>
            <span class="edu-dash"></span>
            <span class="edu-degree">${e.degree}</span>
          </div>
          ${e.gpa ? `<div class="edu-gpa">${e.gpa}</div>` : ''}
        </div>
      </div>`;
    });
    html += `</div>`;
  }

  // Projects
  projectsData = projects;
  if (projects.length) {
    html += `<div><div class="main-section-title">// Proyek</div><div class="project-grid">`;
    projects.forEach((pr, i) => {
      const tags = (pr.tech_stack || '').split(',').map(t => t.trim()).filter(Boolean);
      html += `<div class="project-item project-item-button" role="button" tabindex="0"
        onclick="openProjectModal(${i})"
        onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProjectModal(${i}); }"
        title="Lihat detail proyek" aria-label="Lihat detail proyek: ${pr.name}">
        <div class="project-name">${pr.name}</div>
        ${pr.description ? `<div class="project-desc">${pr.description}</div>` : ''}
        ${tags.length ? `<div class="project-tags">${tags.map(t => `<span class="project-tag">${t}</span>`).join('')}</div>` : ''}
      </div>`;
    });
    html += `</div></div>`;
  }

  main.innerHTML = html;
}

function renderAwardsCard(awards) {
  if (!awards.length) return '';

  let html = `<div class="right-section"><div class="right-section-title">// Penghargaan & Sertifikasi</div>`;
  awards.forEach((a, i) => {
    const period = formatPeriod(a);
    html += `<div class="achieve-item">
      <button type="button" class="achieve-icon" onclick="openAwardModal(${i})" title="Lihat detail sertifikasi" aria-label="Lihat detail sertifikasi"><i class="fas fa-medal"></i></button>
      <div class="achieve-body">
        <div class="achieve-head">
          <div class="achieve-title">${a.name}</div>
          ${period ? `<div class="achieve-year">${period}</div>` : ''}
        </div>
        ${a.issuer ? `<div class="achieve-meta">${a.issuer}</div>` : ''}
        ${a.description ? `<div class="achieve-desc">${a.description}</div>` : ''}
      </div>
    </div>`;
  });
  return html + `</div>`;
}

function renderLatestJournalCard(posts) {
  if (!posts.length) return '';

  let html = `<div class="right-section latest-journal">
    <div class="right-section-title">// Latest Post Journal</div>
    <div class="latest-journal-list">`;
  posts.forEach(({ post, parsed }) => {
    const timeAgo = formatTimeAgo(parsed);
    const fullDate = formatPostDateID(parsed) || post.date || '';
    const hasId = post.id !== null && post.id !== undefined && post.id !== '';
    const actionAttrs = hasId
      ? ` role="button" tabindex="0" data-post-id="${escapeCvHtml(String(post.id))}" aria-label="Buka artikel: ${escapeCvHtml(post.title || 'Tanpa Judul')}" onclick="openPostById('blog', this.dataset.postId)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openPostById('blog', this.dataset.postId);}"`
      : '';
    html += `<div class="latest-journal-item${hasId ? ' is-clickable' : ''}"${actionAttrs}>
      <div class="latest-journal-body">
        <div class="latest-journal-title">${escapeCvHtml(post.title || 'Tanpa Judul')}</div>
        <div class="latest-journal-meta">
          ${post.category ? `<span class="latest-journal-category">${escapeCvHtml(post.category)}</span>` : ''}
          ${timeAgo || post.date ? `<span class="latest-journal-time" title="${escapeCvHtml(fullDate)}">${escapeCvHtml(timeAgo || post.date)}</span>` : ''}
        </div>
      </div>
      ${hasId ? '<i class="fas fa-chevron-right latest-journal-arrow" aria-hidden="true"></i>' : ''}
    </div>`;
  });
  return html + `</div></div>`;
}

function renderRight(data) {
  const right = document.getElementById('cv-right');
  const journal = document.getElementById('cv-journal');
  const awards = data.awards || [];
  awardsData = awards;
  if (!right && !journal) return;

  const latestPosts = (Array.isArray(data.posts) ? data.posts : [])
    .map(post => ({ post, parsed: parsePostDate(post.date) }))
    .sort((a, b) => {
      const aTime = a.parsed ? a.parsed.date.getTime() : -Infinity;
      const bTime = b.parsed ? b.parsed.date.getTime() : -Infinity;
      if (bTime !== aTime) return bTime - aTime;
      return (Number(b.post.id) || 0) - (Number(a.post.id) || 0);
    })
    .slice(0, 10);

  if (right) {
    const awardsHtml = renderAwardsCard(awards);
    right.innerHTML = awardsHtml;
    right.classList.toggle('is-empty', !awardsHtml);
  }

  if (journal) {
    const journalHtml = renderLatestJournalCard(latestPosts);
    journal.innerHTML = journalHtml;
    journal.classList.toggle('is-empty', !journalHtml);
  }
}

/* ── AWARD ATTACHMENT MODAL ── */
function resolveAssetPath(p) {
  return new URL(String(p).replace(/^\/+/, ''), document.baseURI).href;
}

function buildEmptyState(message) {
  const wrap = document.createElement('div');
  wrap.className = 'award-modal-empty';
  wrap.innerHTML = '<i class="fas fa-file-circle-question"></i><p></p>';
  wrap.querySelector('p').textContent = message;
  return wrap;
}

function openAwardModal(index) {
  const a = awardsData[index];
  if (!a) return;

  const modal = document.getElementById('award-modal');
  const body = document.getElementById('award-modal-body');
  const footer = document.getElementById('award-modal-footer');
  const link = document.getElementById('award-modal-link');

  document.getElementById('award-modal-title').textContent = a.name || 'Sertifikasi';
  const period = formatPeriod(a);
  document.getElementById('award-modal-meta').textContent = [a.issuer, period].filter(Boolean).join(' • ');

  body.replaceChildren();
  footer.classList.add('hidden');

  if (a.description) {
    const desc = document.createElement('p');
    desc.className = 'award-modal-desc';
    desc.textContent = a.description;
    body.appendChild(desc);
  }

  if (a.attachment_path) {
    const url = resolveAssetPath(a.attachment_path);
    const ext = (a.attachment_path.split('.').pop() || '').toLowerCase();
    if (ext === 'pdf') {
      const frame = document.createElement('iframe');
      frame.src = url;
      frame.className = 'award-modal-frame';
      frame.title = a.name || 'Lampiran PDF';
      body.appendChild(frame);
    } else {
      const img = document.createElement('img');
      img.src = url;
      img.alt = a.name || 'Lampiran gambar';
      img.className = 'award-modal-image';
      img.onerror = () => {
        img.remove();
        body.appendChild(buildEmptyState('Lampiran tidak dapat ditampilkan.'));
      };
      body.appendChild(img);
    }
    link.href = url;
    link.querySelector('span').textContent = ext === 'pdf' ? 'Buka PDF di tab baru' : 'Buka gambar di tab baru';
    footer.classList.remove('hidden');
  } else {
    body.appendChild(buildEmptyState('Belum ada lampiran untuk sertifikasi ini.'));
  }

  modal.classList.remove('hidden');
  document.body.classList.add('modal-open');
  modal.querySelector('.award-modal-close').focus();
}

function closeAwardModal() {
  document.getElementById('award-modal').classList.add('hidden');
  document.body.classList.remove('modal-open');
}

/* ── PROJECT DETAIL MODAL ── */
function projectSection(label) {
  const wrap = document.createElement('div');
  wrap.className = 'project-modal-section';
  const title = document.createElement('div');
  title.className = 'project-modal-label';
  title.textContent = label;
  wrap.appendChild(title);
  return wrap;
}

function projectText(text) {
  const p = document.createElement('p');
  p.className = 'project-modal-text';
  p.textContent = text;
  return p;
}

function buildProjectCarousel(urls, name) {
  const wrap = document.createElement('div');
  wrap.className = 'project-carousel';

  const frame = document.createElement('div');
  frame.className = 'project-carousel-frame';

  const img = document.createElement('img');
  img.className = 'project-carousel-image';
  img.alt = name || 'Gambar proyek';
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  img.setAttribute('aria-label', 'Perbesar gambar proyek');
  img.title = 'Klik untuk memperbesar';
  img.onclick = () => openProjectImageLightbox();
  img.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openProjectImageLightbox();
    }
  };
  frame.appendChild(img);

  if (urls.length > 1) {
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'project-carousel-nav project-carousel-prev';
    prev.setAttribute('aria-label', 'Gambar sebelumnya');
    prev.innerHTML = '<i class="fas fa-chevron-left"></i>';
    prev.onclick = () => projectCarouselStep(-1);
    frame.appendChild(prev);

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'project-carousel-nav project-carousel-next';
    next.setAttribute('aria-label', 'Gambar berikutnya');
    next.innerHTML = '<i class="fas fa-chevron-right"></i>';
    next.onclick = () => projectCarouselStep(1);
    frame.appendChild(next);
  }

  const counter = document.createElement('div');
  counter.className = 'project-carousel-counter';
  frame.appendChild(counter);
  wrap.appendChild(frame);

  if (urls.length > 1) {
    const dots = document.createElement('div');
    dots.className = 'project-carousel-dots';
    urls.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'project-carousel-dot';
      dot.setAttribute('aria-label', `Gambar ${i + 1}`);
      dot.onclick = () => projectCarouselGo(i);
      dots.appendChild(dot);
    });
    wrap.appendChild(dots);
  }
  return wrap;
}

function openProjectImageLightbox() {
  if (!projectCarousel.images.length || typeof openImageLightboxGallery !== 'function') return;
  const titleEl = document.getElementById('project-modal-title');
  const name = (titleEl && titleEl.textContent) || 'Gambar proyek';
  const items = projectCarousel.images.map((src, i) => ({
    src,
    alt: `${name} - gambar ${i + 1}`
  }));
  openImageLightboxGallery(items, projectCarousel.index, index => projectCarouselGo(index));
}

function renderProjectCarousel() {
  const modal = document.getElementById('project-modal');
  const img = modal.querySelector('.project-carousel-image');
  if (!img || !projectCarousel.images.length) return;
  img.src = projectCarousel.images[projectCarousel.index];
  const counter = modal.querySelector('.project-carousel-counter');
  if (counter) counter.textContent = `${projectCarousel.index + 1} / ${projectCarousel.images.length}`;
  modal.querySelectorAll('.project-carousel-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === projectCarousel.index);
  });
}

function projectCarouselStep(step) {
  if (!projectCarousel.images.length) return;
  const n = projectCarousel.images.length;
  projectCarousel.index = (projectCarousel.index + step + n) % n;
  renderProjectCarousel();
}

function projectCarouselGo(index) {
  if (!projectCarousel.images.length) return;
  projectCarousel.index = Math.max(0, Math.min(index, projectCarousel.images.length - 1));
  renderProjectCarousel();
}

function openProjectModal(index) {
  const pr = projectsData[index];
  if (!pr) return;
  closeAwardModal();

  const modal = document.getElementById('project-modal');
  const body = document.getElementById('project-modal-body');
  const footer = document.getElementById('project-modal-footer');
  const link = document.getElementById('project-modal-link');

  document.getElementById('project-modal-title').textContent = pr.name || 'Proyek';
  document.getElementById('project-modal-system').textContent = pr.system_info ? `Sistem / Aplikasi: ${pr.system_info}` : '';

  body.replaceChildren();
  footer.classList.add('hidden');

  const urls = Array.isArray(pr.images) ? pr.images.filter(Boolean) : [];
  projectCarousel = { index: 0, images: urls.map(resolveAssetPath) };
  if (urls.length) {
    body.appendChild(buildProjectCarousel(projectCarousel.images, pr.name));
    renderProjectCarousel();
  } else {
    body.appendChild(buildEmptyState('Belum ada gambar untuk proyek ini.'));
  }

  const tags = String(pr.tech_stack || '').split(',').map(t => t.trim()).filter(Boolean);
  if (tags.length) {
    const section = projectSection('// Tech Stack');
    const tagWrap = document.createElement('div');
    tagWrap.className = 'project-modal-tags';
    tags.forEach(t => {
      const tag = document.createElement('span');
      tag.className = 'project-tag';
      tag.textContent = t;
      tagWrap.appendChild(tag);
    });
    section.appendChild(tagWrap);
    body.appendChild(section);
  }

  [['// Deskripsi Sistem', pr.description], ['// Problem', pr.problem], ['// Solusi', pr.solution]].forEach(([label, text]) => {
    if (!text) return;
    const section = projectSection(label);
    section.appendChild(projectText(text));
    body.appendChild(section);
  });

  if (pr.link) {
    link.href = pr.link;
    footer.classList.remove('hidden');
  }

  modal.classList.remove('hidden');
  document.body.classList.add('modal-open');
  modal.querySelector('.award-modal-close').focus();
}

function closeProjectModal() {
  document.getElementById('project-modal').classList.add('hidden');
  document.body.classList.remove('modal-open');
  projectCarousel = { index: 0, images: [] };
}

document.addEventListener('keydown', e => {
  // Saat lightbox terbuka, biarkan lightbox yang menangani Escape dan panah.
  const lightbox = document.getElementById('image-lightbox');
  if (lightbox && !lightbox.classList.contains('hidden')) return;
  if (e.key === 'Escape') { closeAwardModal(); closeProjectModal(); }
  const projectOpen = !document.getElementById('project-modal').classList.contains('hidden');
  if (projectOpen && e.key === 'ArrowLeft') projectCarouselStep(-1);
  if (projectOpen && e.key === 'ArrowRight') projectCarouselStep(1);
});

function toggleExp(el) {
  const item = el.closest('.exp-item');
  item.classList.toggle('expanded');
  const icon = el.querySelector('.exp-toggle i');
  if (icon) {
    icon.classList.toggle('fa-chevron-down');
    icon.classList.toggle('fa-chevron-up');
  }
}

document.addEventListener('DOMContentLoaded', renderCV);
