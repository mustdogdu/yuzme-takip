import { API_URL, escapeHtml, fetchWithTimeout, todayIso } from './config.js';

const QUIZ_STORAGE_KEY = 'yt_daily_quiz_v1';
const DAILY_COUNT = 4;
const TARGET_CORRECT = 100; // 100 doğru = çubuk sonu
const STEP_SIZE = 4;      // Her 4 doğru cevapta yüzücü 1 adım ilerler

export const QUIZ_POOL = [
  // --- O MU, BU MU? (İkili Tercih) ---
  { type: 'ab', topic: 'Serbest Teknik', q: 'Serbest yüzerken baş pozisyonu hangisi olmalı?', options: ['İleriye, karşı duvara bakmak', 'Aşağıya, havuz tabanına bakmak'], correct: 1, note: 'Aşağıya baktığında kalçan ve bacakların su yüzeyinde kalır; sürtünme azalır ve daha rahat kayarsın.' },
  { type: 'ab', topic: 'Nefes Ritmi', q: 'Nefes alırken hangisi daha doğrudur?', options: ['Başını öne kaldırmak', 'Başını yana çevirip çeneni omuz hizasında tutmak'], correct: 1, note: 'Öne bakmak bacakları batırır; yana döndüğünde vücudun düz çizgide kalmaya devam eder.' },
  { type: 'ab', topic: 'Dönüş & İtiş', q: 'Duvardan ittikten hemen sonra ne yapmalısın?', options: ['Streamline (ok) pozisyonunda süzülmek', 'Hemen kulaç atmaya başlamak'], correct: 0, note: 'En yüksek hız duvar itişinden gelir. Önce ok gibi süzülüp hızını koru, yavaşlamaya başlayınca kulaç at.' },
  { type: 'ab', topic: 'Ayak Vuruşu', q: 'Serbest ve sırtüstü ayak vuruşunda hareket nereden başlar?', options: ['Dizden bükerek', 'Kalçadan uzun ve ritmik'], correct: 1, note: 'Dizden çok bükünce suda fren etkisi olur. Kalçadan gelen esnek vuruş seni ileri taşır.' },
  { type: 'ab', topic: 'Kurbağalama', q: 'Kurbağalamada her kulaçtan sonra ne önemlidir?', options: ['Kısa bir süzülme anı bırakmak', 'Durmadan hızlı hızlı kol çevirmek'], correct: 0, note: 'Kurbağalamada gerçek mesafe, itişten sonra ok gibi süzüldüğün o kısa anda kazanılır.' },
  { type: 'ab', topic: 'Sırtüstü', q: 'Sırtüstü yüzerken gözlerin nereye bakmalı?', options: ['Ayak parmaklarına doğru', 'Tavana / gökyüzüne dik'], correct: 1, note: 'Ayaklara bakmak kalçayı düşürür. Tavana dik baktığında gövden suyun üstünde dengede durur.' },
  { type: 'ab', topic: 'Çıkış', q: 'Çıkışta eller ve parmaklar suya nasıl girmeli?', options: ['Üst üste kilitli ve sivri', 'Aralıklı ve açık'], correct: 0, note: 'Kilitli eller suyu mızrak gibi deler; böylece daha uzağa ve daha az dirençle süzülürsün.' },
  { type: 'ab', topic: 'Nefes Verme', q: 'Suyun altında nefesinle ne yapmalısın?', options: ['Nefesini tutup kafanı çıkarınca vermek', 'Burundan/ağızdan yavaşça vermek'], correct: 1, note: 'Suyun altında nefesini boşalttığında başını çevirdiğinde sadece nefes almaya zamanın kalır, yorulmazsın.' },
  { type: 'ab', topic: 'Antrenman Disiplini', q: 'Zor bir sette yorulduğunda hangisi daha çok geliştirir?', options: ['Tekniği bozmadan bitirmek', 'Hızlı bitirmek için kulaçları kısaltmak'], correct: 0, note: 'Yorgunken koruduğun her temiz kulaç, yarışın son metrelerinde sana büyük avantaj sağlar.' },
  { type: 'ab', topic: 'Kulvar Kültürü', q: 'Öndeki arkadaşının arkasından yüzerken ne yapmalısın?', options: ['Güvenli mesafe bırakıp ritmini korumak', 'Ayaklarına değene kadar sıkıştırmak'], correct: 0, note: 'Mesafe bırakmak hem sakatlanmayı önler hem de kendi dönüşlerini ve kulaç ritmini rahat kurmanı sağlar.' },

  // --- KISA SENARYO (3 Şıklı) ---
  { type: 'mcq', topic: 'Yarış Anı', q: '50m yarışında dönüşten çıkarken biraz nefesin sıkıştı. İlk hamlen ne olur?', options: ['Nefesi tamamen tutup hızla kasılmak', 'İlk 2–3 vuruşta ok gibi çıkıp kontrollü açılmak', 'Hemen durup kenara bakmak'], correct: 1, note: 'Panikleyip kasılmak seni yavaşlatır. Duvar itişinden gelen hızı kullanıp ritmini yakalamak en hızlı çözümdür.' },
  { type: 'mcq', topic: 'Hazırlık', q: 'Antrenmana başlamadan 5 dakika önce en faydalı davranış hangisidir?', options: ['Omuz ve ayak bileklerini hafifçe ısıtmak', 'Kenarda bekleyip hiç hareket etmemek', 'Doğrudan en hızlı çıkışları denemek'], correct: 0, note: 'Isınmış omuz ve esnek bilekler hem daha güçlü kulaç atmanı sağlar hem de sakatlık riskini azaltır.' },
  { type: 'mcq', topic: 'Gözlük & Ekipman', q: 'Yarış başlarken gözlüğüne hafif su girdiğini fark ettin. Ne yaparsın?', options: ['Hemen durup gözlüğü düzeltirsin', 'Kulaç ritmini bozmadan devam edersin', 'Başını sudan çıkarıp yürürsün'], correct: 1, note: 'Küçük su kaçaklarında ritmi kesmemek önemlidir; yarışta kulvar çizgisi ve bayraklar sana zaten yön gösterir.' },
  { type: 'mcq', topic: 'Sırtüstü Bayraklar', q: 'Sırtüstü yüzerken tavandaki bayrakların altından geçtin. Bu ne anlama gelir?', options: ['Havuzun tam ortasındasın', 'Duvara çok yaklaştın, kulaçlarını saymalısın', 'Dönüşü kaçırdın'], correct: 1, note: 'Bayraklar duvara yaklaşık 5 metre kala uyarır; kendi kulaç sayını bilmek başını çarpmadan dönüş yapmanı sağlar.' },
  { type: 'mcq', topic: 'Hedef Belirleme', q: 'Yeni bir baraj derecesine 0.8 saniye kaldıysa en doğru odak hangisidir?', options: ['Çıkış, dönüş ve süzülmeyi iyileştirmek', 'Sadece kolları çok hızlı sallamak', 'Hiç nefes almadan yüzmeye çalışmak'], correct: 0, note: 'Yarım ila 1 saniyelik farklar en temiz şekilde keskin dönüşler ve uzun duvar itişleriyle kapanır.' },
  { type: 'mcq', topic: 'Dinlenme & Toparlanma', q: 'Antrenman sonrası eve döndüğünde gelişimini en çok ne destekler?', options: ['Su içmek, dengeli beslenmek ve güzel uyumak', 'Geç saate kadar ekran başında kalmak', 'Su içmeyi tamamen unutmak'], correct: 0, note: 'Kaslar ve dayanıklılık aslında havuzdan çıktıktan sonra, iyi beslenme ve uykuda güçlenir.' },
  { type: 'mcq', topic: 'Duygu Kontrolü', q: 'Ölçümde istediğin süre gelmezse antrenörün senden ne ister?', options: ['Hemen üzülüp pes etmeni', 'Bir hata arayıp bir sonraki denemeye odaklanmanı', 'Yüzmeyi bırakmanı'], correct: 1, note: 'Her ölçüm bir fotoğraftır; nerede geliştiğimizi ve bir sonraki adımda neye çalışacağımızı gösterir.' },
  { type: 'mcq', topic: 'Kulaç Uzunluğu', q: 'Aynı mesafeyi daha az kulaçla yüzmek neyi gösterir?', options: ['Yavaşladığını', 'Her kulaçta suyu daha verimli ittiğini', 'Yorulduğunu'], correct: 1, note: 'Daha az ve daha uzun kulaç, suyla kavga etmeden suyu doğru yakaladığını gösterir.' },
  { type: 'mcq', topic: 'Set İçi Odak', q: 'Antrenör "bugün tekniğe odaklanın" dediğinde önceliğin ne olmalı?', options: ['Arkadaşını geçmek', 'Vücut duruşunu ve el girişini temiz tutmak', 'Mümkün olduğunca çok sıçratmak'], correct: 1, note: 'Hızın temeli tekniktir; doğru oturan teknik ileride çok daha kolay hızlanmanı sağlar.' },
  { type: 'mcq', topic: 'Takım Ruhu', q: 'Aynı kulvardaki arkadaşın zor bir seti bitirdiğinde ne yaparsın?', options: ['Görmezden gelirsin', 'Kısa bir alkış veya "harika yüzdün" dersin', 'Süreyle dalga geçersin'], correct: 1, note: 'İyi bir takım arkadaşı havuzdaki enerjiyi yükseltir; birlikte gelişmek her zaman daha keyiflidir.' }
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

function getAthleteProgress(store, code, sessionKey) {
  const profile = store[`profile_${code}`] || { totalCorrect: 0, totalAnswered: 0, lastDate: '' };
  const session = store[sessionKey] || { answers: {}, countedCorrect: {} };
  return { profile, session };
}

async function syncQuizProgressToSheets(athlete, code, dateStr, profile, session) {
  if (!API_URL || !code) return;
  const answeredToday = Object.keys(session.answers || {}).length;
  const correctToday = Object.values(session.answers || {}).filter((val, i) => {
    const qIdx = Number(Object.keys(session.answers)[i]);
    return QUIZ_POOL[qIdx] && val === QUIZ_POOL[qIdx].correct;
  }).length;
  try {
    await fetchWithTimeout(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'save_quiz_progress',
        accessCode: code,
        athleteName: athlete?.name || '',
        date: dateStr,
        answeredToday,
        correctToday,
        totalCorrect: profile.totalCorrect || 0,
        totalAnswered: profile.totalAnswered || 0,
        targetCorrect: TARGET_CORRECT
      })
    });
  } catch (_) {}
}

function renderSwimTrackHtml(totalCorrect) {
  const clamped = Math.max(0, Math.min(TARGET_CORRECT, Number(totalCorrect || 0)));
  // Her 4 doğru cevapta yüzücü 1 adım ilerler (0..25 adım -> %0..%100)
  const steps = Math.floor(clamped / STEP_SIZE);
  const maxSteps = Math.floor(TARGET_CORRECT / STEP_SIZE);
  const stepPct = Math.round((steps / maxSteps) * 100);
  const toNextStep = clamped >= TARGET_CORRECT ? 0 : (STEP_SIZE - (clamped % STEP_SIZE));

  return `
    <div class="quiz-track-wrap" aria-label="100 doğru soru kulvar ilerlemesi">
      <div class="quiz-track-meta">
        <span><b>${clamped}</b> / ${TARGET_CORRECT} doğru</span>
        <span>Adım <b>${steps}</b>/${maxSteps} · ${clamped >= TARGET_CORRECT ? 'Hedef tamam!' : `Sonraki adıma ${toNextStep} doğru`}</span>
      </div>
      <div class="quiz-lane">
        <div class="quiz-lane-fill" style="width:${stepPct}%;"></div>
        <span class="quiz-swimmer" style="left:calc(${stepPct}% - 14px);" title="Her 4 doğru cevapta 1 adım">🏊</span>
        <span class="quiz-flag" title="100 doğru hedef">🏁</span>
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
    Boolean(state.athleteAuth && state.athleteAuth.verified) &&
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
  const { profile, session } = getAthleteProgress(store, code, sessionKey);
  const savedAnswers = session.answers || {};

  const questions = getDailyQuestions(code, dateStr);
  const answeredCount = questions.filter(q => savedAnswers[q.idx] !== undefined).length;
  const isDone = answeredCount === questions.length;
  const currentQ = questions.find(q => savedAnswers[q.idx] === undefined) || questions[questions.length - 1];
  const picked = savedAnswers[currentQ.idx];
  const showFeedback = picked !== undefined;
  const correctToday = questions.filter(q => savedAnswers[q.idx] === q.correct).length;
  const trackHtml = renderSwimTrackHtml(profile.totalCorrect || 0);

  mount.classList.remove('hidden');

  if (isDone) {
    mount.innerHTML = `
      <div class="quiz-card">
        ${trackHtml}
        <div class="row">
          <strong>🎯 Günün Mini Kulvar Isınması</strong>
          <span class="pill coach">Tamamlandı</span>
        </div>
        <p class="quiz-done-text">Bugünkü ${questions.length} soruyu bitirdin! (${correctToday}/${questions.length} doğru)</p>
        <div class="quiz-note ok">
          <strong>Antrenör Notu:</strong> Harika ısındın; bugün suya girdiğinde temiz duruş ve rahat nefesi hatırla. Yarın yeni ${questions.length} soru açılacak!
        </div>
        <div class="row" style="justify-content:flex-end;">
          <button type="button" class="mini" data-quiz-reset="1">Bugünü Tekrar Çöz</button>
        </div>
      </div>
    `;
    return;
  }

  const qNumber = Math.min(questions.length, answeredCount + (showFeedback ? 0 : 1));
  const typeLabel = currentQ.type === 'ab' ? 'O mu, Bu mu?' : 'Kulvar Senaryosu';

  mount.innerHTML = `
    <div class="quiz-card">
      ${trackHtml}
      <div class="row">
        <strong>🎯 Günün Mini Kulvar Isınması</strong>
        <span class="pill">${typeLabel} · ${qNumber}/${questions.length}</span>
      </div>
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
        <div class="quiz-note ${picked === currentQ.correct ? 'ok' : 'info'}">
          <strong>${picked === currentQ.correct ? 'Harika!' : 'İyi deneme!'}</strong> ${escapeHtml(currentQ.note)}
        </div>
      ` : ''}
    </div>
  `;
}

export function bindDailyQuizEvents(state, isLifeguardFn) {
  document.addEventListener('click', (e) => {
    const optBtn = e.target.closest('[data-quiz-opt]');
    const resetBtn = e.target.closest('[data-quiz-reset]');
    if (!optBtn && !resetBtn) return;

    const athlete = state.athletes && state.athletes[0];
    if (!athlete) return;
    const code = String(athlete.accessCode || state.athleteAuth?.accessCode || '').toUpperCase();
    const dateStr = todayIso();
    const sessionKey = `${dateStr}_${code}`;
    const store = loadStore();
    const profileKey = `profile_${code}`;
    const profile = store[profileKey] || { totalCorrect: 0, totalAnswered: 0, lastDate: '' };

    if (resetBtn) {
      delete store[sessionKey];
      saveStore(store);
      renderDailyQuiz(state, isLifeguardFn(state));
      return;
    }

    const qIdx = Number(optBtn.getAttribute('data-quiz-q'));
    const chosen = Number(optBtn.getAttribute('data-quiz-opt'));
    const qObj = QUIZ_POOL[qIdx];
    if (!qObj) return;

    if (!store[sessionKey]) store[sessionKey] = { answers: {}, counted: {} };
    const session = store[sessionKey];
    session.counted = session.counted || {};

    if (session.answers[qIdx] === undefined) {
      session.answers[qIdx] = chosen;
      profile.totalAnswered = (profile.totalAnswered || 0) + 1;
      if (chosen === qObj.correct && !session.counted[qIdx]) {
        profile.totalCorrect = (profile.totalCorrect || 0) + 1;
        session.counted[qIdx] = true;
      }
      profile.lastDate = dateStr;
      store[profileKey] = profile;
      saveStore(store);
      syncQuizProgressToSheets(athlete, code, dateStr, profile, session);
    }

    renderDailyQuiz(state, isLifeguardFn(state));
    setTimeout(() => {
      renderDailyQuiz(state, isLifeguardFn(state));
    }, 1300);
  });
}
