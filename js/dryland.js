import { ATH_AUTH_KEY, ageLevel, escapeHtml, postJson, todayIso } from './config.js';
import { EXERCISE_GROUPS, SURPRISES } from './exercises.js';
import { figureSvg } from './figures.js';

const DRYLAND_STORAGE_PREFIX = 'yt_dryland_v1_';
const WEEKLY_TARGET_DAYS = 3;

const GROUP_KEYS = ['mobility', 'core', 'legs'];

function hash_(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const dayNumber_ = iso => { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); };

// Her gruptan bir hareket: 10 günde o grubun tamamı döner, çocuklar arasında sıra farklıdır
function todaysProgram_(code, dateStr) {
  const tasks = GROUP_KEYS.map(g => {
    const list = EXERCISE_GROUPS[g];
    return list[(dayNumber_(dateStr) + hash_(`${code}|${g}`)) % list.length];
  });
  return { tasks };
}

function doseText_(dose) {
  const m = String(dose).match(/^(\d+)x(\d+)([st])$/);
  if (!m) return { sets: 1, n: 0, timed: false, text: dose };
  const [, sets, n, unit] = m;
  return { sets: Number(sets), n: Number(n), timed: unit === 's', text: `${sets} × ${n} ${unit === 's' ? 'saniye' : 'tekrar'}` };
}

export function weekIndex(dateStr = todayIso()) {
  return Math.floor((dayNumber_(dateStr) + 3) / 7); // hafta Pazartesi başlar
}

// ---- Geri sayım sayacı ----
const timer = { id: '', set: 0, sets: 1, secs: 0, left: 0, handle: null, audio: null };

function timerLabel_(id, dose) {
  if (timer.id !== id) return `⏱ Sayaç (${dose.n} sn)`;
  if (timer.handle) return `⏸ ${timer.left} sn · set ${timer.set}/${timer.sets}`;
  return `▶ Set ${timer.set}/${timer.sets} başlat`;
}
function paintTimers_() {
  document.querySelectorAll('[data-timer]').forEach(btn => {
    const dose = { n: Number(btn.dataset.secs) };
    btn.textContent = timerLabel_(btn.dataset.timer, dose);
    btn.classList.toggle('running', timer.id === btn.dataset.timer && Boolean(timer.handle));
  });
}
function beep_() {
  try {
    navigator.vibrate?.(250);
    const ctx = timer.audio;
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = 880; g.gain.value = 0.15;
    o.start(); o.stop(ctx.currentTime + 0.35);
  } catch (_) {}
}
function stopTimer_() {
  clearInterval(timer.handle);
  timer.handle = null;
}
function toggleTimer_(btn, onDone) {
  const id = btn.dataset.timer;
  if (timer.id === id && timer.handle) { stopTimer_(); timer.id = ''; paintTimers_(); return; }
  if (timer.id !== id) {
    stopTimer_();
    timer.id = id; timer.set = 1;
    timer.sets = Number(btn.dataset.sets); timer.secs = Number(btn.dataset.secs);
  }
  try { timer.audio = timer.audio || new (window.AudioContext || window.webkitAudioContext)(); timer.audio.resume?.(); } catch (_) {}
  timer.left = timer.secs;
  const endAt = Date.now() + timer.secs * 1000;
  timer.handle = setInterval(() => {
    timer.left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    if (timer.left === 0) {
      stopTimer_();
      beep_();
      if (timer.set >= timer.sets) { timer.id = ''; onDone(id); }
      else timer.set++;
    }
    paintTimers_();
  }, 250);
  paintTimers_();
}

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
    level: ageLevel(ath || state.athleteAuth.athlete),
    name: ath?.name || state.athleteAuth.athlete?.name || code
  };
}

function getDrylandStatus_(state, code, program, local, today) {
  const sheetRec = getSheetDrylandRecord_(state, code);
  const serverSummary = state.athleteAuth?.drylandSummary || null;
  // Eski günden/haftadan kalan sunucu özeti bugüne ve bu haftaya sayılmaz
  const sheetTodayDone = Boolean(sheetRec?.todayDone && sheetRec?.lastDate === today);
  const authTodayDone = Boolean(serverSummary?.todayDone && serverSummary?.lastDate === today);

  let checkedSet = new Set(local.checkedIds);
  if ((sheetTodayDone || authTodayDone) && checkedSet.size < program.tasks.length) {
    checkedSet = new Set(program.tasks.map(t => t.id));
  }

  const completedCount = program.tasks.filter(t => checkedSet.has(t.id)).length;
  const isDone = completedCount >= program.tasks.length || sheetTodayDone || authTodayDone;

  const weeklyDays = Math.max(
    isSameWeek_(sheetRec?.lastDate, today) ? Number(sheetRec.weeklyDays || 0) : 0,
    isSameWeek_(serverSummary?.lastDate, today) ? Number(serverSummary.weeklyDays || 0) : 0,
    Number(local.weeklyDays || 0),
    isDone ? 1 : 0
  );
  return { checkedSet, isDone, weeklyDays, sheetRec, serverSummary };
}

// "Haftam" kartı için bugünkü ve haftalık kuru alan durumu
export function getDrylandWeek(state) {
  const active = getActiveAthleteForDryland_(state, false);
  if (!active) return null;
  const today = todayIso();
  const program = todaysProgram_(active.code, today);
  const status = getDrylandStatus_(state, active.code, program, readLocalDryland_(active.code, today), today);
  return { todayDone: status.isDone, weeklyDays: status.weeklyDays, target: WEEKLY_TARGET_DAYS, surpriseDone: isSurpriseDone(state, active.code) };
}

export function renderDailyDryland(state, isLifeguard) {
  queueMicrotask(() => document.dispatchEvent(new Event('yt:tasks')));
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
  const program = todaysProgram_(active.code, today);
  const local = readLocalDryland_(active.code, today);

  const { checkedSet, isDone, weeklyDays, sheetRec, serverSummary } = getDrylandStatus_(state, active.code, program, local, today);
  const completedCount = program.tasks.filter(t => checkedSet.has(t.id)).length;
  const totalTasks = program.tasks.length;
  const totalDays = Math.max(
    Number(sheetRec?.totalDays || 0),
    Number(serverSummary?.totalDays || 0),
    Number(local.totalDays || 0),
    isDone ? 1 : 0
  );
  const pct = Math.min(100, Math.round((weeklyDays / WEEKLY_TARGET_DAYS) * 100));

  const tasksHtml = program.tasks.map(t => {
    const checked = checkedSet.has(t.id);
    const dose = doseText_(t.dose[active.level - 1]);
    const timerBtn = dose.timed
      ? `<button type="button" class="mini dry-timer" data-timer="${t.id}" data-secs="${dose.n}" data-sets="${dose.sets}">${timerLabel_(t.id, dose)}</button>`
      : '';
    return (
      `<div class="dryland-task${checked ? ' is-done' : ''}">` +
        `<div class="dry-fig">${figureSvg(t.pose, t.name)}</div>` +
        `<div class="dryland-task-body">` +
          `<span class="dryland-task-head"><strong>${escapeHtml(t.name)}</strong><span class="dryland-meta">${escapeHtml(dose.text)}</span></span>` +
          `<small>${escapeHtml(t.tip)}</small>` +
          `<span class="dry-actions">${timerBtn}<button type="button" class="mini dry-done" data-dryland-task="${t.id}" aria-pressed="${checked}">${checked ? '✓ Yaptım' : 'Yaptım'}</button></span>` +
        `</div>` +
      `</div>`
    );
  }).join('');

  const week = weekIndex(today);
  const surprise = SURPRISES[week % SURPRISES.length];
  const surpriseDone = isSurpriseDone(state, active.code);
  const surpriseHtml =
    `<div class="dry-surprise${surpriseDone ? ' is-done' : ''}">` +
      `<div class="dry-fig">${figureSvg(surprise.pose, surprise.name)}</div>` +
      `<div class="dryland-task-body"><span class="quiz-topic">🎁 Haftanın Sürpriz Görevi · +50 puan</span>` +
      `<strong>${escapeHtml(surprise.name)}</strong><small>${escapeHtml(surprise.desc)}</small>` +
      `<span class="dry-actions"><button type="button" class="mini dry-done" data-surprise="${surprise.id}" ${surpriseDone ? 'disabled' : ''}>${surpriseDone ? '✓ Bu hafta tamam' : 'Yaptım'}</button></span></div>` +
    `</div>`;

  const statusHtml = isDone
    ? `<div class="dryland-done-banner">✅ Bugünkü Kuru Alan Tamamlandı! Harika disiplin.</div>`
    : `<div class="hint">Bugünün 3 hareketi · hepsini tamamlayınca bugünkü hedefin işaretlenir (${completedCount}/${totalTasks}).</div>`;

  mount.classList.remove('hidden');
  mount.innerHTML =
    `<div class="dryland-card">` +
      `<div class="row">` +
        `<div>` +
          `<div class="quiz-topic">🧘 Kuru Alan · Esneklik, Karın, Bacak</div>` +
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
      surpriseHtml +
    `</div>`;
}

export function bindDrylandEvents(state, isLifeguardFn) {
  document.addEventListener('click', e => {
    const timerBtn = e.target.closest('[data-timer]');
    if (timerBtn) {
      toggleTimer_(timerBtn, id => {
        // Tüm setler bitince hareket kendiliğinden işaretlenir
        document.querySelector(`[data-dryland-task="${id}"][aria-pressed="false"]`)?.click();
      });
      return;
    }
    const sBtn = e.target.closest('[data-surprise]');
    if (sBtn) saveSurprise_(state, sBtn);
  });
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-dryland-task]');
    if (!btn) return;

    const isLifeguard = typeof isLifeguardFn === 'function' ? isLifeguardFn(state) : false;
    const active = getActiveAthleteForDryland_(state, isLifeguard);
    if (!active) return;

    const taskId = btn.getAttribute('data-dryland-task');
    const today = todayIso();
    const dayType = getDrylandDayType(today);
    const program = todaysProgram_(active.code, today);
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
      if (res?.game) {
        state.game = res.game;
        document.dispatchEvent(new Event('yt:tasks'));
      }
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

const surpriseKey_ = code => `yt_surprise_v1_${code}`;

export function isSurpriseDone(state, code) {
  if (state.game?.surpriseThisWeek) return true;
  try { return localStorage.getItem(surpriseKey_(code)) === String(weekIndex()); } catch (_) { return false; }
}

async function saveSurprise_(state, btn) {
  const active = getActiveAthleteForDryland_(state, false);
  if (!active) return;
  btn.disabled = true;
  try {
    const res = await postJson({ action: 'save_surprise', accessCode: active.code, sessionToken: state.athleteAuth?.sessionToken || '' });
    try { localStorage.setItem(surpriseKey_(active.code), String(weekIndex())); } catch (_) {}
    if (res.game) state.game = res.game;
    renderDailyDryland(state, false);
  } catch (err) {
    btn.disabled = false;
    alert(`Kaydedilemedi: ${err.message}`);
  }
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
