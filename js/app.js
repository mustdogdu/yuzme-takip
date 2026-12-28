import { API_URL, BIRTHDAY_WINDOW_DAYS, BIRTHDAY_WISHES, PIN_STORAGE_KEY, ATH_AUTH_KEY, SEASON_GOALS, SW_VERSION, TAB_PATHS, PATH_TABS, csvEscape, escapeHtml, fetchWithTimeout, getBasePath, handleSessionExpired, normalizeNewlines, postJson, todayIso, triggerDownload } from './config.js';
import { bindAuthEvents, getEffectiveAuthStatus, markResetLocal, openAuthModal, renderCoachAuthTable, setGateMode, shareAccessCodeWhatsApp } from './auth.js';
import { bindAttendanceEvents, isLifeguardSession, renderCoachAttendanceDraft, syncAttendanceMount, getAttendanceDrafts } from './attendance.js';
import { initBulk, renderBulk } from './bulk.js';
import { cleanTime, downloadSharePng, getAttendanceInfo, getBirthdayInfo, getDefaultStrongStroke, getFocusNote, renderAthleteCardHtml, renderParentRosterHtml, zoneKind } from './cards.js';
import { bindDailyQuizEvents, renderCoachQuizStatusTable, renderDailyQuiz } from './quiz.js';
import { computeScienceMetrics, getHrContextLabel, getPushTypeLabel, mergeAnthroWithHistory, serializeScienceJson } from './science.js';
import { bindDrylandEvents, renderCoachDrylandTable, renderDailyDryland } from './dryland.js';

const CUSTOM_STROKE_VALUE = '__CUSTOM__';
const CUSTOM_GOAL_VALUE = '__custom__';
const PUBLIC_CACHE_KEY = 'yt_public_cache_v2';
const STAFF_CACHE_KEY = 'yt_staff_cache_v1';
const LOGOUT_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;

const STRONG_STROKE_OPTIONS = [
  '50m Serbest Yıldızı',
  '100m Serbest Yıldızı',
  '50m Sırtüstü Yıldızı',
  '100m Sırtüstü Yıldızı',
  '50m Kurbağalama Yıldızı',
  'Serbest & Sırtüstü Yıldızı',
  'Kulaç Tekniği Ustası',
  'Çıkış & Dönüş Uzmanı',
  'Suyun Ritmi',
  'Kulvar Hakimiyeti',
  'Hız & Dayanıklılık Adayı',
  'Minikler Baraj Avcısı',
  'Yeni Sezon Sürprizi',
  'Temiz Nefes & Duruş',
  'Sprint Kraliçesi / Kralı',
  'Mesafe Kontrolcüsü',
  'Teknik Gelişim Yıldızı',
  'Takım Ruhu Lideri',
  'Azim & Disiplin Rozeti',
  'Havuzun Enerjisi'
];

function getAnnTypeMeta(type) {
  const t = String(type || '').toLocaleLowerCase('tr-TR');
  if (t.includes('yarış') || t.includes('yaris')) return { cls: 'ann-type-yaris', icon: '🏆', label: 'Yarış' };
  if (t.includes('ölçüm') || t.includes('olcum')) return { cls: 'ann-type-olcum', icon: '⏱️', label: 'Ölçüm' };
  if (t.includes('tatil')) return { cls: 'ann-type-tatil', icon: '🗓️', label: 'Tatil' };
  return { cls: 'ann-type-duyuru', icon: '📢', label: String(type || 'Duyuru') };
}

function initSeasonGoalsControl() {
  const goalsEl = document.getElementById('seasonGoalsList');
  if (goalsEl) {
    goalsEl.innerHTML = SEASON_GOALS.map(g => `<option value="${escapeHtml(g)}"></option>`).join('');
  }

  const selectEl = document.getElementById('aFocusGoalSelect');
  const noteEl = document.getElementById('aFocusNote');
  if (!selectEl) return;

  selectEl.innerHTML =
    `<option value="">Sezon Hedefi Seç (${SEASON_GOALS.length} seçenek)</option>` +
    SEASON_GOALS.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('') +
    `<option value="${CUSTOM_GOAL_VALUE}">Özel hedef yaz...</option>`;

  selectEl.addEventListener('change', () => {
    const val = selectEl.value;
    if (val === CUSTOM_GOAL_VALUE) {
      if (noteEl) {
        noteEl.classList.remove('hidden');
        if (SEASON_GOALS.includes(noteEl.value)) noteEl.value = '';
        noteEl.focus();
      }
    } else if (noteEl) {
      noteEl.value = val;
      noteEl.classList.add('hidden');
    }
  });
}

function setFocusGoalControlValue(goalText) {
  const clean = String(goalText || '').trim();
  const selectEl = document.getElementById('aFocusGoalSelect');
  const noteEl = document.getElementById('aFocusNote');

  if (!selectEl) {
    if (noteEl) noteEl.value = clean;
    return;
  }

  if (!clean) {
    selectEl.value = '';
    if (noteEl) {
      noteEl.value = '';
      noteEl.classList.add('hidden');
    }
    return;
  }

  if (SEASON_GOALS.includes(clean)) {
    selectEl.value = clean;
    if (noteEl) {
      noteEl.value = clean;
      noteEl.classList.add('hidden');
    }
  } else {
    selectEl.value = CUSTOM_GOAL_VALUE;
    if (noteEl) {
      noteEl.value = clean;
      noteEl.classList.remove('hidden');
    }
  }
}

function getFocusGoalControlValue() {
  const selectEl = document.getElementById('aFocusGoalSelect');
  const noteEl = document.getElementById('aFocusNote');
  if (!selectEl) return noteEl ? noteEl.value.trim() : '';
  if (selectEl.value === CUSTOM_GOAL_VALUE) return noteEl ? noteEl.value.trim() : '';
  return selectEl.value.trim();
}

initSeasonGoalsControl();

const state = { pin: '', mode: 'public', activeTab: '', athletes: [], rosterAthletes: [], announcements: [], benchmarks: [], quizProgress: [], drylandProgress: [], selectedAthlete: '', notes: {}, athleteAuth: null, pendingTabAfterAuth: '', editingScience: null, chartMetric: '' };
let pendingBirthdayAthlete = null, editingAnnouncementItem = null, viewingAnnouncementItem = null;

function hasAthleteOrStaffSession() { return Boolean(state.athleteAuth && state.athleteAuth.verified); }
function canSeeBirthdayDetails() { return state.mode === 'coach' || hasAthleteOrStaffSession(); }
function clearStaffCache_() {
  try {
    sessionStorage.removeItem(STAFF_CACHE_KEY);
  } catch (_) {}
}
function saveStaffCache_() {
  const isCoach = state.mode === 'coach';
  const isLifeguard = isLifeguardSession(state);
  if (!isCoach && !isLifeguard) return;
  try {
    sessionStorage.setItem(STAFF_CACHE_KEY, JSON.stringify({
      ts: Date.now(),
      mode: isCoach ? 'coach' : 'lifeguard',
      accessCode: isLifeguard ? (state.athleteAuth?.accessCode || '') : '',
      announcements: state.announcements || [],
      benchmarks: state.benchmarks || [],
      attendanceCycleStart: state.attendanceCycleStart || '',
      athletes: state.athletes || [],
      rosterAthletes: (state.rosterAthletes && state.rosterAthletes.length) ? state.rosterAthletes : (state.athletes || []),
      quizProgress: state.quizProgress || [],
      drylandProgress: state.drylandProgress || []
    }));
  } catch (_) {}
}
function showApiNotice(msg) {
  const el = document.getElementById('apiNotice');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.toggle('hidden', !msg);
}
function parseTabFromLocation() {
  const h = location.hash.replace(/^#/, '').toLowerCase();
  if (PATH_TABS[h]) return PATH_TABS[h];
  if (['overview', 'athletes', 'coach'].includes(h)) return h;
  let last = location.pathname.split('/').filter(Boolean).pop() || '';
  try { last = decodeURIComponent(last); } catch (_) {}
  last = last.toLowerCase();
  return PATH_TABS[last] || '';
}
function activateTab(tabName, options = {}) {
  const valid = ['overview', 'athletes', 'coach'];
  let target = valid.includes(tabName) ? tabName : '';
  if (target === 'athletes' && state.mode !== 'coach' && !hasAthleteOrStaffSession()) {
    openAuthModal(state, 'athletes');
    if (!state.activeTab) return;
    target = state.activeTab;
  }
  state.activeTab = target;
  document.body.classList.toggle('subtab-active', Boolean(target));
  document.querySelectorAll('nav.top-nav button, nav.bottom button').forEach(b => b.classList.toggle('active', b.dataset.tab === target));
  valid.forEach(id => {
    const tabEl = document.getElementById('tab-' + id);
    if (tabEl) tabEl.classList.toggle('hidden', id !== target);
  });
  if (options.updateHash !== false) {
    const base = getBasePath() || '/yuzme-takip';
    const desired = target ? `${base}/${TAB_PATHS[target]}` : `${base}/`;
    if (location.pathname !== desired || location.hash) history.replaceState(null, '', desired + (location.search || ''));
  }
}
function moveQuizCardToCoachPanelBottom() {
  const coachPanel = document.getElementById('coachPanel');
  const quizBody = document.getElementById('coachQuizTableBody');
  if (!coachPanel || !quizBody) return;
  const quizCard = document.getElementById('coachQuizCard') || quizBody.closest('.card, section, [data-quiz-card]');
  if (quizCard && quizCard.parentElement && coachPanel.contains(quizCard)) {
    coachPanel.appendChild(quizCard);
  }
  const drylandCard = document.getElementById('coachDrylandCard');
  if (drylandCard && drylandCard.parentElement && coachPanel.contains(drylandCard)) {
    coachPanel.appendChild(drylandCard);
  }
}
function readScienceFormInputs(fallback = null) {
  const base = computeScienceMetrics(fallback || {});
  const val = (id, def = '') => {
    const el = document.getElementById(id);
    return el ? el.value : def;
  };
  const nextHeight = val('anthroHeight', base.anthro?.heightCm ?? '');
  const nextWeight = val('anthroWeight', base.anthro?.weightKg ?? '');
  const nextWingspan = val('anthroWingspan', base.anthro?.wingspanCm ?? '');
  const hasAnthroInput = Boolean(
    String(nextHeight).trim() || String(nextWeight).trim() || String(nextWingspan).trim()
  );
  const rawAnthroDate = val('anthroMeasuredAt', base.anthro?.measuredAt || '');
  const anthro = mergeAnthroWithHistory(base.anthro, {
    heightCm: nextHeight,
    weightKg: nextWeight,
    wingspanCm: nextWingspan,
    measuredAt: rawAnthroDate || (hasAnthroInput ? todayIso() : '')
  });
  return computeScienceMetrics({
    ...base,
    stroke: val('sciStroke', base.stroke),
    pushType: val('sciPushType', base.pushType),
    pool25TimeSec: val('sciPool25Time', base.pool25TimeSec ?? ''),
    strokes25: val('sciStrokes25', base.strokes25 ?? ''),
    hrContext: val('sciHrContext', base.hrContext),
    restHr: val('sciRestHr', base.restHr ?? ''),
    maxHr200: val('sciMaxHr200', base.maxHr200 ?? ''),
    recHr1m: val('sciRecHr1m', base.recHr1m ?? ''),
    measuredAt: val('sciMeasuredAt', base.measuredAt || todayIso()),
    splitFatigueNote: val('sciFatigueNote', base.splitFatigueNote || ''),
    updatedAt: new Date().toISOString(),
    anthro
  });
}
function populateScienceFormInputs(athlete) {
  const sci = computeScienceMetrics((athlete && (athlete.science || athlete.science_json)) || {});
  state.editingScience = sci;
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };
  setVal('sciStroke', sci.stroke);
  setVal('sciPushType', sci.pushType);
  setVal('sciPool25Time', sci.pool25TimeSec ?? '');
  setVal('sciStrokes25', sci.strokes25 ?? '');
  setVal('sciHrContext', sci.hrContext);
  setVal('sciRestHr', sci.restHr ?? '');
  setVal('sciMaxHr200', sci.maxHr200 ?? '');
  setVal('sciRecHr1m', sci.recHr1m ?? '');
  setVal('sciMeasuredAt', sci.measuredAt || todayIso());
  setVal('sciFatigueNote', sci.splitFatigueNote || '');
  setVal('anthroHeight', sci.anthro?.heightCm ?? '');
  setVal('anthroWeight', sci.anthro?.weightKg ?? '');
  setVal('anthroWingspan', sci.anthro?.wingspanCm ?? '');
  setVal('anthroMeasuredAt', sci.anthro?.measuredAt || '');
  updateScienceLivePreview();
}
function updateScienceLivePreview() {
  const sci = readScienceFormInputs(state.editingScience);
  const preview = document.getElementById('sciLivePreview');
  if (preview) {
    const fmt = (v, suffix = '') => (v !== null && v !== undefined ? `${v}${suffix}` : '—');
    const proj = sci.projStrokes50 !== null && sci.projStrokes100 !== null ? `${sci.projStrokes50}/${sci.projStrokes100}` : '—';
    const warn = sci.hrAnomaly ? ' · ⚠️ 1.dk KAH > Max' : '';
    preview.textContent =
      `DPS: ${fmt(sci.dps, 'm')} · SWOLF: ${fmt(sci.swolf)} · 50/100m Tahmin: ${proj} · ` +
      `${getHrContextLabel(sci.hrContext)} · ${getPushTypeLabel(sci.pushType)} · 1dk ↓KAH: ${fmt(sci.hrDelta1m)}${warn}`;
  }
  const anthroPreview = document.getElementById('anthroLivePreview');
  if (anthroPreview) {
    const a = sci.anthro || {};
    const bmiText = a.bmi !== null && a.bmi !== undefined ? a.bmi : '—';
    const apeText = a.apeIndexCm !== null && a.apeIndexCm !== undefined
      ? `${a.apeIndexCm > 0 ? '+' : ''}${a.apeIndexCm} cm${a.apeIndexRatio !== null ? ` (${a.apeIndexRatio})` : ''}`
      : '—';
    const deltaParts = [];
    if (a.heightDeltaCm) deltaParts.push(`Boy ${a.heightDeltaCm > 0 ? '+' : ''}${a.heightDeltaCm} cm`);
    if (a.weightDeltaKg) deltaParts.push(`Kilo ${a.weightDeltaKg > 0 ? '+' : ''}${a.weightDeltaKg} kg`);
    if (a.wingspanDeltaCm) deltaParts.push(`Kulaç ${a.wingspanDeltaCm > 0 ? '+' : ''}${a.wingspanDeltaCm} cm`);
    const deltaText = deltaParts.length ? ` · Fark: ${deltaParts.join(', ')}` : '';
    anthroPreview.textContent = `BKİ: ${bmiText} · Ape Index: ${apeText}${deltaText}`;
  }
}
// Sunucuya yazar; hata olursa kullanıcıya bildirir ve false döner (form dolu kalır)
async function tryPost(payload) {
  try {
    await postJson(payload);
    return true;
  } catch (err) {
    const reason = err?.name === 'AbortError'
      ? 'Sunucu zamanında yanıt vermedi. Tekrar denemeden önce sayfayı yenileyip kaydın oluşup oluşmadığına bakın.'
      : (err?.message || 'Bağlantı hatası');
    alert(`İşlem tamamlanamadı: ${reason}`);
    return false;
  }
}
async function handleResetAthleteAuth(code) {
  if (!confirm(`${code} şifresi sıfırlansın mı?`)) return;
  if (!await tryPost({ pin: state.pin, action: 'reset_athlete_auth', accessCode: code })) return;
  markResetLocal(code);
  await loadData(state.pin);
}
function clearAthleteSessionState() {
  const token = state.athleteAuth?.sessionToken;
  if (token) postJson({ action: 'revoke_session', sessionToken: token }).catch(() => {});
  sessionStorage.removeItem(ATH_AUTH_KEY);
  clearStaffCache_();
  state.athleteAuth = null;
  state.selectedAthlete = '';
  state.editingScience = null;
  syncAttendanceMount(state);
}
function hasMeaningfulPbs(pbs) {
  if (!pbs || typeof pbs !== 'object') return false;
  return Object.values(pbs).some(v => {
    const t = cleanTime(v);
    return t && t !== '—';
  });
}
function mergeAthleteList_(rawList, prevAthletes) {
  const prevByCode = new Map((prevAthletes || []).map(x => [String(x.accessCode || '').toUpperCase(), x]));
  const prevByName = new Map((prevAthletes || []).map(x => [String(x.name || ''), x]));
  return (rawList || []).map(a => {
    const prev = (a.accessCode ? prevByCode.get(String(a.accessCode).toUpperCase()) : null) || prevByName.get(String(a.name || ''));
    const incomingPbs = a.pbs || a.personalBests || a.pb;
    const prevPbs = prev && (prev.pbs || prev.personalBests || prev.pb);
    const mergedPbs = hasMeaningfulPbs(incomingPbs) ? incomingPbs : (prevPbs || incomingPbs || {});
    return { ...prev, ...a, pbs: mergedPbs };
  });
}
async function loadData(pin = '') {
  state.pin = pin;
  let data;
  if (pin) {
    data = await postJson({ action: 'get_coach_data', pin });
  } else {
    let url = `${API_URL}?action=public&_t=${Date.now()}`;
    if (isLifeguardSession(state) && state.athleteAuth.sessionToken) {
      url = `${API_URL}?action=lifeguard&staffCode=${encodeURIComponent(state.athleteAuth.accessCode)}&sessionToken=${encodeURIComponent(state.athleteAuth.sessionToken)}&_t=${Date.now()}`;
    } else if (hasAthleteOrStaffSession() && state.athleteAuth.accessCode && state.athleteAuth.sessionToken) {
      url = `${API_URL}?action=public&athleteCode=${encodeURIComponent(state.athleteAuth.accessCode)}&sessionToken=${encodeURIComponent(state.athleteAuth.sessionToken)}&_t=${Date.now()}`;
    }
    const res = await fetchWithTimeout(url, { cache: 'no-store' });
    data = await res.json();
    if (handleSessionExpired(data)) return;
    if (!data.ok) throw new Error(data.error || 'Veri alınamadı');
  }

  showApiNotice('');
  const savedNotes = JSON.parse(localStorage.getItem('yt_focus_notes_v1') || '{}');
  const prevPool = [...(state.rosterAthletes || []), ...(state.athletes || [])];

  const rawList = (data.athletes && data.athletes.length)
    ? data.athletes
    : (isLifeguardSession(state) ? state.athletes : (data.athletes || []));

  let nextAthletes = mergeAthleteList_(rawList, prevPool);
  let nextRoster = nextAthletes.length > 1 ? nextAthletes : mergeAthleteList_(state.rosterAthletes || [], nextAthletes);

  if (!pin && hasAthleteOrStaffSession() && !isLifeguardSession(state)) {
    const authCode = String(state.athleteAuth.accessCode || '').toUpperCase();
    const own = nextAthletes.filter(a => String(a.accessCode || '').toUpperCase() === authCode);
    if (own.length) {
      const authPbs = state.athleteAuth.pbs || state.athleteAuth.athlete?.pbs || state.athleteAuth.athlete?.personalBests || state.athleteAuth.athlete?.pb;
      nextAthletes = own.map(a => (hasMeaningfulPbs(a.pbs) ? a : { ...a, pbs: authPbs || a.pbs || {} }));
      if (!nextRoster.length) nextRoster = nextAthletes;
      try {
        state.athleteAuth.athlete = nextAthletes[0];
        if (Array.isArray(data.quizProgress) && data.quizProgress.length) {
          state.athleteAuth.quizSummary = data.quizProgress[0];
        }
        if (Array.isArray(data.drylandProgress) && data.drylandProgress.length) {
          state.athleteAuth.drylandSummary = data.drylandProgress[0];
        }
        sessionStorage.setItem(ATH_AUTH_KEY, JSON.stringify(state.athleteAuth));
      } catch (_) {}
    }
  }
  Object.assign(state, data, { athletes: nextAthletes, rosterAthletes: nextRoster, pin, notes: savedNotes });

  if (state.mode === 'coach' || isLifeguardSession(state)) {
    saveStaffCache_();
  } else if (!pin && !hasAthleteOrStaffSession()) {
    try {
      localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({
        ts: Date.now(),
        announcements: state.announcements || [],
        benchmarks: state.benchmarks || [],
        attendanceCycleStart: state.attendanceCycleStart || '',
        athletes: (nextRoster && nextRoster.length) ? nextRoster : nextAthletes
      }));
    } catch (_) {}
  }

  renderAll();
}
function renderBirthdayPanel(athletes) {
  const panel = document.getElementById('birthdayPanel');
  if (!panel) return;
  const groups = new Map();
  athletes.forEach(a => {
    const info = getBirthdayInfo(a, BIRTHDAY_WINDOW_DAYS);
    if (!info || !info.isUpcoming) return;
    const key = `${info.label}-${info.diffDays}`;
    if (!groups.has(key)) groups.set(key, { label: info.label, diffDays: info.diffDays, athletes: [] });
    groups.get(key).athletes.push({ name: a.name, turningAge: info.turningAge });
  });
  const list = [...groups.values()].sort((a, b) => a.diffDays - b.diffDays);
  if (!list.length) return panel.classList.add('hidden');
  panel.classList.remove('hidden');
  const total = list.reduce((s, g) => s + g.athletes.length, 0);
  if (!canSeeBirthdayDetails()) {
    panel.innerHTML = `<div class="row"><strong>🎂 Önümüzdeki ${BIRTHDAY_WINDOW_DAYS} günde ${total} doğum günü</strong><span class="pill">Giriş yapıldığında görünür</span></div>`;
    return;
  }
  panel.innerHTML = `<div class="row"><strong>🎂 Yaklaşan Doğum Günleri</strong><span class="pill">${total} sporcu</span></div><div class="bday-groups">${list.map(g => `<div class="bday-group"><div class="bday-date"><span>${g.label}</span><span>${g.diffDays === 0 ? 'Bugün' : `${g.diffDays} gün`}</span></div><div class="bday-names">${g.athletes.map(x => `<button type="button" class="bday-chip" data-focus-name="${escapeHtml(x.name)}">${escapeHtml(x.name)} · ${x.turningAge}</button>`).join('')}</div></div>`).join('')}</div>`;
}
function renderAll() {
  const isCoach = state.mode === 'coach', isLifeguard = isLifeguardSession(state);
  const canAccessCoachTab = isCoach || isLifeguard;
  const actions = document.getElementById('headerActions');
  const badge = document.getElementById('modeBadge');
  const headerBtn = document.getElementById('headerAuthBtn');
  if (badge && headerBtn) {
    if (isCoach) {
      actions?.classList.add('is-capsule');
      badge.innerHTML = '<span class="status-dot is-coach"></span>Antrenör';
      badge.className = 'pill role-badge coach';
      headerBtn.innerHTML = LOGOUT_ICON_SVG;
      headerBtn.className = 'logout-icon-btn';
      headerBtn.setAttribute('aria-label', 'Çıkış Yap');
      headerBtn.setAttribute('title', 'Çıkış Yap');
    } else if (hasAthleteOrStaffSession()) {
      const codeText = escapeHtml(state.athleteAuth.accessCode || '');
      actions?.classList.add('is-capsule');
      badge.innerHTML = `<span class="status-dot ${isLifeguard ? 'is-staff' : 'is-athlete'}"></span>${codeText}`;
      badge.className = `pill role-badge ${isLifeguard ? 'staff' : 'athlete'}`;
      headerBtn.innerHTML = LOGOUT_ICON_SVG;
      headerBtn.className = 'logout-icon-btn';
      headerBtn.setAttribute('aria-label', 'Çıkış Yap');
      headerBtn.setAttribute('title', 'Çıkış Yap');
    } else {
      actions?.classList.remove('is-capsule');
      badge.textContent = '';
      badge.className = 'pill role-badge hidden';
      headerBtn.textContent = 'Giriş';
      headerBtn.className = 'primary';
      headerBtn.setAttribute('aria-label', 'Giriş Yap');
      headerBtn.removeAttribute('title');
    }
  }

  document.getElementById('pinPanel')?.classList.toggle('hidden', canAccessCoachTab);
  document.getElementById('coachPanel')?.classList.toggle('hidden', !canAccessCoachTab);
  document.querySelectorAll('#coachPanel .coach-only').forEach(el => el.classList.toggle('hidden', !isCoach));
  const lgBar = document.getElementById('lifeguardHeaderBar');
  if (lgBar) lgBar.classList.toggle('hidden', !isLifeguard);
  const lgBadge = document.getElementById('lifeguardModeBadge');
  if (lgBadge && isLifeguard) lgBadge.textContent = `Cankurtaran (${state.athleteAuth.accessCode}) · Yoklama Modu`;

  const activeAnn = (state.announcements || []).filter(a => a.active);
  const ticker = document.getElementById('ticker');
  if (ticker) {
    ticker.classList.add('ann-feed');
    ticker.removeAttribute('title');
    if (!activeAnn.length) {
      ticker.innerHTML = '<div class="ann-empty">Şu an aktif duyuru yok.</div>';
      ticker.onclick = null;
    } else {
      ticker.innerHTML = activeAnn.map((a, idx) => {
        const meta = getAnnTypeMeta(a.type);
        const rawDetail = normalizeNewlines(a.detail || '').trim();
        const previewHtml = rawDetail
          ? `<p class="ann-card-preview">${escapeHtml(rawDetail)}</p>`
          : '';
        return `
          <button type="button" class="ann-card ${meta.cls}" data-ann-view-idx="${idx}">
            <div class="ann-card-top">
              <span class="ann-type-badge">${meta.icon} ${escapeHtml(meta.label)}</span>
              <span class="ann-card-cta">Detayını Oku →</span>
            </div>
            <strong class="ann-card-title">${escapeHtml(a.title || '')}</strong>
            ${previewHtml}
          </button>
        `;
      }).join('');
      ticker.onclick = (e) => {
        const card = e.target.closest('[data-ann-view-idx]');
        if (!card) return;
        const item = activeAnn[Number(card.getAttribute('data-ann-view-idx'))];
        if (!item) return;
        viewingAnnouncementItem = item;
        const annViewType = document.getElementById('annViewType');
        const annViewTitle = document.getElementById('annViewTitle');
        const annViewBody = document.getElementById('annViewBody');
        if (annViewType) annViewType.textContent = item.type || 'Duyuru';
        if (annViewTitle) annViewTitle.textContent = item.title || '';
        if (annViewBody) annViewBody.textContent = normalizeNewlines(item.detail || '');
        document.getElementById('annViewBackdrop')?.classList.remove('hidden');
      };
    }
  }

  const athletes = state.athletes || [];
  renderBirthdayPanel(athletes);
  let g = 0, y = 0, r = 0, sum = 0, n = 0;
  athletes.forEach(a => {
    const zs = Object.values(a.zones || {});
    if (zs.some(v => zoneKind(v).cls === 'YESIL')) g++; else if (zs.some(v => zoneKind(v).cls === 'SARI')) y++; else if (zs.some(v => zoneKind(v).cls === 'KIRMIZI')) r++;
    const pct = getAttendanceInfo(a.attendance).pct; if (pct > 0) { sum += pct; n++; }
  });
  const kpiTotal = document.getElementById('kpiTotal'); if (kpiTotal) kpiTotal.textContent = athletes.length;
  const kpiGreen = document.getElementById('kpiGreen'); if (kpiGreen) kpiGreen.textContent = g;
  const kpiYellow = document.getElementById('kpiYellow'); if (kpiYellow) kpiYellow.textContent = y;
  const kpiRed = document.getElementById('kpiRed'); if (kpiRed) kpiRed.textContent = r;
  const kpiAtt = document.getElementById('kpiAtt'); if (kpiAtt) kpiAtt.textContent = n ? `%${Math.round(sum / n)}` : '—';

  const isStaffOrCoach = isCoach || isLifeguard;
  const kpiGrid = document.getElementById('kpiGrid') || document.getElementById('kpiTotal')?.closest('.kpi-grid, .kpis, .grid');
  if (kpiGrid) {
    kpiGrid.classList.toggle('hidden', !isStaffOrCoach);
    kpiGrid.classList.toggle('kpi-strip-compact', isStaffOrCoach);
  }

  renderDailyQuiz(state, isLifeguard);
  renderDailyDryland(state, isLifeguard);

  if (state.activeTab === 'overview') {
    const benchTable = document.getElementById('benchTable');
    if (benchTable) {
      const ownYear = (!isCoach && !isLifeguard && hasAthleteOrStaffSession() && athletes.length === 1)
        ? Number(athletes[0].birthYear || 0)
        : 0;
      const sorted = [...(state.benchmarks || [])].sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
      const thead = '<thead><tr><th>Yıl</th><th>50Serb</th><th>100Serb</th><th>50Sırt</th><th>100Sırt</th><th>50Kur</th></tr></thead>';
      const tbody = '<tbody>' + sorted.map(b => {
        const v = (b.values || []).map(cleanTime);
        const isOwn = ownYear && Number(b.year) === ownYear;
        const ownBadge = isOwn ? '<span class="bench-own-tag">Senin Yaşın</span>' : '';
        const cell = (x, z) => `<span class="t-pair"><span class="t-g">${x}</span><span class="t-y">${z}</span></span>`;
        return `<tr class="${isOwn ? 'is-own-year' : ''}"><td class="bench-year"><div class="bench-year-cell"><span>${b.year}</span>${ownBadge}</div></td><td>${cell(v[0], v[1])}</td><td>${cell(v[2], v[3])}</td><td>${cell(v[4], v[5])}</td><td>${cell(v[6], v[7])}</td><td>${cell(v[8], v[9])}</td></tr>`;
      }).join('') + '</tbody>';
      benchTable.innerHTML = thead + tbody;
    }
  }
  if (state.activeTab === 'athletes') {
    const unlocked = isCoach || hasAthleteOrStaffSession();
    document.getElementById('athleteContent')?.classList.toggle('hidden', !unlocked);
    if (unlocked) {
      const sessionEl = document.getElementById('activeAthleteSession');
      if (sessionEl) sessionEl.textContent = isCoach ? 'Antrenör Görünümü' : isLifeguard ? `Cankurtaran (${state.athleteAuth.accessCode}) · Yoklama Yetkili` : `Veli: ${state.athleteAuth.accessCode}`;

      if (isLifeguard) {
        document.getElementById('listView')?.classList.add('hidden');
        document.getElementById('focusView')?.classList.remove('hidden');
        const fv = document.getElementById('focusView');
        const rosterSource = (state.rosterAthletes && state.rosterAthletes.length) ? state.rosterAthletes : athletes;
        if (fv) {
          fv.innerHTML = renderParentRosterHtml(state, rosterSource, '');
        }
        syncAttendanceMount(state);
      } else {
        const visible = isCoach ? athletes : athletes.filter(a => String(a.accessCode || '').toUpperCase() === String(state.athleteAuth.accessCode || '').toUpperCase());
        const yearFilter = document.getElementById('yearFilter');
        const curY = yearFilter ? yearFilter.value : '';
        if (yearFilter) {
          const years = [...new Set(visible.map(a => a.birthYear).filter(Boolean))].sort((a, b) => b - a);
          yearFilter.innerHTML = '<option value="">Tüm Yıllar</option>' + years.map(y => `<option ${String(y) === curY ? 'selected' : ''}>${y}</option>`).join('');
        }
        const searchInput = document.getElementById('searchInput');
        const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
        const filtered = visible.filter(a => (!q || a.name.toLowerCase().includes(q) || String(a.accessCode || '').toLowerCase().includes(q)) && (!curY || String(a.birthYear) === curY));
        const focusName = isCoach ? state.selectedAthlete : (visible[0] ? visible[0].name : '');
        const focusA = focusName ? visible.find(a => a.name === focusName) : null;
        document.getElementById('listView')?.classList.toggle('hidden', Boolean(focusA));
        document.getElementById('focusView')?.classList.toggle('hidden', !focusA);
        if (focusA) {
          const fv = document.getElementById('focusView');
          const rosterSource = (state.rosterAthletes && state.rosterAthletes.length) ? state.rosterAthletes : athletes;
          const rosterHtml = !isCoach
            ? renderParentRosterHtml(state, rosterSource, state.athleteAuth?.accessCode || '')
            : '';
          if (fv) {
            fv.innerHTML =
              `<div class="row"><button type="button" id="backListBtn">← Tüm Sporculara Dön</button></div>` +
              renderAthleteCardHtml(state, focusA, isCoach, true) +
              rosterHtml;
          }
        } else {
          const grid = document.getElementById('athleteGrid');
          if (grid) grid.innerHTML = filtered.map(a => renderAthleteCardHtml(state, a, isCoach, false)).join('');
        }
        syncAttendanceMount(state);
      }
    }
  }
  if (canAccessCoachTab && state.activeTab === 'coach') {
    renderCoachAttendanceDraft(state);
    if (isCoach) {
      renderBulk(state);
      renderCoachAuthTable(state, handleResetAthleteAuth);
      renderCoachQuizStatusTable(state);
      renderCoachDrylandTable(state);
      moveQuizCardToCoachPanelBottom();
      const annListEl = document.getElementById('coachAnnList');
      if (annListEl) {
        annListEl.innerHTML = (state.announcements || []).map(item => `<div class="ann-item"><div class="ann-meta"><div class="row"><strong>[${escapeHtml(item.type)}] ${escapeHtml(item.title)}</strong><span class="pill ${item.active ? 'coach' : ''}">${item.active ? 'Aktif' : 'Pasif'}</span></div><div class="ann-detail-preview">${escapeHtml(normalizeNewlines(item.detail || ''))}</div></div><div class="ann-actions"><button type="button" class="mini" data-ann-toggle="${item.rowIndex}">${item.active ? 'Pasif Yap' : 'Aktif Yap'}</button><button type="button" class="mini primary" data-ann-edit="${item.rowIndex}">Düzenle</button><button type="button" class="mini danger" data-ann-del="${item.rowIndex}">Sil</button></div></div>`).join('') || '<span class="hint">Duyuru yok.</span>';
      }
    }
  }
}

document.addEventListener('click', async (e) => {
  const chartBtn = e.target.closest('[data-chart-metric]');
  if (chartBtn) {
    state.chartMetric = chartBtn.getAttribute('data-chart-metric') || '';
    renderAll();
    return;
  }
  const focusBtn = e.target.closest('[data-focus-name]');
  if (focusBtn) {
    if (isLifeguardSession(state)) return;
    state.selectedAthlete = focusBtn.getAttribute('data-focus-name');
    state.chartMetric = '';
    activateTab('athletes');
    renderAll();
    return;
  }
  if (e.target.closest('#backListBtn')) { state.selectedAthlete = ''; state.chartMetric = ''; renderAll(); return; }
  const editBtn = e.target.closest('[data-edit-name]');
  if (editBtn) {
    const a = state.athletes.find(x => x.name === editBtn.getAttribute('data-edit-name'));
    if (!a) return;
    activateTab('coach');
    const nameEl = document.getElementById('aName');
    const yearEl = document.getElementById('aYear');
    const bdateEl = document.getElementById('aBirthDate');
    const statusEl = document.getElementById('aStatus');
    if (nameEl) nameEl.value = a.name;
    if (yearEl) yearEl.value = a.birthYear || 2019;
    if (bdateEl) bdateEl.value = a.birthDate || '';
    setFocusGoalControlValue(getFocusNote(state, a));
    if (statusEl) statusEl.value = a.status || 'Aktif';
    const setPb = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.value = cleanTime(a.pbs?.[key]) === '—' ? '' : cleanTime(a.pbs?.[key]);
    };
    setPb('pb50ser', '50ser');
    setPb('pb100ser', '100ser');
    setPb('pb50sirt', '50sirt');
    setPb('pb100sirt', '100sirt');
    setPb('pb50kur', '50kur');
    populateScienceFormInputs(a);
    return;
  }
  const pngBtn = e.target.closest('[data-png-name]');
  if (pngBtn) return downloadSharePng(state, pngBtn.getAttribute('data-png-name'));
  const wpBtn = e.target.closest('[data-wp-name]');
  if (wpBtn) return shareAccessCodeWhatsApp(state.athletes, wpBtn.getAttribute('data-wp-name'));
  const bdayBtn = e.target.closest('[data-bday-name]');
  if (bdayBtn) {
    pendingBirthdayAthlete = state.athletes.find(x => x.name === bdayBtn.getAttribute('data-bday-name'));
    if (!pendingBirthdayAthlete) return;
    const bday = getBirthdayInfo(pendingBirthdayAthlete);
    document.getElementById('bdayModalAthlete').textContent =
      `${pendingBirthdayAthlete.name}${bday ? ` · ${bday.label} (${bday.turningAge} yaş)` : ''}`;

    const autoStroke = getDefaultStrongStroke(pendingBirthdayAthlete);
    const strokeSelect = document.getElementById('bdayStrokeSelect');
    const strokeCustomWrap = document.getElementById('bdayStrokeCustomWrap');
    const strokeInput = document.getElementById('bdayStrokeInput');
    if (strokeSelect) {
      const merged = [autoStroke, ...STRONG_STROKE_OPTIONS.filter(x => x !== autoStroke)].slice(0, 20);
      strokeSelect.innerHTML =
        merged.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('') +
        `<option value="${CUSTOM_STROKE_VALUE}">Özel yaz...</option>`;
      strokeSelect.value = autoStroke;
    }
    if (strokeInput) strokeInput.value = autoStroke;
    strokeCustomWrap?.classList.add('hidden');

    document.getElementById('bdayWishSelect').innerHTML = BIRTHDAY_WISHES
      .map((w, i) => `<option value="${escapeHtml(w)}">${i + 1}. ${escapeHtml(w)}</option>`)
      .join('');

    const teamPreviewEl = document.getElementById('bdayTeamPreview');
    if (teamPreviewEl) {
      const att = getAttendanceInfo(pendingBirthdayAthlete.attendance);
      const focusNote = getFocusNote(state, pendingBirthdayAthlete);
      teamPreviewEl.textContent = focusNote ? `${att.badge} · 🎯 ${focusNote}` : att.badge;
    }

    document.getElementById('bdayModalBackdrop').classList.remove('hidden');
    return;
  }
  const annEdit = e.target.closest('[data-ann-edit]');
  if (annEdit) {
    editingAnnouncementItem = state.announcements.find(x => Number(x.rowIndex) === Number(annEdit.getAttribute('data-ann-edit')));
    if (!editingAnnouncementItem) return;
    document.getElementById('annEditType').value = editingAnnouncementItem.type || 'Duyuru';
    document.getElementById('annEditTitle').value = editingAnnouncementItem.title || '';
    document.getElementById('annEditDetail').value = normalizeNewlines(editingAnnouncementItem.detail || '');
    document.getElementById('annModalBackdrop').classList.remove('hidden');
    return;
  }
  const annToggle = e.target.closest('[data-ann-toggle]');
  if (annToggle) {
    const item = state.announcements.find(x => Number(x.rowIndex) === Number(annToggle.getAttribute('data-ann-toggle')));
    if (!item) return;
    if (!await tryPost({ pin: state.pin, action: 'update_announcement', rowIndex: item.rowIndex, type: item.type, title: item.title, detail: normalizeNewlines(item.detail), active: !item.active })) return;
    return loadData(state.pin);
  }
  const annDel = e.target.closest('[data-ann-del]');
  if (annDel && confirm('Duyuru silinsin mi?')) {
    if (!await tryPost({ pin: state.pin, action: 'delete_announcement', rowIndex: Number(annDel.getAttribute('data-ann-del')) })) return;
    return loadData(state.pin);
  }
});

bindAuthEvents(state, {
  onAuthenticated: async () => {
    const targetTab = isLifeguardSession(state) ? 'coach' : (state.pendingTabAfterAuth || '');
    activateTab(targetTab);
    state.pendingTabAfterAuth = '';
    if (isLifeguardSession(state)) {
      if (state.athletes?.length) state.rosterAthletes = state.athletes;
      saveStaffCache_();
    } else if (state.athleteAuth?.athlete && state.rosterAthletes?.length) {
      state.rosterAthletes = mergeAthleteList_(state.rosterAthletes, [state.athleteAuth.athlete]);
    }
    renderAll();
  },
  onReloadCoach: () => loadData(state.pin)
});
bindAttendanceEvents(state, { onSaved: () => loadData(state.pin) });
initBulk(state, { onSaved: () => loadData(state.pin) });
bindDailyQuizEvents(state, isLifeguardSession);
bindDrylandEvents(state, isLifeguardSession);

document.querySelectorAll('nav.top-nav button, nav.bottom button').forEach(btn => btn.addEventListener('click', () => { activateTab(state.activeTab === btn.dataset.tab ? '' : btn.dataset.tab); renderAll(); }));
document.getElementById('headerAuthBtn')?.addEventListener('click', () => {
  if (state.mode === 'coach') { sessionStorage.removeItem(PIN_STORAGE_KEY); clearStaffCache_(); state.selectedAthlete = ''; state.editingScience = null; loadData('').then(() => activateTab('')); }
  else if (hasAthleteOrStaffSession()) { clearAthleteSessionState(); activateTab(''); renderAll(); }
  else openAuthModal(state, state.activeTab || '');
});
document.getElementById('athleteLogoutBtn')?.addEventListener('click', () => { clearAthleteSessionState(); activateTab(''); renderAll(); });
document.getElementById('lifeguardLogoutBtn')?.addEventListener('click', () => { clearAthleteSessionState(); activateTab(''); renderAll(); });
document.getElementById('logoutBtn')?.addEventListener('click', () => { sessionStorage.removeItem(PIN_STORAGE_KEY); clearStaffCache_(); state.selectedAthlete = ''; state.editingScience = null; loadData('').then(() => activateTab('coach')); });
function showPinMsg(msg) {
  const el = document.getElementById('pinMsg');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.toggle('hidden', !msg);
}
function setPinVisible(visible) {
  const input = document.getElementById('pinInput');
  const toggle = document.getElementById('pinToggle');
  if (input) input.type = visible ? 'text' : 'password';
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(visible));
    toggle.setAttribute('aria-label', visible ? 'PIN kodunu gizle' : 'PIN kodunu göster');
    toggle.textContent = visible ? '🙈' : '👁';
  }
}
document.getElementById('pinToggle')?.addEventListener('click', () => setPinVisible(document.getElementById('pinInput')?.type === 'password'));
document.getElementById('pinInput')?.addEventListener('input', () => showPinMsg(''));
document.getElementById('loginBtn')?.addEventListener('click', async () => {
  const btn = document.getElementById('loginBtn');
  const input = document.getElementById('pinInput');
  const pin = input?.value.trim() || '';
  if (btn.disabled) return;
  if (!pin) return showPinMsg('PIN kodunu girin.');
  showPinMsg('');
  btn.disabled = true;
  btn.textContent = 'Giriş yapılıyor…';
  try {
    await loadData(pin);
    if (state.mode === 'coach') {
      sessionStorage.setItem(PIN_STORAGE_KEY, pin);
      // PIN alanda kalmasın: çıkıştan sonra başkası göremesin
      if (input) input.value = '';
      setPinVisible(false);
      activateTab('coach');
    } else {
      showPinMsg('PIN hatalı.');
    }
  } catch (err) {
    showPinMsg(err?.name === 'AbortError' ? 'Sunucu yanıt vermedi. Tekrar deneyin.' : (err?.message || 'PIN hatalı.'));
  } finally {
    btn.disabled = false;
    btn.textContent = 'Giriş Yap';
  }
});
document.getElementById('pinInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    document.getElementById('loginBtn')?.click();
  }
});
document.getElementById('refreshBtn')?.addEventListener('click', () => loadData(state.pin));
document.getElementById('searchInput')?.addEventListener('input', renderAll);
document.getElementById('yearFilter')?.addEventListener('change', renderAll);
document.getElementById('authSearchInput')?.addEventListener('input', () => renderCoachAuthTable(state, handleResetAthleteAuth));
document.getElementById('authStatusFilter')?.addEventListener('change', () => renderCoachAuthTable(state, handleResetAthleteAuth));
['sciStroke', 'sciPushType', 'sciPool25Time', 'sciStrokes25', 'sciHrContext', 'sciRestHr', 'sciMaxHr200', 'sciRecHr1m', 'sciMeasuredAt', 'sciFatigueNote', 'anthroHeight', 'anthroWeight', 'anthroWingspan', 'anthroMeasuredAt'].forEach(id => {
  const el = document.getElementById(id);
  el?.addEventListener('input', updateScienceLivePreview);
  el?.addEventListener('change', updateScienceLivePreview);
});
const annModalClose = document.getElementById('annModalClose');
const annModalCancel = document.getElementById('annModalCancel');
if (annModalClose && annModalCancel) {
  annModalClose.onclick = annModalCancel.onclick = () => document.getElementById('annModalBackdrop')?.classList.add('hidden');
}
document.getElementById('annModalSave')?.addEventListener('click', async () => {
  if (!editingAnnouncementItem) return;
  const saved = await tryPost({
    pin: state.pin,
    action: 'update_announcement',
    rowIndex: editingAnnouncementItem.rowIndex,
    type: document.getElementById('annEditType')?.value || 'Duyuru',
    title: document.getElementById('annEditTitle')?.value.trim() || '',
    detail: normalizeNewlines(document.getElementById('annEditDetail')?.value || '').trim(),
    active: editingAnnouncementItem.active
  });
  if (!saved) return;
  document.getElementById('annModalBackdrop')?.classList.add('hidden');
  await loadData(state.pin);
});
const annViewClose = document.getElementById('annViewClose');
if (annViewClose) annViewClose.onclick = () => document.getElementById('annViewBackdrop')?.classList.add('hidden');
document.getElementById('annViewCopy')?.addEventListener('click', () => navigator.clipboard?.writeText(normalizeNewlines(viewingAnnouncementItem?.detail || '')));
document.getElementById('annViewWhatsApp')?.addEventListener('click', () => window.open(`https://wa.me/?text=${encodeURIComponent(normalizeNewlines(viewingAnnouncementItem?.detail || ''))}`, '_blank', 'noopener'));
const bdayModalClose = document.getElementById('bdayModalClose');
const bdayModalCancel = document.getElementById('bdayModalCancel');
if (bdayModalClose && bdayModalCancel) {
  bdayModalClose.onclick = bdayModalCancel.onclick = () => document.getElementById('bdayModalBackdrop')?.classList.add('hidden');
}
document.getElementById('bdayStrokeSelect')?.addEventListener('change', (e) => {
  const isCustom = e.target.value === CUSTOM_STROKE_VALUE;
  document.getElementById('bdayStrokeCustomWrap')?.classList.toggle('hidden', !isCustom);
  if (isCustom) document.getElementById('bdayStrokeInput')?.focus();
});
document.getElementById('bdayModalDownload')?.addEventListener('click', async () => {
  if (!pendingBirthdayAthlete) return;
  const selVal = document.getElementById('bdayStrokeSelect')?.value || '';
  const customVal = document.getElementById('bdayStrokeInput')?.value || '';
  const strongStroke = selVal === CUSTOM_STROKE_VALUE ? customVal : (selVal || customVal);
  await downloadSharePng(state, pendingBirthdayAthlete.name, {
    birthday: true,
    customWish: document.getElementById('bdayWishSelect')?.value || '',
    strongStroke
  });
  document.getElementById('bdayModalBackdrop')?.classList.add('hidden');
});
document.getElementById('upsertForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const scienceObj = readScienceFormInputs(state.editingScience);
  const scienceJson = serializeScienceJson(scienceObj);
  const getV = (id) => document.getElementById(id)?.value ?? '';
  const saved = await tryPost({
    pin: state.pin,
    action: 'upsert_athlete',
    name: getV('aName').trim(),
    birthYear: Number(getV('aYear')),
    birthDate: getV('aBirthDate').trim(),
    focusNote: getFocusGoalControlValue(),
    status: getV('aStatus'),
    pbs: { '50ser': getV('pb50ser'), '100ser': getV('pb100ser'), '50sirt': getV('pb50sirt'), '100sirt': getV('pb100sirt'), '50kur': getV('pb50kur') },
    science: scienceObj,
    science_json: scienceJson
  });
  if (!saved) return;
  state.editingScience = null;
  e.target.reset();
  setFocusGoalControlValue('');
  updateScienceLivePreview();
  alert('Kaydedildi');
  await loadData(state.pin);
});
document.getElementById('annForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const getV = (id) => document.getElementById(id)?.value ?? '';
  if (!await tryPost({ pin: state.pin, action: 'add_announcement', type: getV('annType'), title: getV('annTitle').trim(), detail: normalizeNewlines(getV('annDetail')).trim(), active: true })) return;
  e.target.reset(); alert('Duyuru yayınlandı'); await loadData(state.pin);
});
document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
  const lines = [['Ad Soyad', 'Kod', 'Yıl', 'Durum', 'science_json'].map(csvEscape).join(';')];
  state.athletes.forEach(a => lines.push([a.name, a.accessCode || '', a.birthYear || '', getEffectiveAuthStatus(a), serializeScienceJson(a.science || a.science_json || {})].map(csvEscape).join(';')));
  triggerDownload(`yuzme-takip-yedek-${todayIso()}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8;');
});
document.getElementById('exportJsonBtn')?.addEventListener('click', () => triggerDownload(`yuzme-takip-yedek-${todayIso()}.json`, JSON.stringify({ athletes: state.athletes, announcements: state.announcements, attendanceDrafts: getAttendanceDrafts() }, null, 2), 'application/json'));

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(SW_VERSION)}`, { updateViaCache: 'none' });
      reg.update();

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    } catch (_) {}
  });
}

try {
  const s = JSON.parse(sessionStorage.getItem(ATH_AUTH_KEY) || 'null');
  if (s && !s.sessionToken) sessionStorage.removeItem(ATH_AUTH_KEY);
  if (s?.verified && s.sessionToken) {
    state.athleteAuth = s;
    if (s.role !== 'lifeguard') {
      if (s.athlete) state.athletes = [s.athlete];
      if (s.quizSummary) state.quizProgress = [s.quizSummary];
      if (s.drylandSummary) state.drylandProgress = [s.drylandSummary];
    }
  }
} catch (_) {}

const savedPin = sessionStorage.getItem(PIN_STORAGE_KEY) || '';
let hydratedFromStaffCache = false;
try {
  const staffCached = JSON.parse(sessionStorage.getItem(STAFF_CACHE_KEY) || 'null');
  const matchesCoach = Boolean(savedPin && staffCached && staffCached.mode === 'coach');
  const matchesLifeguard = Boolean(
    !savedPin &&
    isLifeguardSession(state) &&
    staffCached &&
    staffCached.mode === 'lifeguard' &&
    String(staffCached.accessCode || '').toUpperCase() === String(state.athleteAuth?.accessCode || '').toUpperCase()
  );
  if (matchesCoach || matchesLifeguard) {
    state.pin = matchesCoach ? savedPin : '';
    state.mode = staffCached.mode;
    state.announcements = Array.isArray(staffCached.announcements) ? staffCached.announcements : [];
    state.benchmarks = Array.isArray(staffCached.benchmarks) ? staffCached.benchmarks : [];
    state.attendanceCycleStart = staffCached.attendanceCycleStart || '';
    state.athletes = Array.isArray(staffCached.athletes) ? staffCached.athletes : [];
    state.rosterAthletes = Array.isArray(staffCached.rosterAthletes) && staffCached.rosterAthletes.length
      ? staffCached.rosterAthletes
      : state.athletes;
    state.quizProgress = Array.isArray(staffCached.quizProgress) ? staffCached.quizProgress : [];
    state.drylandProgress = Array.isArray(staffCached.drylandProgress) ? staffCached.drylandProgress : [];
    state.notes = JSON.parse(localStorage.getItem('yt_focus_notes_v1') || '{}');
    hydratedFromStaffCache = true;
  }
} catch (_) {}

// 404.html'nin sakladığı asıl adresi geri yükler (ör. /yuzme-takip/Antrenor bağlantısı)
try {
  const redirect = sessionStorage.getItem('yt_spa_redirect');
  sessionStorage.removeItem('yt_spa_redirect');
  if (redirect && redirect.startsWith('/yuzme-takip/')) history.replaceState(null, '', redirect);
} catch (_) {}
activateTab(parseTabFromLocation(), { updateHash: false });
const params = new URLSearchParams(location.search);
if (params.get('giris') === '1' && !hasAthleteOrStaffSession() && state.mode !== 'coach') { setGateMode(params.get('mod') === 'login' ? 'login' : 'activate'); openAuthModal(state, ''); }
if (sessionStorage.getItem('yt_session_expired')) {
  sessionStorage.removeItem('yt_session_expired');
  setGateMode('login');
  openAuthModal(state, '');
  const msg = document.getElementById('gateMsg');
  msg.textContent = 'Oturum süreniz doldu. Lütfen aynı şifrenizle tekrar giriş yapın.';
  msg.classList.remove('hidden');
}

if (hydratedFromStaffCache) {
  renderAll();
} else {
  try {
    const cached = JSON.parse(localStorage.getItem(PUBLIC_CACHE_KEY) || 'null');
    if (cached && Array.isArray(cached.announcements)) {
      state.announcements = cached.announcements;
      state.benchmarks = cached.benchmarks || [];
      state.attendanceCycleStart = cached.attendanceCycleStart || '';
      if (Array.isArray(cached.athletes) && cached.athletes.length) {
        if (!hasAthleteOrStaffSession()) {
          state.rosterAthletes = cached.athletes;
          state.athletes = cached.athletes;
        } else if (!isLifeguardSession(state)) {
          const ownSeed = state.athleteAuth?.athlete ? [state.athleteAuth.athlete] : [];
          state.rosterAthletes = mergeAthleteList_(cached.athletes, ownSeed);
          if (!state.athletes.length && ownSeed.length) state.athletes = ownSeed;
        }
      }
      renderAll();
    } else if (hasAthleteOrStaffSession() && !isLifeguardSession(state)) {
      renderAll();
    }
  } catch (_) {}
}

loadData(savedPin).catch(e => { showApiNotice(e.message); renderAll(); });
