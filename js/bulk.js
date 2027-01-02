// Toplu Ölçüm: süre (PB), boy/kilo/kulaç açıklığı ve kulaç/nabız ölçümlerini tek listeden girer
import { EVENT_META, escapeHtml, normalizeEventLabel, postJson, todayIso } from './config.js';
import { cleanTime, getGapEntries, parseSec } from './cards.js';
import { computeScienceMetrics, mergeAnthroWithHistory } from './science.js';
import { fetchAttendanceForDate } from './attendance.js';
import { applyPick, pickOptionsHtml } from './groups.js';
import { isStarter, kickRatio, lockedUntil, shortDate } from './kick.js';

const DRAFT_KEY = 'yt_bulk_draft_v1';
const STROKE_NOTE = `Kulaç: her el girişi 1 sayılır (sağ + sol = 2). Kurbağalamada bir çekiş + bir ayak = 1.
Duvardan itişle tam hız 25 m: ayaklar duvardan ayrılınca süreyi başlatın, el duvara değince durdurun. Süre ve kulaç aynı yüzüşten alınır.`;
const dec = n => String(n).replace('.', ',');
const ANTHRO_FIELDS = [
  ['heightCm', 'Boy (cm)', 80, 220],
  ['weightKg', 'Kilo (kg)', 15, 150],
  ['wingspanCm', 'Kulaç (cm)', 80, 230]
];
// Her test iki deneme: ayakta en kısa süre, su altında en uzun mesafe kaydedilir
const KICK_TESTS = [
  { key: 'kickSec', date: 'kickDate', name: 'Ayak', label: 'Ayak (sn)', unit: 'sn', min: 10, max: 120, best: Math.min, fields: ['kick1', 'kick2'] },
  { key: 'underwaterM', date: 'underwaterDate', name: 'Su altı', label: 'Su altı (m)', unit: 'm', min: 1, max: 25, best: Math.max, fields: ['uw1', 'uw2'] }
];
const lastKick = (a, t) => {
  const old = appState.kickByCode?.[codeOf(a)] || {};
  return { value: old[t.key] ?? null, date: old[t.key] ? (old[t.date] || old.date || '') : '' };
};
const is100 = () => view.event.startsWith('100');
const TECH_FIELDS = [['pool25TimeSec', '25m süre (sn)', 8, 120], ['strokes25', '25m kulaç', 5, 80]];
const HR_NOTE = `Nabız testi: önce dinlenik nabız. Sonra 100 m en hızlı yüzüş; biter bitmez nabız (100m Max), tam 1 dakika sonra tekrar (1. dk).
Toparlanma (1dk ↓) = 100m Max − 1. dk. Uygulama kendisi hesaplar. Yorumu Analiz’dedir: dinlenik nabız da girilmeli ve 100m Max 180 civarı ya da üstü olmalı.`;
const HR_FIELDS = [['restHr', 'Dinlenik', 30, 150], ['maxHr200', '100m Max', 80, 240], ['recHr1m', '1. dk', 50, 240]];

const view = { kind: 'pb', event: '50ser', type: 'Antrenman', pool: '25', pick: '', onlyPresent: false, present: null, saving: false };
let values = loadDraft_();
let appState = null;

function loadDraft_() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (_) { return {}; }
}
function saveDraft_() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(values)); } catch (_) {}
}
const $ = id => document.getElementById(id);
const codeOf = a => String(a.accessCode || '').trim().toUpperCase();
// Her sekmenin (ve her stilin) yazılanları ayrı tutulur
const bucket = () => (view.kind === 'pb' ? `pb:${view.event}` : view.kind);
const getVal = (code, field) => values[bucket()]?.[code]?.[field] || '';
const scienceOf = a => computeScienceMetrics(a.science || a.science_json || {});

function setVal(code, field, value) {
  const b = bucket();
  values[b] = values[b] || {};
  values[b][code] = values[b][code] || {};
  if (value) values[b][code][field] = value;
  else delete values[b][code][field];
  if (!Object.keys(values[b][code]).length) delete values[b][code];
  saveDraft_();
}

// "4315" → 43.15 sn, "13500" → 1:35.00; "43,15" ve "1:35.00" de kabul edilir
export function parseTimeInput(raw) {
  const s = String(raw || '').trim().replace(/,/g, '.');
  if (!s) return null;
  let min = 0;
  let sec = NaN;
  let m;
  if (/^\d{4,6}$/.test(s)) {
    min = Number(s.slice(0, -4) || 0);
    sec = Number(`${s.slice(-4, -2)}.${s.slice(-2)}`);
  } else if ((m = s.match(/^(\d{1,2}):(\d{1,2}(\.\d{1,2})?)$/)) || (m = s.match(/^(\d{1,2})\.(\d{2}\.\d{1,2})$/))) {
    min = Number(m[1]);
    sec = Number(m[2]);
  } else if (/^\d{2,3}(\.\d{1,2})?$/.test(s) && s.includes('.')) {
    sec = Number(s);
    min = Math.floor(sec / 60);
    sec -= min * 60;
  }
  if (!Number.isFinite(sec) || sec >= 60) return null;
  const total = Math.round((min * 60 + sec) * 100) / 100;
  if (total < 10 || total > 900) return null;
  const mm = Math.floor(total / 60);
  return { sec: total, text: `${String(mm).padStart(2, '0')}:${(total - mm * 60).toFixed(2).padStart(5, '0')}` };
}

function parseNum(raw, min, max) {
  const n = Number(String(raw || '').trim().replace(',', '.'));
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
}

const measureDate = () => $('bulkDate')?.value || todayIso();

const bulkContext = a => ({
  kind: view.kind, date: measureDate(), get: field => getVal(codeOf(a), field),
  stroke: $('bulkStroke').value, pushType: $('bulkPush').value, hrContext: $('bulkHrContext').value
});

// Bir sporcunun yazılanlarını değerlendirir: { entry, note, cls, error, warn }
function evaluate(a, ctx = bulkContext(a)) {
  const code = codeOf(a);
  const date = ctx.date;
  if (ctx.kind === 'pb') {
    const raw = ctx.get('t');
    const rawSplit = is100() ? ctx.get('s') : '';
    if (!raw) return rawSplit ? { error: true, note: 'Toplam 100 m süresini de yazın', cls: 'miss' } : null;
    const t = parseTimeInput(raw);
    if (!t) return { error: true, note: 'Süre anlaşılamadı (ör. 4315 ya da 1:35.00)', cls: 'miss' };
    const oldSec = parseSec((a.pbs || {})[view.event]);
    const gap = getGapEntries(appState, { ...a, gaps: [], zones: {}, pbs: { [view.event]: t.text } })
      .find(g => g.lbl === eventLabel(view.event));
    const gapText = gap?.cls === 'ok' ? `Hedefte 🎯${gap.text === 'Hedef' ? '' : ` · ${gap.text}`}` : (/yavaş/.test(gap?.text || '') ? `Hedefe ${gap.text.replace('+', '').replace('s yavaş', ' sn')}` : '');
    const out = { entry: { accessCode: code, value: t.text }, note: `${t.text} · İlk ölçüm`, cls: 'ok', isPb: true };
    if (oldSec !== null) {
      const diff = t.sec - oldSec;
      if (diff < 0) {
        out.note = `${t.text} · 🎉 Yeni PB · ${(-diff).toFixed(2)} sn daha hızlı`;
        if (-diff / oldSec > 0.15) {
          out.warn = `${a.name}: ${cleanTime((a.pbs || {})[view.event])} → ${t.text}`;
          out.note += ' · ⚠️ Fark çok büyük, kontrol edin';
          out.cls = 'warn';
        }
      } else {
        out.isPb = false;
        out.cls = 'warn';
        out.note = `${t.text} · PB değişmez (${diff.toFixed(2)} sn yavaş) · geçmişe kaydedilir`;
      }
    }
    if (gapText && out.isPb) out.note += ` · ${gapText}`;
    if (rawSplit) {
      const half = parseTimeInput(rawSplit);
      if (!half || half.sec >= t.sec) return { error: true, note: 'İlk 50 m toplamdan küçük olmalı (ör. 4910)', cls: 'miss' };
      const second = t.sec - half.sec;
      out.entry.split = half.text;
      out.note += ` · ikinci 50: ${second.toFixed(2)} sn (${signed2(second - half.sec)})`;
    }
    return out;
  }

  if (ctx.kind === 'kick') {
    const measured = {};
    const parts = [];
    let cls = 'ok';
    for (const t of KICK_TESTS) {
      if (lockedUntil(lastKick(a, t).date, date)) continue;
      const tries = [];
      for (const key of t.fields) {
        const raw = ctx.get(key);
        if (!raw) continue;
        const n = parseNum(raw, t.min, t.max);
        if (n === null) return { error: true, note: `${t.name}: geçersiz değer`, cls: 'miss' };
        tries.push(n);
      }
      if (!tries.length) continue;
      measured[t.key] = t.best(...tries);
      parts.push(`${t.name} en iyi ${String(measured[t.key]).replace('.', ',')} ${t.unit}`);
    }
    if (!parts.length) return null;
    const r = kickRatio(measured.kickSec, scienceOf(a));
    if (r) { parts.push(r.text); cls = r.cls; }
    else if (measured.kickSec && !isStarter(a, scienceOf(a))) parts.push('oran için Kulaç & Nabız’a 25 m serbest süresi girin');
    else if (measured.kickSec) { // başlangıç basamağında ölçüt ayağın kendisidir
      const old = lastKick(a, KICK_TESTS[0]), diff = old.value ? Math.round((measured.kickSec - old.value) * 10) / 10 : 0;
      if (!old.value) parts.push('ilk ölçüm');
      else if (old.date !== date) parts.push(`önceki ${dec(old.value)} sn${diff ? `: ${dec(Math.abs(diff))} sn ${diff < 0 ? 'hızlı' : 'yavaş'}` : ''}`);
    }
    return { entry: { accessCode: code, measured }, note: parts.join(' · '), cls };
  }

  const base = scienceOf(a);
  const fields = ctx.kind === 'anthro' ? ANTHRO_FIELDS : [...TECH_FIELDS, ...HR_FIELDS];
  const num = {};
  for (const [key, label, min, max] of fields) {
    const raw = ctx.get(key);
    if (!raw) continue;
    num[key] = parseNum(raw, min, max);
    if (num[key] === null) return { error: true, note: `${label}: geçersiz değer`, cls: 'miss' };
  }
  if (!Object.keys(num).length) return null;

  if (ctx.kind === 'anthro') {
    const old = base.anthro || {};
    const older = Boolean(old.measuredAt && old.measuredAt > date);
    const anthro = mergeAnthroWithHistory(old, {
      heightCm: num.heightCm ?? old.heightCm,
      weightKg: num.weightKg ?? old.weightKg,
      wingspanCm: num.wingspanCm ?? old.wingspanCm,
      measuredAt: date
    });
    const parts = [];
    if (num.heightCm && old.heightCm) parts.push(`Boy ${signed(num.heightCm - old.heightCm)} cm`);
    if (num.weightKg && old.weightKg) parts.push(`Kilo ${signed(num.weightKg - old.weightKg)} kg`);
    if (anthro.bmi) parts.push(`BKİ ${anthro.bmi}`);
    if (anthro.apeIndexCm !== null) parts.push(`Ape ${signed(anthro.apeIndexCm)} cm`);
    if (older) parts.push('daha yeni ölçüm var, yalnızca geçmişe yazılır');
    const measured = { ...num };
    if (num.heightCm || num.weightKg) measured.bmi = anthro.bmi;
    if (num.heightCm || num.wingspanCm) measured.apeIndexCm = anthro.apeIndexCm;
    return {
      entry: { accessCode: code, measured, current: !older, science: { ...base, anthro, updatedAt: new Date().toISOString() } },
      note: parts.join(' · ') || 'Kaydedilecek', cls: older ? 'warn' : 'ok'
    };
  }

  // Kulaç & Nabız: bir grupta yazılan varsa o grup yeni ölçümle bütünüyle değişir
  const older = Boolean(base.measuredAt && base.measuredAt > date);
  const next = { ...base, measuredAt: date, updatedAt: new Date().toISOString() };
  const measured = { ...num };
  // Aynı gün sonradan tek kutu yazılırsa o günün diğer değerleri silinmez
  const sameDay = base.measuredAt === date;
  const blank = [];
  const fill = group => group.forEach(([k, label]) => {
    if (!sameDay && num[k] === undefined && base[k] != null) blank.push(label);
    next[k] = num[k] ?? (sameDay ? base[k] ?? null : null);
    if (next[k] !== null) measured[k] = next[k];
  });
  if (TECH_FIELDS.some(([k]) => num[k] !== undefined)) {
    fill(TECH_FIELDS);
    next.stroke = measured.stroke = ctx.stroke;
    next.pushType = measured.pushType = ctx.pushType;
  }
  if (HR_FIELDS.some(([k]) => num[k] !== undefined)) {
    fill(HR_FIELDS);
    next.hrContext = measured.hrContext = ctx.hrContext;
  }
  const m = computeScienceMetrics(next);
  const parts = [];
  if (num.pool25TimeSec !== undefined && m.swolf !== null) parts.push(`SWOLF ${m.swolf}`);
  if (num.strokes25 !== undefined && m.dps !== null) parts.push(`DPS ${m.dps} m`);
  if (num.recHr1m !== undefined && m.hrDelta1m !== null) parts.push(`1 dk düşüş ${m.hrDelta1m}${m.hrAnomaly ? ' ⚠️' : ''}`);
  if (older) parts.push('daha yeni ölçüm var, yalnızca geçmişe yazılır');
  else if (blank.length) parts.push(`⚠️ ${blank.join(', ')} boş: kartta boş görünecek`);
  return {
    entry: { accessCode: code, measured, current: !older, science: m },
    note: parts.join(' · ') || 'Kaydedilecek', cls: older || blank.length || m.hrAnomaly ? 'warn' : 'ok'
  };
}

const signed = n => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}`;
const signed2 = n => `${n > 0 ? '+' : ''}${n.toFixed(2)} sn`;
const eventLabel = key => normalizeEventLabel((EVENT_META.find(e => e[0] === key) || [])[1]);

const activeAthletes = () => (appState?.athletes || []).filter(a => String(a.status || 'Aktif') !== 'Pasif' && codeOf(a));

const DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
function dayName() {
  const [y, m, d] = measureDate().split('-').map(Number);
  return DAY_NAMES[new Date(y, m - 1, d).getDay()] || '';
}

// Yoklamayla aynı kural: program günü boş olan sporcu her gün listelenir
function hasLesson(a) {
  const days = String(a.programDays || a.ProgramGunleri || '').split(/[,\n;]+/)
    .map(x => x.trim().toLocaleLowerCase('tr-TR')).filter(Boolean);
  return !days.length || days.includes(dayName().toLocaleLowerCase('tr-TR'));
}

const dayAthletes = () => activeAthletes().filter(hasLesson);

function visibleAthletes() {
  const list = dayAthletes()
    .filter(a => !view.onlyPresent || (view.present && ['Var', 'Geç'].includes(view.present[codeOf(a)])));
  // Bu listede "Tümü" her zamanki gibi isim sırasındadır
  return applyPick(list, view.pick || 'name');
}

function inputHtml(code, key, label, placeholder, mode, locked = false) {
  return `<label class="bulk-field"><small>${label}</small><input type="text" inputmode="${mode}" autocomplete="off" data-code="${escapeHtml(code)}" data-field="${key}" ${locked ? 'disabled' : ''} value="${escapeHtml(locked ? '' : getVal(code, key))}" placeholder="${escapeHtml(String(placeholder))}" /></label>`;
}

function rowHtml(a) {
  const code = codeOf(a);
  const sci = scienceOf(a);
  let info = `${a.birthYear || ''}`;
  let fields = '';
  let lockNote = '';
  if (view.kind === 'pb') {
    info += ` · PB ${cleanTime((a.pbs || {})[view.event])}`;
    fields = is100()
      ? inputHtml(code, 's', 'İlk 50 m', 'isteğe bağlı', 'numeric') + inputHtml(code, 't', 'Toplam 100 m', 'ör. 14277', 'numeric')
      : inputHtml(code, 't', 'Yeni süre', 'ör. 4315', 'numeric');
  } else if (view.kind === 'kick') {
    const locks = [];
    fields = KICK_TESTS.map(t => {
      const last = lastKick(a, t);
      const until = lockedUntil(last.date, measureDate());
      if (until) locks.push(`🔒 ${t.name}: son ölçüm ${shortDate(last.date)}, yenisi ${shortDate(until)} ve sonrasında`);
      return t.fields.map((key, i) => inputHtml(code, key, `${t.label} ${i + 1}. deneme`,
        until ? '🔒' : (i === 0 && last.value ? `son ${dec(last.value)}` : '—'), 'decimal', Boolean(until))).join('');
    }).join('');
    const r = kickRatio(lastKick(a, KICK_TESTS[0]).value, sci);
    if (r) info += ` · ${r.text}`;
    lockNote = locks.join(' · ');
  } else if (view.kind === 'anthro') {
    const old = sci.anthro || {};
    if (old.measuredAt) info += ` · son ölçüm ${old.measuredAt}`;
    fields = ANTHRO_FIELDS.map(([k, label]) => inputHtml(code, k, label, old[k] ?? '—', 'decimal')).join('');
  } else {
    if (sci.measuredAt) info += ` · son ölçüm ${sci.measuredAt}`;
    fields = TECH_FIELDS.map(([k, label]) => inputHtml(code, k, label, sci[k] ?? '—', 'decimal')).join('')
      + HR_FIELDS.map(([k, label]) => inputHtml(code, k, label, sci[k] ?? '—', 'numeric')).join('');
  }
  const res = evaluate(a);
  return `<div class="bulk-row bulk-${view.kind}${view.kind === 'pb' && is100() ? ' bulk-split' : ''}" data-row="${escapeHtml(code)}">` +
    `<div class="bulk-who"><b>${escapeHtml(a.name)}</b><span>${escapeHtml(info)}</span></div>` +
    `<div class="bulk-fields">${fields}</div>` +
    (view.kind === 'science' || view.kind === 'kick' ? `<button type="button" class="bulk-analyse" data-bulk-analyse="${escapeHtml(code)}">📊 Analizi gör</button>` : '') +
    (lockNote ? `<div class="bulk-lock">${escapeHtml(lockNote)}</div>` : '') +
    `<div class="bulk-note pb-gap ${res?.cls || ''}">${escapeHtml(res?.note || '')}</div></div>`;
}

// Yazılanı olan, o gün dersi bulunan sporcular (grup süzgeci dışında kalanlar da kaydedilir)
const filled = () => dayAthletes().map(a => ({ a, res: evaluate(a) })).filter(x => x.res);

function updateSummary() {
  const list = filled();
  const ok = list.filter(x => !x.res.error);
  const bad = list.length - ok.length;
  const parts = [`${ok.length} sporcu için giriş var`];
  if (view.kind === 'pb') parts.push(`${ok.filter(x => x.res.isPb).length} yeni PB`);
  if (bad) parts.push(`${bad} hatalı giriş`);
  const otherDay = activeAthletes().filter(a => !hasLesson(a) && values[bucket()]?.[codeOf(a)]).length;
  if (otherDay) parts.push(`${otherDay} giriş başka ders gününe ait, bu tarihle kaydedilmez`);
  $('bulkSummary').textContent = parts.join(' · ');
  const btn = $('bulkSave');
  btn.disabled = view.saving || !ok.length || Boolean(bad);
  btn.textContent = view.saving ? 'Kaydediliyor…' : `${ok.length} Sporcuyu Kaydet`;
}

export function renderBulk(state) {
  appState = state;
  const list = $('bulkList');
  if (!list) return;

  $('bulkYear').innerHTML = pickOptionsHtml(dayAthletes(), view.pick);

  document.querySelectorAll('[data-bulk-kind]').forEach(b => b.classList.toggle('active', b.dataset.bulkKind === view.kind));
  document.querySelectorAll('[data-bulk-event]').forEach(b => b.classList.toggle('active', b.dataset.bulkEvent === view.event));
  $('bulkEvents').classList.toggle('hidden', view.kind !== 'pb');
  $('bulkSciSettings').classList.toggle('hidden', view.kind !== 'science');
  $('bulkRaceSettings').classList.toggle('hidden', view.kind !== 'pb');
  document.querySelectorAll('[data-bulk-type]').forEach(b => b.classList.toggle('active', b.dataset.bulkType === view.type));
  document.querySelectorAll('[data-bulk-pool]').forEach(b => b.classList.toggle('active', b.dataset.bulkPool === view.pool));
  $('bulkHint').textContent = view.kind === 'pb'
    ? 'Süreyi rakamla yazın: 4315 → 00:43.15, 13500 → 01:35.00. Boş bırakılanlar değişmez.'
    : view.kind === 'kick'
      ? 'Ayak ve su altı ayrı testtir, her biri 2 deneme; en iyisi kaydedilir. Aynı test 4 haftadan önce yeniden ölçülemez. Yalnızca siz görürsünüz.\nAyak: Su içinden duvar itişi, kollar uzun, baş dışarıda, hep aynı tahta, tam güç. Süre, tahta karşı duvara değince durur. 25 metreyi bitiremeyen çocuğa süre yazmayın.\nSu altı: Duvardan itiş, gergin vücut, dalga ayak. Başın sudan çıktığı yerin duvara uzaklığı yazılır.'
      : view.kind === 'anthro'
      ? 'Soluk yazılar son ölçümdür. Boş bırakılan alan eski değerini korur.'
      : `${STROKE_NOTE}\n25m süre + kulaç bir grup, üç nabız değeri bir gruptur. Bir gruba yazarsanız o grubun boş kutuları boş kaydedilir (aynı günün önceki değerleri korunur).\n${HR_NOTE}`;

  const athletes = visibleAthletes();
  $('bulkDayInfo').textContent = `${dayName()} · ${athletes.length} sporcu` + (athletes.length > VISIBLE_ROWS[view.kind] ? ' · listeyi kaydırın' : '');
  const listKey = `${bucket()}|${view.pick}|${measureDate()}|${view.onlyPresent}`;
  const keepTop = list.dataset.key === listKey ? list.scrollTop : 0;
  list.innerHTML = athletes.length
    ? athletes.map(rowHtml).join('')
    : `<div class="hint">${view.onlyPresent ? 'Bu tarihte yoklamada “Var” ya da “Geç” kaydı yok.' : `${dayName()} günü programda sporcu yok. Ders gününe ait bir tarih seçin.`}</div>`;
  list.dataset.key = listKey;
  fitList();
  list.scrollTop = keepTop;
  updateSummary();
}

// Sekmeye göre aynı anda görünen sporcu sayısı; fazlası listenin içinde kaydırılır
const VISIBLE_ROWS = { science: 2, anthro: 3, pb: 6, kick: 2 };
function fitList() {
  const list = $('bulkList');
  const rows = list.querySelectorAll('.bulk-row');
  const n = VISIBLE_ROWS[view.kind];
  if (rows.length <= n) { list.style.maxHeight = ''; return; }
  if (!rows[0].offsetHeight) return; // sekme gizli; görünür olunca yeniden ölçülür
  // +26px: sıradaki sporcunun ucu görünsün, listenin devam ettiği anlaşılsın
  list.style.maxHeight = `${rows[n - 1].getBoundingClientRect().bottom - rows[0].getBoundingClientRect().top + 26}px`;
}

async function loadPresent() {
  view.present = null;
  if (view.onlyPresent) {
    try { view.present = await fetchAttendanceForDate(appState, measureDate()); } catch (_) {
      alert('Yoklama alınamadı. Tüm sporcular gösteriliyor.');
      view.onlyPresent = false;
      $('bulkOnlyPresent').checked = false;
    }
  }
  renderBulk(appState);
}

async function save(onSaved) {
  if (view.saving) return;
  const list = filled();
  if (!list.length || list.some(x => x.res.error)) return;
  const warns = list.map(x => x.res.warn).filter(Boolean);
  if (warns.length && !confirm(`Şu süreler eski PB'den çok farklı:\n\n${warns.join('\n')}\n\nDoğru mu? Kaydedilsin mi?`)) return;
  if (measureDate() > todayIso()) return alert('Ölçüm tarihi ileri bir gün olamaz.');

  view.saving = true;
  updateSummary();
  const savedBucket = bucket();
  try {
    const res = await postJson({
      action: 'bulk_measure',
      pin: appState.pin,
      kind: view.kind,
      event: view.kind === 'pb' ? view.event : '',
      type: view.kind === 'pb' ? view.type : '',
      pool: view.kind === 'pb' ? view.pool : '',
      date: measureDate(),
      entries: list.map(x => x.res.entry)
    });
    list.forEach(x => { delete values[savedBucket]?.[codeOf(x.a)]; });
    saveDraft_();
    alert(`${res.saved} kayıt tamamlandı.${view.kind === 'pb' ? ` Yeni PB: ${res.newPbs}.` : ''}${res.skipped?.length ? `\nBulunamayan kodlar: ${res.skipped.join(', ')}` : ''}`);
    await onSaved();
  } catch (err) {
    const reason = err?.name === 'AbortError'
      ? 'Sunucu zamanında yanıt vermedi. Aynı listeyle tekrar kaydedebilirsiniz, kayıt çoğalmaz.'
      : err.message;
    alert(`Kaydedilemedi: ${reason}\nYazdıklarınız duruyor.`);
  } finally {
    view.saving = false;
    renderBulk(appState);
  }
}

export function initBulk(state, { onSaved }) {
  appState = state;
  const card = $('bulkCard');
  if (!card) return;
  $('bulkDate').value = todayIso();
  if ('ResizeObserver' in window) {
    let width = 0;
    new ResizeObserver(([e]) => {
      if (e.contentRect.width !== width) { width = e.contentRect.width; fitList(); }
    }).observe(card);
  }

  card.addEventListener('click', e => {
    const kind = e.target.closest('[data-bulk-kind]');
    const event = e.target.closest('[data-bulk-event]');
    const type = e.target.closest('[data-bulk-type]');
    const pool = e.target.closest('[data-bulk-pool]');
    if (type || pool) {
      if (type) view.type = type.dataset.bulkType;
      if (pool) view.pool = pool.dataset.bulkPool;
      renderBulk(appState);
    }
    if (kind) view.kind = kind.dataset.bulkKind;
    if (event) view.event = event.dataset.bulkEvent;
    if (kind || event) renderBulk(appState);
    if (e.target.closest('#bulkSave')) save(onSaved);
  });
  card.addEventListener('input', e => {
    const input = e.target.closest('input[data-field]');
    if (!input) return;
    setVal(input.dataset.code, input.dataset.field, input.value.trim());
    const a = activeAthletes().find(x => codeOf(x) === input.dataset.code);
    const res = a && evaluate(a);
    const note = input.closest('[data-row]').querySelector('.bulk-note');
    note.textContent = res?.note || '';
    note.className = `bulk-note pb-gap ${res?.cls || ''}`;
    updateSummary();
  });
  $('bulkYear').addEventListener('change', e => { view.pick = e.target.value; renderBulk(appState); });
  $('bulkOnlyPresent').addEventListener('change', e => { view.onlyPresent = e.target.checked; loadPresent(); });
  $('bulkDate').addEventListener('change', loadPresent);
  ['bulkStroke', 'bulkPush', 'bulkHrContext'].forEach(id => $(id).addEventListener('change', () => renderBulk(appState)));
}

// --- Tek sporcu: "Düzenle" ekranındaki Boy & Kilo ve Kulaç & Nabız sekmeleri ---
const solo = { code: '', tab: 'info', saving: false };
const soloAthlete = () => (appState?.athletes || []).find(a => codeOf(a) === solo.code);
const soloPane = kind => document.querySelector(`[data-edit-pane="${kind}"]`);
const soloInput = (pane, key) => pane.querySelector(`input[data-solo="${key}"]`);

function soloContext(kind) {
  const pane = soloPane(kind);
  return {
    kind,
    date: pane.querySelector('[data-solo-date]').value || todayIso(),
    get: key => soloInput(pane, key)?.value.trim() || '',
    stroke: $('editStroke').value, pushType: $('editPush').value, hrContext: $('editHrContext').value
  };
}

function updateSolo(kind) {
  const a = soloAthlete();
  if (!a) return;
  const pane = soloPane(kind);
  const res = evaluate(a, soloContext(kind));
  const note = pane.querySelector('.bulk-note');
  note.textContent = res?.note || '';
  note.className = `bulk-note pb-gap ${res?.cls || ''}`;
  const btn = pane.querySelector('[data-solo-save]');
  btn.disabled = solo.saving || !res || Boolean(res.error);
  btn.textContent = solo.saving ? 'Kaydediliyor…' : 'Ölçümü Kaydet';
}

// Girişleri boşaltır, soluk yazılara sporcunun son ölçümünü koyar
function fillSolo(kind) {
  const a = soloAthlete();
  if (!a) return;
  const sci = scienceOf(a);
  const old = (kind === 'anthro' ? sci.anthro : sci) || {};
  const fields = kind === 'anthro' ? ANTHRO_FIELDS : [...TECH_FIELDS, ...HR_FIELDS];
  const pane = soloPane(kind);
  pane.querySelector('.bulk-fields').innerHTML = fields.map(([key, label]) =>
    `<label class="bulk-field"><small>${label}</small><input type="text" inputmode="decimal" autocomplete="off" data-solo="${key}" placeholder="${escapeHtml(String(old[key] ?? '—'))}" /></label>`).join('');
  pane.querySelector('[data-solo-last]').textContent = old.measuredAt
    ? `Son ölçüm: ${old.measuredAt}. Soluk yazılar son değerlerdir.`
    : 'Henüz ölçüm yok.';
  updateSolo(kind);
}

function showSoloTab(tab) {
  solo.tab = tab;
  document.querySelectorAll('[data-edit-tab]').forEach(b => b.classList.toggle('active', b.dataset.editTab === tab));
  document.querySelectorAll('[data-edit-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.editPane !== tab));
}

// athlete yoksa (yeni sporcu) sekmeler gizlenir
export function setEditAthlete(athlete) {
  solo.code = athlete ? codeOf(athlete) : '';
  $('editTabs')?.classList.toggle('hidden', !solo.code);
  showSoloTab('info');
  if (!solo.code) return;
  const sci = scienceOf(athlete);
  $('editStroke').value = sci.stroke || 'Serbest';
  $('editPush').value = sci.pushType || 'duvar';
  $('editHrContext').value = sci.hrContext || 'sabah';
  ['anthro', 'science'].forEach(kind => {
    soloPane(kind).querySelector('[data-solo-date]').value = todayIso();
    fillSolo(kind);
  });
}

async function saveSolo(kind, onSaved) {
  const a = soloAthlete();
  if (!a || solo.saving) return;
  const ctx = soloContext(kind);
  const res = evaluate(a, ctx);
  if (!res || res.error) return;
  if (ctx.date > todayIso()) return alert('Ölçüm tarihi ileri bir gün olamaz.');
  solo.saving = true;
  updateSolo(kind);
  let ok = false;
  try {
    const out = await postJson({ action: 'bulk_measure', pin: appState.pin, kind, event: '', date: ctx.date, entries: [res.entry] });
    if (!out.saved) throw new Error('Sporcu tabloda bulunamadı');
    ok = true;
    alert(`${a.name}: ölçüm kaydedildi.`);
    await onSaved();
  } catch (err) {
    const reason = err?.name === 'AbortError'
      ? 'Sunucu zamanında yanıt vermedi. Tekrar kaydedebilirsiniz, kayıt çoğalmaz.'
      : err.message;
    alert(`Kaydedilemedi: ${reason}\nYazdıklarınız duruyor.`);
  } finally {
    solo.saving = false;
    if (ok) fillSolo(kind); else updateSolo(kind);
  }
}

export function initAthleteMeasure(state, { onSaved }) {
  appState = state;
  const form = $('upsertForm');
  if (!form) return;
  form.querySelector('[data-solo-note]').textContent = `${STROKE_NOTE}\n${HR_NOTE}`;
  form.addEventListener('click', e => {
    const tab = e.target.closest('[data-edit-tab]');
    if (tab) showSoloTab(tab.dataset.editTab);
    const btn = e.target.closest('[data-solo-save]');
    if (btn) saveSolo(btn.dataset.soloSave, onSaved);
  });
  const refresh = e => {
    const pane = e.target.closest('[data-edit-pane]');
    if (pane && pane.dataset.editPane !== 'info') updateSolo(pane.dataset.editPane);
  };
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  // Ölçüm kutusunda Enter'a basmak sporcu bilgilerini kaydetmesin
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input') && solo.tab !== 'info') e.preventDefault();
  });
}
