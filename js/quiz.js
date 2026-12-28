import { ATH_AUTH_KEY, escapeHtml, postJson, todayIso } from './config.js';

const QUIZ_STORAGE_KEY = 'yt_daily_quiz_v1';
const DAILY_COUNT = 4;
const TARGET_CORRECT = 100; // 100 doğru = %100
const STEP_SIZE = 4;      // Her 4 doğru = 1 kademe (25 kademe)

let activeFeedback = null; // { sessionKey, qIdx }

const DAY_THEMES = {
  1: { key: 'start', label: 'Çıkış, Dönüş & Streamline' },
  2: { key: 'free_back', label: 'Serbest & Sırtüstü Tekniği' },
  3: { key: 'breast_fly', label: 'Kurbağalama & Kelebek Kuralları' },
  4: { key: 'rules', label: 'Yarış & Hakem Kuralları' },
  5: { key: 'recovery', label: 'Beslenme, Uyku & Toparlanma' },
  6: { key: 'mix', label: 'Hafta Sonu Karışık Meydan Okuma' },
  0: { key: 'mix', label: 'Hafta Sonu Karışık Meydan Okuma' }
};

export const QUIZ_POOL = [
  { type: 'ab', theme: 'free_back', topic: 'Serbest Teknik', q: 'Serbest yüzerken baş pozisyonu hangisi olmalı?', options: ['İleriye, karşı duvara bakmak', 'Aşağıya, havuz tabanına bakmak'], correct: 1, note: 'Aşağıya baktığında kalçan ve bacakların su yüzeyinde kalır; sürtünme azalır.' },
  { type: 'ab', theme: 'free_back', topic: 'Nefes Ritmi', q: 'Nefes alırken hangisi daha doğrudur?', options: ['Başını öne kaldırmak', 'Başını yana çevirip çeneni omuz hizasında tutmak'], correct: 1, note: 'Öne bakmak bacakları batırır; yana döndüğünde vücudun düz kalır.' },
  { type: 'ab', theme: 'start', topic: 'Dönüş & İtiş', q: 'Duvardan ittikten hemen sonra ne yapmalısın?', options: ['Streamline (ok) pozisyonunda süzülmek', 'Hemen kulaç atmaya başlamak'], correct: 0, note: 'En yüksek hız duvar itişinden gelir; önce ok gibi süzül.' },
  { type: 'ab', theme: 'free_back', topic: 'Ayak Vuruşu', q: 'Serbest ve sırtüstü ayak vuruşunda hareket nereden başlar?', options: ['Dizden bükerek', 'Kalçadan uzun ve ritmik'], correct: 1, note: 'Dizden çok bükünce fren etkisi olur; kalçadan gelen vuruş ileri taşır.' },
  { type: 'ab', theme: 'breast_fly', topic: 'Kurbağalama', q: 'Kurbağalamada her kulaçtan sonra ne önemlidir?', options: ['Kısa bir süzülme anı bırakmak', 'Durmadan hızlı hızlı kol çevirmek'], correct: 0, note: 'İtişten sonraki kısa süzülme kulacın mesafesini korur.' },
  { type: 'ab', theme: 'free_back', topic: 'Sırtüstü', q: 'Sırtüstü yüzerken gözlerin nereye bakmalı?', options: ['Ayak parmaklarına doğru', 'Tavana / gökyüzüne dik'], correct: 1, note: 'Ayaklara bakmak kalçayı düşürür; tavana bakmak dengeyi korur.' },
  { type: 'ab', theme: 'start', topic: 'Çıkış', q: 'Çıkışta eller ve parmaklar suya nasıl girmeli?', options: ['Üst üste kilitli ve sivri', 'Aralıklı ve açık'], correct: 0, note: 'Kilitli eller suyu mızrak gibi deler.' },
  { type: 'ab', theme: 'free_back', topic: 'Nefes Verme', q: 'Suyun altında nefesinle ne yapmalısın?', options: ['Nefesini tutup kafanı çıkarınca vermek', 'Burundan/ağızdan yavaşça vermek'], correct: 1, note: 'Suyun altında boşaltılan nefes, yüzeyde zaman kazandırır.' },
  { type: 'ab', theme: 'recovery', topic: 'Antrenman Disiplini', q: 'Zor bir sette yorulduğunda hangisi daha çok geliştirir?', options: ['Tekniği bozmadan bitirmek', 'Hızlı bitirmek için kulaçları kısaltmak'], correct: 0, note: 'Yorgunken korunan teknik yarış sonunda fark yaratır.' },
  { type: 'ab', theme: 'rules', topic: 'Kulvar Kültürü', q: 'Öndeki arkadaşının arkasından yüzerken ne yapmalısın?', options: ['Güvenli mesafe bırakıp ritmini korumak', 'Ayaklarına değene kadar sıkıştırmak'], correct: 0, note: 'Mesafe hem güvenliği hem kendi ritmini korur.' },
  { type: 'mcq', theme: 'start', topic: 'Yarış Anı', q: '50m yarışında dönüşten çıkarken biraz nefesin sıkıştı. İlk hamlen ne olur?', options: ['Nefesi tamamen tutup hızla kasılmak', 'İlk 2–3 vuruşta ok gibi çıkıp kontrollü açılmak', 'Hemen durup kenara bakmak'], correct: 1, note: 'Kasılmak hızı keser; itişten gelen akışla ritim bul.' },
  { type: 'mcq', theme: 'recovery', topic: 'Hazırlık', q: 'Antrenmana başlamadan 5 dakika önce en faydalı davranış hangisidir?', options: ['Omuz ve ayak bileklerini hafifçe ısıtmak', 'Kenarda bekleyip hiç hareket etmemek', 'Doğrudan en hızlı çıkışları denemek'], correct: 0, note: 'Isınma hem performansı artırır hem sakatlık riskini azaltır.' },
  { type: 'mcq', theme: 'rules', topic: 'Gözlük & Ekipman', q: 'Yarış başlarken gözlüğüne hafif su girdiğini fark ettin. Ne yaparsın?', options: ['Hemen durup gözlüğü düzeltirsin', 'Kulaç ritmini bozmadan devam edersin', 'Başını sudan çıkarıp yürürsün'], correct: 1, note: 'Küçük su kaçaklarında ritmi kesmemek en doğrusudur.' },
  { type: 'mcq', theme: 'start', topic: 'Sırtüstü Bayraklar', q: 'Sırtüstü yüzerken tavandaki bayrakların altından geçtin. Bu ne anlama gelir?', options: ['Havuzun tam ortasındasın', 'Duvara çok yaklaştın, kulaçlarını saymalısın', 'Dönüşü kaçırdın'], correct: 1, note: 'Bayraklar duvara ~5m kala uyarır; dönüş hesabını hazırla.' },
  { type: 'mcq', theme: 'start', topic: 'Hedef Belirleme', q: 'Yeni bir baraj derecesine 0.8 saniye kaldıysa en doğru odak hangisidir?', options: ['Çıkış, dönüş ve süzülmeyi iyileştirmek', 'Sadece kolları çok hızlı sallamak', 'Hiç nefes almadan yüzmeye çalışmak'], correct: 0, note: 'Kısa farklar en temiz çıkış ve dönüşle kapanır.' },
  { type: 'mcq', theme: 'recovery', topic: 'Dinlenme & Toparlanma', q: 'Antrenman sonrası eve döndüğünde gelişimini en çok ne destekler?', options: ['Su içmek, dengeli beslenmek ve güzel uyumak', 'Geç saate kadar ekran başında kalmak', 'Su içmeyi tamamen unutmak'], correct: 0, note: 'Toparlanma havuz dışında uyku ve beslenmeyle tamamlanır.' },
  { type: 'mcq', theme: 'recovery', topic: 'Duygu Kontrolü', q: 'Ölçümde istediğin süre gelmezse antrenörün senden ne ister?', options: ['Hemen üzülüp pes etmeni', 'Bir hata arayıp bir sonraki denemeye odaklanmanı', 'Yüzmeyi bırakmanı'], correct: 1, note: 'Her ölçüm bir sonraki adım için veridir.' },
  { type: 'mcq', theme: 'free_back', topic: 'Kulaç Uzunluğu', q: 'Aynı mesafeyi daha az kulaçla yüzmek neyi gösterir?', options: ['Yavaşladığını', 'Her kulaçta suyu daha verimli ittiğini', 'Yorulduğunu'], correct: 1, note: 'Az kulaçla aynı mesafe daha iyi tutuş demektir.' },
  { type: 'mcq', theme: 'free_back', topic: 'Set İçi Odak', q: 'Antrenör "bugün tekniğe odaklanın" dediğinde önceliğin ne olmalı?', options: ['Arkadaşını geçmek', 'Vücut duruşunu ve el girişini temiz tutmak', 'Mümkün olduğunca çok sıçratmak'], correct: 1, note: 'Temiz teknik kalıcı hızın temelidir.' },
  { type: 'mcq', theme: 'recovery', topic: 'Takım Ruhu', q: 'Aynı kulvardaki arkadaşın zor bir seti bitirdiğinde ne yaparsın?', options: ['Görmezden gelirsin', 'Kısa bir alkış veya "harika yüzdün" dersin', 'Süreyle dalga geçersin'], correct: 1, note: 'Kulvar enerjisi birlikte yükselir.' },
  { type: 'ab', theme: 'breast_fly', topic: 'Kurbağalama Kuralı', q: 'Kurbağalama dönüşünde ve bitişte duvara nasıl dokunulmalıdır?', options: ['İki el aynı anda duvara değmelidir', 'Tek elle dokunmak yeterlidir'], correct: 0, note: 'Kurbağalamada dönüş ve bitişte iki elin aynı anda duvara değmesi zorunludur.' },
  { type: 'ab', theme: 'breast_fly', topic: 'Kelebek Kuralı', q: 'Kelebek stilinde bacak hareketi nasıl olmalıdır?', options: ['İki bacak birlikte, simetrik yunus vuruşu', 'Serbestteki gibi sırayla tek tek'], correct: 0, note: 'Kelebekte bacaklar aynı anda hareket etmelidir; makas vuruşu diskalifiye sebebidir.' },
  { type: 'mcq', theme: 'breast_fly', topic: 'Kurbağalama Sualtı', q: 'Kurbağalama çıkışında ve her dönüşte su altında kaç tam kol çekişi yapılabilir?', options: ['İstediğin kadar', 'Sadece 1 kol çekişi ve 1 kurbağalama ayağı', 'Hiç çekiş yapılmaz'], correct: 1, note: 'Kural gereği çıkış/dönüş sonrası su altında en fazla 1 kol çekişi + 1 ayak yapılır.' },
  { type: 'ab', theme: 'rules', topic: 'Çıkış Kuralı', q: 'Hakem "Yerlerinize (Take your marks)" dedikten sonra ne yapmalısın?', options: ['Çıkış sinyali gelene kadar tamamen hareketsiz kalmak', 'Sinyali tahmin edip hafifçe öne sallanmak'], correct: 0, note: 'Sinyalden önce hareket etmek hatalı çıkış (diskalifiye) sebebidir.' },
  { type: 'mcq', theme: 'rules', topic: 'Sualtı Mesafe Kuralı', q: 'Serbest, sırtüstü ve kelebekte su altında en fazla kaç metre gidilebilir?', options: ['10 metre', '15 metre', '25 metre'], correct: 1, note: '15 metre işaretine kadar başın su yüzeyini kırması zorunludur.' },
  { type: 'ab', theme: 'rules', topic: 'Yarış Bitişi', q: 'Yarışı bitirdiğinde diğer kulvarlardaki sporcular hâlâ yüzüyorsa ne yapmalısın?', options: ['Hakem işareti gelene kadar kulvarında sakin kalmak', 'Hemen kulvar ipinin altından çıkıp yürümek'], correct: 0, note: 'Yarış bitmeden havuzdan çıkmak veya kulvar değiştirmek kurallara aykırıdır.' },
  { type: 'mcq', theme: 'recovery', topic: 'Yarış Öncesi Beslenme', q: 'Antrenman veya yarıştan 1.5–2 saat önce nasıl beslenmek en iyisidir?', options: ['Ağır kızartma ve gazlı içecek', 'Hafif, sindirimi kolay karbonhidrat ve su', 'Hiçbir şey yemeden aç girmek'], correct: 1, note: 'Hafif bir öğün mideyi yormadan kasa temiz enerji sağlar.' },
  { type: 'ab', theme: 'start', topic: 'Takla Dönüşü', q: 'Serbest takla dönüşünde duvardan itiş hangi yöne doğru başlar?', options: ['Sırtüstü / yan pozisyonda itip süzülürken karın üstüne dönmek', 'Önce tamamen dönüp sonra itmek'], correct: 0, note: 'Duvardan yan/sırtüstü itip ok gibi süzülürken dönmek en hızlı geçiştir.' }
];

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

function getDailyQuestions(accessCode, dateStr) {
  const seed = hashSeed(`${dateStr}|${String(accessCode || '').toUpperCase()}`);
  const theme = getDailyTheme(dateStr);
  const allIndices = QUIZ_POOL.map((_, i) => i);

  if (theme.key === 'mix') {
    return shuffleWithSeed(allIndices, seed)
      .slice(0, Math.min(DAILY_COUNT, QUIZ_POOL.length))
      .map(idx => ({ idx, ...QUIZ_POOL[idx] }));
  }

  const themed = allIndices.filter(i => QUIZ_POOL[i].theme === theme.key);
  const others = allIndices.filter(i => QUIZ_POOL[i].theme !== theme.key);
  const picked = [
    ...shuffleWithSeed(themed, seed),
    ...shuffleWithSeed(others, seed ^ 0x9e3779b9)
  ].slice(0, Math.min(DAILY_COUNT, QUIZ_POOL.length));

  return picked.map(idx => ({ idx, ...QUIZ_POOL[idx] }));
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
  const correctToday = Object.entries(answers).filter(([qIdx, val]) => QUIZ_POOL[Number(qIdx)]?.correct === val).length;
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

function renderSwimTrackHtml(totalCorrect, streak) {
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

export function renderDailyQuiz(state, isLifeguard) {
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
  const store = loadStore();
  const profile = getMergedQuizProfile_(state, code, store);
  const session = store[sessionKey] || { answers: {}, counted: {}, replayMode: false };
  const savedAnswers = session.answers || {};
  const isReplay = Boolean(session.replayMode);

  const questions = getDailyQuestions(code, dateStr);
  const answeredCount = questions.filter(q => savedAnswers[q.idx] !== undefined).length;
  const feedbackQ = (activeFeedback && activeFeedback.sessionKey === sessionKey)
    ? questions.find(q => q.idx === activeFeedback.qIdx)
    : null;

  const isDone = !feedbackQ && (
    answeredCount === questions.length ||
    (!isReplay && profile.serverTodayDone)
  );
  const currentQ = feedbackQ || questions.find(q => savedAnswers[q.idx] === undefined) || questions[questions.length - 1];
  const currentPos = questions.findIndex(q => q.idx === currentQ.idx) + 1;
  const picked = savedAnswers[currentQ.idx];
  const showFeedback = Boolean(feedbackQ && picked !== undefined);
  const localCorrectToday = questions.filter(q => savedAnswers[q.idx] === q.correct).length;
  const correctToday = (!isReplay && answeredCount < questions.length && profile.serverTodayDone)
    ? profile.serverCorrectToday
    : localCorrectToday;
  const isLastStep = answeredCount === questions.length;

  mount.classList.remove('hidden');
  mount.innerHTML = `
    <div class="quiz-card">
      ${renderSwimTrackHtml(profile.totalCorrect || 0, profile.streak || 0)}
      ${isDone ? `
        <div class="row"><strong>🎯 Günün Mini Kulvar Isınması</strong><span class="pill coach">${isReplay ? 'Pratik Tamamlandı' : 'Tamamlandı'}</span></div>
        <div class="quiz-topic">Günün Teması: ${escapeHtml(theme.label)}</div>
        <p class="quiz-done-text">${isReplay ? 'Bugünkü tekrar (pratik) turunu bitirdin' : `Bugünkü ${questions.length} soruyu bitirdin`} (${correctToday}/${questions.length} doğru).</p>
        <div class="quiz-note ok"><strong>Antrenör Notu:</strong> Harika ısındın; bugün suya girdiğinde temiz duruş ve nefesi hatırla.</div>
        <div class="row" style="justify-content:flex-end;"><button type="button" class="mini" data-quiz-reset="1">Bugünü Tekrar Çöz</button></div>
      ` : `
        <div class="row"><strong>🎯 Günün Mini Kulvar Isınması</strong><span class="pill">${isReplay ? 'Pratik Modu · ' : ''}${currentQ.type === 'ab' ? 'O mu, Bu mu?' : 'Senaryo'} · ${currentPos}/${questions.length}</span></div>
        <div class="quiz-topic">${escapeHtml(theme.label)} · ${escapeHtml(currentQ.topic)}</div>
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
          <div class="quiz-note ${picked === currentQ.correct ? 'ok' : 'info'}"><strong>${picked === currentQ.correct ? 'Harika! · Antrenör Notu:' : 'İyi deneme! · Antrenör Notu:'}</strong> ${escapeHtml(currentQ.note)}</div>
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

        const questions = getDailyQuestions(code, dateStr);
        const answeredCount = questions.filter(q => session.answers[q.idx] !== undefined).length;
        if (answeredCount >= questions.length && profile.lastCompletedDate !== dateStr) {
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
