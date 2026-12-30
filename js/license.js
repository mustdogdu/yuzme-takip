// Lisans Durumu: antrenör Var/Yok işaretler; kartta antrenör ve sporcunun kendi velisi görür
import { escapeHtml, postJson } from './config.js';
import { applyPick, pickOptionsHtml } from './groups.js';

const busy = new Set();
let appState = null;
const $ = id => document.getElementById(id);
const codeOf = a => String(a.accessCode || '').trim().toUpperCase();
const active = () => (appState?.athletes || []).filter(a => String(a.status || 'Aktif') !== 'Pasif' && codeOf(a));

export const licenseHtml = a => (a.license === 'Var' || a.license === 'Yok'
  ? `<div class="lic lic-${a.license === 'Var' ? 'var' : 'yok'}">🎫 Lisans: ${a.license}</div>` : '');

export function renderLicense(state) {
  appState = state;
  const list = $('licenseList');
  if (!list || !$('licenseCard').open) return;
  const select = $('licensePick');
  const pick = select.value;
  select.innerHTML = pickOptionsHtml(active(), pick);
  const q = $('licenseSearch').value.trim().toLocaleLowerCase('tr-TR');
  const rows = applyPick(active(), pick || 'name').filter(a => !q || a.name.toLocaleLowerCase('tr-TR').includes(q));
  const count = v => active().filter(a => (a.license || '') === v).length;
  $('licenseSummary').textContent = `Var ${count('Var')} · Yok ${count('Yok')} · İşaretlenmemiş ${count('')}`;
  const top = list.scrollTop;
  list.innerHTML = rows.length ? rows.map(a => `<div class="lic-row" data-code="${escapeHtml(codeOf(a))}"><b>${escapeHtml(a.name)}</b>` +
    ['Var', 'Yok'].map(v => `<button type="button" data-lic="${v}" class="${a.license === v ? 'on' : ''}" aria-pressed="${a.license === v}" ${busy.has(codeOf(a)) ? 'disabled' : ''}>${v}</button>`).join('') +
    '</div>').join('') : '<div class="hint">Sporcu bulunamadı.</div>';
  list.scrollTop = top;
}

export function initLicense(state, { onChanged }) {
  appState = state;
  $('licenseCard')?.addEventListener('toggle', () => renderLicense(appState));
  $('licensePick')?.addEventListener('change', () => renderLicense(appState));
  $('licenseSearch')?.addEventListener('input', () => renderLicense(appState));
  $('licenseList')?.addEventListener('click', async e => {
    const button = e.target.closest('[data-lic]');
    if (!button) return;
    const code = button.closest('[data-code]').dataset.code;
    const a = active().find(x => codeOf(x) === code);
    if (!a || busy.has(code)) return;
    const value = a.license === button.dataset.lic ? '' : button.dataset.lic;
    const session = appState.coachSession || 0;
    busy.add(code);
    renderLicense(appState);
    try {
      await postJson({ action: 'set_license', pin: appState.pin, accessCode: code, value }, 30000);
      // Bu arada liste yenilenmiş olabilir; güncel kayda yazılır
      const now = active().find(x => codeOf(x) === code);
      if (session === (appState.coachSession || 0) && now) now.license = value;
    } catch (err) {
      alert(`${a.name}: kaydedilemedi (${err.message || 'bağlantı hatası'}).`);
    } finally {
      busy.delete(code);
      renderLicense(appState);
      onChanged();
    }
  });
}

export function resetLicense() {
  busy.clear();
  const card = $('licenseCard');
  if (card) card.open = false;
  const list = $('licenseList');
  if (list) list.innerHTML = '';
}
