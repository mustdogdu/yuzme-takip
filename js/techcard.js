// Teknik Karne: antrenör puanlar; veli yalnızca kendi çocuğununkini, antrenör açtıysa görür
import { escapeHtml, postJson, todayIso } from './config.js';
import { shortDate } from './kick.js';
import { downloadTechPng } from './sharecard.js';

export const CARD_STROKES = ['Serbest', 'Sırt', 'Kurbağa', 'Kelebek'];
export const CARD_ITEMS = [['vucut', 'Vücut pozisyonu'], ['nefes', 'Nefes'], ['ayak', 'Ayak vuruşu'], ['kol', 'Kol çekişi'],
  ['cikis', 'Çıkış'], ['sualti', 'Su altı'], ['donus', 'Dönüş'], ['bitiris', 'Bitiriş']];
export const CARD_LEVELS = [[1, '🌱', 'Gelişiyor'], [2, '👍', 'İyi'], [3, '⭐', 'Çok iyi']];

const cache = new Map(); // kod -> { show, cards } | 'loading' | 'error'
const drafts = new Map(); // kod|stil -> henüz kaydedilmemiş puanlar
const open = new Set();
const picked = new Map(); // kod -> seçili stil
const busy = new Set();
let appState = null;

const codeOf = a => String(a?.accessCode || '').trim().toUpperCase();
const athleteOf = code => (appState.athletes || []).find(a => codeOf(a) === code);
const savedScores = (data, stroke) => data.cards?.[stroke]?.scores || {};
const sameScores = (a, b) => CARD_ITEMS.every(([k]) => (a[k] || 0) === (b[k] || 0));

function bodyHtml(code) {
  const data = cache.get(code);
  if (!data || data === 'loading') return '<div class="hint">Yükleniyor…</div>';
  if (data === 'error') return '<div class="hint">Alınamadı. Kartı kapatıp yeniden açın.</div>';
  const coach = appState.mode === 'coach';
  const rated = CARD_STROKES.filter(s => Object.keys(savedScores(data, s)).length);
  const strokes = coach ? CARD_STROKES : rated;
  if (!strokes.length) return '<div class="hint">Henüz karne girilmedi.</div>';
  const stroke = strokes.includes(picked.get(code)) ? picked.get(code) : strokes[0];
  const saved = savedScores(data, stroke);
  const scores = drafts.get(`${code}|${stroke}`) || saved;
  const date = data.cards?.[stroke]?.date;
  const off = busy.has(code) ? 'disabled' : '';
  let html = `<div class="tc-strokes">${strokes.map(s => `<button type="button" class="mini${s === stroke ? ' primary' : ''}" data-card-stroke="${s}">${s}${coach && drafts.has(`${code}|${s}`) && !sameScores(drafts.get(`${code}|${s}`), savedScores(data, s)) ? ' •' : ''}</button>`).join('')}</div>`;
  if (!coach) {
    return html + `<div class="hint">${date ? shortDate(date) : ''}</div>` + CARD_ITEMS.filter(([k]) => saved[k]).map(([k, label]) => {
      const level = CARD_LEVELS[saved[k] - 1];
      return `<div class="feel-line"><span>${label}</span><span>${level[1]} ${level[2]}</span></div>`;
    }).join('');
  }
  const dirty = !sameScores(scores, saved);
  html += `<div class="hint">🌱 gelişiyor · 👍 iyi · ⭐ çok iyi. Seçili olana tekrar dokunursanız boşalır. • işaretli stil henüz kaydedilmedi.${date ? ` Son kayıt: ${shortDate(date)}` : ''}</div>`;
  html += CARD_ITEMS.map(([k, label]) => `<div class="tc-row"><span>${label}</span>${CARD_LEVELS.map(([v, icon, name]) =>
    `<button type="button" class="tc-score${scores[k] === v ? ' on' : ''}" data-card-score="${k}:${v}" aria-label="${label}: ${name}" aria-pressed="${scores[k] === v}" ${off}>${icon}</button>`).join('')}</div>`).join('');
  html += `<label class="vis-row"><span>👁 Veli ekranında göster</span><em>${data.show ? 'Açık' : 'Gizli'}</em><input type="checkbox" data-card-show ${data.show ? 'checked' : ''} ${off}></label>`;
  html += `<button type="button" class="primary" data-card-save ${off || (dirty ? '' : 'disabled')}>${busy.has(code) ? 'Bekleyin…' : dirty ? `${stroke} karnesini kaydet` : 'Kaydedildi'}</button>`;
  html += `<button type="button" class="mini success" data-card-png ${Object.keys(saved).length && !dirty ? '' : 'disabled'}>📲 WhatsApp · Teknik Karne PNG</button>`;
  return html;
}

export function techCardHtml(state, athlete) {
  appState = state;
  const code = codeOf(athlete);
  if (!code || (state.mode !== 'coach' && athlete.cardShow !== true)) return '';
  return `<details class="summary-box tech-card" data-card="${escapeHtml(code)}" ${open.has(code) ? 'open' : ''}><summary>📋 Teknik Karne</summary><div class="tc-body">${open.has(code) ? bodyHtml(code) : ''}</div></details>`;
}

function paint(code) {
  document.querySelectorAll('[data-card]').forEach(card => {
    if (card.dataset.card === code) card.querySelector('.tc-body').innerHTML = bodyHtml(code);
  });
}

const auth = () => appState.mode === 'coach'
  ? { pin: appState.pin }
  : { sessionToken: appState.athleteAuth?.sessionToken || '' };

async function load(code) {
  if (cache.get(code) === 'loading') return;
  cache.set(code, 'loading');
  paint(code);
  try {
    cache.set(code, await postJson({ action: 'get_card', accessCode: code, ...auth() }, 30000));
  } catch (_) {
    cache.set(code, 'error');
  }
  paint(code);
}

async function send(code, payload) {
  busy.add(code);
  paint(code);
  try {
    const res = await postJson({ pin: appState.pin, accessCode: code, ...payload }, 30000);
    if (cache.has(code)) cache.set(code, res);
    document.dispatchEvent(new CustomEvent('yt:card', { detail: code })); // analizdeki yorum yeni puanlarla yazılır
    return true;
  } catch (err) {
    alert(`Kaydedilemedi: ${err.message || 'bağlantı hatası'}`);
    return false;
  } finally {
    busy.delete(code);
    paint(code);
  }
}

export function initTechCard(state) {
  appState = state;
  document.addEventListener('toggle', e => {
    const card = e.target;
    if (!card.matches?.('[data-card]')) return;
    const code = card.dataset.card;
    if (!card.open) { open.delete(code); return; }
    if (open.has(code)) { if (!cache.has(code)) load(code); return; }
    open.add(code);
    load(code);
  }, true);
  document.addEventListener('click', async e => {
    const card = e.target.closest('[data-card]');
    const button = e.target.closest('button');
    if (!card || !button) return;
    const code = card.dataset.card;
    const data = cache.get(code);
    if (!data || typeof data !== 'object') return;
    if (button.dataset.cardStroke) {
      picked.set(code, button.dataset.cardStroke);
      return paint(code);
    }
    const stroke = picked.get(code) || CARD_STROKES[0];
    const key = `${code}|${stroke}`;
    if (button.dataset.cardScore) {
      const [item, value] = button.dataset.cardScore.split(':');
      const scores = { ...(drafts.get(key) || savedScores(data, stroke)) };
      if (scores[item] === Number(value)) delete scores[item];
      else scores[item] = Number(value);
      drafts.set(key, scores);
      paint(code);
    } else if (button.hasAttribute('data-card-save')) {
      const scores = drafts.get(key);
      if (scores && await send(code, { action: 'save_card', stroke, scores, date: todayIso() })) {
        drafts.delete(key);
        paint(code);
      }
    } else if (button.hasAttribute('data-card-png')) {
      const a = athleteOf(code);
      if (a) downloadTechPng(a, stroke, data.cards[stroke]);
    }
  });
  document.addEventListener('change', e => {
    const input = e.target.closest('[data-card-show]');
    if (input) send(input.closest('[data-card]').dataset.card, { action: 'set_card_show', value: input.checked });
  });
}

// Yenilemede sunucudaki son hali alınır; çıkışta yazılmamış puanlar da silinir
export function resetTechCard(all = false) {
  cache.clear();
  if (all) { drafts.clear(); open.clear(); picked.clear(); }
}
