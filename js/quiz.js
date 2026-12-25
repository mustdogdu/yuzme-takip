import { escapeHtml, postJson, todayIso } from './config.js';

const QUIZ_STORAGE_KEY = 'yt_daily_quiz_v1';
const DAILY_COUNT = 4;
const TARGET_CORRECT = 100; // 100 doğru = %100
const STEP_SIZE = 4;      // Her 4 doğru = 1 kademe (25 kademe)

let activeFeedback = null; // { sessionKey, qIdx }

export const QUIZ_POOL = [
  { type: 'ab', topic: 'Serbest Teknik', q: 'Serbest yüzerken baş pozisyonu hangisi olmalı?', options: ['İleriye, karşı duvara bakmak', 'Aşağıya, havuz tabanına bakmak'], correct: 1, note: 'Aşağıya baktığında kalçan ve bacakların su yüzeyinde kalır; sürtünme azalır.' },
  { type: 'ab', topic: 'Nefes Ritmi', q: 'Nefes alırken hangisi daha doğrudur?', options: ['Başını öne kaldırmak', 'Başını yana çevirip çeneni omuz hizasında tutmak'], correct: 1, note: 'Öne bakmak bacakları batırır; yana döndüğünde vücudun düz kalır.' },
  { type: 'ab', topic: 'Dönüş & İtiş', q: 'Duvardan ittikten hemen sonra ne yapmalısın?', options: ['Streamline (ok) pozisyonunda süzülmek', 'Hemen kulaç atmaya başlamak'], correct: 0, note: 'En yüksek hız duvar itişinden gelir; önce ok gibi süzül.' },
  { type: 'ab', topic: 'Ayak Vuruşu', q: 'Serbest ve sırtüstü ayak vuruşunda hareket nereden başlar?', options: ['Dizden bükerek', 'Kalçadan uzun ve ritmik'], correct: 1, note: 'Dizden çok bükünce fren etkisi olur; kalçadan gelen vuruş ileri taşır.' },
  { type: 'ab', topic: 'Kurbağalama', q: 'Kurbağalamada her kulaçtan sonra ne önemlidir?', options: ['Kısa bir süzülme anı bırakmak', 'Durmadan hızlı hızlı kol çevirmek'], correct: 0, note: 'İtişten sonraki kısa süzülme kulacın mesafesini korur.' },
  { type: 'ab', topic: 'Sırtüstü', q: 'Sırtüstü yüzerken gözlerin nereye bakmalı?', options: ['Ayak parmaklarına doğru', 'Tavana / gökyüzüne dik'], correct: 1, note: 'Ayaklara bakmak kalçayı düşürür; tavana bakmak dengeyi korur.' },
  { type: 'ab', topic: 'Çıkış', q: 'Çıkışta eller ve parmaklar suya nasıl girmeli?', options: ['Üst üste kilitli ve sivri', 'Aralıklı ve açık'], correct: 0, note: 'Kilitli eller suyu mızrak gibi deler.' },
  { type: 'ab', topic: 'Nefes Verme', q: 'Suyun altında nefesinle ne yapmalısın?', options: ['Nefesini tutup kafanı çıkarınca vermek', 'Burundan/ağızdan yavaşça vermek'], correct: 1, note: 'Suyun altında boşaltılan nefes, yüzeyde zaman kazandırır.' },
  { type: 'ab', topic: 'Antrenman Disiplini', q: 'Zor bir sette yorulduğunda hangisi daha çok geliştirir?', options: ['Tekniği bozmadan bitirmek', 'Hızlı bitirmek için kulaçları kısaltmak'], correct: 0, note: 'Yorgunken korunan teknik yarış sonunda fark yaratır.' },
  { type: 'ab', topic: 'Kulvar Kültürü', q: 'Öndeki arkadaşının arkasından yüzerken ne yapmalısın?', options: ['Güvenli mesafe bırakıp ritmini korumak', 'Ayaklarına değene kadar sıkıştırmak'], correct: 0, note: 'Mesafe hem güvenliği hem kendi ritmini korur.' },
  { type: 'mcq', topic: 'Yarış Anı', q: '50m yarışında dönüşten çıkarken biraz nefesin sıkıştı. İlk hamlen ne olur?', options: ['Nefesi tamamen tutup hızla kasılmak', 'İlk 2–3 vuruşta ok gibi çıkıp kontrollü açılmak', 'Hemen durup kenara bakmak'], correct: 1, note: 'Kasılmak hızı keser; itişten gelen akışla ritim bul.' },
  { type: 'mcq', topic: 'Hazırlık', q: 'Antrenmana başlamadan 5 dakika önce en faydalı davranış hangisidir?', options: ['Omuz ve ayak bileklerini hafifçe ısıtmak', 'Kenarda bekleyip hiç hareket etmemek', 'Doğrudan en hızlı çıkışları denemek'], correct: 0, note: 'Isınma hem performansı artırır hem sakatlık riskini azaltır.' },
  { type: 'mcq', topic: 'Gözlük & Ekipman', q: 'Yarış başlarken gözlüğüne hafif su girdiğini fark ettin. Ne yaparsın?', options: ['Hemen durup gözlüğü düzeltirsin', 'Kulaç ritmini bozmadan devam edersin', 'Başını sudan çıkarıp yürürsün'], correct: 1, note: 'Küçük su kaçaklarında ritmi kesmemek en doğrusudur.' },
  { type: 'mcq', topic: 'Sırtüstü Bayraklar', q: 'Sırtüstü yüzerken tavandaki bayrakların altından geçtin. Bu ne anlama gelir?', options: ['Havuzun tam ortasındasın', 'Duvara çok yaklaştın, kulaçlarını saymalısın', 'Dönüşü kaçırdın'], correct: 1, note: 'Bayraklar duvara ~5m kala uyarır; dönüş hesabını hazırla.' },
  { type: 'mcq', topic: 'Hedef Belirleme', q: 'Yeni bir baraj derecesine 0.8 saniye kaldıysa en doğru odak hangisidir?', options: ['Çıkış, dönüş ve süzülmeyi iyileştirmek', 'Sadece kolları çok hızlı sallamak', 'Hiç nefes almadan yüzmeye çalışmak'], correct: 0, note: 'Kısa farklar en temiz çıkış ve dönüşle kapanır.' },
  { type: 'mcq', topic: 'Dinlenme & Toparlanma', q: 'Antrenman sonrası eve döndüğünde gelişimini en çok ne destekler?', options: ['Su içmek, dengeli beslenmek ve güzel uyumak', 'Geç saate kadar ekran başında kalmak', 'Su içmeyi tamamen unutmak'], correct: 0, note: 'Toparlanma havuz dışında uyku ve beslenmeyle tamamlanır.' },
  { type: 'mcq', topic: 'Duygu Kontrolü', q: 'Ölçümde istediğin süre gelmezse antrenörün senden ne ister?', options: ['Hemen üzülüp pes etmeni', 'Bir hata arayıp bir sonraki denemeye odaklanmanı', 'Yüzmeyi bırakmanı'], correct: 1, note: 'Her ölçüm bir sonraki adım için veridir.' },
  { type: 'mcq', topic: 'Kulaç Uzunluğu', q: 'Aynı mesafeyi daha az kulaçla yüzmek neyi gösterir?', options: ['Yavaşladığını', 'Her kulaçta suyu daha verimli ittiğini', 'Yorulduğunu'], correct: 1, note: 'Az kulaçla aynı mesafe daha iyi tutuş demektir.' },
  { type: 'mcq', topic: 'Set İçi Odak', q: 'Antrenör "bugün tekniğe odaklanın" dediğinde önceliğin ne olmalı?', options: ['Arkadaşını geçmek', 'Vücut duruşunu ve el girişini temiz tutmak', 'Mümkün olduğunca çok sıçratmak'], correct: 1, note: 'Temiz teknik kalıcı hızın temelidir.' },
  { type: 'mcq', topic: 'Takım Ruhu', q: 'Aynı kulvardaki arkadaşın zor bir seti bitirdiğinde ne yaparsın?', options: ['Görmezden gelirsin', 'Kısa bir alkış veya "harika yüzdün" dersin', 'Süreyle dalga geçersin'], correct: 1, note: 'Kulvar enerjisi birlikte yükselir.' }
];

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getDailyQuestions(accessCode, dateStr) {
  const seed = hashSeed(`${dateStr}|${String(accessCode || '').toUpperCase()}`);
  const indices = QUIZ_POOL.map((_, i) => i);
  let s = seed || 1;
  for (let i = indices.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, Math.min(DAILY_COUNT, QUIZ_POOL.length)).map(idx => ({ idx, ...QUIZ_POOL[idx] }));
}

function loadStore() {
  try { return JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || '{}') || {}; } catch (_) { return {}; }
}

function saveStore(store) {
  try { localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
}

async function syncQuizProgressToSheets(athlete, code, dateStr, profile, session) {
  if (!code) return;
  const answers = session?.answers || {};
  const answeredToday = Object.keys(answers).length;
  const correctToday = Object.entries(answers).filter(([qIdx, val]) => QUIZ_POOL[Number(qIdx)]?.correct === val).length;
  try {
    await postJson({
      action: 'save_quiz_progress',
      accessCode: code,
      athleteName: athlete?.name || '',
      date: dateStr,
      answeredToday,
      correctToday,
      totalCorrect: Number(profile?.totalCorrect || 0),
      totalAnswered: Number(profile?.totalAnswered || 0),
      targetCorrect: TARGET_CORRECT
    });
  } catch (_) {}
}

function renderSwimTrackHtml(totalCorrect) {
  const clamped = Math.max(0, Math.min(TARGET_CORRECT, Number(totalCorrect || 0)));
  const steps = Math.floor(clamped / STEP_SIZE);
  const maxSteps = TARGET_CORRECT / STEP_SIZE; // 25
  const pct = Math.round((steps / maxSteps) * 100);
  const rem = clamped >= TARGET_CORRECT ? 0 : (STEP_SIZE - (clamped % STEP_SIZE));

  return `
    <div class="quiz-track-wrap">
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

export function renderDailyQuiz(state, isLifeguard) {
  const mount = document.getElementById('dailyQuizMount');
  if (!mount) return;

  const isParentSingle =
    state.mode !== 'coach' &&
    !isLifeguard &&
    Boolean(state.athleteAuth?.verified) &&
    Array.isArray(state.athletes) &&
    state.athletes.length === 1;

  if (!isParentSingle) {
    mount.classList.add('hidden');
    mount.innerHTML = '';
    return;
  }

  const athlete = state.athletes[0];
  const code = String(athlete.accessCode || state.athleteAuth.accessCode || '').toUpperCase();
  const dateStr = todayIso();
  const sessionKey = `${dateStr}_${code}`;
  const store = loadStore();
  const profile = store[`profile_${code}`] || { totalCorrect: 0, totalAnswered: 0, lastDate: '' };
  const session = store[sessionKey] || { answers: {}, counted: {}, replayMode: false };
  const savedAnswers = session.answers || {};
  const isReplay = Boolean(session.replayMode);

  const questions = getDailyQuestions(code, dateStr);
  const answeredCount = questions.filter(q => savedAnswers[q.idx] !== undefined).length;
  const feedbackQ = (activeFeedback && activeFeedback.sessionKey === sessionKey)
    ? questions.find(q => q.idx === activeFeedback.qIdx)
    : null;

  const isDone = !feedbackQ && answeredCount === questions.length;
  const currentQ = feedbackQ || questions.find(q => savedAnswers[q.idx] === undefined) || questions[questions.length - 1];
  const currentPos = questions.findIndex(q => q.idx === currentQ.idx) + 1;
  const picked = savedAnswers[currentQ.idx];
  const showFeedback = Boolean(feedbackQ && picked !== undefined);
  const correctToday = questions.filter(q => savedAnswers[q.idx] === q.correct).length;
  const isLastStep = answeredCount === questions.length;

  mount.classList.remove('hidden');
  mount.innerHTML = `
    <div class="quiz-card">
      ${renderSwimTrackHtml(profile.totalCorrect || 0)}
      ${isDone ? `
        <div class="row"><strong>🎯 Günün Mini Kulvar Isınması</strong><span class="pill coach">${isReplay ? 'Pratik Tamamlandı' : 'Tamamlandı'}</span></div>
        <p class="quiz-done-text">${isReplay ? 'Bugünkü tekrar (pratik) turunu bitirdin' : `Bugünkü ${questions.length} soruyu bitirdin`} (${correctToday}/${questions.length} doğru).</p>
        <div class="quiz-note ok"><strong>Antrenör Notu:</strong> Harika ısındın; bugün suya girdiğinde temiz duruş ve nefesi hatırla.</div>
        <div class="row" style="justify-content:flex-end;"><button type="button" class="mini" data-quiz-reset="1">Bugünü Tekrar Çöz</button></div>
      ` : `
        <div class="row"><strong>🎯 Günün Mini Kulvar Isınması</strong><span class="pill">${isReplay ? 'Pratik Modu · ' : ''}${currentQ.type === 'ab' ? 'O mu, Bu mu?' : 'Senaryo'} · ${currentPos}/${questions.length}</span></div>
        <div class="quiz-topic">${escapeHtml(currentQ.topic)}</div>
        <div class="quiz-question">${escapeHtml(currentQ.q)}</div>
        <div class="quiz-options">
          ${currentQ.options.map((opt, i) => {
            let cls = 'quiz-opt';
            if (showFeedback) {
              if (i === currentQ.correct) cls += ' is-correct';
              else if (i === picked) cls += ' is-wrong';
            }
            return `<button type="button" class="${cls}" data-quiz-q="${currentQ.idx}" data-quiz-opt="${i}" ${showFeedback ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
          }).join('')}
        </div>
        ${showFeedback ? `
          <div class="quiz-note ${picked === currentQ.correct ? 'ok' : 'info'}"><strong>${picked === currentQ.correct ? 'Harika!' : 'İyi deneme!'}</strong> ${escapeHtml(currentQ.note)}</div>
          <div class="row" style="justify-content:flex-end;">
            <button type="button" class="mini primary" data-quiz-next="1">${isLastStep ? 'Sonucu Gör' : 'Sonraki Soru →'}</button>
          </div>
        ` : ''}
      `}
    </div>
  `;
}

export function bindDailyQuizEvents(state, isLifeguardFn) {
  document.addEventListener('click', (e) => {
    const optBtn = e.target.closest('[data-quiz-opt]');
    const nextBtn = e.target.closest('[data-quiz-next]');
    const resetBtn = e.target.closest('[data-quiz-reset]');
    if (!optBtn && !nextBtn && !resetBtn) return;

    const athlete = state.athletes?.[0];
    if (!athlete) return;
    const code = String(athlete.accessCode || state.athleteAuth?.accessCode || '').toUpperCase();
    const dateStr = todayIso();
    const sessionKey = `${dateStr}_${code}`;
    const store = loadStore();
    const profileKey = `profile_${code}`;
    const profile = store[profileKey] || { totalCorrect: 0, totalAnswered: 0, lastDate: '' };

    if (nextBtn) {
      activeFeedback = null;
      renderDailyQuiz(state, isLifeguardFn(state));
      return;
    }

    if (resetBtn) {
      activeFeedback = null;
      const prevSession = store[sessionKey] || {};
      store[sessionKey] = {
        answers: {},
        counted: prevSession.counted || {},
        replayMode: true
      };
      saveStore(store);
      renderDailyQuiz(state, isLifeguardFn(state));
      return;
    }

    const qIdx = Number(optBtn.getAttribute('data-quiz-q'));
    const chosen = Number(optBtn.getAttribute('data-quiz-opt'));
    const qObj = QUIZ_POOL[qIdx];
    if (!qObj) return;

    if (!store[sessionKey]) store[sessionKey] = { answers: {}, counted: {}, replayMode: false };
    const session = store[sessionKey];
    session.counted = session.counted || {};

    if (session.answers[qIdx] === undefined) {
      session.answers[qIdx] = chosen;
      activeFeedback = { sessionKey, qIdx };

      if (!session.replayMode) {
        profile.totalAnswered = (profile.totalAnswered || 0) + 1;
        if (chosen === qObj.correct && !session.counted[qIdx]) {
          profile.totalCorrect = (profile.totalCorrect || 0) + 1;
          session.counted[qIdx] = true;
        }
        profile.lastDate = dateStr;
        store[profileKey] = profile;
        saveStore(store);
        syncQuizProgressToSheets(athlete, code, dateStr, profile, session);
      } else {
        saveStore(store);
      }
    }

    renderDailyQuiz(state, isLifeguardFn(state));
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

  const rowsHtml = athletes.map(a => {
    const code = String(a.accessCode || '').toUpperCase();
    const rec = byCode.get(code) || {};
    const doneToday = rec.date === today && Number(rec.answeredToday || 0) >= DAILY_COUNT;
    if (doneToday) solvedToday++;
    const totalCorrect = Number(rec.totalCorrect || 0);
    const steps = Math.floor(Math.min(TARGET_CORRECT, totalCorrect) / STEP_SIZE);
    const statusText = doneToday ? `Çözdü (${rec.answeredToday}/${DAILY_COUNT})` : (rec.date === today ? `Eksik (${rec.answeredToday || 0}/${DAILY_COUNT})` : 'Çözmedi');
    const statusCls = doneToday ? 'status-active' : (rec.date === today ? 'status-reset' : 'status-pending');

    return `
      <tr>
        <td>${escapeHtml(a.name || '')}</td>
        <td>${escapeHtml(code || '—')}</td>
        <td><span class="status-pill ${statusCls}">${statusText}</span></td>
        <td>${escapeHtml(rec.date || '—')}</td>
        <td><b>${totalCorrect}</b> / ${TARGET_CORRECT} (Kademe ${steps}/25)</td>
      </tr>
    `;
  }).join('');

  tbody.innerHTML = rowsHtml || '<tr><td colspan="5">Sporcu kaydı yok.</td></tr>';
  const quizWrap = tbody.closest('.coach-table-wrap, .table-wrap, [data-quiz-wrap]') || tbody.parentElement;
  if (quizWrap) quizWrap.classList.add('quiz-status-wrap');
  const quizCard = tbody.closest('.card, section');
  if (quizCard && !quizCard.id) quizCard.id = 'coachQuizCard';
  if (summary) summary.textContent = `Bugün (${today}): ${solvedToday} / ${athletes.length} sporcu tamamladı.`;
}
