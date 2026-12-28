import { BIRTHDAY_WINDOW_DAYS, BIRTHDAY_WISHES, EVENT_META, escapeHtml, normalizeEventLabel } from './config.js';
import { buildAnthroSummary, buildParentScienceSummary, computeScienceMetrics, getHrContextLabel, getPushTypeLabel } from './science.js';
import { computeAthleteBadges, renderBadgesBoxHtml } from './badges.js';

const COACH_SIGNATURE = 'Antrenör Mustafa Doğdu • Performans Takip Sistemi';

const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

const CHART_METRICS = [
  { key: '50ser', label: '50Serb', type: 'time' },
  { key: '100ser', label: '100Serb', type: 'time' },
  { key: '50sirt', label: '50Sırt', type: 'time' },
  { key: '100sirt', label: '100Sırt', type: 'time' },
  { key: '50kur', label: '50Kur', type: 'time' },
  { key: 'heightCm', label: 'Boy', type: 'height' }
];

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
function formatSecShort_(sec) {
  if (!Number.isFinite(sec)) return '—';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  if (m > 0) return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
  return `${s.toFixed(2)}s`;
}
function formatShortDate_(iso) {
  const s = String(iso || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s;
  return `${m[3]}.${m[2]}`;
}
function formatMonthLabelTr_(ym) {
  const s = String(ym || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})$/);
  if (!m) return s || '—';
  const monthIdx = Number(m[2]) - 1;
  return `${TR_MONTHS[monthIdx] || m[2]} ${m[1]}`;
}
export function zoneKind(z) {
  const s = String(z || '').toUpperCase();
  if (s.includes('YEŞ') || s.includes('YES')) return { label: '🟢', cls: 'YESIL', score: 100 };
  if (s.includes('SARI')) return { label: '🟡', cls: 'SARI', score: 60 };
  if (s.includes('KIRM')) return { label: '🔴', cls: 'KIRMIZI', score: 25 };
  return { label: '⬜', cls: 'BOS', score: 0 };
}
export function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
export function getAvatarUrl(a) {
  const raw = String((a && (a.photoUrl || a.avatarUrl || a.photo)) || '').trim();
  if (raw) return raw;

  const normalizeSlug = (val) => String(val || '').trim().toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
    .replace(/ı/g, 'i').replace(/i̇/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '');

  let code = normalizeSlug(a && a.accessCode);
  if (!code && a && a.name && a.birthYear) {
    const parts = String(a.name).trim().split(/\s+/).filter(Boolean);
    const prefix = parts.map(p => p.slice(0, 2)).join('');
    code = normalizeSlug(`${prefix}${a.birthYear}`);
  }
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
  const pbs = athlete && (athlete.pbs || athlete.personalBests || athlete.pb);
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
    'Bir sonraki yıldız görünmeyen eşikte.',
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
    absentDays: Number(a.absentDays ?? a.yokDays ?? 0),
    monthlyHistory: Array.isArray(a.monthlyHistory) ? a.monthlyHistory : []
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
  const item = (label, val, tone) => {
    const n = Number(val ?? 0);
    const cls = n > 0 ? tone : 'is-empty';
    return `<div class="sci-kpi ${cls}"><span>${label}</span><strong>${n}</strong></div>`;
  };
  return `<div class="sci-kpi-grid sci-kpi-4">` +
    item('Var', attInfo.presentDays, 'is-ok') +
    item('Geç', attInfo.lateDays, 'is-warn') +
    item('İzinli', attInfo.excusedDays, 'is-orange') +
    item('Yok', attInfo.absentDays, 'is-alert') +
    `</div>`;
}
function renderMonthlyHistoryHtml_(attInfo, isCompact = false) {
  const list = Array.isArray(attInfo.monthlyHistory) ? attInfo.monthlyHistory : [];
  if (!list.length) return '';

  const rowsHtml = list.map(m => {
    let r = Number(m.rate || 0);
    if (r > 1.5) r = r / 100;
    const pct = Math.round(r * 100);
    const pctCls = pct >= 90 ? 'is-ok' : (pct >= 70 ? 'is-warn' : 'is-alert');
    const v = Number(m.presentDays || 0);
    const g = Number(m.lateDays || 0);
    const i = Number(m.excusedDays || 0);
    const y = Number(m.absentDays || 0);

    return (
      `<div class="att-hist-row">` +
        `<span class="att-hist-month">${escapeHtml(formatMonthLabelTr_(m.month))}</span>` +
        `<span class="att-hist-pills">` +
          `<span class="att-hist-pill ${v > 0 ? 'is-ok' : 'is-empty'}" title="Var: ${v}">${v}V</span>` +
          `<span class="att-hist-pill ${g > 0 ? 'is-warn' : 'is-empty'}" title="Geç: ${g}">${g}G</span>` +
          `<span class="att-hist-pill ${i > 0 ? 'is-orange' : 'is-empty'}" title="İzinli: ${i}">${i}İ</span>` +
          `<span class="att-hist-pill ${y > 0 ? 'is-alert' : 'is-empty'}" title="Yok: ${y}">${y}Y</span>` +
        `</span>` +
        `<span class="att-hist-pct ${pctCls}">%${pct}</span>` +
      `</div>`
    );
  }).join('');

  return (
    `<details class="att-hist-details${isCompact ? ' is-compact' : ''}">` +
      `<summary class="att-hist-summary">` +
        `<span>🗓️ Aylık Devamlılık Geçmişi</span>` +
        `<span class="att-hist-count">${list.length} ay ▾</span>` +
      `</summary>` +
      `<div class="att-hist-list">${rowsHtml}</div>` +
    `</details>`
  );
}
// Bir doğum yılının baraj süresi (sn). Küçük yıl = büyük yaş grubu = daha zor baraj.
function barajSec_(state, year, idx) {
  const bench = (state.benchmarks || []).find(b => Number(b.year) === Number(year));
  return bench && bench.values ? parseSec(bench.values[idx]) : null;
}
export const fmtDiff_ = d => (d < 0.095 ? d.toFixed(2) : d.toFixed(1));

// Sporcunun bir stilde sıradaki barajı: kendi yaşından başlayıp geçtiklerini atlar
export function getNextBaraj(state, athlete, key) {
  const meta = EVENT_META.find(e => e[0] === key);
  const pbs = athlete.pbs || athlete.personalBests || athlete.pb || {};
  const pbSec = parseSec(pbs[key]);
  const own = Number(athlete.birthYear);
  if (!meta || pbSec === null || barajSec_(state, own, meta[2]) === null) return null;
  const years = (state.benchmarks || []).map(b => Number(b.year)).filter(y => y <= own).sort((a, b) => b - a);
  let passed = null;
  for (const year of years) {
    const sec = barajSec_(state, year, meta[2]);
    if (sec === null) continue;
    if (pbSec > sec) return { key, year, sec, pbSec, diff: pbSec - sec, passed, own };
    passed = { year, sec };
  }
  return { key, done: true, pbSec, passed, own };
}

export function getGapEntries(state, athlete) {
  return ownAgeGaps_(state, athlete).map(g => {
    if (g.text !== 'Hedef') return g;
    const meta = EVENT_META.find(e => normalizeEventLabel(e[1]) === g.lbl);
    const next = meta && getNextBaraj(state, athlete, meta[0]);
    // Bir üst barajı yoksa (en büyük yaş grubu) ya da PB girilmemişse "Hedef" kalır
    if (!next || !next.passed) return g;
    if (next.done) return next.passed.year === next.own ? g : { ...g, text: 'Tüm barajlar geçildi 🏆' };
    return { ...g, text: `${next.year} barajı için ${fmtDiff_(next.diff)} sn kaldı` };
  });
}

function ownAgeGaps_(state, athlete) {
  if (Array.isArray(athlete.gaps) && athlete.gaps.length) return athlete.gaps.map(g => ({ lbl: normalizeEventLabel(g.lbl || g.key), text: g.text, cls: g.cls || '' }));
  const bench = (state.benchmarks || []).find(b => Number(b.year) === Number(athlete.birthYear));
  const zones = athlete.zones || {}, pbs = athlete.pbs || athlete.personalBests || athlete.pb || {};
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
export function getDefaultStrongStroke(athlete) {
  const zones = (athlete && athlete.zones) || {};
  const greens = [];
  const yellows = [];
  EVENT_META.forEach(([key, rawLbl]) => {
    const lbl = normalizeEventLabel(rawLbl);
    const cls = zoneKind(zones[key]).cls;
    if (cls === 'YESIL') greens.push(lbl);
    else if (cls === 'SARI') yellows.push(lbl);
  });
  if (greens.length >= 2) return `${greens[0]} & ${greens[1]} Yıldızı`;
  if (greens.length === 1) return `${greens[0]} Yıldızı`;
  if (yellows.length >= 1) return `${yellows[0]} Adayı`;
  return 'Havuzun Enerjisi';
}
function getAthleteScience(athlete) {
  return computeScienceMetrics((athlete && (athlete.science || athlete.science_json)) || {});
}
function renderScienceBadgesHtml(sci) {
  const chips = [];
  if (sci.swolf !== null) {
    chips.push(`<span class="sci-chip sci-info">SWOLF ${sci.swolf}</span>`);
  }
  if (sci.projStrokes50 !== null && sci.projStrokes100 !== null) {
    chips.push(`<span class="sci-chip sci-info">50/100m Tahmin ${sci.projStrokes50}/${sci.projStrokes100}</span>`);
  }
  if (sci.restHr !== null) {
    const ctxLbl = getHrContextLabel(sci.hrContext);
    const cls = sci.hrAnomaly ? 'sci-alert' : 'sci-info';
    chips.push(`<span class="sci-chip ${cls}">${escapeHtml(ctxLbl)} RHR ${sci.restHr}</span>`);
  }
  if (sci.hrDelta1m !== null) {
    const cls = sci.hrAnomaly ? 'sci-alert' : (sci.hrDelta1m >= 25 ? 'sci-ok' : 'sci-warn');
    chips.push(`<span class="sci-chip ${cls}">1dk ↓${sci.hrDelta1m}</span>`);
  }
  if (!chips.length) return '';
  return `<div class="sci-badges">${chips.join('')}</div>`;
}
function renderTechScienceBoxHtml(sci) {
  const fmt = (v, suffix = '') => (v !== null && v !== undefined && v !== '' ? `${v}${suffix}` : '—');
  const kpi = (label, val, tone = '') => {
    const isEmpty = val === '—';
    return `<div class="sci-kpi${isEmpty ? ' is-empty' : ''}${tone ? ' ' + tone : ''}"><span>${label}</span><strong>${escapeHtml(val)}</strong></div>`;
  };
  const projText = sci.projStrokes50 !== null && sci.projStrokes100 !== null
    ? `${sci.projStrokes50}/${sci.projStrokes100}`
    : '—';
  const metaText = `${sci.stroke || 'Serbest'} · ${getPushTypeLabel(sci.pushType)}`;
  return (
    `<div class="summary-box sci-box">` +
      `<div class="sci-card-head">` +
        `<b>Teknik &amp; Kulaç</b>` +
        `<span class="sci-meta-tag">${escapeHtml(metaText)}</span>` +
      `</div>` +
      `<div class="sci-kpi-grid sci-kpi-2x2">` +
        kpi('25m', fmt(sci.pool25TimeSec, 's')) +
        kpi('Kulaç', fmt(sci.strokes25)) +
        kpi('DPS', fmt(sci.dps, 'm')) +
        kpi('SWOLF', fmt(sci.swolf)) +
      `</div>` +
      `<div class="sci-card-foot">` +
        `<span>50/100m: <b>${escapeHtml(projText)}</b></span>` +
        (sci.measuredAt ? `<span>${escapeHtml(sci.measuredAt)}</span>` : '') +
      `</div>` +
    `</div>`
  );
}
function renderHrScienceBoxHtml(sci) {
  const fmt = (v, suffix = '') => (v !== null && v !== undefined && v !== '' ? `${v}${suffix}` : '—');
  const kpi = (label, val, tone = '') => {
    const isEmpty = val === '—';
    return `<div class="sci-kpi${isEmpty ? ' is-empty' : ''}${tone ? ' ' + tone : ''}"><span>${label}</span><strong>${escapeHtml(val)}</strong></div>`;
  };
  const recTone = sci.hrAnomaly
    ? 'is-alert'
    : (sci.hrDelta1m !== null && sci.hrDelta1m >= 25 ? 'is-ok' : '');
  const footHtml = sci.splitFatigueNote
    ? `<span>${escapeHtml(sci.splitFatigueNote)}</span>`
    : (sci.measuredAt
        ? `<span>Ölçüm: ${escapeHtml(sci.measuredAt)}</span>`
        : `<span>Henüz nabız kaydı yok.</span>`);
  return (
    `<div class="summary-box sci-box">` +
      `<div class="sci-card-head">` +
        `<b>Nabız &amp; Toparlanma</b>` +
        `<span class="sci-meta-tag">${escapeHtml(getHrContextLabel(sci.hrContext))}</span>` +
      `</div>` +
      `<div class="sci-kpi-grid sci-kpi-3">` +
        kpi('Dinlenik', fmt(sci.restHr)) +
        kpi('200m Max', fmt(sci.maxHr200)) +
        kpi('1dk ↓', fmt(sci.hrDelta1m), recTone) +
      `</div>` +
      `<div class="sci-card-foot">${footHtml}</div>` +
    `</div>`
  );
}
function renderParentScienceBoxHtml(sci) {
  const summary = buildParentScienceSummary(sci);
  if (!summary) return '';
  return `<div class="summary-box sci-parent-box">` +
    `<b class="sci-label-bordo">Bilimsel Durum Özeti</b>` +
    `<span>${escapeHtml(summary.lead)}</span>` +
    (summary.chips.length ? `<div class="sci-badges">${summary.chips.map(c => `<span class="sci-chip sci-info">${escapeHtml(c)}</span>`).join('')}</div>` : '') +
    (summary.measuredAt ? `<span style="color:var(--muted);">Ölçüm Tarihi: ${escapeHtml(summary.measuredAt)}</span>` : '') +
    `</div>`;
}
function renderAnthroBoxHtml(sci) {
  const summary = buildAnthroSummary(sci);
  if (!summary) return '';
  const dateLine = summary.measuredAt
    ? `<div class="sci-card-foot"><span>Ölçüm: ${escapeHtml(summary.measuredAt)}${summary.prevMeasuredAt ? ` · Önceki: ${escapeHtml(summary.prevMeasuredAt)}` : ''}</span></div>`
    : '';
  return `<div class="summary-box sci-box">` +
    `<div class="sci-card-head"><b>Antropometrik Gelişim</b></div>` +
    `<div class="sci-badges">${summary.chips.map(c => `<span class="sci-chip sci-${escapeHtml(c.tone || 'info')}">${escapeHtml(c.label)}</span>`).join('')}</div>` +
    dateLine +
    `</div>`;
}
function getMetricPoints_(athlete, sci, metricDef) {
  const history = Array.isArray(athlete.history) ? athlete.history : [];
  const points = [];
  history.forEach(h => {
    if (!h || !h.date) return;
    if (metricDef.type === 'height') {
      const val = Number(h.anthro && h.anthro.heightCm);
      if (Number.isFinite(val) && val > 0) {
        points.push({ date: h.date, value: val, display: `${val} cm` });
      }
    } else {
      const raw = h.pbs && h.pbs[metricDef.key];
      const sec = parseSec(raw);
      if (sec !== null) {
        points.push({ date: h.date, value: sec, display: formatSecShort_(sec) });
      }
    }
  });
  if (!points.length) {
    if (metricDef.type === 'height') {
      const curH = sci && sci.anthro && sci.anthro.heightCm;
      if (curH) {
        points.push({ date: sci.anthro.measuredAt || 'Güncel', value: curH, display: `${curH} cm` });
      }
    } else {
      const rawPbs = athlete.pbs || athlete.personalBests || athlete.pb || {};
      const sec = parseSec(rawPbs[metricDef.key]);
      if (sec !== null) {
        points.push({ date: 'Güncel', value: sec, display: formatSecShort_(sec) });
      }
    }
  }
  return points;
}
function renderProgressChartBoxHtml(state, athlete, sci, isCoach) {
  let activeKey = state.chartMetric || '';
  if (!CHART_METRICS.some(m => m.key === activeKey)) {
    const firstWithData = CHART_METRICS.find(m => getMetricPoints_(athlete, sci, m).length > 0);
    activeKey = firstWithData ? firstWithData.key : '50ser';
  }
  const activeDef = CHART_METRICS.find(m => m.key === activeKey) || CHART_METRICS[0];
  const points = getMetricPoints_(athlete, sci, activeDef);

  let deltaHtml = '';
  if (points.length >= 2) {
    const first = points[0].value;
    const last = points[points.length - 1].value;
    const diff = last - first;
    if (activeDef.type === 'time') {
      if (diff < -0.005) {
        deltaHtml = `<span class="chart-delta ok">${diff.toFixed(2)} sn gelişim</span>`;
      } else if (diff > 0.005) {
        deltaHtml = `<span class="chart-delta warn">+${diff.toFixed(2)} sn</span>`;
      } else {
        deltaHtml = `<span class="chart-delta">Sabit</span>`;
      }
    } else {
      const sign = diff > 0 ? '+' : '';
      deltaHtml = `<span class="chart-delta ${diff >= 0 ? 'ok' : 'warn'}">${sign}${diff.toFixed(1)} cm</span>`;
    }
  }

  let bodyHtml = '';
  if (points.length === 0) {
    bodyHtml = `<div class="chart-empty">Bu branş için henüz kayıtlı ölçüm yok.</div>`;
  } else if (points.length === 1) {
    bodyHtml = `<div class="chart-empty">İlk ölçüm kayıtlı: <strong>${escapeHtml(points[0].display)}</strong> (${escapeHtml(formatShortDate_(points[0].date))}). İkinci ölçüm girildiğinde gelişim çizgisi oluşacak.</div>`;
  } else {
    const W = 520, H = 152, padL = 36, padR = 36, padT = 28, padB = 28;
    const vals = points.map(p => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = maxV - minV || 1;
    const coords = points.map((p, idx) => {
      const x = padL + (idx * (W - padL - padR)) / Math.max(1, points.length - 1);
      const ratio = (p.value - minV) / span;
      const y = activeDef.type === 'time'
        ? padT + ratio * (H - padT - padB)
        : (H - padB) - ratio * (H - padT - padB);
      return { ...p, x, y };
    });

    const linePts = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPts = `${coords[0].x.toFixed(1)},${H - padB} ${linePts} ${coords[coords.length - 1].x.toFixed(1)},${H - padB}`;
    const strokeColor = activeDef.type === 'height' ? '#34d399' : '#38bdf8';

    const nodesHtml = coords.map((c, idx) => {
      const isEdge = idx === 0 || idx === coords.length - 1;
      const showVal = points.length <= 6 || isEdge;
      const showDate = points.length <= 6 || isEdge || idx === Math.floor(points.length / 2);
      return (
        `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isEdge ? 4.5 : 3.5}" fill="${strokeColor}" stroke="#0b1220" stroke-width="2" />` +
        (showVal ? `<text x="${c.x.toFixed(1)}" y="${(c.y - 10).toFixed(1)}" text-anchor="middle" fill="#e2e8f0" font-size="11" font-weight="700">${escapeHtml(c.display)}</text>` : '') +
        (showDate ? `<text x="${c.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="10">${escapeHtml(formatShortDate_(c.date))}</text>` : '')
      );
    }).join('');

    bodyHtml =
      `<div class="progress-svg-wrap">` +
        `<svg viewBox="0 0 ${W} ${H}" class="progress-svg" role="img" aria-label="${escapeHtml(activeDef.label)} gelişim grafiği">` +
          `<line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="rgba(148,163,184,0.22)" stroke-width="1" />` +
          `<polygon points="${areaPts}" fill="${activeDef.type === 'height' ? 'rgba(52,211,153,0.14)' : 'rgba(56,189,248,0.14)'}" />` +
          `<polyline points="${linePts}" fill="none" stroke="${strokeColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` +
          nodesHtml +
        `</svg>` +
      `</div>`;
  }

  const tabsHtml = CHART_METRICS.map(m =>
    `<button type="button" class="chart-tab${m.key === activeDef.key ? ' active' : ''}" data-chart-metric="${m.key}">${m.label}</button>`
  ).join('');

  let sciInlineHtml = '';
  if (!isCoach) {
    const parentSci = buildParentScienceSummary(sci);
    if (parentSci && parentSci.chips.length) {
      sciInlineHtml = `<div class="chart-sci-footer"><span class="hint">Bilimsel Özet:</span><div class="sci-badges">${parentSci.chips.map(c => `<span class="sci-chip sci-info">${escapeHtml(c)}</span>`).join('')}</div></div>`;
    }
  }

  return (
    `<div class="summary-box progress-chart-box">` +
      `<div class="chart-head">` +
        `<b>📈 Sezon Gelişim Grafiği</b>` +
        deltaHtml +
      `</div>` +
      `<div class="chart-tabs">${tabsHtml}</div>` +
      bodyHtml +
      sciInlineHtml +
    `</div>`
  );
}
function countRosterZoneKinds_(athlete) {
  const zones = (athlete && athlete.zones) || {};
  let green = 0;
  let yellow = 0;
  EVENT_META.forEach(([key]) => {
    const cls = zoneKind(zones[key]).cls;
    if (cls === 'YESIL') green++;
    else if (cls === 'SARI') yellow++;
  });
  return { green, yellow };
}
export function renderParentRosterHtml(state, athletes, ownAccessCode = '') {
  const ownCode = String(ownAccessCode || '').trim().toUpperCase();
  const list = Array.isArray(athletes) ? athletes : [];
  if (!list.length) return '';

  const enriched = list.map(a => {
    const code = String(a.accessCode || '').trim().toUpperCase();
    const isOwn = Boolean(ownCode && code === ownCode);
    const star = calcStarSystem(state, a);
    const zoneCounts = countRosterZoneKinds_(a);
    return { athlete: a, isOwn, star, zoneCounts };
  });

  enriched.sort((a, b) => {
    if (a.isOwn !== b.isOwn) return a.isOwn ? -1 : 1;
    if (b.star.stars !== a.star.stars) return b.star.stars - a.star.stars;
    if (b.zoneCounts.green !== a.zoneCounts.green) return b.zoneCounts.green - a.zoneCounts.green;
    if (b.zoneCounts.yellow !== a.zoneCounts.yellow) return b.zoneCounts.yellow - a.zoneCounts.yellow;
    return String(a.athlete.name || '').localeCompare(String(b.athlete.name || ''), 'tr', { sensitivity: 'base' });
  });

  const rows = enriched.map(({ athlete: a, isOwn, star }) => {
    const ownBadgeHtml = isOwn ? `<span class="own-roster-tag">Senin Sporcun</span>` : '';
    const starsHtml = Array.from({ length: 5 }, (_, i) =>
      `<span class="${i < star.stars ? 'star-on' : 'star-off'}">${i < star.stars ? '★' : '☆'}</span>`
    ).join('');
    const zonesHtml = EVENT_META.map(([key, rawLbl]) => {
      const lbl = normalizeEventLabel(rawLbl);
      const zk = zoneKind(a.zones && a.zones[key]);
      return `<span class="z z-${zk.cls}">${lbl} ${zk.label}</span>`;
    }).join('');

    return (
      `<div class="parent-roster-row${isOwn ? ' is-own' : ''}">` +
        `<div class="parent-roster-person">${renderAvatarHtml(a)}<span class="parent-roster-name">${escapeHtml(a.name || '')}</span>${ownBadgeHtml}</div>` +
        `<div class="zones parent-roster-zones">${zonesHtml}</div>` +
        `<span class="parent-roster-stars" title="${escapeHtml(star.hint)}">${starsHtml}</span>` +
      `</div>`
    );
  }).join('');

  return (
    `<section class="card parent-roster-card" aria-label="Takım Stil ve Yıldız Listesi">` +
      `<div class="parent-roster-hero">` +
        `<div class="parent-roster-title-wrap">` +
          `<div class="parent-roster-kicker">⭐ TAKIM STİL &amp; YILDIZ SIRALAMASI</div>` +
          `<div class="parent-roster-sub">Baraj ve üst yaş performansına göre güncel liste</div>` +
        `</div>` +
        `<span class="parent-roster-count">${enriched.length} Sporcu</span>` +
      `</div>` +
      `<div class="parent-roster-head">` +
        `<span>Sporcu</span>` +
        `<span>Branş &amp; Barajlar</span>` +
        `<span>Yıldız</span>` +
      `</div>` +
      `<div class="parent-roster-body">${rows}</div>` +
    `</section>`
  );
}
export function renderAthleteCardHtml(state, a, isCoach, isFocus) {
  const entries = Object.entries(a.zones || {});
  const attInfo = getAttendanceInfo(a.attendance);
  const focusNote = getFocusNote(state, a);
  const sci = getAthleteScience(a);
  const lowLabel = (attInfo.badge && !/takip gerekli/i.test(attInfo.badge)) ? attInfo.badge : 'Devamlılık Desteklenmeli';
  const actionBtn = isCoach
    ? `<button type="button" class="mini primary" data-edit-name="${escapeHtml(a.name)}">Düzenle</button>`
    : `<span class="pill">${escapeHtml(a.accessCode || '')}</span>`;
  const gaps = getGapEntries(state, a);
  const gapMap = new Map(gaps.map(g => [normalizeEventLabel(g.lbl), g]));
  const rawPbs = a.pbs || a.personalBests || a.pb || null;
  const pbHtml = (isFocus && rawPbs)
    ? `<div class="pb-grid">${EVENT_META.map(([k, rawLbl]) => {
        const lbl = normalizeEventLabel(rawLbl);
        const val = cleanTime(rawPbs[k]);
        const cls = val === '—' ? 'empty' : (zoneKind(a.zones && a.zones[k]).cls ? 'z-' + zoneKind(a.zones && a.zones[k]).cls : '');
        const gap = gapMap.get(lbl);
        const gapText = gap && gap.text ? gap.text : '';
        const gapCls = gap && gap.cls ? gap.cls : '';
        return `<span class="pb-chip ${cls}"><b>${lbl}</b><span>${val}${gapText ? `<small class="pb-gap ${gapCls}">${escapeHtml(gapText)}</small>` : ''}</span></span>`;
      }).join('')}</div>`
    : '';
  const zonesHtml = (!isFocus && !isCoach && entries.length)
    ? `<div class="zones">${entries.map(([k, v]) => { const zk = zoneKind(v); return `<span class="z z-${zk.cls}">${normalizeEventLabel(k)} ${zk.label}</span>`; }).join('')}</div>`
    : '';
  const nameEl = isFocus
    ? `<strong class="athlete-name" style="font-size:20px;">${escapeHtml(a.name)}</strong>`
    : `<button type="button" class="name-link athlete-name" data-focus-name="${escapeHtml(a.name)}">${escapeHtml(a.name)}</button>`;
  // Antrenör listesi sade görünüm: stil kutularında doğrudan PB değerleri, odak ve aylık geçmiş yalnızca sporcu kartında
  const isCoachList = isCoach && !isFocus;
  const coachPbHtml = isCoachList
    ? `<div class="pb-mini-grid">${EVENT_META.map(([k, rawLbl]) => {
        const lbl = normalizeEventLabel(rawLbl);
        const val = cleanTime(rawPbs && rawPbs[k]);
        const cls = val === '—' ? 'empty' : `z-${zoneKind(a.zones && a.zones[k]).cls}`;
        const gap = gapMap.get(lbl);
        const gapHtml = gap && gap.text ? `<small class="pb-gap ${gap.cls || ''}">${escapeHtml(gap.text)}</small>` : '';
        return `<span class="pb-mini ${cls}"><b>${lbl}</b><span>${escapeHtml(val)}</span>${gapHtml}</span>`;
      }).join('')}</div>`
    : '';
  const star = calcStarSystem(state, a);
  const starHtml = `<div class="star-meter"><span class="star-glyphs">${Array.from({ length: 5 }, (_, i) => `<span class="${i < star.stars ? 'star-on' : 'star-off'}">${i < star.stars ? '★' : '☆'}</span>`).join('')}</span><span class="star-hint">· ${escapeHtml(star.hint)}</span></div>`;
  const cycleLabel = attInfo.cycleStart || state.attendanceCycleStart || '';
  const anthroHtml = renderAnthroBoxHtml(sci);
  const chartHtml = isFocus ? renderProgressChartBoxHtml(state, a, sci, isCoach) : '';
  const badgesHtml = isFocus ? renderBadgesBoxHtml(state, a, star, attInfo) : '';
  const monthlyHistoryFocusHtml = renderMonthlyHistoryHtml_(attInfo, false);
  const monthlyHistoryCompactHtml = (!isFocus && !isCoach) ? renderMonthlyHistoryHtml_(attInfo, true) : '';
  const summaryHtml = isFocus
    ? `<div class="focus-summary">` +
        `<div class="summary-box sci-box">` +
          `<div class="sci-card-head"><b>Devamlılık Özeti</b>${renderAttendanceBadgeHtml(attInfo, lowLabel)}</div>` +
          `${renderColoredCountsHtml(attInfo)}` +
          `<div class="sci-card-foot">` +
            `<span>Son: ${escapeHtml(attInfo.lastDate || 'Kayıt yok')}</span>` +
            (cycleLabel ? `<span>Dönem: ${escapeHtml(cycleLabel)}</span>` : '') +
          `</div>` +
          monthlyHistoryFocusHtml +
        `</div>` +
        anthroHtml +
        (isCoach ? renderTechScienceBoxHtml(sci) : '') +
        (isCoach ? renderHrScienceBoxHtml(sci) : '') +
        chartHtml +
        badgesHtml +
      `</div>`
    : (!isCoach ? `${renderParentScienceBoxHtml(sci)}${anthroHtml}` : '');
  const shareBox = (isCoach && isFocus)
    ? `<div class="row share-row" style="padding-top:6px;border-top:1px solid rgba(255,255,255,.08);"><button type="button" class="mini primary" data-png-name="${escapeHtml(a.name)}">PNG İndir</button><button type="button" class="mini" data-bday-name="${escapeHtml(a.name)}">🎂 Doğum Günü PNG</button><button type="button" class="mini success" data-wp-name="${escapeHtml(a.name)}">WhatsApp Kod Gönder</button></div>`
    : '';
  const scienceBadgesHtml = (!isFocus && isCoach) ? renderScienceBadgesHtml(sci) : '';
  return `<div class="${isFocus ? 'focus-card' : 'athlete'}"><div class="row"><div class="athlete-head">${renderAvatarHtml(a)}${nameEl}</div><span class="pill">${a.birthYear}</span></div>${focusNote && !isCoachList ? `<div class="focus-note">🎯 Odak: ${escapeHtml(focusNote)}</div>` : ''}${starHtml}${pbHtml}${summaryHtml}${coachPbHtml}${zonesHtml}${monthlyHistoryCompactHtml}${scienceBadgesHtml}<div class="row" style="font-size:12px;color:var(--muted);"><span></span>${actionBtn}</div>${shareBox}</div>`;
}

function roundRectPath_(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLinesMax_(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines) break;
      current = words[i];
    }
  }
  if (lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.length > 1) {
    const lastIdx = maxLines - 1;
    let last = lines[lastIdx];
    const rebuilt = lines.slice(0, -1).join(' ') + ' ' + current;
    if (ctx.measureText(rebuilt).width > maxWidth && lines.join(' ') !== String(text || '').trim()) {
      while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 1) {
        last = last.slice(0, -1);
      }
      lines[lastIdx] = `${last}…`;
    }
  }
  return lines;
}

function loadImageSafe_(src) {
  return new Promise(resolve => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawConfetti_(ctx) {
  const dots = [
    [110, 150, '#fbbf24', 7], [220, 120, '#38bdf8', 5], [880, 130, '#f472b6', 6],
    [965, 190, '#34d399', 7], [92, 420, '#a78bfa', 5], [985, 470, '#fb923c', 6],
    [130, 740, '#38bdf8', 6], [950, 780, '#fcd34d', 7], [240, 910, '#f472b6', 5],
    [830, 920, '#34d399', 6]
  ];
  ctx.save();
  dots.forEach(([x, y, color, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });
  ctx.restore();
}

function drawAvatarWithRing_(ctx, img, initials, cx, cy, radius, ringColor, glowColor) {
  if (glowColor) {
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 1.65);
    glow.addColorStop(0, glowColor);
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (img) {
    ctx.drawImage(img, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, cx, cy + 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 5;
  ctx.stroke();
}

export async function downloadSharePng(state, name, options = {}) {
  const a = (state.athletes || []).find(item => item.name === name);
  if (!a) return;

  const isBirthday = Boolean(options.birthday);
  const font = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const avatarImg = await loadImageSafe_(getAvatarUrl(a));
  const initials = getInitials(a.name);
  const todayText = new Date().toLocaleDateString('tr-TR');

  if (isBirthday) {
    const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0, '#09152b');
    bg.addColorStop(0.5, '#132347');
    bg.addColorStop(1, '#261d38');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    roundRectPath_(ctx, 38, 38, 1004, 1004, 34);
    ctx.fillStyle = 'rgba(19, 29, 51, 0.92)';
    ctx.fill();

    const topBar = ctx.createLinearGradient(38, 38, 1042, 38);
    topBar.addColorStop(0, '#f59e0b');
    topBar.addColorStop(0.5, '#fbbf24');
    topBar.addColorStop(1, '#ea580c');
    ctx.save();
    roundRectPath_(ctx, 38, 38, 1004, 16, 12);
    ctx.fillStyle = topBar;
    ctx.fill();
    ctx.restore();

    drawConfetti_(ctx);

    roundRectPath_(ctx, 310, 82, 460, 48, 24);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fcd34d';
    ctx.font = `800 22px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText('🎂 DOĞUM GÜNÜ KUTLAMASI 🎂', 540, 114);
    ctx.textAlign = 'left';

    drawAvatarWithRing_(ctx, avatarImg, initials, 540, 232, 74, '#fbbf24', 'rgba(251, 191, 36, 0.35)');

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.font = `900 46px ${font}`;
    ctx.fillText('Mutlu Yıllar!', 540, 358);

    const subGrad = ctx.createLinearGradient(300, 380, 780, 412);
    subGrad.addColorStop(0, '#fbbf24');
    subGrad.addColorStop(0.5, '#fb923c');
    subGrad.addColorStop(1, '#f472b6');
    ctx.fillStyle = subGrad;
    ctx.font = `800 29px ${font}`;
    ctx.fillText('Doğum Günün Kutlu Olsun!', 540, 404);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 36px ${font}`;
    ctx.fillText(String(a.name || ''), 540, 458);

    const bday = getBirthdayInfo(a);
    const ageBadgeText = bday ? `${bday.turningAge}. Yaşına Giriyor` : `${a.birthYear || '—'} Doğumlu`;
    ctx.font = `700 22px ${font}`;
    const ageW = ctx.measureText(ageBadgeText).width + 40;
    roundRectPath_(ctx, 540 - ageW / 2, 478, ageW, 40, 20);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.2)';
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(ageBadgeText, 540, 505);
    ctx.textAlign = 'left';

    const strongStroke = String(options.strongStroke || '').trim() || getDefaultStrongStroke(a);
    const focusNote = getFocusNote(state, a);
    const wishText = String(options.customWish || '').trim() || focusNote || BIRTHDAY_WISHES[0];
    const wishLines = wrapLinesMax_(ctx, wishText, 820, 2);

    const att = getAttendanceInfo(a.attendance);
    const badgeLabel = focusNote ? `${att.badge} · 🎯 ${focusNote}` : att.badge;

    roundRectPath_(ctx, 84, 542, 912, 108, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.fillStyle = '#fcd34d';
    ctx.font = `700 18px ${font}`;
    ctx.fillText('1. EN GÜÇLÜ KULAÇ', 116, 578);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 26px ${font}`;
    ctx.fillText(`🏊 ${strongStroke}`, 116, 618);

    roundRectPath_(ctx, 84, 668, 912, 132, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = `700 18px ${font}`;
    ctx.fillText('2. YENİ SEZON DİLEĞİ', 116, 704);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = `600 24px ${font}`;
    ctx.fillText(`✨ ${wishLines[0] || ''}`, 116, 740);
    if (wishLines[1]) ctx.fillText(wishLines[1], 116, 774);

    roundRectPath_(ctx, 84, 818, 912, 106, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = `700 18px ${font}`;
    ctx.fillText('3. TAKIM ROZETİ', 116, 854);
    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 24px ${font}`;
    ctx.fillText('★★★★★', 116, 892);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 23px ${font}`;
    const labelText = wrapLinesMax_(ctx, badgeLabel, 660, 1)[0] || badgeLabel;
    ctx.fillText(`· ${labelText}`, 262, 892);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 20px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText(COACH_SIGNATURE, 540, 992);
    ctx.textAlign = 'left';
  } else {
    const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0, '#0b1220');
    bg.addColorStop(1, '#131d33');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    roundRectPath_(ctx, 38, 38, 1004, 1004, 34);
    ctx.fillStyle = 'rgba(19, 29, 51, 0.9)';
    ctx.fill();

    const topBar = ctx.createLinearGradient(38, 38, 1042, 38);
    topBar.addColorStop(0, '#0ea5e9');
    topBar.addColorStop(1, '#38bdf8');
    ctx.save();
    roundRectPath_(ctx, 38, 38, 1004, 16, 12);
    ctx.fillStyle = topBar;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = `700 20px ${font}`;
    ctx.fillText('YÜZME TAKİP • SPORCU KARTI', 80, 104);
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(todayText, 1000, 104);
    ctx.textAlign = 'left';

    drawAvatarWithRing_(ctx, avatarImg, initials, 144, 212, 62, '#38bdf8', null);
    const att = getAttendanceInfo(a.attendance);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 38px ${font}`;
    ctx.fillText(String(a.name || ''), 232, 198);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 22px ${font}`;
    ctx.fillText(`Doğum Yılı: ${a.birthYear || '—'} • Katılım: ${att.badge} (%${att.pct})`, 232, 242);

    let nextY = 304;
    const focusNote = getFocusNote(state, a);
    if (focusNote) {
      roundRectPath_(ctx, 80, 296, 920, 62, 14);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fcd34d';
      ctx.font = `700 22px ${font}`;
      ctx.fillText(`Odak: ${wrapLinesMax_(ctx, focusNote, 860, 1)[0] || focusNote}`, 106, 335);
      nextY = 384;
    }

    const gaps = getGapEntries(state, a);
    const gapMap = new Map(gaps.map(g => [g.lbl, g]));
    EVENT_META.forEach(([key, rawLbl], idx) => {
      const lbl = normalizeEventLabel(rawLbl);
      const zk = zoneKind(a.zones && a.zones[key]);
      const gap = gapMap.get(lbl) || { text: '—', cls: '' };
      const y = nextY + idx * 96;

      roundRectPath_(ctx, 80, y, 920, 80, 16);
      ctx.fillStyle = 'rgba(11, 18, 32, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 24px ${font}`;
      ctx.fillText(lbl, 108, y + 49);

      ctx.fillStyle = zk.cls === 'YESIL' ? '#6ee7b7' : zk.cls === 'SARI' ? '#fcd34d' : zk.cls === 'KIRMIZI' ? '#fca5a5' : '#94a3b8';
      ctx.font = `700 22px ${font}`;
      ctx.fillText(zk.label, 255, y + 49);

      ctx.fillStyle = gap.cls === 'ok' ? '#6ee7b7' : gap.cls === 'warn' ? '#fcd34d' : '#cbd5e1';
      ctx.font = `600 21px ${font}`;
      ctx.fillText(gap.text, 435, y + 49);

      const pbs = a.pbs || a.personalBests || a.pb;
      if (pbs) {
        ctx.fillStyle = '#7dd3fc';
        ctx.textAlign = 'right';
        ctx.font = `700 22px ${font}`;
        ctx.fillText(`PB: ${cleanTime(pbs[key])}`, 972, y + 49);
        ctx.textAlign = 'left';
      }
    });

    const star = calcStarSystem(state, a);
    const badgeInfo = computeAthleteBadges(state, a, star, att);
    const unlockedBadges = badgeInfo.badges.filter(b => b.unlocked);
    const badgesY = nextY + EVENT_META.length * 96 + 4;

    roundRectPath_(ctx, 80, badgesY, 920, 92, 16);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fcd34d';
    ctx.font = `700 18px ${font}`;
    ctx.fillText('🏅 BAŞARI DUVARI', 108, badgesY + 34);

    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'right';
    ctx.font = `700 18px ${font}`;
    ctx.fillText(`Kazanılan: ${badgeInfo.unlockedCount} / ${badgeInfo.totalCount}`, 972, badgesY + 34);
    ctx.textAlign = 'left';

    if (unlockedBadges.length) {
      const badgeLine = unlockedBadges.map(b => `${b.icon} ${b.title}`).join('  •  ');
      ctx.fillStyle = '#f1f5f9';
      ctx.font = `600 20px ${font}`;
      ctx.fillText(wrapLinesMax_(ctx, badgeLine, 864, 1)[0] || badgeLine, 108, badgesY + 69);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 20px ${font}`;
      ctx.fillText('İlk rozetini açmak için antrenman ve hedeflere devam!', 108, badgesY + 69);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 20px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText(COACH_SIGNATURE, 540, 992);
    ctx.textAlign = 'left';
  }

  const slug = String(name || 'sporcu').toLowerCase().replace(/[^a-z0-9ğüşöçı]+/gi, '-').replace(/^-|-$/g, '');
  const link = document.createElement('a');
  link.download = `${slug}-${isBirthday ? 'dogum-gunu' : 'kart'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

const GOAL_NAMES = { '50ser': '50 Serbest', '100ser': '100 Serbest', '50sirt': '50 Sırtüstü', '100sirt': '100 Sırtüstü', '50kur': '50 Kurbağalama' };

// Çubuk: son geçilen barajdan (yoksa hedefin %30 gerisinden) sıradaki baraja ne kadar yaklaşıldı
function goalPercent_(n) {
  const start = n.passed ? n.passed.sec : n.sec * 1.3;
  const p = (start - n.pbSec) / (start - n.sec) * 100;
  return Math.round(Math.min(98, Math.max(4, p || 0)));
}

function goalRow_(n, main) {
  const name = GOAL_NAMES[n.key];
  const title = n.done
    ? `${name}: tüm barajlar geçildi 🏆`
    : n.year === n.own
      ? `${name} barajına ${fmtDiff_(n.diff)} sn kaldı`
      : `${name}: ${n.year} barajı için ${fmtDiff_(n.diff)} sn kaldı`;
  const pct = n.done ? 100 : goalPercent_(n);
  return `<div class="goal-row${main ? ' goal-main' : ''}">` +
    `<div class="goal-title">${escapeHtml(title)}</div>` +
    `<div class="goal-bar"><i style="width:${pct}%"></i></div>` +
    `<div class="goal-meta"><span>Rekorun ${escapeHtml(formatGoalTime_(n.pbSec))}</span>` +
    `<span>${n.done ? '' : `Hedef ${escapeHtml(formatGoalTime_(n.sec))}`}</span></div></div>`;
}

function formatGoalTime_(sec) {
  const total = Math.round(sec * 100) / 100;
  const m = Math.floor(total / 60);
  return `${String(m).padStart(2, '0')}:${(total - m * 60).toFixed(2).padStart(5, '0')}`;
}

// Ana sayfadaki "Benim Hedefim" kartı; athlete yoksa gizlenir
export function renderGoalCard(state, athlete) {
  const mount = document.getElementById('goalMount');
  if (!mount) return;
  const open = Boolean(mount.querySelector('details[open]'));
  const list = athlete ? EVENT_META.map(([key]) => getNextBaraj(state, athlete, key)).filter(Boolean) : [];
  mount.classList.toggle('hidden', !list.length);
  if (!list.length) { mount.innerHTML = ''; return; }
  // En yakın hedef (süreye oranla en küçük fark) büyük gösterilir
  list.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.diff / a.sec) - (b.diff / b.sec));
  const [first, ...rest] = list;
  const passedNote = !first.done && first.passed ? `<div class="goal-badge">✓ ${first.passed.year} barajını geçtin, sıradaki ${first.year}</div>` : '';
  mount.innerHTML = `<div class="goal-card"><div class="goal-head">🎯 Benim Hedefim</div>${passedNote}${goalRow_(first, true)}` +
    (rest.length ? `<details${open ? ' open' : ''}><summary>Diğer stiller (${rest.length})</summary>${rest.map(n => goalRow_(n, false)).join('')}</details>` : '') +
    `</div>`;
}

const WEEK_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

// Program günlerine göre bugünden itibaren ilk ders
function nextLesson_(athlete) {
  const days = String(athlete.programDays || '').split(/[,\n;]+/).map(x => x.trim().toLocaleLowerCase('tr-TR')).filter(Boolean);
  if (!days.length) return null;
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const name = WEEK_DAYS[d.getDay()];
    if (days.includes(name.toLocaleLowerCase('tr-TR'))) {
      return { label: i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : name, date: `${d.getDate()} ${TR_MONTHS[d.getMonth()]}` };
    }
  }
  return null;
}

// Ana sayfadaki "Haftam" kartı; athlete yoksa gizlenir
export function renderWeekCard(athlete, quiz, dryland) {
  const mount = document.getElementById('weekMount');
  if (!mount) return;
  mount.classList.toggle('hidden', !athlete);
  if (!athlete) { mount.innerHTML = ''; return; }
  const lesson = nextLesson_(athlete);
  const streak = athlete.attendance?.streak;
  const tile = (label, value, sub) => `<div class="week-tile"><span>${label}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(sub)}</small></div>`;
  const task = (target, done, text, detail) =>
    `<button type="button" class="week-task${done ? ' is-done' : ''}" data-week-go="${target}"><i>${done ? '✓' : ''}</i><span>${text}</span><small>${escapeHtml(detail)}</small></button>`;
  const tasks = [];
  if (quiz) tasks.push(task('dailyQuizMount', quiz.answered >= quiz.total, 'Bugünkü quiz', `${quiz.answered}/${quiz.total} soru`));
  if (dryland) {
    tasks.push(task('dailyDrylandMount', dryland.todayDone, 'Bugünkü kuru antrenman', dryland.todayDone ? 'tamam' : 'bekliyor'));
    tasks.push(task('dailyDrylandMount', dryland.weeklyDays >= dryland.target, 'Haftalık kuru antrenman hedefi', `${Math.min(dryland.weeklyDays, dryland.target)}/${dryland.target} gün`));
    tasks.push(task('dailyDrylandMount', dryland.surpriseDone, 'Haftanın sürpriz görevi', dryland.surpriseDone ? 'tamam' : '+50 puan'));
  }
  mount.innerHTML = `<div class="week-card"><div class="goal-head">🗓️ Haftam</div><div class="week-tiles">` +
    tile('Sıradaki ders', lesson ? lesson.label : '—', lesson ? lesson.date : 'Program girilmemiş') +
    tile('Yoklama serisi', streak > 0 ? `🔥 ${streak}` : '—', streak > 0 ? 'ders üst üste' : 'Yeni seri başlat') +
    `</div>${tasks.join('')}</div>`;
}
