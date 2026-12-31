// Analiz kartı (yalnızca antrenör): sporcunun son ölçümleri, değişim ve takım tablosu
import { computeScienceMetrics } from './science.js';
import { escapeHtml, postJson } from './config.js';
import { analyse, comments, evaluation, peerMedians, peerRank, round } from './analysis-calc.js';
import { applyPick, pickOptionsHtml } from './groups.js';
import { shortDate } from './kick.js';

const view = { tab: 'one', code: '', stroke: '', pick: '' };
let data = null; // { history: { KOD: {...} } } | 'loading' | { error }
let loadId = 0;
let appState = null;
const $ = id => document.getElementById(id);
const codeOf = a => String(a.accessCode || '').trim().toUpperCase();
const scienceOf = a => computeScienceMetrics(a.science || a.science_json || {});
const active = () => (appState.athletes || []).filter(a => String(a.status || 'Aktif') !== 'Pasif' && codeOf(a));
const tr = (n, d) => (n === null || n === undefined ? '—' : (d === undefined ? String(n) : n.toFixed(d)).replace('.', ','));

// Değişim satırı; better: -1 küçülmesi iyi, 1 büyümesi iyi, 0 yorumsuz
function delta(cur, prev, better, d = 0, unit = '') {
  if (cur === null || prev === null || cur === undefined || prev === undefined) return ['', 'n'];
  const diff = round(cur - prev, d);
  if (!diff) return ['aynı', 'n'];
  return [`${diff > 0 ? '▲' : '▼'} ${tr(Math.abs(diff), d)}${unit}`, !better ? 'n' : (diff > 0 ? 1 : -1) === better ? 'g' : 'y'];
}
const box = (label, value, [note, cls] = ['', 'n']) =>
  `<div class="an-box"><small>${label}</small><b>${escapeHtml(value)}</b><i class="an-${cls}">${escapeHtml(note)}</i></div>`;
const withUnit = (text, unit) => (text === '—' ? text : text + unit);

function oneHtml() {
  const list = applyPick(active(), 'name');
  if (!list.length) return '<div class="hint">Sporcu yok.</div>';
  if (!list.some(a => codeOf(a) === view.code)) view.code = codeOf(list[0]);
  const a = list.find(x => codeOf(x) === view.code);
  const r = analyse(a, scienceOf(a), data.history[view.code], view.stroke);
  const c = r.cur || {}, p = r.prev || {};
  const v = (x, d) => (x ?? null) === null ? '—' : tr(x, d);
  const splitName = r.split?.event === '100sirt' ? ' (sırt)' : '';

  const boxes = [
    box('25 m süre', withUnit(v(c.time), ' sn'), delta(c.time, p.time, -1, 2, ' sn')),
    box('Kulaç', v(c.strokes), delta(c.strokes, p.strokes, 0)),
    box('Tempo', withUnit(v(c.tempo), ' /dk'), p.tempo ? [`önce ${p.tempo}`, 'n'] : ['', 'n']),
    box('Kulaç boyu', withUnit(v(c.dps, 2), ' m'), delta(c.dps, p.dps, 1, 2)),
    box('SWOLF', v(c.swolf), delta(c.swolf, p.swolf, -1, 1)),
    box('Hız', withUnit(v(c.speed, 2), ' m/sn'), delta(c.speed, p.speed, 1, 2)),
    box('Ayak oranı', r.ratio ? tr(r.ratio.ratio, 2) : '—', r.ratio ? [r.ratio.label, r.ratio.cls === 'ok' ? 'g' : 'y'] : ['', 'n']),
    box('Su altı', withUnit(v(r.underwater), ' m'), delta(r.underwater, r.underwaterPrev, 1, 1)),
    box('Boy', withUnit(v(r.height), ' cm'), delta(r.height, r.heightPrev, 0, 1)),
    box('Katılım (30 gün)', r.att ? `%${r.att.pct}` : '—', r.att ? [`${r.att.came} / ${r.att.total} ders`, 'n'] : ['', 'n']),
    box(`100 m dengesi${splitName}`, r.split ? `${r.split.diff >= 0 ? '+' : ''}${tr(r.split.diff, 2)} sn` : '—',
      delta(r.split?.diff, r.splitPrev?.diff, -1, 2, ' sn')),
    box('Nabız düşüşü (1 dk)', v(r.hr), delta(r.hr, r.hrPrev, 1))
  ].join('');

  const meta = c.date || c.time || c.strokes
    ? `${r.stroke} · son ölçüm ${c.date ? shortDate(c.date) : '—'}${p.date ? ` · önceki ${shortDate(p.date)}` : ''}`
    : 'Kulaç ölçümü henüz yok.';
  const results = active().map(x => ({ year: Number(x.birthYear), r: analyse(x, scienceOf(x), data.history[codeOf(x)], r.stroke) })).filter(x => x.r.stroke === r.stroke);
  const year = Number(a.birthYear), sci = scienceOf(a);
  const ev = evaluation(r, {
    peers: peerMedians(results, year), rank: peerRank(results, year, c.time), pbs: a.pbs || {},
    restHr: Number(sci.restHr) || null, maxHr: Number(sci.maxHr200) || null
  });
  // Değerlendirmede ayrıntısı olan kısa yorumlar tekrarlanmaz
  const notes = comments(r).filter(n => !n.startsWith('👉 Ayak vuruşu zayıf') && !n.startsWith('⚠️ Katılım düşük'));
  const li = list => `<ul>${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const part = (cls, title, html) => html ? `<div class="an-tip ${cls}"><b>${title}</b>${html}</div>` : '';
  const tipsHtml = `<h4 class="an-h">📝 Değerlendirme</h4><div class="an-sum">${escapeHtml(ev.summary)}</div>` +
    part('an-tip-care', '⚠️ Önce bunu kontrol edin', ev.care.length ? li(ev.care.map(escapeHtml)) : '') +
    part('an-tip-good', '💪 Güçlü yönleri', ev.strong.length ? li(ev.strong.map(escapeHtml)) : '') +
    part('', '🌱 Geliştirebileceği yönler', ev.improve.length ? li(ev.improve.map(x => `<strong>${escapeHtml(x.title)}</strong><br>${escapeHtml(x.why)}`)) : '') +
    part('an-tip-kick', '🎯 Ne çalışmalı?', ev.work.length ? li(ev.work.map(escapeHtml)) : '') +
    part('an-tip-info', 'ℹ️ Notlar', ev.info.length ? li(ev.info.map(escapeHtml)) : '') +
    (ev.enough ? '<div class="hint">Yorum, girilen ölçümlerden kendiliğinden yazılır. Genel bir yol göstericidir; son karar sizindir, sağlık değerlendirmesi değildir.</div>' : '');
  return `<select id="anAthlete" aria-label="Sporcu">${list.map(x => `<option value="${escapeHtml(codeOf(x))}" ${codeOf(x) === view.code ? 'selected' : ''}>${escapeHtml(x.name)}</option>`).join('')}</select>` +
    (r.strokes.length > 1 ? `<select id="anStroke" aria-label="Stil">${r.strokes.map(s => `<option ${s === r.stroke ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}</select>` : '') +
    `<div class="hint">${escapeHtml(meta)}</div><div class="an-grid">${boxes}</div>` +
    (notes.length ? `<div class="an-notes">${notes.map(n => `<div>${escapeHtml(n)}</div>`).join('')}</div>` : '') + tipsHtml;
}

function teamHtml() {
  const list = applyPick(active(), view.pick || 'name');
  const measured = list.map(a => ({ a, r: analyse(a, scienceOf(a), data.history[codeOf(a)], 'Serbest') }));
  const has = x => (x.r.stroke === 'Serbest' && x.r.cur) || x.r.ratio;
  // Ölçümü olanlar üstte
  const rows = [...measured.filter(has), ...measured.filter(x => !has(x))].map(({ a, r }) => {
    const c = r.stroke === 'Serbest' ? r.cur : null; // tabloda yalnızca serbest karşılaştırılır
    const warn = r.ratio && r.ratio.ratio > 1.6;
    return `<tr><td><button type="button" class="an-name" data-an-open="${escapeHtml(codeOf(a))}">${escapeHtml(a.name)}</button></td>` +
      `<td>${c?.time ? tr(c.time) : '—'}</td><td>${c?.tempo ?? '—'}</td><td>${c?.dps ? tr(c.dps, 2) : '—'}</td>` +
      `<td class="${warn ? 'an-y' : ''}">${r.ratio ? tr(r.ratio.ratio, 2) + (warn ? ' ⚠️' : '') : '—'}</td></tr>`;
  }).join('');
  return `<select id="anPick" aria-label="Grup">${pickOptionsHtml(active(), view.pick)}</select>` +
    `<div class="hint">Serbest stil, son ölçümler. Ada dokununca ayrıntısı açılır.</div>` +
    `<table class="an-table"><thead><tr><th>Sporcu</th><th>25 m</th><th>Tempo</th><th>Kulaç (m)</th><th>Ayak</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function draw() {
  const body = $('analysisBody');
  if (!body) return;
  document.querySelectorAll('[data-an-tab]').forEach(b => b.classList.toggle('active', b.dataset.anTab === view.tab));
  if (!data) body.innerHTML = '';
  else if (data === 'loading') body.innerHTML = '<div class="hint">Yükleniyor…</div>';
  else if (data.error) body.innerHTML = `<div class="hint">${escapeHtml(data.error)}</div>`;
  else body.innerHTML = view.tab === 'team' ? teamHtml() : oneHtml();
}

async function load() {
  const id = ++loadId;
  data = 'loading';
  draw();
  try {
    const res = await postJson({ action: 'get_analysis', pin: appState.pin }, 30000);
    if (id !== loadId) return;
    if (!res.ok || !res.history) throw new Error(res.error || 'Code.gs güncel değil');
    data = res;
  } catch (e) {
    if (id !== loadId) return;
    data = { error: 'Analiz alınamadı. Code.gs dağıtımını kontrol edip kartı kapatıp yeniden açın.' };
  }
  draw();
}

// Ölçüm kaydedilince, yenilemede ve çıkışta eski veri bırakılmaz
export function resetAnalysis(close = false) {
  loadId++;
  data = null;
  const card = $('analysisCard');
  if (close && card) card.open = false;
  draw();
}

export function renderAnalysis(state) {
  appState = state;
  if (!$('analysisCard')?.open) return;
  if (!data) load();
  else draw();
}

export function initAnalysis(state) {
  appState = state;
  const card = $('analysisCard');
  if (!card) return;
  // Her açılışta güncel veri alınır
  card.addEventListener('toggle', () => { if (!card.open) resetAnalysis(); else if (state.mode === 'coach') renderAnalysis(state); });
  // Ölçüm listesindeki "Analizi gör" doğrudan o sporcuyu açar
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-bulk-analyse]');
    if (!go) return;
    view.code = go.dataset.bulkAnalyse;
    view.stroke = '';
    view.tab = 'one';
    if (card.open) draw(); else card.open = true;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  card.addEventListener('click', e => {
    const tab = e.target.closest('[data-an-tab]');
    const name = e.target.closest('[data-an-open]');
    if (tab) view.tab = tab.dataset.anTab;
    if (name) { view.code = name.dataset.anOpen; view.stroke = 'Serbest'; view.tab = 'one'; }
    if (tab || name) draw();
  });
  card.addEventListener('change', e => {
    if (e.target.id === 'anAthlete') view.code = e.target.value;
    else if (e.target.id === 'anStroke') view.stroke = e.target.value;
    else if (e.target.id === 'anPick') view.pick = e.target.value;
    else return;
    draw();
  });
}
