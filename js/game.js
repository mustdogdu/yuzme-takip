// Kulvar Macerası: puan, havuz haritası, rozetler ve takım hedefi
import { escapeHtml } from './config.js';
import { calcStarSystem, getAttendanceInfo } from './cards.js';
import { computeAthleteBadges } from './badges.js';
import { getQuizLevel, renderSwimTrackHtml } from './quiz.js';

const POINTS = { quiz: 10, dryland: 30, lesson: 20, surprise: 50 };
const POOLS = [
  { at: 0, icon: '🛁', name: 'Minik Havuz' },
  { at: 200, icon: '🏖️', name: 'Mahalle Havuzu' },
  { at: 500, icon: '🏫', name: 'Okul Havuzu' },
  { at: 900, icon: '🏘️', name: 'İlçe Havuzu' },
  { at: 1500, icon: '🏙️', name: 'İl Havuzu' },
  { at: 2300, icon: '🗺️', name: 'Bölge Havuzu' },
  { at: 3300, icon: '🏟️', name: 'Olimpik Havuz' },
  { at: 4500, icon: '🌊', name: 'Okyanus' }
];

function localJson_(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { return {}; }
}

export function computePoints(state, code) {
  const mine = list => (list || []).find(x => String(x.accessCode || '').toUpperCase() === code) || {};
  const quiz = Math.max(Number(mine(state.quizProgress).totalCorrect || 0), Number(state.athleteAuth?.quizSummary?.totalCorrect || 0),
    Number(localJson_('yt_daily_quiz_v1')[`profile_${code}`]?.totalCorrect || 0));
  const dry = Math.max(Number(mine(state.drylandProgress).totalDays || 0), Number(state.athleteAuth?.drylandSummary?.totalDays || 0),
    Number(localJson_(`yt_dryland_v1_${code}`).totalDays || 0));
  const lesson = Number(state.game?.lessons || 0);
  const surprise = Number(state.game?.surprises || 0);
  return { quiz, dry, lesson, surprise, total: quiz * POINTS.quiz + dry * POINTS.dryland + lesson * POINTS.lesson + surprise * POINTS.surprise };
}

export function poolFor(points) {
  let index = 0;
  POOLS.forEach((p, i) => { if (points >= p.at) index = i; });
  return { index, pool: POOLS[index], next: POOLS[index + 1] || null };
}

export function renderGameCard(state, athlete) {
  const mount = document.getElementById('gameMount');
  if (!mount) return;
  mount.classList.toggle('hidden', !athlete);
  if (!athlete) { mount.innerHTML = ''; return; }
  const open = [...mount.querySelectorAll('details')].map(d => d.open);
  const code = String(athlete.accessCode || '').toUpperCase();
  const pts = computePoints(state, code);
  const { index, pool, next } = poolFor(pts.total);
  const pct = next ? Math.round((pts.total - pool.at) / (next.at - pool.at) * 100) : 100;

  const map = POOLS.map((p, i) =>
    `<li class="${i < index ? 'done' : i === index ? 'now' : 'locked'}"><i>${i <= index ? p.icon : '🔒'}</i><span>${p.name}</span></li>`).join('');

  const { badges, unlockedCount, totalCount } = computeAthleteBadges(state, athlete, calcStarSystem(state, athlete), getAttendanceInfo(athlete.attendance));
  const chip = b => `<li class="${b.unlocked ? 'on' : ''}" title="${escapeHtml(b.desc)}"><i>${b.icon}</i><span>${escapeHtml(b.title)}</span><small>${escapeHtml(b.unlocked ? '✓' : b.progress)}</small></li>`;

  const level = getQuizLevel(state);
  const game = state.game;
  const team = game && game.teamTarget
    ? `<div class="game-team"><div class="goal-title">🤝 Takım hedefi: bu ay ${game.teamMonth} / ${game.teamTarget} görev</div>` +
      `<div class="goal-bar"><i style="width:${Math.min(100, Math.round(game.teamMonth / game.teamTarget * 100))}%"></i></div>` +
      `<div class="hint">${game.teamMonth >= game.teamTarget ? '🎉 Takım hedefe ulaştı!' : `Hep birlikte ${game.teamTarget - game.teamMonth} görev daha!`}</div></div>`
    : '';

  mount.innerHTML =
    `<div class="game-card"><div class="row"><div class="goal-head">🗺️ Kulvar Macerası</div><span class="pill coach">${pts.total} puan</span></div>` +
    `<div class="goal-title">${pool.icon} ${pool.name}</div>` +
    `<div class="goal-bar"><i style="width:${pct}%"></i></div>` +
    `<div class="hint">${next ? `${next.name} için ${next.at - pts.total} puan kaldı` : 'Tüm havuzları açtın! 🏆'}</div>` +
    `<ol class="game-map">${map}</ol>` +
    team +
    (level ? `<details><summary>${level.rank.icon} Quiz seviyem: ${escapeHtml(level.rank.label)}</summary>${renderSwimTrackHtml(level.correct, level.streak)}</details>` : '') +
    `<details><summary>🏅 Rozetlerim (${unlockedCount}/${totalCount})</summary><ul class="game-badges">${badges.map(chip).join('')}</ul></details>` +
    `<details><summary>Puan nasıl kazanılır?</summary><div class="hint">Doğru quiz cevabı ${POINTS.quiz} (${pts.quiz} doğru) · Kuru antrenman günü ${POINTS.dryland} (${pts.dry} gün) · Derse katılım ${POINTS.lesson} (${pts.lesson} ders) · Sürpriz görev ${POINTS.surprise} (${pts.surprise})</div></details></div>`;
  mount.querySelectorAll('details').forEach((d, i) => { d.open = Boolean(open[i]); });
  const now = mount.querySelector('.game-map .now');
  if (now) now.parentElement.scrollLeft = now.offsetLeft - now.parentElement.clientWidth / 2 + now.clientWidth / 2;
}
