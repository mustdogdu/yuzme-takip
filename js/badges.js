import { EVENT_META, escapeHtml } from './config.js';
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

export function computeAthleteBadges(state, athlete, starInfo, attInfo) {
  const code = String(athlete?.accessCode || '').trim().toUpperCase();
  const zones = athlete?.zones || {};
  const pbs = athlete?.pbs || athlete?.personalBests || athlete?.pb || {};
  const greenCount = EVENT_META.filter(([key]) => isGreenZone_(zones[key])).length;
  const recordedPbCount = EVENT_META.filter(([key]) => parseSecLocal_(pbs[key]) !== null).length;
  const upperAgeBonus = Number(starInfo?.upperAgeBonus || athlete?.upperAgeJump || 0);
  const stars = Number(starInfo?.stars || 0);
  const attPct = Number(attInfo?.pct || 0);
  const attTotal = Number(attInfo?.total || 0);
  const absentDays = Number(attInfo?.absentDays ?? 0);
  const improved = hasPbImprovement_(athlete);
  const quizCorrect = getQuizTotalCorrect_(state, code);
  const dryland = getDrylandStats_(state, code);

  const swolfTarget = getSwolfTarget_(athlete?.birthYear || athlete?.year || athlete?.dogumYili);
  const sci = computeScienceMetrics((athlete && (athlete.science || athlete.science_json)) || {});
  const swolfOk = sci.swolf !== null && sci.swolf <= swolfTarget;
  const hrOk = !sci.hrAnomaly && sci.hrDelta1m !== null && sci.hrDelta1m >= HR_RECOVERY_TARGET;
  const speedMachineUnlocked = swolfOk || hrOk;
  const speedMachineProgress = swolfOk
    ? `SWOLF ${sci.swolf}`
    : (hrOk
        ? `1dk ↓${sci.hrDelta1m}`
        : (sci.swolf !== null
            ? `SWOLF ${sci.swolf}`
            : (sci.hrDelta1m !== null ? `1dk ↓${sci.hrDelta1m}` : 'Ölçüm yok')));

  const seamlessAttendanceUnlocked = attTotal >= 4 && absentDays === 0;
  const seamlessProgress = attTotal < 4
    ? `${attTotal}/4 antrenman`
    : (absentDays === 0 ? `${attTotal} antrenman · 0 Yok` : `${absentDays} Yok`);

  const badges = [
    {
      id: 'first_green',
      icon: '🟢',
      title: 'İlk Baraj Avcısı',
      desc: 'En az 1 branşta Yeşil Baraj geçmek',
      unlocked: greenCount >= 1,
      progress: `${Math.min(greenCount, 1)}/1`
    },
    {
      id: 'multi_stroke',
      icon: '🌟',
      title: 'Çok Yönlü Yüzücü',
      desc: 'En az 3 branşta Yeşil Baraj geçmek',
      unlocked: greenCount >= 3,
      progress: `${Math.min(greenCount, 3)}/3`
    },
    {
      id: 'all_strokes',
      icon: '🏊',
      title: 'Tam Stilci',
      desc: '5 branşın tamamında resmi derece kaydı',
      unlocked: recordedPbCount >= EVENT_META.length,
      progress: `${recordedPbCount}/${EVENT_META.length}`
    },
    {
      id: 'upper_age',
      icon: '🚀',
      title: 'Üst Yaş Sürprizi',
      desc: 'En az 1 üst yaş barajını geçmek',
      unlocked: upperAgeBonus >= 1,
      progress: upperAgeBonus >= 1 ? `+${upperAgeBonus} yaş` : 'Kilitli'
    },
    {
      id: 'speed_machine',
      icon: '⚡',
      title: 'Hız Makinesi',
      desc: `SWOLF ≤ ${swolfTarget} veya 1 dk nabız ↓${HR_RECOVERY_TARGET}+`,
      unlocked: speedMachineUnlocked,
      progress: speedMachineProgress
    },
    {
      id: 'discipline',
      icon: '🔥',
      title: 'Demir Disiplin',
      desc: 'Dönem katılımında %90+ ulaşmak',
      unlocked: attTotal > 0 && attPct >= 90,
      progress: attTotal > 0 ? `%${attPct}` : 'Kayıt yok'
    },
    {
      id: 'seamless_attendance',
      icon: '🎯',
      title: 'Kesintisiz Katılım',
      desc: 'En az 4 antrenmanda hiç Yok kaydı olmaması',
      unlocked: seamlessAttendanceUnlocked,
      progress: seamlessProgress
    },
    {
      id: 'record_breaker',
      icon: '📈',
      title: 'Rekor Kıran',
      desc: 'Ölçüm geçmişinde derecesini geliştirmek',
      unlocked: improved,
      progress: improved ? 'Gelişti' : 'Bekliyor'
    },
    {
      id: 'quiz_scholar',
      icon: '🧠',
      title: 'Kulvar Bilgini',
      desc: 'Mini Kulvar Isınması: 25+ doğru',
      unlocked: quizCorrect >= 25,
      progress: `${Math.min(quizCorrect, 25)}/25`
    },
    {
      id: 'dryland_master',
      icon: '🧘',
      title: 'Kuru Alan Ustası',
      desc: 'Haftada 3 gün Kuru Alan tamamlamak',
      unlocked: dryland.weekly >= 3 || dryland.total >= 10,
      progress: `${Math.min(dryland.weekly, 3)}/3 gün`
    },
    {
      id: 'five_star',
      icon: '👑',
      title: '5 Yıldız Elit',
      desc: 'Yıldız sisteminde 5 yıldıza ulaşmak',
      unlocked: stars >= 5,
      progress: `${stars}/5 ★`
    }
  ];

  badges.push({
    id: 'first_pb',
    icon: '⏱️',
    title: 'İlk Rekor',
    desc: 'İlk kişisel en iyi dereceni kaydetmek',
    unlocked: recordedPbCount >= 1,
    progress: `${Math.min(recordedPbCount, 1)}/1`
  });

  // Oyun rozetleri yalnızca sporcunun kendi girişinde hesaplanır
  const ownCode = String(state?.athleteAuth?.accessCode || '').trim().toUpperCase();
  const game = state?.mode !== 'coach' && ownCode === code ? state?.game : null;
  if (game) {
    badges.push(
      {
        id: 'four_weeks', icon: '📅', title: '4 Hafta Tam Katılım',
        desc: 'Son 4 haftada hiç "Yok" kaydı olmaması',
        unlocked: Boolean(game.fourWeeks), progress: game.fourWeeks ? 'Tamam' : 'Devam'
      },
      {
        id: 'surprise_hunter', icon: '🎁', title: 'Sürpriz Avcısı',
        desc: '3 haftalık sürpriz görev tamamlamak',
        unlocked: Number(game.surprises || 0) >= 3, progress: `${Math.min(Number(game.surprises || 0), 3)}/3`
      },
      {
        id: 'quiz_master', icon: '🎓', title: 'Soru Ustası',
        desc: 'Quizde 100 doğru cevaba ulaşmak',
        unlocked: quizCorrect >= 100, progress: `${Math.min(quizCorrect, 100)}/100`
      }
    );
  }

  badges.sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  const unlockedCount = badges.filter(b => b.unlocked).length;
  return { badges, unlockedCount, totalCount: badges.length };
}

function renderBadgeTile_(b) {
  return (
    `<div class="badge-tile ${b.unlocked ? 'is-unlocked' : 'is-locked'}" title="${escapeHtml(b.desc)}">` +
      `<div class="badge-tile-top">` +
        `<span class="badge-icon">${b.icon}</span>` +
        `<span class="badge-prog">${escapeHtml(b.progress)}</span>` +
      `</div>` +
      `<strong class="badge-title">${escapeHtml(b.title)}</strong>` +
      `<small class="badge-desc">${escapeHtml(b.desc)}</small>` +
    `</div>`
  );
}

export function renderBadgesBoxHtml(state, athlete, starInfo, attInfo) {
  const { badges, unlockedCount, totalCount } = computeAthleteBadges(state, athlete, starInfo, attInfo);
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;
  const unlocked = badges.filter(b => b.unlocked);
  const locked = badges.filter(b => !b.unlocked);

  const unlockedHtml = unlocked.length
    ? `<div class="badges-grid">${unlocked.map(renderBadgeTile_).join('')}</div>`
    : `<div class="badges-empty">Henüz açılmış rozet yok. İlk rozetini açmak için kilitli hedeflere göz at!</div>`;

  const lockedHtml = locked.length
    ? `<details class="badges-locked-details">` +
        `<summary>🔒 Kilitli Rozetleri Gör (${locked.length})</summary>` +
        `<div class="badges-grid">${locked.map(renderBadgeTile_).join('')}</div>` +
      `</details>`
    : '';

  return (
    `<div class="summary-box badges-wall-box">` +
      `<div class="badges-wall-head">` +
        `<b>🏅 Başarı Duvarı</b>` +
        `<span class="pill ${unlockedCount > 0 ? 'coach' : ''}">Kazanılan: ${unlockedCount} / ${totalCount}</span>` +
      `</div>` +
      `<div class="badges-progress-bar"><span class="badges-progress-fill" style="width:${pct}%;"></span></div>` +
      unlockedHtml +
      lockedHtml +
    `</div>`
  );
}
