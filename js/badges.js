import { EVENT_META, escapeHtml, isLaunched } from './config.js';
import { computeScienceMetrics } from './science.js';

const DEFAULT_SWOLF_TARGET = 45;
const HR_RECOVERY_TARGET = 25;

const SWOLF_BY_YEAR = [
  { years: [2012, 2013], limit: 38 },
  { years: [2014, 2015], limit: 41 },
  { years: [2016, 2017], limit: 45 },
  { years: [2018], limit: 50 },
  { years: [2019], limit: 54 }
];

function getSwolfTarget_(birthYear) {
  const year = parseInt(birthYear, 10);
  if (!Number.isFinite(year) || year <= 0) return DEFAULT_SWOLF_TARGET;
  for (const entry of SWOLF_BY_YEAR) {
    if (entry.years.includes(year)) return entry.limit;
  }
  return year >= 2020 ? 58 : 38;
}

function parseSecLocal_(val) {
  const s = String(val || '').trim();
  if (!s || s === '-' || s === '—') return null;
  const m = s.match(/(\d{1,2}):(\d{2}(?:\.\d{1,2})?)/);
  if (m) {
    const sec = Number(m[1]) * 60 + Number(m[2]);
    return Number.isFinite(sec) ? sec : null;
  }
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isGreenZone_(z) {
  const s = String(z || '').toUpperCase();
  return s.includes('YEŞ') || s.includes('YES');
}

function getQuizTotalCorrect_(state, code) {
  let best = 0;
  const list = Array.isArray(state?.quizProgress) ? state.quizProgress : [];
  const rec = list.find(x => String(x.accessCode || '').trim().toUpperCase() === code);
  if (rec) best = Math.max(best, Number(rec.totalCorrect || 0));

  try {
    const store = JSON.parse(localStorage.getItem('yt_daily_quiz_v1') || '{}') || {};
    const prof = store[`profile_${code}`];
    if (prof) best = Math.max(best, Number(prof.totalCorrect || 0));
  } catch (_) {}

  return best;
}

function getDrylandStats_(state, code) {
  let weekly = 0;
  let total = 0;

  const list = Array.isArray(state?.drylandProgress) ? state.drylandProgress : [];
  const rec = list.find(x => String(x.accessCode || '').trim().toUpperCase() === code);
  if (rec) {
    weekly = Math.max(weekly, Number(rec.weeklyDays || 0));
    total = Math.max(total, Number(rec.totalDays || 0));
  }

  const authSummary = state?.athleteAuth?.drylandSummary;
  if (authSummary && String(authSummary.accessCode || '').trim().toUpperCase() === code) {
    weekly = Math.max(weekly, Number(authSummary.weeklyDays || 0));
    total = Math.max(total, Number(authSummary.totalDays || 0));
  }

  try {
    const local = JSON.parse(localStorage.getItem(`yt_dryland_v1_${code}`) || '{}') || {};
    weekly = Math.max(weekly, Number(local.weeklyDays || 0));
    total = Math.max(total, Number(local.totalDays || 0));
  } catch (_) {}

  return { weekly, total };
}

function hasPbImprovement_(athlete) {
  const history = Array.isArray(athlete?.history) ? athlete.history : [];
  if (history.length < 2) return false;

  return EVENT_META.some(([key]) => {
    const vals = history
      .map(h => parseSecLocal_(h?.pbs?.[key]))
      .filter(v => v !== null);
    if (vals.length < 2) return false;
    const first = vals[0];
    const best = Math.min(...vals.slice(1));
    return first - best > 0.005;
  });
}

// ---- Puan ve havuz haritası ----
export const RECORD_POINTS = 50;
export const POINTS = { quiz: 10, dryland: 30, lesson: 20, surprise: 50 };
export const POOLS = [
  { at: 0, icon: '🛁', name: 'Minik Havuz' },
  { at: 200, icon: '🏖️', name: 'Mahalle Havuzu' },
  { at: 500, icon: '🏫', name: 'Okul Havuzu' },
  { at: 900, icon: '🏘️', name: 'İlçe Havuzu' },
  { at: 1500, icon: '🏙️', name: 'İl Havuzu' },
  { at: 2300, icon: '🗺️', name: 'Bölge Havuzu' },
  { at: 3300, icon: '🏟️', name: 'Olimpik Havuz' },
  { at: 4500, icon: '🌊', name: 'Okyanus' }
];

const ownCode_ = state => String(state?.athleteAuth?.accessCode || '').trim().toUpperCase();

// Sunucudan gelen ders, sürpriz ve kayıtlı rozet bilgisi (antrenör: tüm sporcular, veli: kendi sporcusu)
export function gameFor(state, code) {
  if (state?.mode === 'coach') return state.gameByCode?.[code] || null;
  return ownCode_(state) === code ? state?.game || null : null;
}

export function computePoints(state, code) {
  const game = gameFor(state, code) || {};
  if (isLaunched()) {
    // 1 Ocak'tan itibaren herkes sıfırdan başlar; sayımı sunucu yapar
    const s = game.season || { quiz: 0, dry: 0, lesson: 0, surprise: 0 };
    return { ...s, total: s.quiz * POINTS.quiz + s.dry * POINTS.dryland + s.lesson * POINTS.lesson + s.surprise * POINTS.surprise + (s.record || 0) * RECORD_POINTS };
  }
  const quiz = getQuizTotalCorrect_(state, code);
  const dry = getDrylandStats_(state, code).total;
  const lesson = Number(game.lessons || 0);
  const surprise = Number(game.surprises || 0);
  return { quiz, dry, lesson, surprise, total: quiz * POINTS.quiz + dry * POINTS.dryland + lesson * POINTS.lesson + surprise * POINTS.surprise };
}

export function poolFor(points) {
  let index = 0;
  POOLS.forEach((p, i) => { if (points >= p.at) index = i; });
  return { index, pool: POOLS[index], next: POOLS[index + 1] || null };
}

// ---- Rozetler ----
export const BADGE_GROUPS = [['swim', '🏊 Havuzda'], ['team', '🗓️ Devam'], ['home', '🏠 Evde']];
const MEDALS = ['🥉', '🥈', '🥇'];
export const medalFor = b => (b.tier ? (b.max === 1 ? '🥇' : MEDALS[b.tier - 1]) : '');

export function computeAthleteBadges(state, athlete, starInfo, attInfo) {
  const code = String(athlete?.accessCode || '').trim().toUpperCase();
  const zones = athlete?.zones || {};
  const pbs = athlete?.pbs || athlete?.personalBests || athlete?.pb || {};
  const greenCount = EVENT_META.filter(([key]) => isGreenZone_(zones[key])).length;
  const pbCount = EVENT_META.filter(([key]) => parseSecLocal_(pbs[key]) !== null).length;
  const upperAge = Number(starInfo?.upperAgeBonus || athlete?.upperAgeJump || 0);
  const stars = Number(starInfo?.stars || 0);
  const attTotal = Number(attInfo?.total || 0);
  const absentDays = Number(attInfo?.absentDays ?? 0);
  const improved = hasPbImprovement_(athlete);
  const game = gameFor(state, code) || {};
  const saved = game.badges || {};

  const swolfTarget = getSwolfTarget_(athlete?.birthYear || athlete?.year || athlete?.dogumYili);
  const sci = computeScienceMetrics((athlete && (athlete.science || athlete.science_json)) || {});
  const fast = athlete?.fast === true || (sci.swolf !== null && sci.swolf <= swolfTarget) ||
    // Nabız şartı 2027'de kaldırıldı; önceki ölçümle kazanılmış madalya korunur
    (Boolean(sci.measuredAt) && sci.measuredAt < '2027-01-01' && sci.hrDelta1m !== null && sci.hrDelta1m >= HR_RECOVERY_TARGET);

  const fourWeeks = Boolean(game.fourWeeks);
  const seamless = attTotal >= 4 && absentDays === 0;

  // steps: madalya eşikleri; value: sporcunun şu anki değeri
  const defs = [
    ['baraj', 'swim', '🟢', 'Baraj Avcısı', '1 · 3 · 5 branşta yeşil baraj', greenCount, [1, 3, 5]],
    ['rekor', 'swim', '⏱️', 'Rekor', 'İlk dereceni yaz, sonra geliştir', (pbCount ? 1 : 0) + (improved ? 1 : 0), [1, 2]],
    ['stil', 'swim', '🏊', 'Tam Stilci', '3 · 5 branşta resmi derece', pbCount, [3, 5]],
    ['yildiz', 'swim', '👑', 'Yıldız', '3 · 4 · 5 yıldıza ulaş', stars, [3, 4, 5]],
    ['ust_yas', 'swim', '🚀', 'Üst Yaş Sürprizi', 'Bir üst yaş barajını geç', upperAge, [1]],
    ['hiz', 'swim', '⚡', 'Hız Makinesi', `25 m süren + kulaç sayın en çok ${swolfTarget} olsun`, fast ? 1 : 0, [1]],
    ['ders', 'team', '🗓️', 'Ders Ustası', '10 · 50 · 150 derse katıl', Number(game.lessons || 0), [10, 50, 150]],
    ['tam', 'team', '🎯', 'Tam Katılım', '4 derste, sonra 4 hafta boyunca hiç "Yok" yazmasın', fourWeeks ? 2 : seamless ? 1 : 0, [1, 2]],
    ['soru', 'home', '🧠', 'Soru Ustası', '25 · 100 · 250 doğru cevap', getQuizTotalCorrect_(state, code), [25, 100, 250]],
    ['kuru', 'home', '🧘', 'Kuru Antrenman Ustası', '3 · 15 · 50 gün antrenman', getDrylandStats_(state, code).total, [3, 15, 50]],
    ['surpriz', 'home', '🎁', 'Sürpriz Avcısı', '1 · 5 · 15 sürpriz görev', Number(game.surprises || 0), [1, 5, 15]]
  ];

  const badges = defs.map(([id, group, icon, title, desc, value, steps]) => {
    const now = steps.filter(x => value >= x).length;
    // Kazanılan madalya geri alınmaz: sunucuda kayıtlı olan da sayılır
    const tier = Math.min(steps.length, Math.max(now, Number(saved[id]?.tier || 0)));
    const next = steps[tier];
    const progress = next === undefined ? 'Tamam' : (steps.length === 1 || next <= 2 ? 'Sırada' : `${Math.min(value, next)}/${next}`);
    const ratio = next === undefined ? 0 : Math.min(1, value / next);
    return { id, group, icon, title, desc, tier, max: steps.length, unlocked: tier > 0, progress, ratio, date: saved[id]?.date || '' };
  });

  return {
    badges,
    unlockedCount: badges.reduce((n, b) => n + b.tier, 0),
    totalCount: badges.reduce((n, b) => n + b.max, 0)
  };
}

function nextMedalHtml_(badges) {
  const next = badges.filter(x => x.tier < x.max).sort((x, y) => y.ratio - x.ratio)[0];
  if (!next) return '<div class="badges-next">🏆 Bütün madalyaları topladın!</div>';
  return `<div class="badges-next">🎯 Sıradaki madalya: <span>${next.icon} ${escapeHtml(next.title)}</span> · ${escapeHtml(next.progress === 'Sırada' ? next.desc : next.progress)}</div>`;
}

function renderBadgeTile_(b) {
  return (
    `<div class="badge-tile ${b.unlocked ? 'is-unlocked' : 'is-locked'}" title="${escapeHtml(b.desc)}">` +
      `<div class="badge-tile-top">` +
        `<span class="badge-icon">${b.icon}${medalFor(b)}</span>` +
        `<span class="badge-prog">${escapeHtml(b.progress)}</span>` +
      `</div>` +
      `<strong class="badge-title">${escapeHtml(b.title)}</strong>` +
      `<small class="badge-desc">${escapeHtml(b.desc)}</small>` +
    `</div>`
  );
}

// Sporcu kartında duvar kapalı gelir; açık bırakıldıysa yenilemede de açık kalır
let wallOpen = false;
document.addEventListener('toggle', e => {
  if (e.target.matches?.('details.badges-more')) wallOpen = e.target.open;
}, true);

export function renderBadgesBoxHtml(state, athlete, starInfo, attInfo, collapsible = false) {
  const { badges, unlockedCount, totalCount } = computeAthleteBadges(state, athlete, starInfo, attInfo);
  const code = String(athlete?.accessCode || '').trim().toUpperCase();
  const points = computePoints(state, code);
  const { pool } = poolFor(points.total);
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  return (
    `<div class="summary-box badges-wall-box">` +
      `<div class="badges-wall-head">` +
        `<b>🏅 Başarı Duvarı</b>` +
        `<span class="pill ${unlockedCount > 0 ? 'coach' : ''}">Madalya: ${unlockedCount} / ${totalCount}</span>` +
      `</div>` +
      `<div class="badges-pool">${pool.icon} ${pool.name} · ${points.total} puan</div>` +
      `<div class="badges-progress-bar"><span class="badges-progress-fill" style="width:${pct}%;"></span></div>` +
      (collapsible ? nextMedalHtml_(badges) + `<details class="badges-more"${wallOpen ? ' open' : ''}><summary></summary>` : '') +
      BADGE_GROUPS.map(([key, label]) =>
        `<div class="badges-group">${label}</div><div class="badges-grid">${badges.filter(b => b.group === key).map(renderBadgeTile_).join('')}</div>`
      ).join('') +
      (collapsible ? '</details>' : '') +
    `</div>`
  );
}
