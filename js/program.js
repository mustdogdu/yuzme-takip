// Program Günleri (yalnızca antrenör): sporcunun hangi günler geldiği buradan seçilir
import { escapeHtml, postJson } from './config.js';
import { WEEK, applyPick, isPerformance, parseDays, pickOptionsHtml } from './groups.js';

const SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const changes = new Map(); // kod -> yeni gün listesi
let saving = false;
let appState = null;

const codeOf = a => String(a.accessCode || '').trim().toUpperCase();
const $ = id => document.getElementById(id);
const active = () => (appState?.athletes || []).filter(a => String(a.status || 'Aktif') !== 'Pasif' && codeOf(a));
const savedDays = a => WEEK.filter(d => parseDays(a.programDays).includes(d.toLocaleLowerCase('tr-TR')));
const daysOf = a => changes.get(codeOf(a)) || savedDays(a);
const current = a => ({ ...a, programDays: daysOf(a).join(', ') });

function rowHtml(a) {
  const days = daysOf(a);
  const raw = String(a.programDays || '').trim();
  const odd = !changes.has(codeOf(a)) && raw && savedDays(a).length !== parseDays(raw).length;
  const group = isPerformance(current(a)) ? 'Performans' : 'Orta Seviye';
  return `<div class="prog-row${changes.has(codeOf(a)) ? ' changed' : ''}" data-code="${escapeHtml(codeOf(a))}">` +
    `<div class="prog-who"><b>${escapeHtml(a.name)}</b><span>${group}${days.length ? '' : ' · gün seçilmemiş'}${odd ? ` · tabloda: ${escapeHtml(raw)}` : ''}</span></div>` +
    '<div class="prog-days">' + WEEK.map((d, i) => `<button type="button" data-day="${d}" class="${days.includes(d) ? 'on' : ''}" aria-pressed="${days.includes(d)}" aria-label="${d}">${SHORT[i]}</button>`).join('') +
    '</div></div>';
}

function updateSave() {
  const btn = $('programSave');
  if (!btn) return;
  btn.disabled = saving || !changes.size;
  btn.textContent = saving ? 'Kaydediliyor…' : changes.size ? `${changes.size} Sporcuyu Kaydet` : 'Kaydet';
}

export function renderProgram(state) {
  appState = state;
  const list = $('programList');
  if (!list || !$('programCard').open) return;
  const select = $('programPick');
  const pick = select.value;
  select.innerHTML = pickOptionsHtml(active(), pick);
  const q = $('programSearch').value.trim().toLocaleLowerCase('tr-TR');
  const rows = applyPick(active(), pick || 'name').filter(a => !q || a.name.toLocaleLowerCase('tr-TR').includes(q));
  const top = list.scrollTop;
  list.innerHTML = rows.length ? rows.map(rowHtml).join('') : '<div class="hint">Sporcu bulunamadı.</div>';
  list.scrollTop = top;
  updateSave();
}

export function initProgram(state, { onSaved }) {
  appState = state;
  $('programCard')?.addEventListener('toggle', () => renderProgram(appState));
  $('programPick')?.addEventListener('change', () => renderProgram(appState));
  $('programSearch')?.addEventListener('input', () => renderProgram(appState));
  $('programList')?.addEventListener('click', e => {
    const button = e.target.closest('[data-day]');
    if (!button || saving) return;
    const row = button.closest('[data-code]');
    const a = active().find(x => codeOf(x) === row.dataset.code);
    if (!a) return;
    const set = new Set(daysOf(a));
    set.has(button.dataset.day) ? set.delete(button.dataset.day) : set.add(button.dataset.day);
    const next = WEEK.filter(d => set.has(d));
    if (next.join() === savedDays(a).join()) changes.delete(codeOf(a));
    else changes.set(codeOf(a), next);
    // Satır yerinde güncellenir; grup süzgecindeyken liste parmağın altından kaymaz
    row.outerHTML = rowHtml(a);
    updateSave();
  });
  $('programSave')?.addEventListener('click', async () => {
    if (saving || !changes.size) return;
    saving = true;
    updateSave();
    const sent = [...changes].map(([accessCode, days]) => ({ accessCode, days }));
    try {
      const res = await postJson({ action: 'save_program_days', pin: appState.pin, entries: sent }, 30000);
      if (!res.ok) throw new Error(res.error || 'Kaydedilemedi');
      changes.clear();
      alert(`${res.saved} sporcunun program günü kaydedildi.`);
      await onSaved();
    } catch (err) {
      alert(`Kaydedilemedi: ${err.message}\nSeçimleriniz duruyor.`);
    } finally {
      saving = false;
      renderProgram(appState);
    }
  });
}

export function resetProgram() {
  changes.clear();
  const card = $('programCard');
  if (card) card.open = false;
  const list = $('programList');
  if (list) list.innerHTML = '';
}
