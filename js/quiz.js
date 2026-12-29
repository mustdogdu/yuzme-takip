import { ATH_AUTH_KEY, ageLevel, escapeHtml, postJson, todayIso } from './config.js';
import { QUIZ_POOL } from './questions.js';
import { figureSvg } from './figures.js';

const QUIZ_STORAGE_KEY = 'yt_daily_quiz_v1';
const DAILY_COUNT = 4;
const TARGET_CORRECT = 100; // 100 doğru = %100
const STEP_SIZE = 4;      // Her 4 doğru = 1 kademe (25 kademe)

let activeFeedback = null; // { sessionKey, qId }

const DAY_THEMES = {
  1: { key: 'start', label: 'Çıkış, Dönüş & Streamline' },
  2: { key: 'free_back', label: 'Serbest & Sırtüstü Tekniği' },
  3: { key: 'breast_fly', label: 'Kurbağalama & Kelebek Kuralları' },
  4: { key: 'rules', label: 'Yarış & Hakem Kuralları' },
  5: { key: 'recovery', label: 'Beslenme, Uyku & Toparlanma' },
  6: { key: 'mix', label: 'Hafta Sonu Karışık Meydan Okuma' },
  0: { key: 'mix', label: 'Hafta Sonu Karışık Meydan Okuma' }
};

const POOL_BY_ID = new Map(QUIZ_POOL.map(item => [item.id, item]));
const WRONG_WAIT_DAYS = 3;   // yanlış yapılan soru bu kadar gün sonra tekrar gelir
const RIGHT_WAIT_DAYS = 30;  // doğru yapılan soru bu süre boyunca gelmez

function addDays_(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function getDailyTheme(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) {
    return DAY_THEMES[6];
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return DAY_THEMES[d.getDay()] || DAY_THEMES[6];
}

function getYesterdayIso(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2] - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getQuizRank(totalCorrect) {
  const n = Number(totalCorrect || 0);
  if (n >= 100) return { label: 'Havuz Ustası', icon: '🏆' };
  if (n >= 60) return { label: 'Yarış Kaptanı', icon: '⚡' };
  if (n >= 25) return { label: 'Teknik Yüzücü', icon: '🌊' };
  return { label: 'Kulvar Adayı', icon: '🏊' };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithSeed(arr, seed) {
  const list = [...arr];
  let s = seed || 1;
  for (let i = list.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Günün soruları bir kez seçilip saklanır; gün içinde cevap verdikçe değişmez
function getDailyQuestions(accessCode, dateStr, level) {
  const code = String(accessCode || '').toUpperCase();
  const store = loadStore();
  const key = `${dateStr}_${code}`;
  const session = store[key] || { answers: {}, counted: {}, replayMode: false };
  const valid = Array.isArray(session.ids) && session.level === level && session.ids.every(id => POOL_BY_ID.has(id));
  if (!valid) {
    const picked = pickQuestions_(store[`hist_${code}`] || {}, code, dateStr, level);
    session.ids = picked.ids;
    session.again = picked.again;
    session.level = level;
    store[key] = session;
    saveStore(store);
  }
  return session.ids.map(id => ({ ...POOL_BY_ID.get(id), again: (session.again || []).includes(id) }));
}

function pickQuestions_(history, code, dateStr, level) {
  const seed = hashSeed(`${dateStr}|${code}`);
  const theme = getDailyTheme(dateStr);
  const mine = QUIZ_POOL.filter(x => x.level === level);
  // Tekrar zamanı gelen yanlışlar (en fazla 2)
  const again = mine.filter(x => history[x.id]?.due && history[x.id].due <= dateStr)
    .sort((a, b) => history[a.id].due.localeCompare(history[b.id].due))
    .slice(0, 2).map(x => x.id);
  const fresh = x => {
    const h = history[x.id];
    if (!h) return true;
    if (h.due) return false; // yanlış yapıldı, bekleme süresinde
    return addDays_(h.seen, RIGHT_WAIT_DAYS) <= dateStr;
  };
  const themed = mine.filter(x => theme.key === 'mix' || x.theme === theme.key);
  const ids = [...again];
  const fill = (list, s) => shuffleWithSeed(list.map(x => x.id), s).forEach(id => {
    if (ids.length < DAILY_COUNT && !ids.includes(id)) ids.push(id);
  });
  // Her gün bir resimli soru (bu konuda yeni olan varsa)
  if (ids.length < DAILY_COUNT) {
    const pics = mine.filter(x => x.type === 'pic' && fresh(x));
    if (pics.length && seed % 2 === 0) fill([pics[seed % pics.length]], seed);
  }
  fill(themed.filter(fresh), seed);
  fill(mine.filter(fresh), seed ^ 0x9e3779b9);
  // Havuz tükenirse en eski görülenler
  fill(mine, seed ^ 0x51ed);
  return { ids, again };
}

// Şıkların ekrandaki sırası (doğru cevap hep aynı yerde durmasın)
function optionOrder_(q, code, dateStr) {
  return shuffleWithSeed(q.options.map((_, i) => i), hashSeed(`${code}|${dateStr}|${q.id}`));
}

function loadStore() {
  try { return JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || '{}') || {}; } catch (_) { return {}; }
}

function saveStore(store) {
  try { localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
}

function getActiveAthleteForQuiz_(state, isLifeguard) {
  if (!state || state.mode === 'coach' || isLifeguard) return null;
  if (!state.athleteAuth || !state.athleteAuth.verified) return null;
  const code = String(state.athleteAuth.accessCode || '').trim().toUpperCase();
  if (!code) return null;
  const ath = (state.athletes || []).find(
    a => String(a.accessCode || '').trim().toUpperCase() === code
  ) || state.athleteAuth.athlete || null;
  return {
    level: ageLevel(ath),
    code,
    name: ath?.name || code
  };
}

function getMergedQuizProfile_(state, code, store) {
  const localProfile = store[`profile_${code}`] || {
    totalCorrect: 0,
    totalAnswered: 0,
    lastDate: '',
    streak: 0,
    lastCompletedDate: ''
  };
  const sheetList = Array.isArray(state?.quizProgress) ? state.quizProgress : [];
  const sheetRec = sheetList.find(
    r => String(r.accessCode || '').trim().toUpperCase() === code
  );
  const authSummary = state?.athleteAuth?.quizSummary || null;

  const sheetCorrect = Math.max(Number(sheetRec?.totalCorrect || 0), Number(authSummary?.totalCorrect || 0));
  const sheetAnswered = Math.max(Number(sheetRec?.totalAnswered || 0), Number(authSummary?.totalAnswered || 0));
  const sheetDate = String(sheetRec?.date || authSummary?.date || authSummary?.lastDate || '');
  const today = todayIso();

  const serverAnsweredToday = Math.max(
    sheetRec?.date === today ? Number(sheetRec.answeredToday || 0) : 0,
    (authSummary?.date === today || authSummary?.lastDate === today) ? Number(authSummary.answeredToday || 0) : 0
  );
  const serverCorrectToday = Math.max(
    sheetRec?.date === today ? Number(sheetRec.correctToday || 0) : 0,
    (authSummary?.date === today || authSummary?.lastDate === today) ? Number(authSummary.correctToday || 0) : 0
  );

  return {
    totalCorrect: Math.max(Number(localProfile.totalCorrect || 0), sheetCorrect),
    totalAnswered: Math.max(Number(localProfile.totalAnswered || 0), sheetAnswered),
    lastDate: localProfile.lastDate || sheetDate,
    streak: Math.max(Number(localProfile.streak || 0), Number(sheetRec?.streak || 0)),
    lastCompletedDate: localProfile.lastCompletedDate || (serverAnsweredToday >= DAILY_COUNT ? today : ''),
    serverTodayDone: serverAnsweredToday >= DAILY_COUNT,
    serverCorrectToday
  };
}

async function syncQuizProgressToSheets(state, athleteName, code, dateStr, profile, session) {
  if (!code) return;
  const answers = session?.answers || {};
  const answeredToday = Object.keys(answers).length;
  const correctToday = Object.entries(answers).filter(([id, val]) => POOL_BY_ID.get(id)?.correct === val).length;
  try {
    const res = await postJson({
      action: 'save_quiz_progress',
      accessCode: code,
      sessionToken: state?.athleteAuth?.sessionToken || '',
      athleteName: athleteName || '',
      date: dateStr,
      answeredToday,
      correctToday,
      totalCorrect: Number(profile?.totalCorrect || 0),
      totalAnswered: Number(profile?.totalAnswered || 0),
      targetCorrect: TARGET_CORRECT
    });

    if (res?.game) {
      state.game = res.game;
      document.dispatchEvent(new Event('yt:tasks'));
    }
    const nextTotal = Math.max(Number(profile?.totalCorrect || 0), Number(res?.totalCorrect || 0));
    const entry = {
      accessCode: code,
      athleteName: athleteName || '',
      date: dateStr,
      answeredToday: Math.max(answeredToday, Number(res?.answeredToday || 0)),
      correctToday: Math.max(correctToday, Number(res?.correctToday || 0)),
      totalCorrect: nextTotal,
      totalAnswered: Math.max(Number(profile?.totalAnswered || 0), Number(res?.totalAnswered || 0))
    };

    if (state?.athleteAuth) {
      state.athleteAuth.quizSummary = entry;
      try { sessionStorage.setItem(ATH_AUTH_KEY, JSON.stringify(state.athleteAuth)); } catch (_) {}
    }
    if (state && Array.isArray(state.quizProgress)) {
      const idx = state.quizProgress.findIndex(
        r => String(r.accessCode || '').trim().toUpperCase() === code
      );
      if (idx >= 0) state.quizProgress[idx] = { ...state.quizProgress[idx], ...entry };
      else state.quizProgress.push(entry);
    }
  } catch (_) {}
}

export function renderSwimTrackHtml(totalCorrect, streak) {
  const clamped = Math.max(0, Math.min(TARGET_CORRECT, Number(totalCorrect || 0)));
  const steps = Math.floor(clamped / STEP_SIZE);
  const maxSteps = TARGET_CORRECT / STEP_SIZE; // 25
  const pct = clamped;
  const rem = clamped >= TARGET_CORRECT ? 0 : (STEP_SIZE - (clamped % STEP_SIZE));
  const rank = getQuizRank(clamped);
  const streakHtml = Number(streak || 0) > 0
    ? `<span class="quiz-streak-pill">🔥 ${Number(streak)} Gün Seri</span>`
    : '';

  return `
    <div class="quiz-track-wrap">
      <div class="quiz-rank-row">
        <span class="quiz-rank-pill">${rank.icon} ${escapeHtml(rank.label)}</span>
        ${streakHtml}
      </div>
      <div class="quiz-track-meta">
        <span><b>${clamped}/${TARGET_CORRECT}</b> doğru</span>
        <span>Kademe <b>${steps}/${maxSteps}</b> · ${clamped >= TARGET_CORRECT ? 'Tamamlandı' : `Sonraki adıma ${rem} doğru`}</span>
      </div>
      <div class="quiz-lane">
        <div class="quiz-lane-fill" style="width:${pct}%;"></div>
        <span class="quiz-swimmer" style="left:calc(${pct}% - 12px);">🏊</span>
        <span class="quiz-flag">🏁</span>
      </div>
    </div>
  `;
}

// "Haftam" kartı için bugünkü quiz durumu
export function getQuizToday(state) {
  const active = getActiveAthleteForQuiz_(state, false);
  if (!active) return null;
  const dateStr = todayIso();
  const questions = getDailyQuestions(active.code, dateStr, active.level);
  const store = loadStore();
  const profile = getMergedQuizProfile_(state, active.code, store);
  const answers = store[`${dateStr}_${active.code}`]?.answers || {};
  const answered = questions.filter(x => answers[x.id] !== undefined).length;
  return { total: DAILY_COUNT, answered: profile.serverTodayDone ? DAILY_COUNT : answered };
}

export function renderDailyQuiz(state, isLifeguard) {
  // Çizim bittikten sonra "Haftam" kartı da güncellensin
  queueMicrotask(() => document.dispatchEvent(new Event('yt:tasks')));
  const mount = document.getElementById('dailyQuizMount');
  if (!mount) return;

  const active = getActiveAthleteForQuiz_(state, isLifeguard);
  if (!active) {
    mount.classList.add('hidden');
    mount.innerHTML = '';
    return;
  }

  const code = active.code;
  const dateStr = todayIso();
  const theme = getDailyTheme(dateStr);
  const sessionKey = `${dateStr}_${code}`;
  const questions = getDailyQuestions(code, dateStr, active.level);
  const store = loadStore();
  const profile = getMergedQuizProfile_(state, code, store);
  const session = store[sessionKey] || { answers: {}, counted: {}, replayMode: false };
  const savedAnswers = session.answers || {};
  const isReplay = Boolean(session.replayMode);

  const answeredCount = questions.filter(q => savedAnswers[q.id] !== undefined).length;
  const feedbackQ = (activeFeedback && activeFeedback.sessionKey === sessionKey)
    ? questions.find(q => q.id === activeFeedback.qId)
    : null;

  const isDone = !feedbackQ && (
    answeredCount === questions.length ||
    (!isReplay && profile.serverTodayDone)
  );
  const currentQ = feedbackQ || questions.find(q => savedAnswers[q.id] === undefined) || questions[questions.length - 1];
  const currentPos = questions.findIndex(q => q.id === currentQ.id) + 1;
  const picked = savedAnswers[currentQ.id];
  const showFeedback = Boolean(feedbackQ && picked !== undefined);
  const localCorrectToday = questions.filter(q => savedAnswers[q.id] === q.correct).length;
  const correctToday = (!isReplay && answeredCount < questions.length && profile.serverTodayDone)
    ? profile.serverCorrectToday
    : localCorrectToday;
  const isLastStep = answeredCount === questions.length;

  mount.classList.remove('hidden');
  mount.innerHTML = `
    <div class="quiz-card">
      ${isDone ? `
        <div class="row"><strong class="card-title">🎯 Günün Soruları</strong><span class="pill coach">${isReplay ? 'Pratik Tamamlandı' : 'Tamamlandı'}</span></div>
        <div class="card-sub">${escapeHtml(theme.label)}</div>
        <p class="quiz-done-text">${isReplay ? 'Bugünkü tekrar (pratik) turunu bitirdin' : `Bugünkü ${questions.length} soruyu bitirdin`} (${correctToday}/${questions.length} doğru).</p>
        <div class="quiz-note ok"><strong>Antrenör Notu:</strong> Harika ısındın; bugün suya girdiğinde temiz duruş ve nefesi hatırla.</div>
        <div class="row" style="justify-content:flex-end;"><button type="button" class="mini" data-quiz-reset="1">Bugünü Tekrar Çöz</button></div>
      ` : `
        <strong class="card-title">🎯 Günün Soruları</strong>
        <div class="card-sub">${isReplay ? 'Pratik · ' : ''}${currentQ.again ? '🔁 Tekrar · ' : ''}Soru ${currentPos} / ${questions.length} · ${escapeHtml(theme.label)}</div>
        <div class="quiz-question">${escapeHtml(currentQ.q)}</div>
        <div class="quiz-options${currentQ.type === 'pic' ? ' quiz-pics' : ''}">
          ${optionOrder_(currentQ, code, dateStr).map((i, pos) => {
            let cls = 'quiz-opt';
            if (showFeedback) {
              if (i === currentQ.correct) cls += ' is-correct';
              else if (i === picked) cls += ' is-wrong';
            }
            const letter = pos === 0 ? 'A' : 'B';
            const inner = currentQ.type === 'pic'
              ? `${figureSvg(currentQ.options[i], `${letter} çizimi`)}<b>${letter}</b>`
              : escapeHtml(currentQ.options[i]);
            return `<button type="button" class="${cls}" data-quiz-q="${currentQ.id}" data-quiz-opt="${i}" ${showFeedback ? 'disabled' : ''}>${inner}</button>`;
          }).join('')}
        </div>
        ${showFeedback ? `
          <div class="quiz-note ${picked === currentQ.correct ? 'ok' : 'info'}"><strong>${picked === currentQ.correct ? 'Harika! · Antrenör Notu:' : 'İyi deneme! · Antrenör Notu:'}</strong> ${escapeHtml(currentQ.note)}</div>
          <div class="row" style="justify-content:flex-end;">
            <button type="button" class="mini primary" data-quiz-next="1">${isLastStep ? 'Sonucu Gör' : 'Sonraki Soru →'}</button>
          </div>
        ` : ''}
      `}
    </div>
  `;
}

export function getQuizLevel(state) {
  const active = getActiveAthleteForQuiz_(state, false);
  if (!active) return null;
  const profile = getMergedQuizProfile_(state, active.code, loadStore());
  const correct = Number(profile.totalCorrect || 0);
  return { correct, streak: Number(profile.streak || 0), rank: getQuizRank(Math.min(TARGET_CORRECT, correct)) };
}

export function bindDailyQuizEvents(state, isLifeguardFn) {
  document.addEventListener('click', (e) => {
    const optBtn = e.target.closest('[data-quiz-opt]');
    const nextBtn = e.target.closest('[data-quiz-next]');
    const resetBtn = e.target.closest('[data-quiz-reset]');
    if (!optBtn && !nextBtn && !resetBtn) return;

    const isLifeguard = typeof isLifeguardFn === 'function' ? isLifeguardFn(state) : false;
    const active = getActiveAthleteForQuiz_(state, isLifeguard);
    if (!active) return;

    const code = active.code;
    const dateStr = todayIso();
    const sessionKey = `${dateStr}_${code}`;
    const store = loadStore();
    const profileKey = `profile_${code}`;
    const profile = getMergedQuizProfile_(state, code, store);

    if (nextBtn) {
      activeFeedback = null;
      renderDailyQuiz(state, isLifeguard);
      return;
    }

    if (resetBtn) {
      activeFeedback = null;
      const prevSession = store[sessionKey] || {};
      store[sessionKey] = {
        ids: prevSession.ids,
        again: prevSession.again,
        level: prevSession.level,
        answers: {},
        counted: prevSession.counted || {},
        replayMode: true
      };
      store[profileKey] = {
        totalCorrect: profile.totalCorrect,
        totalAnswered: profile.totalAnswered,
        lastDate: profile.lastDate,
        streak: profile.streak,
        lastCompletedDate: profile.lastCompletedDate
      };
      saveStore(store);
      renderDailyQuiz(state, isLifeguard);
      return;
    }

    const qId = optBtn.getAttribute('data-quiz-q');
    const chosen = Number(optBtn.getAttribute('data-quiz-opt'));
    const qObj = POOL_BY_ID.get(qId);
    if (!qObj) return;

    if (!store[sessionKey]) store[sessionKey] = { answers: {}, counted: {}, replayMode: false };
    const session = store[sessionKey];
    session.counted = session.counted || {};

    if (session.answers[qId] === undefined) {
      session.answers[qId] = chosen;
      activeFeedback = { sessionKey, qId };
      if (!session.replayMode) {
        const hist = store[`hist_${code}`] = store[`hist_${code}`] || {};
        hist[qId] = chosen === qObj.correct ? { seen: dateStr } : { seen: dateStr, due: addDays_(dateStr, WRONG_WAIT_DAYS) };
      }

      if (!session.replayMode) {
        profile.totalAnswered = (profile.totalAnswered || 0) + 1;
        if (chosen === qObj.correct && !session.counted[qId]) {
          profile.totalCorrect = (profile.totalCorrect || 0) + 1;
          session.counted[qId] = true;
        }
        profile.lastDate = dateStr;

        const answeredCount = (session.ids || []).filter(id => session.answers[id] !== undefined).length;
        if (answeredCount >= DAILY_COUNT && profile.lastCompletedDate !== dateStr) {
          const yesterday = getYesterdayIso(dateStr);
          profile.streak = profile.lastCompletedDate === yesterday ? (Number(profile.streak || 0) + 1) : 1;
          profile.lastCompletedDate = dateStr;
        }

        store[profileKey] = {
          totalCorrect: profile.totalCorrect,
          totalAnswered: profile.totalAnswered,
          lastDate: profile.lastDate,
          streak: profile.streak,
          lastCompletedDate: profile.lastCompletedDate
        };
        saveStore(store);
        syncQuizProgressToSheets(state, active.name, code, dateStr, profile, session);
      } else {
        store[profileKey] = {
          totalCorrect: profile.totalCorrect,
          totalAnswered: profile.totalAnswered,
          lastDate: profile.lastDate,
          streak: profile.streak,
          lastCompletedDate: profile.lastCompletedDate
        };
        saveStore(store);
      }
    }

    renderDailyQuiz(state, isLifeguard);
  });
}

export function renderCoachQuizStatusTable(state) {
  const tbody = document.getElementById('coachQuizTableBody');
  const summary = document.getElementById('coachQuizSummary');
  if (!tbody) return;

  const today = todayIso();
  const sheetRows = Array.isArray(state.quizProgress) ? state.quizProgress : [];
  const byCode = new Map();
  sheetRows.forEach(r => {
    const code = String(r.accessCode || '').toUpperCase();
    if (!code) return;
    byCode.set(code, r);
  });

  const athletes = Array.isArray(state.athletes) ? state.athletes : [];
  let solvedToday = 0;

  const rows = athletes.map(a => {
    const code = String(a.accessCode || '').toUpperCase();
    const rec = byCode.get(code) || {};
    const doneToday = rec.date === today && Number(rec.answeredToday || 0) >= DAILY_COUNT;
    if (doneToday) solvedToday++;
    const totalCorrect = Number(rec.totalCorrect || 0);
    const steps = Math.floor(Math.min(TARGET_CORRECT, totalCorrect) / STEP_SIZE);
    const statusText = doneToday ? `Çözdü (${rec.answeredToday}/${DAILY_COUNT})` : (rec.date === today ? `Eksik (${rec.answeredToday || 0}/${DAILY_COUNT})` : 'Çözmedi');
    const statusCls = doneToday ? 'status-active' : (rec.date === today ? 'status-reset' : 'status-pending');

    const rank = doneToday ? 0 : (rec.date === today ? 1 : 2);
    const html = `
      <tr>
        <td>${escapeHtml(a.name || '')}</td>
        <td>${escapeHtml(code || '—')}</td>
        <td><span class="status-pill ${statusCls}">${statusText}</span></td>
        <td>${escapeHtml(rec.date || '—')}</td>
        <td><b>${totalCorrect}</b> / ${TARGET_CORRECT} (Kademe ${steps}/25)</td>
      </tr>
    `;
    return { rank, html };
  });
  // Bugün çözenler üstte, sonra yarım bırakanlar, sonra çözmeyenler
  const rowsHtml = rows.sort((a, b) => a.rank - b.rank).map(r => r.html).join('');

  tbody.innerHTML = rowsHtml || '<tr><td colspan="5">Sporcu kaydı yok.</td></tr>';
  const quizWrap = tbody.closest('.coach-table-wrap, .table-wrap, [data-quiz-wrap]') || tbody.parentElement;
  if (quizWrap) quizWrap.classList.add('quiz-status-wrap');
  const quizCard = tbody.closest('.card, section');
  if (quizCard && !quizCard.id) quizCard.id = 'coachQuizCard';
  if (summary) summary.textContent = `Bugün (${today}): ${solvedToday} / ${athletes.length} sporcu tamamladı.`;
}
