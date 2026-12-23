import { BIRTHDAY_WINDOW_DAYS, BIRTHDAY_WISHES, EVENT_META, escapeHtml, normalizeEventLabel } from './config.js';

export function cleanTime(val) {
  const s = String(val || '').trim();
  if (!s || s === '-' || s === '—') return '—';
  const m = s.match(/(\d{2}:\d{2}(?:\.\d{1,2})?)/);
  return m ? m[1] : s.replace(/\(.*?\)/g, '').replace(/GMT[+-]\d+/g, '').trim();
}
export function parseSec(val) {
  const t = cleanTime(val);
  if (t === '—') return null;
  const parts = t.split(':');
  if (parts.length === 2) { const sec = Number(parts[0]) * 60 + Number(parts[1]); return Number.isFinite(sec) ? sec : null; }
  const sec = Number(t);
  return Number.isFinite(sec) ? sec : null;
}
export function zoneKind(z) {
  const s = String(z || '').toUpperCase();
  if (s.includes('YEŞ') || s.includes('YES')) return { label: '🟢 Yeşil', cls: 'YESIL', score: 100 };
  if (s.includes('SARI')) return { label: '🟡 Sarı', cls: 'SARI', score: 60 };
  if (s.includes('KIRM')) return { label: '🔴 Kırmızı', cls: 'KIRMIZI', score: 25 };
  return { label: '⬜ Boş', cls: 'BOS', score: 0 };
}
export function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
export function getAvatarUrl(a) {
  const raw = String((a && (a.photoUrl || a.avatarUrl || a.photo)) || '').trim();
  if (raw) return raw;
  const code = String((a && a.accessCode) || '').trim().toLowerCase()
    .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '');
  return code ? `./assets/avatars/${code}.jpeg` : '';
}
export function renderAvatarHtml(a) {
  const initials = getInitials(a && a.name);
  const url = getAvatarUrl(a);
  if (!url) return `<span class="avatar">${initials}</span>`;
  return `<img class="avatar" src="${url}" alt="${escapeHtml(a.name || '')}" onerror="this.outerHTML='<span class=\\'avatar\\'>${initials}</span>'" />`;
}
export function parseBirthDate(val) {
  if (!val) return null;
  const s = String(val).trim();
  let m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) return { day: Number(m[1]), month: Number(m[2]), year: Number(m[3]) };
  m = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (m) return { day: Number(m[3]), month: Number(m[2]), year: Number(m[1]) };
  return null;
}
export function getBirthdayInfo(athlete, daysWindow = BIRTHDAY_WINDOW_DAYS) {
  const bd = parseBirthDate(athlete && (athlete.birthDate || athlete.dob || athlete.birthday));
  if (!bd) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), bd.month - 1, bd.day);
  if (next < today) next = new Date(today.getFullYear() + 1, bd.month - 1, bd.day);
  const diffDays = Math.round((next - today) / 86400000);
  const countdownText = diffDays === 0 ? 'Bugün!' : diffDays === 1 ? 'Yarın' : `${diffDays} gün kaldı`;
  return {
    diffDays,
    isUpcoming: diffDays >= 0 && diffDays <= daysWindow,
    turningAge: next.getFullYear() - bd.year,
    label: next.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }),
    countdownText
  };
}
export function getFocusNote(state, athlete) {
  const localMap = state.notes || {};
  return String((athlete && athlete.focusNote) || (athlete && athlete.accessCode ? localMap[athlete.accessCode] : '') || (athlete && athlete.name ? localMap[athlete.name] : '') || '').trim();
}
function calcUpperAgeBonus(state, athlete) {
  const explicitJump = Number(athlete && (athlete.upperAgeJump ?? athlete.attendance?.upperAgeJump));
  if (Number.isFinite(explicitJump) && explicitJump > 0) {
    return Math.min(3, Math.floor(explicitJump));
  }

  const birthYear = Number(athlete && athlete.birthYear);
  const pbs = athlete && athlete.pbs;
  const benchmarks = state && state.benchmarks;
  if (birthYear && pbs && Array.isArray(benchmarks) && benchmarks.length) {
    const benchByYear = new Map(benchmarks.map(b => [Number(b.year), b.values]));
    let maxJump = 0;
    for (let jump = 1; jump <= 3; jump++) {
      const values = benchByYear.get(birthYear - jump);
      if (!values) continue;
      const cleared = EVENT_META.some(([key, , greenIdx]) => {
        const pbSec = parseSec(pbs[key]);
        const gSec = parseSec(values[greenIdx]);
        return pbSec !== null && gSec !== null && pbSec <= gSec;
      });
      if (cleared && jump > maxJump) maxJump = jump;
    }
    if (maxJump > 0) return maxJump;
  }

  // Fallback: pbs yoksa zones içinde üst yaş ibaresi (ör. "ÜST YAŞ +2") varsa yakala
  const zonesText = Object.values((athlete && athlete.zones) || {}).join(' ').toUpperCase();
  const m = zonesText.match(/ÜST\s*YAŞ[^\d]*([1-3])/);
  return m ? Math.min(3, Number(m[1])) : 0;
}
export function calcStarSystem(state, athlete) {
  const zones = Object.values((athlete && athlete.zones) || {});
  let green = 0, yellow = 0;
  zones.forEach(z => { const cls = zoneKind(z).cls; if (cls === 'YESIL') green++; else if (cls === 'SARI') yellow++; });
  let baseStars = Math.floor(green / 2) + Math.floor(yellow / 3);
  const combos = Math.min(green % 2, yellow % 3);
  baseStars += combos;

  const upperAgeBonus = calcUpperAgeBonus(state, athlete);
  const stars = Math.min(5, baseStars + upperAgeBonus);
  const hints = [
    'İlk yıldız için kulaçlarını ritme sok.',
    'Sönük yıldızlar üst yaş sularında saklı.',
    'Bir sonraki mühür görünmeyen eşikte.',
    'Son kademeler yalnızca en keskin serilerde açılır.',
    'Zirveye çok yakın; son yıldızın kilidi nadir çözülür.',
    'Tüm yıldızlar yanıyor.'
  ];
  const bonusNote = upperAgeBonus > 0 ? ` (+${upperAgeBonus} üst yaş)` : '';
  return { stars, upperAgeBonus, hint: `${hints[Math.min(hints.length - 1, stars)]}${bonusNote}` };
}
export function getAttendanceInfo(att) {
  const a = att || {}, total = Number(a.monthlyTotal || 0), attended = Number(a.attended || 0);
  let rate = Number(a.rate || 0);
  if (total > 0 && rate <= 0) rate = attended / total;
  if (rate > 1.5) rate = rate / 100;
  const pct = Math.round(rate * 100);
  const badge = String(a.badge || '').trim() || (pct >= 90 ? 'Yüksek Katılım' : pct >= 70 ? 'Düzenli' : 'Devamlılık Desteklenmeli');
  const cls = (/yüksek/i.test(badge) || pct >= 90) ? 'att-high' : ((/takip|destek|yeni dönem/i.test(badge) || pct < 70) ? 'att-low' : 'att-mid');
  return {
    pct,
    badge,
    cls,
    attended,
    total,
    lastDate: a.lastDate || '',
    cycleStart: a.cycleStart || '',
    presentDays: Number(a.presentDays ?? a.varDays ?? 0),
    lateDays: Number(a.lateDays ?? a.gecDays ?? 0),
    excusedDays: Number(a.excusedDays ?? a.izinliDays ?? 0),
    absentDays: Number(a.absentDays ?? a.yokDays ?? 0)
  };
}
function renderAttendanceBadgeHtml(attInfo, lowLabel) {
  if (attInfo.cls === 'att-high') {
    return `<span class="att-summary-badge"><span class="att-stars-high">★★★</span><span class="att-badge att-high">${escapeHtml(attInfo.badge)}</span></span>`;
  }
  if (attInfo.cls === 'att-mid') {
    return `<span class="att-summary-badge"><span class="att-stars-mid">★</span><span class="att-badge att-mid">${escapeHtml(attInfo.badge)}</span></span>`;
  }
  return `<span class="att-summary-badge"><span class="att-low-text">${escapeHtml(lowLabel)}</span></span>`;
}
function renderColoredCountsHtml(attInfo) {
  return `<div class="att-counts">` +
    `<span class="att-c-var">Var:${attInfo.presentDays ?? 0}</span>` +
    `<span class="att-c-gec">Geç:${attInfo.lateDays ?? 0}</span>` +
    `<span class="att-c-izin">İzinli:${attInfo.excusedDays ?? 0}</span>` +
    `<span class="att-c-yok">Yok:${attInfo.absentDays ?? 0}</span>` +
    `</div>`;
}
export function getGapEntries(state, athlete) {
  if (Array.isArray(athlete.gaps) && athlete.gaps.length) return athlete.gaps.map(g => ({ lbl: normalizeEventLabel(g.lbl || g.key), text: g.text, cls: g.cls || '' }));
  const bench = (state.benchmarks || []).find(b => Number(b.year) === Number(athlete.birthYear));
  const zones = athlete.zones || {}, pbs = athlete.pbs || {};
  return EVENT_META.map(([key, rawLbl, gIdx, yIdx]) => {
    const lbl = normalizeEventLabel(rawLbl), zCls = zoneKind(zones[key]).cls, pbSec = parseSec(pbs[key]);
    if (pbSec === null) return { lbl, text: zCls === 'YESIL' ? 'Hedef' : zCls === 'SARI' ? 'Sarı' : zCls === 'KIRMIZI' ? 'Sınır dışı' : 'Eksik', cls: zCls === 'YESIL' ? 'ok' : zCls === 'SARI' ? 'warn' : 'miss' };
    const gSec = bench && bench.values ? parseSec(bench.values[gIdx]) : null;
    const ySec = bench && bench.values ? parseSec(bench.values[yIdx]) : null;
    if (gSec !== null && pbSec <= gSec) return { lbl, text: 'Hedef', cls: 'ok' };
    if (gSec !== null) return { lbl, text: `+${(pbSec - gSec).toFixed(1)}s yavaş`, cls: (ySec !== null && pbSec <= ySec) ? 'warn' : '' };
    return { lbl, text: '—', cls: '' };
  });
}
export function renderAthleteCardHtml(state, a, isCoach, isFocus) {
  const entries = Object.entries(a.zones || {});
  const attInfo = getAttendanceInfo(a.attendance);
  const bdayInfo = getBirthdayInfo(a);
  const focusNote = getFocusNote(state, a);
  const lowLabel = (attInfo.badge && !/takip gerekli/i.test(attInfo.badge)) ? attInfo.badge : 'Devamlılık Desteklenmeli';
  const attHtml = renderAttendanceBadgeHtml(attInfo, lowLabel);
  const actionBtn = isCoach
    ? `<button type="button" class="mini primary" data-edit-name="${escapeHtml(a.name)}">PB Düzenle</button>`
    : `<span class="pill">${escapeHtml(a.accessCode || '')}</span>`;
  const pbHtml = (isCoach && a.pbs)
    ? `<div class="pb-grid">${EVENT_META.map(([k, rawLbl]) => {
        const val = cleanTime(a.pbs[k]);
        const cls = val === '—' ? 'empty' : (zoneKind(a.zones && a.zones[k]).cls ? 'z-' + zoneKind(a.zones && a.zones[k]).cls : '');
        return `<span class="pb-chip ${cls}"><b>${normalizeEventLabel(rawLbl)}</b><span>${val}</span></span>`;
      }).join('')}</div>`
    : '';
  const nameEl = isFocus
    ? `<strong style="font-size:20px;">${escapeHtml(a.name)}</strong>`
    : `<button type="button" class="name-link" data-focus-name="${escapeHtml(a.name)}">${escapeHtml(a.name)}</button>`;
  const star = calcStarSystem(state, a);
  const starHtml = `<div class="star-meter"><span class="star-glyphs">${Array.from({ length: 5 }, (_, i) => `<span class="${i < star.stars ? 'star-on' : 'star-off'}">${i < star.stars ? '★' : '☆'}</span>`).join('')}</span><span class="star-hint">· ${escapeHtml(star.hint)}</span></div>`;
  const bdaySummaryText = bdayInfo
    ? `${bdayInfo.label} (${bdayInfo.turningAge} yaş)`
    : 'Tarih yok';
  const bdayCountdownHtml = bdayInfo
    ? `<span class="bday-countdown">${escapeHtml(bdayInfo.countdownText)}</span>`
    : '';
  const cycleLabel = attInfo.cycleStart || state.attendanceCycleStart || '';
  const summaryHtml = isFocus
    ? `<div class="focus-summary">` +
        `<div class="summary-box">` +
          `<b>Devamlılık Özeti</b>` +
          `${renderAttendanceBadgeHtml(attInfo, lowLabel)}` +
          `${renderColoredCountsHtml(attInfo)}` +
          `<span style="color:var(--muted);">Son kayıt: ${escapeHtml(attInfo.lastDate || 'Bu dönem kayıt yok')}</span>` +
          (cycleLabel ? `<span style="color:var(--muted);">Dönem başlangıcı: ${escapeHtml(cycleLabel)}</span>` : '') +
        `</div>` +
        `<div class="summary-box">` +
          `<b>Yaş Sayacı</b>` +
          `<span class="bday-date-highlight">${escapeHtml(bdaySummaryText)}</span>` +
          `${bdayCountdownHtml}` +
          `<span style="color:var(--muted);">Kod: ${escapeHtml(a.accessCode || '—')}</span>` +
        `</div>` +
      `</div>`
    : '';
  const shareBox = (isCoach && isFocus)
    ? `<div class="row" style="padding-top:6px;border-top:1px solid rgba(255,255,255,.08);"><button type="button" class="mini primary" data-png-name="${escapeHtml(a.name)}">PNG İndir</button><button type="button" class="mini" data-bday-name="${escapeHtml(a.name)}">🎂 Doğum Günü PNG</button><button type="button" class="mini success" data-wp-name="${escapeHtml(a.name)}">WhatsApp Kod Gönder</button></div>`
    : '';
  return `<div class="${isFocus ? 'focus-card' : 'athlete'}"><div class="row"><div class="athlete-head">${renderAvatarHtml(a)}${nameEl}</div><span class="pill">${a.birthYear}</span></div>${focusNote ? `<div class="focus-note">🎯 Odak: ${escapeHtml(focusNote)}</div>` : ''}${starHtml}${summaryHtml}<div class="zones">${entries.map(([k, v]) => { const zk = zoneKind(v); return `<span class="z z-${zk.cls}">${normalizeEventLabel(k)} ${zk.label}</span>`; }).join('')}</div><div class="gap-box">${getGapEntries(state, a).map(g => `<span class="gap-chip ${g.cls}">${g.lbl}: ${g.text}</span>`).join('')}</div><div class="row" style="font-size:12px;color:var(--muted);">${attHtml}${actionBtn}</div>${pbHtml}${shareBox}</div>`;
}
export async function downloadSharePng(state, name, options = {}) {
  const a = (state.athletes || []).find(item => item.name === name);
  if (!a) return;
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#38bdf8'; ctx.font = '800 44px sans-serif'; ctx.fillText(a.name, 90, 160);
  ctx.fillStyle = '#fcd34d'; ctx.font = '700 30px sans-serif';
  ctx.fillText(options.birthday ? `🎂 ${options.customWish || BIRTHDAY_WISHES[0]}` : `Doğum Yılı: ${a.birthYear}`, 90, 230);
  const link = document.createElement('a');
  link.download = `${name.toLowerCase().replace(/[^a-z0-9ğüşöçı]+/gi, '-')}-${options.birthday ? 'dogum-gunu' : 'kart'}.png`;
  link.href = canvas.toDataURL('image/png'); link.click();
}
