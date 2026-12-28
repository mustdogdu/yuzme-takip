import { ATH_AUTH_KEY, escapeHtml, postJson, todayIso } from './config.js';

const DRYLAND_STORAGE_PREFIX = 'yt_dryland_v1_';
const WEEKLY_TARGET_DAYS = 3;

const DRYLAND_PROGRAMS = {
  A: {
    code: 'A',
    title: 'Esneklik & Streamline',
    tasks: [
      {
        id: 'streamline',
        name: 'Streamline Duruşu (Duvar/Ayakta)',
        meta: '3 × 20 saniye',
        tip: 'Sırt duvara yaslı, eller üst üste kulak arkasında kilitli, karın sıkı.'
      },
      {
        id: 'ankle',
        name: 'Ayak Bileği Esnekliği (Point)',
        meta: '2 × 30 saniye',
        tip: 'Topukların üzerine oturup ayak sırtını nazikçe esnet.'
      },
      {
        id: 'wall_angels',
        name: 'Duvar Meleği (Omuz Mobilitesi)',
        meta: '2 × 12 tekrar',
        tip: 'Sırt ve kollar duvara değerek kolları yukarı-aşağı kaydır.'
      }
    ]
  },
  B: {
    code: 'B',
    title: 'Core & Ayak Vuruşu',
    tasks: [
      {
        id: 'plank',
        name: 'Ön Plank',
        meta: '2 × 30 saniye',
        tip: 'Dirsekler omuz hizasında, bel çökmeden düz gövde tut.'
      },
      {
        id: 'flutter',
        name: 'Yüzüstü Kuru Ayak Vuruşu',
        meta: '3 × 20 saniye',
        tip: 'Dizleri bükmeden kalçadan küçük ve seri ayak vuruşu yap.'
      },
      {
        id: 'balance_squat',
        name: 'Tek Ayak Denge / Çıkış Squat',
        meta: '2 × 10 tekrar',
        tip: 'Kontrollü çömelme ve her ayak üzerinde dengeli duruş.'
      }
    ]
  }
};

export function getDrylandDayType(dateStr = todayIso()) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return 'A';
  const utcDays = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  return utcDays % 2 === 0 ? 'A' : 'B';
}

function getStorageKey_(code) {
  return `${DRYLAND_STORAGE_PREFIX}${String(code || '').trim().toUpperCase()}`;
}

// Verilen tarihin ait olduğu haftanın (Pazartesi başlar) numarası
function weekKey_(dateStr) {
  const p = String(dateStr || '').slice(0, 10).split('-').map(Number);
  if (p.length !== 3 || p.some(n => !n)) return null;
  const days = Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  return days - ((days + 3) % 7);
}

function isSameWeek_(a, b) {
  const key = weekKey_(a);
  return key !== null && key === weekKey_(b);
}

function readLocalDryland_(code, dateStr) {
  try {
    const raw = JSON.parse(localStorage.getItem(getStorageKey_(code)) || '{}');
    if (raw && raw.date === dateStr && Array.isArray(raw.checkedIds)) {
      return {
        date: dateStr,
        checkedIds: raw.checkedIds,
        weeklyDays: Number(raw.weeklyDays || 0),
        totalDays: Number(raw.totalDays || 0)
      };
    }
    return {
      date: dateStr,
      checkedIds: [],
      weeklyDays: isSameWeek_(raw?.date, dateStr) ? Number(raw?.weeklyDays || 0) : 0,
      totalDays: Number(raw?.totalDays || 0)
    };
  } catch (_) {
    return { date: dateStr, checkedIds: [], weeklyDays: 0, totalDays: 0 };
  }
}

function writeLocalDryland_(code, payload) {
  try {
    localStorage.setItem(getStorageKey_(code), JSON.stringify(payload));
  } catch (_) {}
}

function getSheetDrylandRecord_(state, code) {
  const list = Array.isArray(state?.drylandProgress) ? state.drylandProgress : [];
  return list.find(x => String(x.accessCode || '').trim().toUpperCase() === code) || null;
}

function getActiveAthleteForDryland_(state, isLifeguard) {
  if (!state || state.mode === 'coach' || isLifeguard) return null;
  if (!state.athleteAuth || !state.athleteAuth.verified) return null;
  const code = String(state.athleteAuth.accessCode || '').trim().toUpperCase();
  if (!code) return null;
  const ath = (state.athletes || []).find(
    a => String(a.accessCode || '').trim().toUpperCase() === code
  );
  return {
    code,
    name: ath?.name || state.athleteAuth.athlete?.name || code
  };
}

export function renderDailyDryland(state, isLifeguard) {
  const mount = document.getElementById('dailyDrylandMount');
  if (!mount) return;

  const active = getActiveAthleteForDryland_(state, isLifeguard);
  if (!active) {
    mount.classList.add('hidden');
    mount.innerHTML = '';
    return;
  }

  const today = todayIso();
  const dayType = getDrylandDayType(today);
  const program = DRYLAND_PROGRAMS[dayType] || DRYLAND_PROGRAMS.A;
  const local = readLocalDryland_(active.code, today);

  const sheetRec = getSheetDrylandRecord_(state, active.code);
  const serverSummary = state.athleteAuth?.drylandSummary || null;
  // Eski günden/haftadan kalan sunucu özeti bugüne ve bu haftaya sayılmaz
  const sheetTodayDone = Boolean(sheetRec?.todayDone && sheetRec?.lastDate === today);
  const authTodayDone = Boolean(serverSummary?.todayDone && serverSummary?.lastDate === today);

  let checkedSet = new Set(local.checkedIds);
  if ((sheetTodayDone || authTodayDone) && checkedSet.size < program.tasks.length) {
    checkedSet = new Set(program.tasks.map(t => t.id));
  }

  const completedCount = program.tasks.filter(t => checkedSet.has(t.id)).length;
  const totalTasks = program.tasks.length;
  const isDone = completedCount >= totalTasks || sheetTodayDone || authTodayDone;

  const weeklyDays = Math.max(
    isSameWeek_(sheetRec?.lastDate, today) ? Number(sheetRec.weeklyDays || 0) : 0,
    isSameWeek_(serverSummary?.lastDate, today) ? Number(serverSummary.weeklyDays || 0) : 0,
    Number(local.weeklyDays || 0),
    isDone ? 1 : 0
  );
  const totalDays = Math.max(
    Number(sheetRec?.totalDays || 0),
    Number(serverSummary?.totalDays || 0),
    Number(local.totalDays || 0),
    isDone ? 1 : 0
  );
  const pct = Math.min(100, Math.round((weeklyDays / WEEKLY_TARGET_DAYS) * 100));

  const tasksHtml = program.tasks.map(t => {
    const checked = checkedSet.has(t.id);
    return (
      `<button type="button" class="dryland-task${checked ? ' is-done' : ''}" data-dryland-task="${t.id}" aria-pressed="${checked ? 'true' : 'false'}">` +
        `<span class="dryland-check">${checked ? '✓' : ''}</span>` +
        `<span class="dryland-task-body">` +
          `<span class="dryland-task-head">` +
            `<strong>${escapeHtml(t.name)}</strong>` +
            `<span class="dryland-meta">${escapeHtml(t.meta)}</span>` +
          `</span>` +
          `<small>${escapeHtml(t.tip)}</small>` +
        `</span>` +
      `</button>`
    );
  }).join('');

  const statusHtml = isDone
    ? `<div class="dryland-done-banner">✅ Bugünkü Kuru Alan Tamamlandı! Harika disiplin.</div>`
    : `<div class="hint">Günde 5 dakika · 3 hareketi tamamlayınca bugünkü hedefin işaretlenir (${completedCount}/${totalTasks}).</div>`;

  mount.classList.remove('hidden');
  mount.innerHTML =
    `<div class="dryland-card">` +
      `<div class="row">` +
        `<div>` +
          `<div class="quiz-topic">🧘 Kuru Alan · ${dayType} Günü (${escapeHtml(program.title)})</div>` +
          `<strong style="font-size:14.5px;">Evde Esneklik &amp; Mobilite Görevleri</strong>` +
        `</div>` +
        `<span class="pill ${weeklyDays >= WEEKLY_TARGET_DAYS ? 'coach' : ''}">Bu Hafta: ${weeklyDays}/${WEEKLY_TARGET_DAYS} gün</span>` +
      `</div>` +
      `<div class="dryland-progress-wrap">` +
        `<div class="dryland-progress-bar"><span class="dryland-progress-fill" style="width:${pct}%;"></span></div>` +
        `<span class="dryland-progress-meta">Toplam: <b>${totalDays} gün</b></span>` +
      `</div>` +
      `<div class="dryland-list">${tasksHtml}</div>` +
      statusHtml +
    `</div>`;
}

export function bindDrylandEvents(state, isLifeguardFn) {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-dryland-task]');
    if (!btn) return;

    const isLifeguard = typeof isLifeguardFn === 'function' ? isLifeguardFn(state) : false;
    const active = getActiveAthleteForDryland_(state, isLifeguard);
    if (!active) return;

    const taskId = btn.getAttribute('data-dryland-task');
    const today = todayIso();
    const dayType = getDrylandDayType(today);
    const program = DRYLAND_PROGRAMS[dayType] || DRYLAND_PROGRAMS.A;
    const local = readLocalDryland_(active.code, today);
    const set = new Set(local.checkedIds);

    if (set.has(taskId)) set.delete(taskId);
    else set.add(taskId);

    const nextIds = [...set];
    const completedCount = program.tasks.filter(t => set.has(t.id)).length;
    const totalTasks = program.tasks.length;
    const isDone = completedCount >= totalTasks;

    writeLocalDryland_(active.code, {
      date: today,
      checkedIds: nextIds,
      weeklyDays: local.weeklyDays,
      totalDays: local.totalDays
    });

    renderDailyDryland(state, isLifeguard);

    try {
      const res = await postJson({
        action: 'save_dryland_progress',
        accessCode: active.code,
        sessionToken: state?.athleteAuth?.sessionToken || '',
        athleteName: active.name,
        date: today,
        dayType,
        completedCount,
        totalTasks
      });
      if (res && res.ok && res.summary) {
        const nextWeekly = Number(res.summary.weeklyDays || (isDone ? 1 : 0));
        const nextTotal = Number(res.summary.totalDays || (isDone ? 1 : 0));
        if (state.athleteAuth) {
          state.athleteAuth.drylandSummary = res.summary;
          try { sessionStorage.setItem(ATH_AUTH_KEY, JSON.stringify(state.athleteAuth)); } catch (_) {}
        }
        if (Array.isArray(state.drylandProgress)) {
          const idx = state.drylandProgress.findIndex(
            x => String(x.accessCode || '').trim().toUpperCase() === active.code
          );
          const entry = {
            accessCode: active.code,
            athleteName: active.name,
            lastDate: res.summary.lastDate || '',
            todayDone: Boolean(res.summary.todayDone ?? isDone),
            todayCompleted: completedCount,
            todayTotal: totalTasks,
            weeklyDays: nextWeekly,
            totalDays: nextTotal
          };
          if (idx >= 0) state.drylandProgress[idx] = { ...state.drylandProgress[idx], ...entry };
          else state.drylandProgress.push(entry);
        }
        writeLocalDryland_(active.code, {
          date: today,
          checkedIds: nextIds,
          weeklyDays: nextWeekly,
          totalDays: nextTotal
        });
        renderDailyDryland(state, isLifeguard);
      }
    } catch (_) {}
  });
}

export function renderCoachDrylandTable(state) {
  const tbody = document.getElementById('coachDrylandTableBody');
  const summaryEl = document.getElementById('coachDrylandSummary');
  if (!tbody) return;

  const list = Array.isArray(state.drylandProgress) ? state.drylandProgress : [];
  const byCode = new Map(list.map(x => [String(x.accessCode || '').trim().toUpperCase(), x]));
  const athletes = (state.athletes || []).filter(a => String(a.status || 'Aktif') !== 'Pasif');

  let doneTodayCount = 0;
  let activeThisWeekCount = 0;

  const rows = athletes.map(a => {
    const code = String(a.accessCode || '').trim().toUpperCase();
    const rec = byCode.get(code) || null;
    const todayDone = Boolean(rec && rec.todayDone);
    const todayComp = Number(rec?.todayCompleted || 0);
    const todayTot = Number(rec?.todayTotal || 3);
    const weekly = Number(rec?.weeklyDays || 0);
    const total = Number(rec?.totalDays || 0);

    if (todayDone) doneTodayCount++;
    if (weekly > 0) activeThisWeekCount++;

    return {
      name: a.name || '',
      code,
      todayDone,
      todayComp,
      todayTot,
      weekly,
      total
    };
  });

  rows.sort((a, b) => {
    if (b.todayDone !== a.todayDone) return b.todayDone ? 1 : -1;
    if (b.weekly !== a.weekly) return b.weekly - a.weekly;
    if (b.total !== a.total) return b.total - a.total;
    return a.name.localeCompare(b.name, 'tr', { sensitivity: 'base' });
  });

  if (summaryEl) {
    summaryEl.textContent = `Bugün tamamlayan: ${doneTodayCount} sporcu · Bu hafta yapan: ${activeThisWeekCount} / ${athletes.length} sporcu`;
  }

  tbody.innerHTML = rows.map(r => {
    const todayBadge = r.todayDone
      ? `<span class="status-pill status-active">✓ ${r.todayComp}/${r.todayTot}</span>`
      : (r.todayComp > 0
          ? `<span class="status-pill status-pending">${r.todayComp}/${r.todayTot}</span>`
          : `<span style="color:var(--muted);">—</span>`);
    const weekBadge = r.weekly >= WEEKLY_TARGET_DAYS
      ? `<span class="status-pill status-active">${r.weekly}/${WEEKLY_TARGET_DAYS}</span>`
      : `${r.weekly}/${WEEKLY_TARGET_DAYS}`;
    return `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.code)}</td><td>${todayBadge}</td><td>${weekBadge}</td><td><b>${r.total}</b></td></tr>`;
  }).join('') || `<tr><td colspan="5" class="hint">Kayıt yok.</td></tr>`;
}
