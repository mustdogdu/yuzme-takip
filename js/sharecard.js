// Paylaşım görselleri: sporcu kartı ve doğum günü kartı (1080×1350)
import { avatarSrc } from './avatars.js';
import { shortDate } from './kick.js';
import { CARD_ITEMS } from './techcard.js';
import { computeScienceMetrics } from './science.js';
import { BIRTHDAY_WISHES, EVENT_META, escapeHtml } from './config.js';
import { calcStarSystem, cleanTime, getAttendanceInfo, getBirthdayInfo, getDefaultStrongStroke, getInitials, parseSec } from './cards.js';

const W = 1080, H = 1350;
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const COACH = 'Mustafa Doğdu';
const STROKES = { '50ser': '50 Serbest', '100ser': '100 Serbest', '50sirt': '50 Sırtüstü', '100sirt': '100 Sırtüstü', '50kur': '50 Kurbağa' };

function loadImage_(src) {
  return new Promise(resolve => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Uygulama simgesi görsellerin sağ üstüne konur; yüklenemezse görsel simgesiz hazırlanır
let logo = null;
loadImage_('./icon-192.png').then(img => { logo = img; });
const logo_ = (ctx, x, y, size) => { if (logo) ctx.drawImage(logo, x, y, size, size); };

function box_(ctx, x, y, w, h, r, fill, stroke, width = 2) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

// Yazı sığmazsa punto küçülür
function text_(ctx, value, x, y, { size = 30, weight = 600, color = '#fff', align = 'left', max = 0 } = {}) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (max && s > 14 && ctx.measureText(value).width > max) ctx.font = `${weight} ${--s}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function lines_(ctx, value, maxWidth, maxLines) {
  const out = [];
  let line = '';
  String(value).trim().split(/\s+/).forEach(word => {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) { out.push(line); line = word; }
    else line = next;
  });
  if (line) out.push(line);
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] += '…'; }
  return out;
}

// Yuvarlak karakter resmi; seçilmemişse adın baş harfleri
function photo_(ctx, img, initials, cx, cy, r, ring) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    const side = Math.min(img.width, img.height);
    // dikey fotoğrafta yüz kesilmesin diye üst kısım esas alınır
    ctx.drawImage(img, (img.width - side) / 2, Math.max(0, (img.height - side) * 0.25), side, side, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.round(r * 0.8)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, cx, cy + r * 0.05);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 8;
  ctx.stroke();
}

function gradient_(ctx, stops, x2, y2) {
  const g = ctx.createLinearGradient(0, 0, x2, y2);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

function drawAthleteCard_(ctx, state, a, img) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = gradient_(ctx, [[0, '#062a4d'], [1, '#0369a1']], W, 370);
  ctx.fillRect(0, 0, W, 370);

  text_(ctx, 'ÇERKEŞ YÜZME', 70, 108, { size: 30, weight: 800, color: '#bae6fd' });
  logo_(ctx, 914, 44, 96);
  photo_(ctx, img, getInitials(a.name), 176, 254, 96, '#38bdf8');
  text_(ctx, String(a.name || ''), 310, 250, { size: 64, weight: 800, max: 700 });
  text_(ctx, `${a.birthYear || '—'} doğumlu · Performans Grubu`, 310, 302, { size: 30, color: '#bae6fd', max: 700 });

  const head = { size: 22, weight: 700, color: '#64748b' };
  text_(ctx, 'STİL', 70, 436, head);
  text_(ctx, 'DERECE', 370, 436, head);
  text_(ctx, 'HEDEF', 620, 436, head);

  const bench = (state.benchmarks || []).find(b => Number(b.year) === Number(a.birthYear));
  const pbs = a.pbs || a.personalBests || a.pb || {};
  let passed = 0;
  EVENT_META.forEach(([key, , gIdx, yIdx], i) => {
    const y = 456 + i * 112;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(70, y, 940, 2);
    const pb = parseSec(pbs[key]);
    const green = parseSec(bench?.values?.[gIdx]);
    const yellow = parseSec(bench?.values?.[yIdx]);
    let chip = ['Derece yok', '#e2e8f0', '#475569'];
    if (pb !== null && green !== null) {
      if (pb <= green) { passed++; chip = ['Geçti', '#d1fae5', '#047857']; }
      else {
        const close = yellow !== null && pb <= yellow;
        chip = [`${(pb - green).toFixed(1)} sn kaldı`, close ? '#fef3c7' : '#fee2e2', close ? '#b45309' : '#b91c1c'];
      }
    }
    text_(ctx, STROKES[key], 70, y + 68, { size: 32, weight: 700, color: '#0f172a', max: 280 });
    text_(ctx, pb === null ? '—' : cleanTime(pbs[key]), 370, y + 72, { size: 44, weight: 800, color: '#0f172a' });
    text_(ctx, green === null ? '—' : cleanTime(bench.values[gIdx]), 620, y + 68, { size: 28, color: '#64748b' });
    box_(ctx, 770, y + 28, 240, 56, 28, chip[1]);
    text_(ctx, chip[0], 890, y + 66, { size: 26, weight: 800, color: chip[2], align: 'center', max: 215 });
  });

  const att = getAttendanceInfo(a.attendance);
  const stars = calcStarSystem(state, a).stars;
  [[`${passed} / ${EVENT_META.length}`, 'Geçilen baraj'], [att.total ? `%${att.pct}` : '—', 'Katılım'], ['★'.repeat(stars) + '☆'.repeat(Math.max(0, 5 - stars)), 'Yıldız']]
    .forEach(([big, label], i) => {
      const x = 70 + i * 321;
      box_(ctx, x, 1060, 298, 142, 24, '#fff', '#e2e8f0');
      text_(ctx, big, x + 149, 1128, { size: 46, weight: 800, color: i === 2 ? '#d97706' : '#0f172a', align: 'center', max: 270 });
      text_(ctx, label, x + 149, 1172, { size: 22, color: '#64748b', align: 'center' });
    });

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 1258, W, 2);
  text_(ctx, `Antrenör: ${COACH}`, 70, 1315, { size: 24, color: '#64748b' });
  text_(ctx, new Date().toLocaleDateString('tr-TR'), 1010, 1315, { size: 24, color: '#64748b', align: 'right' });
}

function drawBirthdayCard_(ctx, a, img, options) {
  ctx.fillStyle = gradient_(ctx, [[0, '#062a4d'], [0.6, '#075985'], [1, '#0e7490']], W * 0.35, H);
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,.13)';
  ctx.lineWidth = 14;
  [1215, 1295].forEach(y => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x < W; x += 180) { ctx.quadraticCurveTo(x + 45, y - 45, x + 90, y); ctx.quadraticCurveTo(x + 135, y + 45, x + 180, y); }
    ctx.stroke();
  });

  text_(ctx, 'ÇERKEŞ YÜZME', 540, 110, { size: 30, weight: 800, color: '#bae6fd', align: 'center' });
  photo_(ctx, img, getInitials(a.name), 540, 370, 200, '#fbbf24');

  const info = getBirthdayInfo(a);
  const age = info?.turningAge || (a.birthYear ? new Date().getFullYear() - Number(a.birthYear) : 0);
  if (age > 0) {
    box_(ctx, 430, 535, 220, 78, 39, '#fbbf24', '#062a4d', 6);
    text_(ctx, `${age} YAŞ`, 540, 589, { size: 40, weight: 900, color: '#062a4d', align: 'center' });
  }

  const parts = String(a.name || '').trim().split(/\s+/);
  const firstName = parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0];
  text_(ctx, 'İyi ki doğdun', 540, 725, { size: 78, weight: 900, align: 'center' });
  text_(ctx, `${firstName}!`, 540, 810, { size: 62, weight: 900, color: '#fbbf24', align: 'center', max: 940 });

  const wish = String(options.customWish || '').trim() || BIRTHDAY_WISHES[0];
  ctx.font = `500 36px ${FONT}`;
  lines_(ctx, wish, 820, 3).forEach((line, i) => text_(ctx, line, 540, 900 + i * 56, { size: 36, weight: 500, color: '#e0f2fe', align: 'center' }));

  let title = String(options.strongStroke || '').trim() || getDefaultStrongStroke(a);
  Object.entries({ '100Serb': '100 Serbest', '50Serb': '50 Serbest', '100Sırt': '100 Sırtüstü', '50Sırt': '50 Sırtüstü', '50Kur': '50 Kurbağa' })
    .forEach(([short, long]) => { title = title.split(short).join(long); });
  ctx.font = `700 30px ${FONT}`;
  const width = Math.min(940, ctx.measureText(`★ ${title}`).width + 80);
  box_(ctx, 540 - width / 2, 1068, width, 70, 35, 'rgba(255,255,255,.08)', '#38bdf8');
  text_(ctx, `★ ${title}`, 540, 1113, { size: 30, weight: 700, align: 'center', max: width - 60 });

  text_(ctx, `Antrenörün ${COACH}`, 540, 1195, { size: 28, color: '#bae6fd', align: 'center' });
}

// Veliye gönderilecek ölçüm karnesi: yalnızca açık gruplar; kilo ve BKİ yazılmaz
export function measureSections(a, vis, kick) {
  const sci = computeScienceMetrics(a.science || a.science_json || {});
  const tr = v => String(v).replace('.', ',');
  const out = [];
  const add = (on, title, date, rows) => {
    const filled = rows.filter(r => r[1] !== null && r[1] !== undefined && r[1] !== '').map(([l, v, unit]) => [l, `${tr(v)}${unit || ''}`]);
    if (on && filled.length) out.push({ title, date: date ? shortDate(date) : '', rows: filled });
  };
  const an = sci.anthro || {};
  add(vis.anthro, 'Boy ve kulaç açıklığı', an.measuredAt, [['Boy', an.heightCm, ' cm'], ['Kulaç açıklığı', an.wingspanCm, ' cm']]);
  add(vis.tech, `Kulaç verimi · ${sci.stroke}`, sci.measuredAt, [['25 m süre', sci.pool25TimeSec, ' sn'], ['25 m kulaç sayısı', sci.strokes25], ['Kulaç başına yol', sci.dps, ' m'], ['SWOLF (düşük olan iyi)', sci.swolf]]);
  add(vis.hr, 'Nabız', sci.measuredAt, [['Dinlenik nabız', sci.restHr], ['1 dakikada düşüş', sci.hrDelta1m !== null && sci.hrDelta1m >= 0 ? sci.hrDelta1m : null]]);
  add(vis.kick, 'Ayak ve su altı', kick?.date, [['25 m ayak vuruşu', kick?.kickSec, ' sn'], ['Su altında mesafe', kick?.underwaterM, ' m']]);
  return out;
}

export async function downloadMeasurePng(state, name) {
  const a = (state.athletes || []).find(item => item.name === name);
  if (!a) return;
  if (!state.parentVis) return alert('Ölçüm karnesi için Code.gs güncellenmeli.');
  if (!Object.values(state.parentVis).some(Boolean)) return alert('Bütün ölçümler veliye gizli.\nÖnce Analiz → "Veli neleri görsün" bölümünden en az bir grubu açın.');
  const sections = measureSections(a, state.parentVis, state.kickByCode?.[String(a.accessCode || '').trim().toUpperCase()]);
  if (!sections.length) return alert(`${a.name}: açık gruplarda kayıtlı ölçüm yok.`);

  const height = 330 + sections.reduce((n, s) => n + 90 + s.rows.length * 68 + 24, 0) + 110;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = gradient_(ctx, [[0, '#062a4d'], [1, '#0b1f3a']], 0, height);
  ctx.fillRect(0, 0, W, height);
  text_(ctx, 'ÇERKEŞ YÜZME · Ölçüm Karnesi', 70, 110, { size: 40, weight: 800, color: '#bae6fd', max: 820 });
  logo_(ctx, 914, 44, 96);
  text_(ctx, String(a.name || ''), 70, 205, { size: 64, weight: 800, max: 940 });
  text_(ctx, `${a.birthYear || '—'} doğumlu`, 70, 258, { size: 30, color: '#bae6fd' });
  let y = 310;
  sections.forEach(s => {
    const h = 90 + s.rows.length * 68;
    box_(ctx, 50, y, 980, h, 28, 'rgba(255,255,255,.08)', '#38bdf8');
    text_(ctx, s.title, 90, y + 60, { size: 34, weight: 800, color: '#fbbf24', max: 650 });
    text_(ctx, s.date, 990, y + 60, { size: 26, color: '#bae6fd', align: 'right' });
    s.rows.forEach(([label, value], i) => {
      text_(ctx, label, 90, y + 130 + i * 68, { size: 32, max: 600 });
      text_(ctx, value, 990, y + 130 + i * 68, { size: 36, weight: 800, align: 'right' });
    });
    y += h + 24;
  });
  text_(ctx, `Antrenör: ${COACH}`, 70, y + 60, { size: 26, color: '#bae6fd' });
  text_(ctx, new Date().toLocaleDateString('tr-TR'), 1010, y + 60, { size: 26, color: '#bae6fd', align: 'right' });

  const slug = String(name).toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşöçı]+/g, '-').replace(/^-|-$/g, '') || 'sporcu';
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  showPreview_(canvas.toDataURL('image/png'), blob, `${slug}-olcum-karnesi.png`);
}

export async function downloadTechPng(a, stroke, card) {
  const levels = { 1: ['🌱', 'Gelişiyor', '#86efac'], 2: ['👍', 'İyi', '#7dd3fc'], 3: ['⭐', 'Çok iyi', '#fbbf24'] };
  const rows = CARD_ITEMS.filter(([k]) => levels[card?.scores?.[k]]);
  if (!rows.length) return;
  const height = 320 + rows.length * 104 + 130;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = gradient_(ctx, [[0, '#0f3a5f'], [1, '#0b1f3a']], 0, height);
  ctx.fillRect(0, 0, W, height);
  text_(ctx, 'ÇERKEŞ YÜZME · Teknik Karne', 70, 110, { size: 40, weight: 800, color: '#bae6fd', max: 820 });
  logo_(ctx, 914, 44, 96);
  text_(ctx, String(a.name || ''), 70, 205, { size: 64, weight: 800, max: 940 });
  text_(ctx, `${stroke} · ${shortDate(card.date)}`, 70, 260, { size: 32, color: '#bae6fd' });
  rows.forEach(([k, label], i) => {
    const y = 300 + i * 104;
    const [icon, name, color] = levels[card.scores[k]];
    box_(ctx, 50, y, 980, 88, 20, 'rgba(255,255,255,.09)');
    text_(ctx, label, 90, y + 57, { size: 36, max: 560 });
    text_(ctx, `${icon}  ${name}`, 990, y + 57, { size: 36, weight: 800, color, align: 'right' });
  });
  text_(ctx, `Antrenör: ${COACH}`, 70, height - 55, { size: 26, color: '#bae6fd' });

  const slug = String(a.name).toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşöçı]+/g, '-').replace(/^-|-$/g, '') || 'sporcu';
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  showPreview_(canvas.toDataURL('image/png'), blob, `${slug}-teknik-karne.png`);
}

export async function downloadMonthPng(a, month, sections) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  const ctx = canvas.getContext('2d');
  // Önce satırlar sığdırılır, görselin boyu buna göre belirlenir
  ctx.font = `500 34px ${FONT}`;
  const blocks = sections.map(s => ({ title: s.title, lines: s.lines.flatMap(line => lines_(ctx, line, 900, 8)) }));
  const height = 320 + blocks.reduce((n, b) => n + 100 + b.lines.length * 50 + 24, 0) + 100;
  canvas.height = height;
  ctx.fillStyle = gradient_(ctx, [[0, '#062a4d'], [1, '#0b1f3a']], 0, height);
  ctx.fillRect(0, 0, W, height);
  text_(ctx, `ÇERKEŞ YÜZME · ${month} Raporu`, 70, 110, { size: 40, weight: 800, color: '#bae6fd', max: 820 });
  logo_(ctx, 914, 44, 96);
  text_(ctx, String(a.name || ''), 70, 205, { size: 64, weight: 800, max: 940 });
  text_(ctx, `${a.birthYear || '—'} doğumlu`, 70, 258, { size: 30, color: '#bae6fd' });
  let y = 300;
  blocks.forEach(b => {
    const h = 100 + b.lines.length * 50;
    box_(ctx, 50, y, 980, h, 28, 'rgba(255,255,255,.08)', '#38bdf8');
    text_(ctx, b.title, 90, y + 62, { size: 34, weight: 800, color: '#fbbf24', max: 900 });
    b.lines.forEach((line, i) => text_(ctx, line, 90, y + 116 + i * 50, { size: 34, weight: 500, max: 900 }));
    y += h + 24;
  });
  text_(ctx, `Antrenör: ${COACH}`, 70, y + 56, { size: 26, color: '#bae6fd' });

  const slug = String(a.name).toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşöçı]+/g, '-').replace(/^-|-$/g, '') || 'sporcu';
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  showPreview_(canvas.toDataURL('image/png'), blob, `${slug}-aylik-rapor.png`);
}

// Görsel ekranda açılır: telefonda doğrudan dosya indirme çoğu zaman engellendiği için
function showPreview_(dataUrl, blob, fileName) {
  document.getElementById('sharePreview')?.remove();
  const file = typeof File === 'function' ? new File([blob], fileName, { type: 'image/png' }) : null;
  const canShare = Boolean(file && navigator.canShare && navigator.canShare({ files: [file] }));
  const url = URL.createObjectURL(blob);
  const el = document.createElement('div');
  el.id = 'sharePreview';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Görsel önizleme');
  el.innerHTML = `<img src="${dataUrl}" alt="${escapeHtml(fileName)}">
    <p>Kaydedemezseniz görsele uzun basın.</p>
    <div>${canShare ? '<button type="button" class="primary" data-act="share">📤 Paylaş / Kaydet</button>' : ''}
    <a href="${url}" download="${escapeHtml(fileName)}">İndir</a>
    <button type="button" data-act="close">Kapat</button></div>`;
  el.addEventListener('click', async e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close' || e.target === el) { el.remove(); URL.revokeObjectURL(url); }
    if (act === 'share') {
      try { await navigator.share({ files: [file] }); }
      catch (err) { if (err.name !== 'AbortError') el.querySelector('p').textContent = 'Paylaşım açılamadı. Görsele uzun basıp kaydedin.'; }
    }
  });
  document.body.appendChild(el);
}

export async function downloadSharePng(state, name, options = {}) {
  const a = (state.athletes || []).find(item => item.name === name);
  if (!a) return;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = await loadImage_(avatarSrc(a));
  if (options.birthday) drawBirthdayCard_(ctx, a, img, options);
  else drawAthleteCard_(ctx, state, a, img);

  const slug = String(name).toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşöçı]+/g, '-').replace(/^-|-$/g, '') || 'sporcu';
  const fileName = `${slug}-${options.birthday ? 'dogum-gunu' : 'kart'}.png`;
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  showPreview_(canvas.toDataURL('image/png'), blob, fileName);
}
