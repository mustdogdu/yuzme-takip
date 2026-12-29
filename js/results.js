// Derece Geçmişi: sporcu kartının altında. Antrenör hepsini, veli yalnızca kendi çocuğununkini görür
import { EVENT_META, escapeHtml, handleSessionExpired, postJson } from './config.js';

const cache = new Map(); // kod -> { rows, kicks } | 'loading' | 'error'
const open = new Set();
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
      const type = coach
        ? `<select data-res-type="${i}" aria-label="Derece türü">${['', 'Antrenman', 'Yarış'].map(t => `<option value="${t}" ${t === r.type ? 'selected' : ''} ${t ? '' : 'disabled'}>${t || 'Belirtilmemiş'}</option>`).join('')}</select>`
        : `<span class="pill">${escapeHtml(r.type || 'Belirtilmemiş')}</span>`;
      return `<div class="res-row"><div><span>${trDate(r.date)}</span><small>${r.pool ? r.pool + ' m havuz' : 'havuz belirtilmemiş'}${escapeHtml(split)}</small></div><b>${escapeHtml(r.value)}</b>${type}</div>`;
    }).join('') + '</div>';
  } else {
    html += '<div class="hint">Henüz kayıtlı derece yok.</div>';
  }
  if (coach && data.kicks?.length) {
    html += '<strong class="res-title">Ayak vuruşu ve su altı</strong>' + data.kicks.map(k =>
      `<div class="feel-line"><span>${trDate(k.date)}</span><span>${k.kickSec ? `25 m ayak ${k.kickSec} sn` : ''}${k.kickSec && k.underwaterM ? ' · ' : ''}${k.underwaterM ? `su altı ${k.underwaterM} m` : ''}</span></div>`).join('');
  }
  return html;
}

export function resultsCardHtml(state, athlete) {
  appState = state;
  const code = String(athlete.accessCode || '').trim().toUpperCase();
  if (!code) return '';
  return `<details class="card results-card" data-results="${escapeHtml(code)}" ${open.has(code) ? 'open' : ''}><summary>⏱️ Derece Geçmişi</summary><div class="res-body">${open.has(code) ? bodyHtml(code) : ''}</div></details>`;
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
    const select = e.target.closest('[data-res-type]');
    if (!select) return;
    const code = select.closest('[data-results]').dataset.results;
    const row = cache.get(code)?.rows?.[Number(select.dataset.resType)];
    if (!row) return;
    select.disabled = true;
    try {
      const res = await postJson({ action: 'set_result_type', pin: appState.pin, accessCode: code, date: row.date, event: row.event, value: row.value, type: select.value }, 30000);
      if (!res.ok) throw new Error(res.error);
      row.type = select.value;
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
}
