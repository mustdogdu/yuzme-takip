// Kulvar Macerası: puan, havuz haritası, rozetler ve takım hedefi
import { escapeHtml, isLaunched, postJson } from './config.js';
import { calcStarSystem, getAttendanceInfo } from './cards.js';
import { RECORD_POINTS, POINTS, POOLS, computeAthleteBadges, computePoints, medalFor, poolFor, renderBadgesBoxHtml } from './badges.js';

const sentBadges = new Set();

// Yeni kazanılan madalyalar sunucuya yazılır; böylece geri gitmez ve antrenör de görür
function syncBadges_(state, code, badges) {
  const saved = state.game?.badges;
  if (!saved) return; // eski sunucu sürümü veya veri henüz gelmedi
  const fresh = badges.filter(b => b.tier > Number(saved[b.id]?.tier || 0) && !sentBadges.has(`${code}|${b.id}|${b.tier}`));
  if (!fresh.length) return;
  fresh.forEach(b => sentBadges.add(`${code}|${b.id}|${b.tier}`));
  postJson({
    action: 'save_badges',
    accessCode: code,
    sessionToken: state.athleteAuth?.sessionToken || '',
    badges: Object.fromEntries(fresh.map(b => [b.id, b.tier]))
  }).then(res => {
    if (res?.game && String(state.athleteAuth?.accessCode || '').toUpperCase() === code) {
      state.game = res.game;
      document.dispatchEvent(new Event('yt:tasks'));
    }
  }).catch(() => {});
}

// Takım sandığı: isim göstermeden kaç sporcunun katıldığı
function chestHtml(c) {
  const pct = c.need ? Math.min(100, Math.round(c.joined / c.need * 100)) : 0;
  const mine = c.mine >= c.min && c.mineHome >= c.minHome ? 'Senin payın tamam ✓' : `Senin payın: ${c.mine} / ${c.min} görev, evde ${c.mineHome} / ${c.minHome}`;
  return `<div class="game-team"><div class="goal-title">${c.open ? '🎉 Takım sandığı açıldı!' : '🧰 Takım sandığı'} · bu ay ${c.tasks} görev</div>` +
    `<div class="goal-bar"><i style="width:${pct}%"></i></div>` +
    `<div class="hint">${c.joined} / ${c.active} sporcu katıldı · sandık için ${c.need} sporcu ayda ${c.min} görev yapmalı (en az ${c.minHome}'i evde) · ${mine}</div></div>`;
}

export function renderGameCard(state, athlete) {
  const mount = document.getElementById('gameMount');
  if (!mount) return;
  mount.classList.toggle('hidden', !athlete);
  const wall = document.getElementById('wallMount');
  wall?.classList.toggle('hidden', !athlete);
  if (!athlete) { mount.innerHTML = ''; if (wall) wall.innerHTML = ''; return; }
  const open = [...mount.querySelectorAll('details')].map(d => d.open);
  const code = String(athlete.accessCode || '').toUpperCase();
  const pts = computePoints(state, code);
  const { index, pool, next } = poolFor(pts.total);
  const pct = next ? Math.round((pts.total - pool.at) / (next.at - pool.at) * 100) : 100;

  const map = POOLS.map((p, i) =>
    `<li class="${i < index ? 'done' : i === index ? 'now' : 'locked'}"><i>${i <= index ? p.icon : '🔒'}</i><span>${p.name}</span></li>`).join('');

  const star = calcStarSystem(state, athlete), att = getAttendanceInfo(athlete.attendance);
  const { badges } = computeAthleteBadges(state, athlete, star, att);
  if (wall) wall.innerHTML = renderBadgesBoxHtml(state, athlete, star, att, true);
  const last = badges.filter(x => x.tier).sort((x, y) => y.date.localeCompare(x.date))[0];
  const upcoming = badges.filter(x => x.tier < x.max && x !== last).sort((x, y) => y.ratio - x.ratio)[0];
  const tile = (label, x, sub) => `<div class="week-tile"><span>${label}</span><strong>${x.icon}${medalFor(x)}</strong><b>${escapeHtml(x.title)}</b><small>${escapeHtml(sub)}</small></div>`;
  const badgeRow = `<div class="week-tiles">` +
    (last ? tile('Son rozetin', last, 'Kazandın!') : '') +
    (upcoming ? tile('Sıradaki rozet', upcoming, upcoming.progress === 'Sırada' ? upcoming.desc : upcoming.progress) : '') +
    `</div>`;

  const game = state.game;
  const chest = isLaunched() && game?.chest;
  const team = chest ? chestHtml(chest) : game && game.teamTarget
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
    badgeRow +
    `<details><summary>Puan nasıl kazanılır?</summary><div class="hint">Doğru quiz cevabı ${POINTS.quiz} (${pts.quiz} doğru) · Kuru antrenman günü ${POINTS.dryland} (${pts.dry} gün) · Derse katılım ${POINTS.lesson} (${pts.lesson} ders) · Sürpriz görev ${POINTS.surprise} (${pts.surprise})${isLaunched() ? ` · Yeni rekor ${RECORD_POINTS} (${pts.record || 0})` : ''}</div></details></div>`;
  mount.querySelectorAll('details').forEach((d, i) => { d.open = Boolean(open[i]); });
  syncBadges_(state, code, badges);
  const now = mount.querySelector('.game-map .now');
  if (now) now.parentElement.scrollLeft = now.offsetLeft - now.parentElement.clientWidth / 2 + now.clientWidth / 2;
}
