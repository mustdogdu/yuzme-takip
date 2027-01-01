import { clearCoachCache, openCoachCache, saveCoachCache } from './coachcache.js';
import { bindFeel, renderFeel } from './feel.js';
import { bindAttendanceSummary, resetAttendanceSummary } from './summary.js';
import { applyPick, pickOptionsHtml } from './groups.js';
import { initProgram, renderProgram, resetProgram } from './program.js';
import { initResults, resetResults } from './results.js';
import { API_URL, DATA_CACHE_KEY, BIRTHDAY_WINDOW_DAYS, BIRTHDAY_WISHES, PIN_STORAGE_KEY, ATH_AUTH_KEY, REMEMBER_KEY, SW_VERSION, TAB_PATHS, PATH_TABS, csvEscape, deviceToken, escapeHtml, fetchWithTimeout, getBasePath, handleSessionExpired, normalizeNewlines, postJson, todayIso, triggerDownload, isLaunched } from './config.js';
import { bindAuthEvents, getEffectiveAuthStatus, closeAuthModal, markResetLocal, openAuthModal, renderCoachAuthTable, setGateMode, shareAccessCodeWhatsApp } from './auth.js';
import { bindAttendanceEvents, isLifeguardSession, renderCoachAttendanceDraft, syncAttendanceMount, getAttendanceDrafts } from './attendance.js';
import { initAthleteMeasure, initBulk, renderBulk, setEditAthlete, parseTimeInput } from './bulk.js';
import { initAnalysis, renderAnalysis, resetAnalysis } from './analysis.js';
import { cleanTime, getAttendanceInfo, getBirthdayInfo, getDefaultStrongStroke, getFocusNote, renderAthleteCardHtml, renderGoalCard, renderParentRosterHtml, renderWeekCard, zoneKind } from './cards.js';
import { downloadMeasurePng, downloadSharePng } from './sharecard.js';
import { bindParentVis, renderParentVis } from './parentvis.js';
import { SEASON_GOALS } from './focus.js';
import { initHolidays, renderHolidays } from './holidays.js';
import { closeCodePanel, initSecurity, openCodePanel, renderSecurity } from './security.js';
import { initTechCard, resetTechCard } from './techcard.js';
import { initLicense, renderLicense, resetLicense } from './license.js';
import { closeMonthlyReport, openMonthlyReport } from './monthly.js';
import { initAvatarPicker, renderHeroLine } from './avatars.js';
import { bindDailyQuizEvents, getQuizToday, renderCoachQuizStatusTable, renderDailyQuiz } from './quiz.js';
import { serializeScienceJson } from './science.js';
import { renderGameCard } from './game.js';
import { renderBenchView } from './bench.js';
import { bindDrylandEvents, getDrylandWeek, renderCoachDrylandTable, renderDailyDryland, weekIndex } from './dryland.js';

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

// Okunan duyurular bu cihazda hatırlanır ("Yeni" etiketi için)
const ANN_SEEN_KEY = 'yt_ann_seen_v1';
const annKey_ = a => `${a.date || ''}|${a.title || ''}`;
function readSeenAnn_() {
  try { const v = JSON.parse(localStorage.getItem(ANN_SEEN_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; }
}
function markSeenAnn_(key) {
  try { localStorage.setItem(ANN_SEEN_KEY, JSON.stringify([...new Set([...readSeenAnn_(), key])].slice(-60))); } catch (_) {}
}
// WhatsApp'taki gibi *kalın* yazı ve tıklanabilir bağlantı
function annBodyHtml_(text) {
  return escapeHtml(text)
    .replace(/https?:\/\/[^\s<]+/g, url => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`)
    .replace(/(^|\s)\*(\S(?:[^*\n]*\S)?)\*(?=$|[\s.,:;!?])/g, '$1<b>$2</b>');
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
    `<option value="">Odak yok (silmek için bunu seçin)</option>` +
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

const state = { pin: '', mode: 'public', activeTab: '', athletes: [], rosterAthletes: [], announcements: [], benchmarks: [], quizProgress: [], drylandProgress: [], selectedAthlete: '', notes: {}, athleteAuth: null, pendingTabAfterAuth: '', chartMetric: '' };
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
      holidays: state.holidays || [],
      attendanceCycleStart: state.attendanceCycleStart || '',
      athletes: state.athletes || [],
      rosterAthletes: (state.rosterAthletes && state.rosterAthletes.length) ? state.rosterAthletes : (state.athletes || []),
      quizProgress: state.quizProgress || [],
      drylandProgress: state.drylandProgress || []
    }));
  } catch (_) {}
}
const isNetworkError_ = err => err?.name === 'AbortError' || err instanceof TypeError || err?.message === 'API JSON yanıtı vermedi';
function connectionError_(shown = state.hasData) {
  return Object.assign(new Error(shown
    ? 'Güncel bilgiler alınamadı, son kayıtlı bilgiler gösteriliyor.'
    : 'Sunucuya ulaşılamadı. İnternetinizi kontrol edip tekrar deneyin.'), { retry: true });
}
function clearDataCache_() {
  try { localStorage.removeItem(DATA_CACHE_KEY); sessionStorage.removeItem(DATA_CACHE_KEY); } catch (_) {}
}
function saveDataCache_(data) {
  try {
    clearDataCache_();
    // "Oturumum açık kalsın" seçili değilse bilgiler sekme kapanınca silinir
    const store = localStorage.getItem(REMEMBER_KEY) ? localStorage : sessionStorage;
    store.setItem(DATA_CACHE_KEY, JSON.stringify({ code: String(state.athleteAuth.accessCode || '').toUpperCase(), week: weekIndex(), launched: isLaunched(), data }));
  } catch (_) {}
}
// Sunucu cevabı gelene kadar son bilinen bilgileri gösterir
function applyDataCache_() {
  try {
    const c = JSON.parse(sessionStorage.getItem(DATA_CACHE_KEY) || localStorage.getItem(DATA_CACHE_KEY) || 'null');
    if (!c?.data || c.code !== String(state.athleteAuth?.accessCode || '').toUpperCase()) return false;
    if ((c.week !== weekIndex() || Boolean(c.launched) !== isLaunched()) && c.data.game) c.data.game.surpriseThisWeek = false;
    applyData_(c.data, '');
    return true;
  } catch (_) { return false; }
}
function showApiNotice(msg, retry = false) {
  const el = document.getElementById('apiNotice');
  if (!el) return;
  el.textContent = msg || '';
  if (msg && retry) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini notice-retry';
    b.textContent = '↻ Tekrar dene';
    b.addEventListener('click', () => {
      b.disabled = true;
      b.textContent = 'Deneniyor…';
      document.getElementById('headerRefreshBtn')?.click();
    });
    el.append(b);
  }
  el.classList.toggle('hidden', !msg);
}
function parseTabFromLocation() {
  const h = location.hash.replace(/^#/, '').toLowerCase();
  if (PATH_TABS[h]) return PATH_TABS[h];
  if (['overview', 'athletes', 'coach', 'analysis'].includes(h)) return h;
  let last = location.pathname.split('/').filter(Boolean).pop() || '';
  try { last = decodeURIComponent(last); } catch (_) {}
  last = last.toLowerCase();
  return PATH_TABS[last] || '';
}
// Ana Sayfa: giriş yapılmamışsa diğer sekmeler gibi giriş penceresi açılır
function promptGuestLogin_() {
  if (state.mode === 'coach' || sessionStorage.getItem(PIN_STORAGE_KEY) || hasAthleteOrStaffSession()) return;
  openAuthModal(state, '');
}
function activateTab(tabName, options = {}) {
  const valid = ['overview', 'athletes', 'coach', 'analysis'];
  let target = valid.includes(tabName) ? tabName : '';
  // Analiz yalnızca antrenöre açıktır
  if (target === 'analysis' && state.mode !== 'coach' && !sessionStorage.getItem(PIN_STORAGE_KEY)) target = 'coach';
  // Barajlar ve Sporcular: giriş yapılmamışsa doğrudan giriş penceresi açılır
  if ((target === 'athletes' || target === 'overview') && state.mode !== 'coach' && !hasAthleteOrStaffSession()) {
    openAuthModal(state, target);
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
// Sporcu formu normalde kapalıdır; "Düzenle" ya da "Yeni Sporcu Ekle" ile açılır
function openAthleteForm(title, athlete = null) {
  const form = document.getElementById('upsertForm');
  if (!form) return;
  document.getElementById('upsertTitle').textContent = title;
  setEditAthlete(athlete);
  form.dataset.originalName = athlete?.name || '';
  form.dataset.hadFocus = athlete && getFocusNote(state, athlete) ? '1' : '';
  form.classList.remove('form-closed');
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function closeAthleteForm() {
  const form = document.getElementById('upsertForm');
  if (!form) return;
  form.reset();
  setFocusGoalControlValue('');
  form.classList.add('form-closed');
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
  try { localStorage.removeItem(REMEMBER_KEY); } catch (_) {}
  clearStaffCache_();
  state.athleteAuth = null;
  state.live = false;
  state.hasData = false;
  clearDataCache_();
  state.game = null;
  state.gameByCode = null;
  state.feel = null;
  resetResults();
  resetTechCard(true);
  state.selectedAthlete = '';
  Object.assign(state, { athletes: [], rosterAthletes: [], announcements: [], benchmarks: [], quizProgress: [], drylandProgress: [] });
 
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
  const session = state.coachSession || 0;
  let data;
  if (pin) {
    const getCoach = () => postJson({ action: 'get_coach_data', pin }, 30000);
    // Kısa kopmada bir kez daha denenir. İlk girişte denenmez: ikinci e-posta kodu gitmesin, PIN iki kez sayılmasın
    const again = state.mode === 'coach';
    data = await getCoach()
      .catch(async err => {
        if (!again || !isNetworkError_(err)) throw err;
        await new Promise(done => setTimeout(done, 1500));
        if (session !== (state.coachSession || 0)) return {};
        return getCoach();
      })
      .catch(err => { throw isNetworkError_(err) ? connectionError_(again) : err; });
    if (session !== (state.coachSession || 0)) return; // bu arada çıkış yapıldı
    if (data.needCode) throw Object.assign(new Error('Bu cihaz için e-posta kodu gerekiyor.'), { needCode: data });
    if (!data.ok) {
      throw new Error(data.error || 'Veri alınamadı');
    }
    setCoachStale_(false);
    saveCoachCache(pin, data);
  } else {
    let url = `${API_URL}?action=public&_t=${Date.now()}`;
    if (isLifeguardSession(state) && state.athleteAuth.sessionToken) {
      url = `${API_URL}?action=lifeguard&staffCode=${encodeURIComponent(state.athleteAuth.accessCode)}&sessionToken=${encodeURIComponent(state.athleteAuth.sessionToken)}&_t=${Date.now()}`;
    } else if (hasAthleteOrStaffSession() && state.athleteAuth.accessCode && state.athleteAuth.sessionToken) {
      url = `${API_URL}?action=public&athleteCode=${encodeURIComponent(state.athleteAuth.accessCode)}&sessionToken=${encodeURIComponent(state.athleteAuth.sessionToken)}&_t=${Date.now()}`;
    }
    // Google sunucusu yavaş kalırsa bir kez daha denenir
    const getJson = async () => (await fetchWithTimeout(url, { cache: 'no-store' }, 25000)).json();
    data = await getJson().catch(getJson).catch(() => { throw connectionError_(); });
    if (handleSessionExpired(data)) return;
    if (!data.ok) throw new Error(data.error || 'Veri alınamadı');
  }

  state.live = true;
  if (!pin && hasAthleteOrStaffSession() && !isLifeguardSession(state)) saveDataCache_(data);
  applyData_(data, pin);
}
function setCoachStale_(on) {
  state.coachStale = on;
  const banner = document.getElementById('coachStale');
  if (banner && on) banner.textContent = 'Güncel bilgiler alınıyor… Düzenleme birkaç saniye sonra açılacak.';
  banner?.classList.toggle('hidden', !on);
}
// Eski bilgiyle yeni kaydın üstüne yazılmasın: güncel veri gelene kadar düzenleme kapalı
['click', 'submit'].forEach(type => document.addEventListener(type, e => {
  if (!state.coachStale) return;
  const t = e.target;
  const hit = type === 'submit' ? (t.id === 'upsertForm' || t.id === 'annForm' || t.id === 'holidayForm')
    : t.closest?.('[data-edit-name], [data-wp-name], [data-reset-code], [data-gift], [data-ann-del], [data-ann-toggle], [data-ann-edit], #annForm [type="submit"], #bulkCard button, #visCard input, #secCard button, [data-an-focus], [data-hol-date], [data-hol-del], [data-hol-open], #holidayForm [type="submit"], #licenseCard button, [data-card-score], [data-card-save], [data-card-show], [data-measure-png], [data-month-name], #programCard button, #upsertForm [type="submit"]');
  if (!hit) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  alert('Güncel bilgiler henüz gelmedi. Birkaç saniye sonra tekrar deneyin.');
}, true));
function leaveCoach_() {
  state.coachSession = (state.coachSession || 0) + 1;
  sessionStorage.removeItem(PIN_STORAGE_KEY);
  clearStaffCache_();
  setCoachStale_(false);
  state.selectedAthlete = '';
  state.feelSummary = null;
  resetAttendanceSummary();
  resetProgram();
  resetResults();
  resetAnalysis(true);
  state.kickByCode = null;
  state.parentVis = null;
  state.security = null;
  state.customHolidays = null;
  closeCodePanel();
  resetTechCard(true);
  resetLicense();
  closeMonthlyReport();
}
function applyData_(data, pin) {
  state.hasData = true;
  showApiNotice('');
  const savedNotes = JSON.parse(localStorage.getItem('yt_focus_notes_v1') || '{}');
  const prevPool = [...(state.rosterAthletes || []), ...(state.athletes || [])];

  const rawList = (data.athletes && data.athletes.length)
    ? data.athletes
    : (isLifeguardSession(state) ? state.athletes : (data.athletes || []));

  const isGuest = !pin && !hasAthleteOrStaffSession();
  let nextAthletes = isGuest ? [] : mergeAthleteList_(rawList, prevPool);
  let nextRoster = isGuest ? [] : nextAthletes.length > 1 ? nextAthletes : mergeAthleteList_(state.rosterAthletes || [], nextAthletes);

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
  renderFeel(state);
  const coachNow = state.mode === 'coach';
  document.body.classList.toggle('is-coach', coachNow);
  document.querySelectorAll('[data-tab="analysis"]').forEach(b => b.classList.toggle('hidden', !coachNow));
  document.querySelectorAll('[data-tab="coach"]').forEach(b => { b.innerHTML = coachNow ? 'Antrenör' : 'Antrenör/<wbr>Analiz'; });
  if (!coachNow && state.activeTab === 'analysis' && !sessionStorage.getItem(PIN_STORAGE_KEY)) activateTab('coach');
  const actions = document.getElementById('headerActions');
  const badge = document.getElementById('modeBadge');
  const headerBtn = document.getElementById('headerAuthBtn');
  document.getElementById('headerRefreshBtn')?.classList.toggle('hidden', !(isCoach || hasAthleteOrStaffSession()));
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
      // Sporcu girişinde kod yerine isim (dar ekranda soyadsız)
      const fullName = isLifeguard ? '' : String(ownAthlete_()?.name || state.athleteAuth.athlete?.name || '').trim();
      const words = fullName.split(/\s+/);
      const nameHtml = fullName
        ? `<span class="who-full">${escapeHtml(fullName)}</span><span class="who-short">${escapeHtml(words.length > 1 ? words.slice(0, -1).join(' ') : fullName)}</span>`
        : codeText;
      badge.innerHTML = `<span class="status-dot ${isLifeguard ? 'is-staff' : 'is-athlete'}"></span>${nameHtml}`;
      badge.title = fullName;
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

  const activeAnn = (state.announcements || []).filter(a => a.active)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.rowIndex || 0) - Number(a.rowIndex || 0));
  const ticker = document.getElementById('ticker');
  if (ticker) {
    ticker.classList.add('ann-feed');
    ticker.removeAttribute('title');
    if (!activeAnn.length) {
      ticker.innerHTML = state.mode !== 'coach' && !hasAthleteOrStaffSession()
        ? '<div class="guest-lock"><i>🔒</i><strong>Görmek İçin Giriş Yapınız</strong><button type="button" class="primary" data-open-login>Giriş Yap</button></div>'
        : `<div class="ann-empty">${state.hasData ? 'Şu an aktif duyuru yok.' : 'Duyurular yükleniyor…'}</div>`;
      ticker.onclick = null;
    } else {
      // Tek kutu, her duyuru bir satır; en yeni üstte, ilk üçten sonrası kapalı
      const seen = readSeenAnn_();
      const moreOpen = Boolean(ticker.querySelector('.ann-more[open]'));
      const row = (a, idx) => {
        const meta = getAnnTypeMeta(a.type);
        return `<button type="button" class="ann-row ${meta.cls}" data-ann-view-idx="${idx}" aria-label="${escapeHtml(`${meta.label}: ${a.title || ''}`)}">` +
          `<i>${meta.icon}</i><span>${escapeHtml(a.title || '')}</span>${seen.includes(annKey_(a)) ? '' : '<em>Yeni</em>'}<b>›</b></button>`;
      };
      const rows = activeAnn.map(row);
      ticker.innerHTML = `<div class="ann-box"><div class="ann-box-head">Duyurular${rows.length > 1 ? ` <small>${rows.length}</small>` : ''}</div>${rows.slice(0, 3).join('')}` +
        (rows.length > 3 ? `<details class="ann-more"${moreOpen ? ' open' : ''}><summary>${rows.length - 3} duyuru daha</summary>${rows.slice(3).join('')}</details>` : '') + '</div>';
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
        if (annViewBody) annViewBody.innerHTML = annBodyHtml_(normalizeNewlines(item.detail || ''));
        markSeenAnn_(annKey_(item));
        card.querySelector('em')?.remove();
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

  renderGoalCard(state, ownAthlete_());
  renderWeek_();
  renderDailyQuiz(state, isLifeguard);
  renderDailyDryland(state, isLifeguard);

  if (state.activeTab === 'overview') {
    const view = isCoach ? 'coach' : isLifeguard ? 'staff' : hasAthleteOrStaffSession() ? 'athlete' : 'guest';
    renderBenchView(state, view, view === 'athlete' ? ownAthlete_() : null, athletes);
    const benchTable = document.getElementById('benchTable');
    if (benchTable) {
      const ownYear = (!isCoach && !isLifeguard && hasAthleteOrStaffSession() && athletes.length === 1)
        ? Number(athletes[0].birthYear || 0)
        : 0;
      const sorted = [...(state.benchmarks || [])].sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
      const thead = '<thead><tr><th>Doğum</th><th>50Serb</th><th>100Serb</th><th>50Sırt</th><th>100Sırt</th><th>50Kur</th></tr></thead>';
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
        if (yearFilter && isCoach) {
          // Antrenör: sıralama ve grup seçimi
          yearFilter.innerHTML = pickOptionsHtml(visible, curY);
        } else if (yearFilter) {
          const years = [...new Set(visible.map(a => a.birthYear).filter(Boolean))].sort((a, b) => b - a);
          yearFilter.innerHTML = '<option value="">Tüm Yıllar</option>' + years.map(y => `<option ${String(y) === curY ? 'selected' : ''}>${y}</option>`).join('');
        }
        const pick = yearFilter ? yearFilter.value : '';
        const searchInput = document.getElementById('searchInput');
        const q = searchInput ? searchInput.value.trim().toLocaleLowerCase('tr-TR') : '';
        let filtered = visible.filter(a => (!q || a.name.toLocaleLowerCase('tr-TR').includes(q) || String(a.accessCode || '').toLocaleLowerCase('tr-TR').includes(q))
          && (isCoach || !pick || String(a.birthYear) === pick));
        if (isCoach) filtered = applyPick(filtered, pick);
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
              (isCoach ? `<div class="row"><button type="button" id="backListBtn" class="mini">← Tüm Sporcular</button></div>` : '') +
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
  if (isCoach) { renderSecurity(state); renderHolidays(state); }
  if (isCoach && state.activeTab === 'analysis') { renderBulk(state); renderAnalysis(state); renderParentVis(state); }
  if (canAccessCoachTab && state.activeTab === 'coach') {
    renderCoachAttendanceDraft(state);
    if (isCoach) {
      renderProgram(state); renderLicense(state);
      renderCoachAuthTable(state, handleResetAthleteAuth);
      renderCoachQuizStatusTable(state);
      renderCoachDrylandTable(state);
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
    openAthleteForm(`Düzenle: ${a.name}`, a);
    return;
  }
  const pngBtn = e.target.closest('[data-png-name]');
  if (pngBtn) return downloadSharePng(state, pngBtn.getAttribute('data-png-name'));
  const measureBtn = e.target.closest('[data-measure-png]');
  if (measureBtn) return downloadMeasurePng(state, measureBtn.getAttribute('data-measure-png'));
  const monthBtn = e.target.closest('[data-month-name]');
  if (monthBtn) return openMonthlyReport(state, monthBtn.getAttribute('data-month-name'));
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
    // Duyuru, baraj ve takım bilgileri yalnızca girişten sonra gelir
    await loadData(state.pin).catch(e => showApiNotice(e.message, e.retry));
  },
  onReloadCoach: () => loadData(state.pin)
});
bindAttendanceEvents(state, { onSaved: () => loadData(state.pin) });
// Havuz modu: güneşte/parlamada okunsun diye ölçüm ve analiz kartları açık renge döner (cihazda hatırlanır)
const setSun = on => {
  document.body.classList.toggle('sun', on);
  const b = document.getElementById('sunToggle');
  if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '🌙 Koyu görünüm' : '☀️ Havuz modu'; }
};
try { setSun(localStorage.getItem('yt_sun_v1') === '1'); } catch (_) {}
document.getElementById('sunToggle')?.addEventListener('click', () => {
  const on = !document.body.classList.contains('sun');
  setSun(on);
  try { localStorage.setItem('yt_sun_v1', on ? '1' : '0'); } catch (_) {}
});
initBulk(state, { onSaved: () => { resetResults(); resetAnalysis(); return loadData(state.pin); } });
initAthleteMeasure(state, { onSaved: () => { resetResults(); resetAnalysis(); return loadData(state.pin); } });
initAvatarPicker(state, { onChange: () => renderAll() });
// Veli/sporcu girişindeki kendi sporcusu (ana sayfa kartları için)
function ownAthlete_() {
  if (state.mode === 'coach' || isLifeguardSession(state) || !hasAthleteOrStaffSession()) return null;
  const ownCode = String(state.athleteAuth.accessCode || '').toUpperCase();
  return (state.athletes || []).find(a => String(a.accessCode || '').toUpperCase() === ownCode) || null;
}
function renderWeek_() {
  const athlete = ownAthlete_();
  renderWeekCard(state, athlete, athlete && getQuizToday(state), athlete && getDrylandWeek(state));
  renderGameCard(state, athlete);
  renderHeroLine(state, athlete, () => renderAll());
}
document.addEventListener('yt:tasks', renderWeek_);
document.getElementById('weekMount')?.addEventListener('click', e => {
  const go = e.target.closest('[data-week-go]');
  if (go) document.getElementById(go.dataset.weekGo)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
bindDailyQuizEvents(state, isLifeguardSession);
bindDrylandEvents(state, isLifeguardSession);
bindFeel(state);
bindAttendanceSummary(state);
initAnalysis(state, { onChanged: () => renderAll() });
bindParentVis(state);
initHolidays(state, { onChanged: () => renderAll() });
initSecurity(state, { onVerified: pin => { document.getElementById('pinInput').value = pin; document.getElementById('loginBtn').click(); } });
initTechCard(state);
initLicense(state, { onChanged: () => renderAll() });
initProgram(state, { onSaved: () => loadData(state.pin) });
initResults(state);

document.querySelectorAll('nav.top-nav button, nav.bottom button').forEach(btn => btn.addEventListener('click', () => { activateTab(state.activeTab === btn.dataset.tab ? '' : btn.dataset.tab); if (!btn.dataset.tab) promptGuestLogin_(); renderAll(); }));
document.getElementById('headerAuthBtn')?.addEventListener('click', () => {
  if (state.mode === 'coach') { leaveCoach_(); loadData('').then(() => activateTab('')); }
  else if (hasAthleteOrStaffSession()) { clearAthleteSessionState(); activateTab(''); renderAll(); }
  else openAuthModal(state, state.activeTab || '');
});
document.getElementById('athleteLogoutBtn')?.addEventListener('click', () => { clearAthleteSessionState(); activateTab(''); renderAll(); });
document.getElementById('lifeguardLogoutBtn')?.addEventListener('click', () => { clearAthleteSessionState(); activateTab(''); renderAll(); });
document.getElementById('logoutBtn')?.addEventListener('click', () => { leaveCoach_(); loadData('').then(() => activateTab('coach')); });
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
    // Bu cihazda daha önce giriş yapıldıysa son bilgiler hemen açılır, güncel hali arkadan gelir
    const cached = deviceToken() ? await openCoachCache(pin) : null;
    if (cached?.mode === 'coach') {
      setCoachStale_(true);
      applyData_(cached, pin);
      sessionStorage.setItem(PIN_STORAGE_KEY, pin);
      if (input) input.value = '';
      setPinVisible(false);
      activateTab('coach');
      renderAll();
      refreshCoach_(pin);
      return;
    }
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
    if (err.needCode) { state.pin = ''; if (input) input.value = ''; setPinVisible(false); return openCodePanel(err.needCode, pin); }
    showPinMsg(err?.name === 'AbortError' ? 'Sunucu yanıt vermedi. Tekrar deneyin.' : (err?.message || 'PIN hatalı.'));
  } finally {
    btn.disabled = false;
    btn.textContent = 'Giriş Yap';
  }
});
async function refreshCoach_(pin) {
  try {
    await loadData(pin);
  } catch (err) {
    if (err.needCode || /PIN|deneme/.test(err?.message || '')) {
      // PIN değişmiş, kilitli ya da cihaz unutulmuş: eski bilgiler ekranda kalmaz
      leaveCoach_();
      clearCoachCache();
      state.athletes = [];
      state.rosterAthletes = [];
      state.mode = 'public';
      state.pin = '';
      activateTab('coach');
      renderAll();
      if (err.needCode) { showPinMsg(''); showApiNotice(''); return openCodePanel(err.needCode, pin); }
    }
    showPinMsg(err.message);
    showApiNotice(err.message, err.retry);
    const banner = document.getElementById('coachStale');
    if (state.coachStale && banner) banner.textContent = 'Güncel bilgiler alınamadı. ↻ simgesine dokunup tekrar deneyin.';
  }
}
document.getElementById('pinInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    document.getElementById('loginBtn')?.click();
  }
});
document.getElementById('headerRefreshBtn')?.addEventListener('click', async e => {
  const button = e.currentTarget;
  if (button.classList.contains('busy')) return;
  button.classList.add('busy');
  resetAnalysis();
  resetResults();
  resetTechCard();
  try { await loadData(state.pin); } catch (e) { showApiNotice(e.message, e.retry); } finally { button.classList.remove('busy'); }
});
document.getElementById('searchInput')?.addEventListener('input', renderAll);
document.getElementById('yearFilter')?.addEventListener('change', renderAll);
document.getElementById('authSearchInput')?.addEventListener('input', () => renderCoachAuthTable(state, handleResetAthleteAuth));
document.getElementById('authStatusFilter')?.addEventListener('change', () => renderCoachAuthTable(state, handleResetAthleteAuth));
document.getElementById('newAthleteBtn')?.addEventListener('click', () => {
  closeAthleteForm();
  openAthleteForm('Yeni Sporcu Ekle');
});
document.getElementById('upsertCancel')?.addEventListener('click', closeAthleteForm);
document.querySelectorAll('[data-edit-cancel]').forEach(b => b.addEventListener('click', closeAthleteForm));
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
  const getV = (id) => document.getElementById(id)?.value ?? '';
  const clearFocus = !getFocusGoalControlValue() && e.target.dataset.hadFocus === '1';
  // Yanlış yazılan derece (ör. 02:204.78) tabloya gitmez; 4315 ya da 1:16.15 gibi yazılanlar 00:43.15 biçimine çevrilir
  const pbs = {};
  for (const key of ['50ser', '100ser', '50sirt', '100sirt', '50kur']) {
    const input = document.getElementById(`pb${key}`);
    const raw = String(input?.value ?? '').trim();
    const time = raw && raw !== '-' && raw !== '—' ? parseTimeInput(raw) : null;
    if (raw && raw !== '-' && raw !== '—' && !time) {
      alert(`${input.placeholder} derecesi anlaşılamadı: "${raw}"\n\nÖrnek: 00:43.15 ya da 4315 (43 sn 15), 01:35.00 ya da 13500 (1 dk 35 sn)`);
      input.focus();
      return;
    }
    pbs[key] = time ? time.text : '';
  }
  // İsim değiştiyse önce tüm kayıtlardaki isim değiştirilir, yoksa ikinci bir sporcu açılırdı
  const oldName = e.target.dataset.originalName || '';
  const newName = getV('aName').trim();
  if (oldName && newName && oldName !== newName) {
    if (!confirm(`"${oldName}" adı "${newName}" olarak değiştirilsin mi?\n\nTablodaki tüm kayıtlarda değişir. Erişim kodu ve şifre aynı kalır.`)) return;
    if (!await tryPost({ pin: state.pin, action: 'rename_athlete', oldName, newName })) return;
    e.target.dataset.originalName = newName;
  }
  const saved = await tryPost({
    pin: state.pin,
    action: 'upsert_athlete',
    clearFocus,
    name: getV('aName').trim(),
    birthYear: Number(getV('aYear')),
    birthDate: getV('aBirthDate').trim(),
    focusNote: getFocusGoalControlValue(),
    status: getV('aStatus'),
    pbs
  });
  if (!saved) return;
  if (clearFocus) {
    // Cihazda kalmış eski not geri gelmesin
    state.notes = {};
    try { localStorage.removeItem('yt_focus_notes_v1'); } catch (_) {}
  }
  closeAthleteForm();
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

// "Oturumum açık kalsın": uygulama yeniden açıldığında veli oturumunu geri yükler
try {
  const remembered = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null');
  if (remembered?.sessionToken && !sessionStorage.getItem(ATH_AUTH_KEY) && !sessionStorage.getItem(PIN_STORAGE_KEY)) {
    sessionStorage.setItem(ATH_AUTH_KEY, JSON.stringify({ ...remembered, verified: true }));
  }
} catch (_) {}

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
    state.holidays = Array.isArray(staffCached.holidays) ? staffCached.holidays : [];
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
if (!parseTabFromLocation()) promptGuestLogin_();
document.getElementById('gateCoachLink')?.addEventListener('click', () => { closeAuthModal(); activateTab('coach'); renderAll(); });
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
  // Eski sürümün cihazda bıraktığı herkese açık veri silinir
  try { localStorage.removeItem(PUBLIC_CACHE_KEY); } catch (_) {}
  if (hasAthleteOrStaffSession() && !isLifeguardSession(state) && !applyDataCache_()) renderAll();
}

if (savedPin) refreshCoach_(savedPin).then(() => renderAll());
else loadData('').catch(e => { showApiNotice(e.message, e.retry); renderAll(); });
