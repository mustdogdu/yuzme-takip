// Analiz kartı (yalnızca antrenör): sporcuya özel değerlendirme, son ölçümler, değişim ve takım tablosu
import { computeScienceMetrics } from './science.js';
import { EVENT_META, escapeHtml, postJson, todayIso } from './config.js';
import { analyse, comments, evaluation, GOAL_NAMES, peerMedians, peerRank, round, SOURCES } from './analysis-calc.js';
import { getFocusNote, getNextBaraj, parseSec } from './cards.js';
import { focusState } from './focus.js';
import { applyPick, pickOptionsHtml } from './groups.js';
import { shortDate } from './kick.js';

const view = { tab: 'one', code: '', stroke: '', pick: '', sources: false, review: false };
const cards = new Map(); // kod -> teknik karne { stil: { scores } } | 'loading' | 'error'
const CARD_STROKE = { Serbest: 'Serbest', 'Sırtüstü': 'Sırt', 'Kurbağalama': 'Kurbağa' };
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
const nameParts = a => String(a.name || '').trim().toLocaleLowerCase('tr-TR').split(/\s+/).map(w => w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1));
const shortName = a => {
  const parts = nameParts(a);
  return parts.length > 1 ? `${parts.slice(0, -1).join(' ')} ${parts.at(-1).charAt(0)}.` : parts[0] || '';
};

const resultsOf = stroke => active().map(x => ({ a: x, year: Number(x.birthYear), r: analyse(x, scienceOf(x), data.history[codeOf(x)], stroke) }))
  .filter(x => x.r.stroke === stroke);

// Karne puanları: henüz gelmediyse undefined, hiç girilmemişse null
function marksOf(code, stroke) {
  const card = cards.get(code);
  if (!card || typeof card === 'string') return undefined;
  const scores = card[CARD_STROKE[stroke]]?.scores || {};
  return Object.keys(scores).length ? scores : null;
}

function evaluate(a, r, results) {
  const year = Number(a.birthYear), sci = scienceOf(a);
  const own = (appState.benchmarks || []).find(b => Number(b.year) === year);
  return evaluation(r, {
    age: year ? Number(todayIso().slice(0, 4)) - year : null,
    peers: peerMedians(results, year), rank: peerRank(results, year, r.cur?.time), pbs: a.pbs || {},
    greens: Object.fromEntries(EVENT_META.map(([key, , green]) => [key, own?.values ? parseSec(own.values[green]) : null])),
    next: EVENT_META.map(([key]) => getNextBaraj(appState, a, key)).filter(x => x && !x.done),
    restHr: Number(sci.restHr) || null, hrContext: sci.hrContext, card: marksOf(codeOf(a), r.stroke)
  });
}

const li = list => `<ul>${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
const part = (cls, title, html) => html ? `<div class="an-tip ${cls}"><b>${title}</b>${html}</div>` : '';
const rowsHtml = list => list.length ? li(list.map(x => `<strong>${escapeHtml(x.label)}:</strong> ${escapeHtml(x.text)}${x.brief ? ` <em>Yapılacak: ${escapeHtml(x.brief)}</em>` : ''}`)) : '';

// Analiz ile odak aynı şeyi söylesin: durumunu yazar, önerir; değiştiren yalnızca antrenördür
const focusBtn = (a, g) => `<button type="button" class="an-focus-btn" data-an-focus="${escapeHtml(g.focus)}" data-an-focus-code="${escapeHtml(codeOf(a))}">🎯 Odak yap: “${escapeHtml(g.focus)}”</button>`;
function focusHtml(a, g) {
  const now = getFocusNote(appState, a), quote = `“${escapeHtml(now)}”`;
  switch (focusState(g, now)) {
    case 'same': return '<div class="an-focus is-ok">✓ Odak notu bu hedefle aynı</div>';
    case 'fit': return `<div class="an-focus is-ok">✓ Odak bu hedefe uyuyor: ${quote}</div>${focusBtn(a, g)}`;
    case 'own': return `<div class="an-focus">👁 Şimdiki odak sizin gözleminiz: ${quote}. Ölçümler bunu göstermez, kalabilir. Analizin önerisi:</div>${focusBtn(a, g)}`;
    case 'diff': return `<div class="an-focus is-diff">↔ Şimdiki odak başka bir konu: ${quote}</div>${focusBtn(a, g)}`;
    case 'none': return `<div class="an-focus">Odak notu yok. Analizin önerisi:</div>${focusBtn(a, g)}`;
    default: return '';
  }
}

function goalHtml(g, mates, focus) {
  const h = (title, html) => html ? `<h5>${title}</h5>${html}` : '';
  const p = text => `<p>${escapeHtml(text)}</p>`;
  return '<div class="an-goal"><small>🎯 Nokta atışı</small>' +
    `<b>${escapeHtml(g.title)}</b>${p(g.proof)}<p class="an-why">${escapeHtml(g.why)}</p>` +
    h('🔎 Önce 5 dakikalık test', g.test ? p(g.test) : '') +
    h(g.test ? '👉 Sonuca göre' : '👀 Suda bakın', g.look.length ? `<ul class="an-look">${g.look.map(x => `<li>${escapeHtml(x.see)}<em>${escapeHtml(x.fix)}</em></li>`).join('')}</ul>` : '') +
    h(g.light ? '🏊 Şimdilik' : '🏊 Haftada 2 ders, 4 hafta', li(g.work.map(escapeHtml))) +
    h('🗣️ Çocuğa böyle söyleyin', `<p class="an-cue">“${escapeHtml(g.cue)}”</p>`) +
    h(g.light ? '📏 Sonra' : '📏 4 hafta sonra hedef', p(g.retest)) +
    (g.light ? '' : `<small>Güven: <strong>${escapeHtml(g.sure[0])}</strong> · ${escapeHtml(g.sure[1])}</small>`) +
    (mates ? `<small>Aynı hedefteki arkadaşları: ${escapeHtml(mates)}</small>` : '') + focus + '</div>';
}

function evalHtml(a, r, results) {
  const ev = evaluate(a, r, results);
  const mates = ev.goal && ev.goal.key !== 'baraj' && ev.goal.key !== 'nabiz'
    ? results.filter(x => x.a !== a && evaluate(x.a, x.r, results).goal?.key === ev.goal.key).map(x => shortName(x.a)).slice(0, 5).join(', ') : '';
  return `<div class="an-sum">${escapeHtml(ev.summary)}</div>` +
    part('an-tip-care', '⚠️ Önce bunu kontrol edin', ev.care.length ? li(ev.care.map(escapeHtml)) : '') +
    (ev.goal ? goalHtml(ev.goal, mates, focusHtml(a, ev.goal)) : '') +
    part('an-tip-good', '💪 Güçlü yönleri', rowsHtml(ev.strong)) +
    part('an-tip-grow', '🌱 Geliştireceği yönler', rowsHtml(ev.improve)) +
    part('', '⚖️ Diğer ölçümleri', rowsHtml(ev.normal)) +
    part('an-tip-kick', '🏁 Branşlar ve baraj', ev.events.length ? li(ev.events.map(escapeHtml)) : '') +
    part('an-tip-info', '🔍 Yorumu netleştirecek ölçümler', ev.clarify.length ? li(ev.clarify.map(escapeHtml)) : '') +
    part('an-tip-info', 'ℹ️ Not', ev.info.length ? li(ev.info.map(escapeHtml)) : '') +
    (ev.enough ? `<details class="an-src" ${view.sources ? 'open' : ''}><summary>📚 Bu yorum neye dayanıyor?</summary>` +
      '<p><strong>Araştırmalar.</strong> Kol boyuna göre kulaç, tempo aralığı, 11–12 yaş süreleri ve nabız sınırları bu yayınlardan alınır:</p>' +
      li(SOURCES.map(([name, url]) => url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(name)}</a>` : escapeHtml(name))) +
      '<p><strong>Sizin verileriniz.</strong> Takım sırası ve yaş grubu kıyası ölçülen sporcularınıza, 50’den 100 m’ye beklenen süre baraj tablonuza göre hesaplanır.</p>' +
      '<p><strong>Antrenörlük hesabı.</strong> 25 m’den 50 m’ye beklenen süre, set ve alıştırma seçimi, çocuğa söylenecek cümle yayımlanmış bir ölçüt değildir. Beklenen kulaç, 4–5 m’de su üstüne çıkıldığı varsayılarak bulunur.</p>' +
      '<p><strong>Hedef nasıl seçilir?</strong> Kapanırsa en çok süre kazandıracak fark öne alınır; ölçüm hatası ya da eski derece olasılığı puanı düşürür.</p>' +
      '<p>11–12 yaş süreleri haftada 4–6 gün çalışan yarışmacılardan alınmıştır; kız ve erkek ayrılmadı. Son karar sizindir, sağlık değerlendirmesi değildir.</p></details>' : '');
}

// Bir sporcunun bütün analizi: hem Analiz sekmesinde hem sporcu kartında kullanılır
function athleteHtml(a, stroke) {
  const code = codeOf(a);
  loadCard(code);
  const r = analyse(a, scienceOf(a), data.history[code], stroke);
  const c = r.cur || {}, p = r.prev || {};
  const v = (x, d) => (x ?? null) === null ? '—' : tr(x, d);
  const splitName = r.split?.event === '100sirt' ? ' (sırt)' : '';

  const boxes = [
    box('25 m süre', withUnit(v(c.time), ' sn'), delta(c.time, p.time, -1, 2, ' sn')),
    box('Kulaç', v(c.strokes), delta(c.strokes, p.strokes, 0)),
    box('Tempo', withUnit(v(c.tempo), ' /dk'), p.tempo ? [`önce ${p.tempo}`, 'n'] : ['', 'n']),
    box('Kulaç boyu', withUnit(v(c.dps, 2), ' m'), delta(c.dps, p.dps, 1, 2)),
    box('SWOLF', v(c.swolf), delta(c.swolf, p.swolf, -1, 1)),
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
  const notes = comments(r);
  return (r.strokes.length > 1 ? `<select data-an-stroke aria-label="Stil">${r.strokes.map(s => `<option ${s === r.stroke ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}</select>` : '') +
    `<h4 class="an-h">📝 Değerlendirme</h4><div data-an-eval="${escapeHtml(code)}">${evalHtml(a, r, resultsOf(r.stroke))}</div>` +
    `<h4 class="an-h">📊 Ölçümler</h4><div class="hint">${escapeHtml(meta)}</div><div class="an-grid">${boxes}</div>` +
    (notes.length ? `<div class="an-notes">${notes.map(n => `<div>${escapeHtml(n)}</div>`).join('')}</div>` : '');
}

function oneHtml() {
  const list = applyPick(active(), 'name');
  if (!list.length) return '<div class="hint">Sporcu yok.</div>';
  if (!list.some(a => codeOf(a) === view.code)) view.code = codeOf(list[0]);
  const a = list.find(x => codeOf(x) === view.code);
  return `<select id="anAthlete" aria-label="Sporcu">${list.map(x => `<option value="${escapeHtml(codeOf(x))}" ${codeOf(x) === view.code ? 'selected' : ''}>${escapeHtml(x.name)}</option>`).join('')}</select>` + athleteHtml(a, view.stroke);
}

// --- Sporcu kartındaki açılır analiz ---
const inCard = { open: new Set(), stroke: new Map() };
const athleteOf = code => (appState.athletes || []).find(a => codeOf(a) === code);

function cardBodyHtml(code) {
  if (!data || data === 'loading') return '<div class="hint">Yükleniyor…</div>';
  if (data.error) return '<div class="hint">Analiz alınamadı. Kapatıp yeniden açın.</div>';
  const a = athleteOf(code);
  return a ? athleteHtml(a, inCard.stroke.get(code) || '') : '';
}

export function analysisCardHtml(state, athlete) {
  appState = state;
  const code = codeOf(athlete);
  if (state.mode !== 'coach' || !code) return '';
  const isOpen = inCard.open.has(code);
  if (isOpen && !data) queueMicrotask(() => { if (!data && appState.mode === 'coach') load(); });
  return `<details class="summary-box tech-card an-card" data-an-card="${escapeHtml(code)}" ${isOpen ? 'open' : ''}><summary>📊 Analiz</summary><div class="an-card-body">${isOpen ? cardBodyHtml(code) : ''}</div></details>`;
}

function paintCards() {
  document.querySelectorAll('[data-an-card]').forEach(el => {
    if (el.open) el.querySelector('.an-card-body').innerHTML = cardBodyHtml(el.dataset.anCard);
  });
}

// Seçilen sporcunun teknik karnesi sonradan gelir; yalnızca değerlendirme bölümü yenilenir
async function loadCard(code) {
  if (cards.has(code) && cards.get(code) !== 'error') return;
  const id = loadId;
  cards.set(code, 'loading');
  try {
    const res = await postJson({ action: 'get_card', pin: appState.pin, accessCode: code }, 30000);
    if (id !== loadId) return;
    cards.set(code, res.ok ? res.cards || {} : 'error');
  } catch (_) {
    if (id === loadId) cards.set(code, 'error');
    return;
  }
  paintEval(code);
}

function paintEval(code) {
  const a = athleteOf(code);
  if (!a || !data?.history) return;
  document.querySelectorAll('[data-an-eval]').forEach(mount => {
    if (mount.dataset.anEval !== code) return;
    const stroke = mount.closest('[data-an-card]') ? inCard.stroke.get(code) || '' : view.stroke;
    const r = analyse(a, scienceOf(a), data.history[code], stroke);
    mount.innerHTML = evalHtml(a, r, resultsOf(r.stroke));
  });
}

// Aynı hedefteki sporcular bir arada: aynı kulvara alınabilir
// Odağı analizden ayrı düşen sporcular tek listede; karne puanı burada bilinmediği için genel cümle önerilir
function focusReviewHtml(list) {
  const rows = resultsOf('Serbest').filter(x => list.includes(x.a)).map((x, _, all) => {
    const goal = evaluate(x.a, x.r, all).goal, now = getFocusNote(appState, x.a);
    return { a: x.a, goal, now, state: focusState(goal, now) };
  }).filter(x => x.state);
  if (!rows.length) return '';
  const ok = rows.filter(x => x.state === 'same' || x.state === 'fit').length;
  const part = (title, states) => {
    const some = rows.filter(x => states.includes(x.state));
    return some.length ? `<strong>${title} (${some.length})</strong>${some.map(x => `<div class="fr-row"><button type="button" class="an-chip" data-an-open="${escapeHtml(codeOf(x.a))}">${escapeHtml(shortName(x.a))}</button><span>${x.now ? escapeHtml(x.now) : 'Odak yok'}</span>${focusBtn(x.a, x.goal)}</div>`).join('')}` : '';
  };
  return `<details class="an-tip an-review" ${view.review ? 'open' : ''}><summary>🎯 Odak ile Analiz uyumu: ${ok} / ${rows.length}</summary>` +
    part('Başka konuda ya da boş', ['diff', 'none']) + part('Sizin gözleminiz, kalabilir', ['own']) + '</details>';
}

function groupsHtml(list) {
  const results = resultsOf('Serbest');
  const groups = {};
  results.filter(x => list.includes(x.a)).forEach(x => {
    const key = evaluate(x.a, x.r, results).goal?.key;
    if (key) (groups[key] = groups[key] || []).push(x.a);
  });
  const keys = Object.keys(GOAL_NAMES).filter(k => groups[k]);
  if (!keys.length) return '';
  return '<div class="an-tip an-groups"><b>🎯 Çalışma grupları</b><span>Aynı hedefteki sporcuları aynı kulvara alabilirsiniz. Ada dokununca ayrıntısı açılır.</span>' +
    keys.map(k => `<div><strong>${escapeHtml(GOAL_NAMES[k])} (${groups[k].length})</strong>${groups[k].map(a => `<button type="button" class="an-chip" data-an-open="${escapeHtml(codeOf(a))}">${escapeHtml(shortName(a))}</button>`).join('')}</div>`).join('') + '</div>';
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
  return `<select id="anPick" aria-label="Grup">${pickOptionsHtml(active(), view.pick)}</select>` + groupsHtml(list) + focusReviewHtml(list) +
    `<div class="hint">Serbest stil, son ölçümler. Ada dokununca ayrıntısı açılır.</div>` +
    `<table class="an-table"><thead><tr><th>Sporcu</th><th>25 m</th><th>Tempo</th><th>Kulaç m</th><th>Ayak</th></tr></thead><tbody>${rows}</tbody></table>`;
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
// Kapalı Analiz sekmesi boşuna çizilmez
function drawAll() {
  if ($('analysisCard')?.open) draw();
  paintCards();
}

async function load() {
  const id = ++loadId;
  data = 'loading';
  drawAll();
  try {
    const res = await postJson({ action: 'get_analysis', pin: appState.pin }, 30000);
    if (id !== loadId) return;
    if (!res.ok || !res.history) throw new Error(res.error || 'Code.gs güncel değil');
    data = res;
  } catch (e) {
    if (id !== loadId) return;
    data = { error: 'Analiz alınamadı. Code.gs dağıtımını kontrol edip kartı kapatıp yeniden açın.' };
  }
  drawAll();
}

// Ölçüm kaydedilince, yenilemede ve çıkışta eski veri bırakılmaz
export function resetAnalysis(close = false) {
  loadId++;
  data = null;
  cards.clear();
  const card = $('analysisCard');
  if (close) { inCard.open.clear(); inCard.stroke.clear(); if (card) card.open = false; }
  draw();
}

export function renderAnalysis(state) {
  appState = state;
  if (!$('analysisCard')?.open) return;
  if (!data) load();
  else draw();
}

async function saveFocus(btn) {
  const a = athleteOf(btn.dataset.anFocusCode);
  if (!a) return;
  const text = btn.dataset.anFocus, old = getFocusNote(appState, a);
  if (!confirm(`${a.name}\n\nYeni odak: ${text}\n${old ? `Şimdiki odak: ${old}\n` : ''}\nOdağı çocuğun velisi de görür. Değiştirilsin mi?`)) return;
  const session = appState.coachSession || 0;
  btn.disabled = true;
  btn.textContent = 'Kaydediliyor…';
  try {
    await postJson({ action: 'upsert_athlete', pin: appState.pin, name: a.name, birthYear: Number(a.birthYear), status: a.status, focusNote: text, pbs: {} }, 30000);
    if (session !== (appState.coachSession || 0)) return;
    a.focusNote = text;
    onChanged();
  } catch (err) {
    alert(`Odak kaydedilemedi: ${err.message}`);
    btn.disabled = false;
    btn.textContent = `🎯 Odak yap: “${text}”`;
  }
}
let onChanged = () => {};

export function initAnalysis(state, options = {}) {
  appState = state;
  if (options.onChanged) onChanged = options.onChanged;
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-an-focus]');
    if (btn && !btn.disabled) saveFocus(btn);
  });
  const card = $('analysisCard');
  if (!card) return;
  // Her açılışta güncel veri alınır
  document.addEventListener('toggle', e => {
    const el = e.target;
    if (el.matches?.('.an-src')) view.sources = el.open;
    if (el.matches?.('.an-review')) view.review = el.open;
    if (!el.matches?.('[data-an-card]')) return;
    const code = el.dataset.anCard;
    if (!el.open) { inCard.open.delete(code); return; }
    if (inCard.open.has(code)) return; // yeniden çizimde açık gelen kart
    inCard.open.add(code);
    if (!data || data.error) load(); else paintCards();
  }, true);
  document.addEventListener('change', e => {
    const el = e.target.matches?.('[data-an-stroke]') && e.target.closest('[data-an-card]');
    if (!el) return;
    inCard.stroke.set(el.dataset.anCard, e.target.value);
    paintCards();
  });
  // Teknik karne kaydedilince yorum yeni puanlarla yazılır
  document.addEventListener('yt:card', e => {
    cards.delete(e.detail);
    if ([...document.querySelectorAll('[data-an-eval]')].some(x => x.dataset.anEval === e.detail)) loadCard(e.detail);
  });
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
    if (name) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  card.addEventListener('change', e => {
    if (e.target.id === 'anAthlete') view.code = e.target.value;
    else if (e.target.matches('[data-an-stroke]')) view.stroke = e.target.value;
    else if (e.target.id === 'anPick') view.pick = e.target.value;
    else return;
    draw();
  });
}
