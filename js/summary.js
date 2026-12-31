// Katılım Özeti (yalnızca antrenör): yoklama kayıtlarından aylık sayım ve uzun süredir gelmeyenler
import { API_URL, deviceToken, escapeHtml, fetchWithTimeout, todayIso } from './config.js';

let records = null;
const code = v => String(v || '').trim().toLocaleUpperCase('tr-TR');
const came = s => s === 'Var' || s === 'Geç';

function draw(state) {
  const box = document.getElementById('attSummaryBody');
  if (!box || !records) return;
  const [year, month] = todayIso().split('-').map(Number);
  const back = Number(document.getElementById('attSummaryMonth')?.value || 0);
  const d = new Date(year, month - 1 - back, 1);
  const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

  const byCode = new Map();
  records.forEach(r => {
    const key = code(r.accessCode);
    if (!byCode.has(key)) byCode.set(key, []);
    byCode.get(key).push(r);
  });

  const active = (state.athletes || []).filter(a => a.status !== 'Pasif');
  const rows = [];
  const away = [];
  let missing = 0;
  active.forEach(a => {
    const all = (byCode.get(code(a.accessCode)) || []).slice().sort((x, y) => y.date.localeCompare(x.date));
    if (all.length >= 3 && all.slice(0, 3).every(r => r.status === 'Yok')) away.push(a.name);
    const mine = all.filter(r => r.date.startsWith(prefix));
    if (!mine.length) { missing++; return; }
    rows.push({ name: a.name, came: mine.filter(r => came(r.status)).length, excused: mine.filter(r => r.status === 'İzinli').length, total: mine.length });
  });
  rows.sort((a, b) => b.came / b.total - a.came / a.total || b.came - a.came || a.name.localeCompare(b.name, 'tr'));

  box.innerHTML =
    (away.length ? `<div class="att-away"><b>Son 3 yoklamada gelmeyenler</b><div>${away.map(escapeHtml).join(' · ')}</div></div>` : '') +
    (rows.length
      ? '<div class="att-sum-list">' + rows.map(r =>
          `<div class="feel-line"><span>${escapeHtml(r.name)}</span><span><b>${r.came}</b> / ${r.total} ders${r.excused ? ` · ${r.excused} izinli` : ''}</span></div>`).join('') + '</div>'
      : '<div class="hint">Bu ay için kayıtlı yoklama yok.</div>') +
    (rows.length && missing ? `<div class="hint">${missing} sporcunun bu ay yoklama kaydı yok.</div>` : '');
}

async function load(state) {
  const box = document.getElementById('attSummaryBody');
  if (!box) return;
  records = null;
  box.innerHTML = '<div class="hint">Yükleniyor…</div>';
  try {
    const res = await fetchWithTimeout(`${API_URL}?action=attendance&date=&pin=${encodeURIComponent(state.pin)}&device=${encodeURIComponent(deviceToken())}&_t=${Date.now()}`, { cache: 'no-store' }, 30000);
    const data = await res.json();
    if (!data.ok || !Array.isArray(data.records)) throw new Error('veri yok');
    records = data.records;
    draw(state);
  } catch (_) {
    box.innerHTML = '<div class="hint">Alınamadı. Kartı kapatıp yeniden açın.</div>';
  }
}

export function bindAttendanceSummary(state) {
  const card = document.getElementById('attSummaryCard');
  card?.addEventListener('toggle', () => { if (card.open && state.mode === 'coach') load(state); });
  document.getElementById('attSummaryMonth')?.addEventListener('change', () => draw(state));
}

// Çıkışta sayfada isim kalmasın
export function resetAttendanceSummary() {
  records = null;
  const card = document.getElementById('attSummaryCard');
  if (card) card.open = false;
  const box = document.getElementById('attSummaryBody');
  if (box) box.innerHTML = '';
}
