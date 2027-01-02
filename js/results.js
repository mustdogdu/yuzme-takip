// Derece Geçmişi: sporcu kartının altında. Antrenör hepsini, veli yalnızca kendi çocuğununkini görür
import { EVENT_META, escapeHtml, handleSessionExpired, postJson } from './config.js';
import { isStarter, kickRatio } from './kick.js';

const dec = n => String(n).replace('.', ',');

const cache = new Map(); // kod -> { rows, kicks } | 'loading' | 'error'
const open = new Set();
let savedMark = ''; // son kaydedilen satır: kod|sıra
const picked = new Map(); // kod -> seçili branş
let appState = null;

const label = key => (EVENT_META.find(e => e[0] === key) || [key, key])[1];
const trDate = d => String(d).split('-').reverse().join('.');
const toSec = t => { const [m, s] = String(t).split(':'); return Number(m) * 60 + Number(s); };
const fmt = sec => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${(sec % 60).toFixed(2).padStart(5, '0')}`;

function bodyHtml(code) {
  const data = cache.get(code);
  if (!data || data === 'loading') return '<div class="hint">Yükleniyor…</div>';
  if (data === 'error') return '<div class="hint">Alınamadı. Kartı kapatıp yeniden açın.</div>';
  const coach = appState.mode === 'coach';
  const events = EVENT_META.map(e => e[0]).filter(key => data.rows.some(r => r.event === key));
  const event = events.includes(picked.get(code)) ? picked.get(code) : events[0];
  let html = '';
  if (event) {
    html += `<div class="res-events">${events.map(key => `<button type="button" class="mini${key === event ? ' primary' : ''}" data-res-event="${key}">${escapeHtml(label(key))}</button>`).join('')}</div>`;
    html += '<div class="res-list">' + data.rows.map((r, i) => {
      if (r.event !== event) return '';
      const split = r.split ? ` · ${r.split} + ${fmt(toSec(r.value) - toSec(r.split))}` : '';
      const select = (field, name, current, options) => `<select data-res-field="${field}" data-res-row="${i}" aria-label="${name}">` +
        options.map(([v, text]) => `<option value="${v}" ${String(v) === String(current) ? 'selected' : ''} ${v ? '' : 'disabled'}>${text}</option>`).join('') + '</select>';
      const type = coach
        ? `<div class="res-edit">${select('type', 'Derece türü', r.type, [['', 'Tür seçin'], ['Antrenman', 'Antrenman'], ['Yarış', 'Yarış']])}${select('pool', 'Havuz', r.pool, [['', 'Havuz seçin'], [25, '25 m havuz'], [50, '50 m havuz']])}</div>`
        : `<span class="pill">${escapeHtml(r.type || 'Belirtilmemiş')}</span>`;
      const where = r.pool ? `${r.pool} m havuz` : (coach ? '' : 'havuz belirtilmemiş');
      const small = [where, split.replace(/^ · /, '')].filter(Boolean).join(' · ');
      const mark = savedMark === `${code}|${i}` ? '<em class="res-saved" role="status">✓ Kaydedildi</em>' : '';
      return `<div class="res-row"><div><span>${trDate(r.date)}</span><small>${escapeHtml(small)}</small>${mark}</div><b>${escapeHtml(r.value)}</b>${type}</div>`;
    }).join('') + '</div>';
  } else {
    html += '<div class="hint">Henüz kayıtlı derece yok.</div>';
  }
  if (data.kicks?.length) { // veliye yalnızca antrenör açtıysa gelir
    const athlete = (appState.athletes || []).find(a => String(a.accessCode || '').trim().toUpperCase() === code);
    const latest = data.kicks.find(k => k.kickSec);
    const r = coach && latest && kickRatio(latest.kickSec, athlete?.science);
    html += '<strong class="res-title">Ayak vuruşu ve su altı</strong>' +
      (r ? `<div class="hint">${escapeHtml(r.text)} (25 m serbest ${dec(r.free)} sn ile)</div>`
        : coach && latest && !isStarter(athlete, athlete?.science) ? '<div class="hint">⚠️ Ayak oranı için Kulaç &amp; Nabız’a serbest stil 25 m süresi girin.</div>' : '') + data.kicks.map(k =>
      `<div class="feel-line"><span>${trDate(k.date)}</span><span>${k.kickSec ? `25 m ayak ${dec(k.kickSec)} sn` : ''}${k.kickSec && k.underwaterM ? ' · ' : ''}${k.underwaterM ? `su altı ${dec(k.underwaterM)} m` : ''}</span></div>`).join('');
  }
  return html;
}

export function resultsCardHtml(state, athlete) {
  appState = state;
  const code = String(athlete.accessCode || '').trim().toUpperCase();
  if (!code) return '';
  return `<details class="summary-box results-card" data-results="${escapeHtml(code)}" ${open.has(code) ? 'open' : ''}><summary>⏱️ Derece Geçmişi</summary><div class="res-body">${open.has(code) ? bodyHtml(code) : ''}</div></details>`;
}

function paint(code) {
  document.querySelectorAll('[data-results]').forEach(card => {
    if (card.dataset.results === code) card.querySelector('.res-body').innerHTML = bodyHtml(code);
  });
}

const auth = code => appState.mode === 'coach'
  ? { pin: appState.pin }
  : { sessionToken: appState.athleteAuth?.sessionToken || '' };

async function load(code) {
  if (cache.get(code) === 'loading') return;
  if (!cache.has(code) || cache.get(code) === 'error') cache.set(code, 'loading');
  paint(code);
  try {
    const res = await postJson({ action: 'get_results', accessCode: code, ...auth(code) }, 30000);
    if (handleSessionExpired(res)) return;
    if (!res.ok) throw new Error(res.error);
    cache.set(code, res);
  } catch (_) {
    cache.set(code, 'error');
  }
  paint(code);
}

export function initResults(state) {
  appState = state;
  // "toggle" olayı yukarı taşınmadığı için yakalama aşamasında dinlenir
  document.addEventListener('toggle', e => {
    const card = e.target;
    if (!card.matches?.('[data-results]')) return;
    const code = card.dataset.results;
    if (!card.open) { open.delete(code); return; }
    if (open.has(code)) return; // yeniden çizimde açık gelen kart
    open.add(code);
    load(code);
  }, true);
  document.addEventListener('click', e => {
    const button = e.target.closest('[data-res-event]');
    if (!button) return;
    const code = button.closest('[data-results]').dataset.results;
    picked.set(code, button.dataset.resEvent);
    paint(code);
  });
  document.addEventListener('change', async e => {
    const select = e.target.closest('[data-res-field]');
    if (!select) return;
    const code = select.closest('[data-results]').dataset.results;
    const index = Number(select.dataset.resRow);
    const row = cache.get(code)?.rows?.[index];
    if (!row) return;
    const field = select.dataset.resField;
    const value = field === 'pool' ? Number(select.value) : select.value;
    select.disabled = true;
    try {
      const res = await postJson({ action: 'set_result_type', pin: appState.pin, accessCode: code, date: row.date, event: row.event, value: row.value, [field]: value }, 30000);
      if (!res.ok) throw new Error(res.error);
      row[field] = value;
      savedMark = `${code}|${index}`;
      const mine = savedMark;
      setTimeout(() => { if (savedMark === mine) { savedMark = ''; paint(code); } }, 3000);
    } catch (err) {
      alert(`Kaydedilemedi: ${err.message || 'bağlantı hatası'}`);
    }
    paint(code);
  });
}

// Ölçüm kaydından sonra, çıkışta ve oturum değişince eski liste kalmasın
export function resetResults() {
  cache.clear();
  open.clear();
  picked.clear();
  savedMark = '';
}
