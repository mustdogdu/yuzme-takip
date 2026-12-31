// Tatil Günleri: resmi tatiller sunucudan hazır gelir; antrenör ders var/yok der ya da kendi tatilini ekler
import { escapeHtml, postJson, todayIso } from './config.js';

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const $ = id => document.getElementById(id);
const parts = iso => String(iso).split('-').map(Number);
let appState = null, changed = () => {}, busy = false;

export const longDate = iso => {
  const [y, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${DAYS[new Date(y, m - 1, d).getDay()]}`;
};
// O gün ders yoksa tatilin adı, varsa boş
export const holidayOn = (state, iso) => (state.holidays || []).find(h => h.date === iso && h.off)?.name || '';

export function renderHolidays(state) {
  appState = state;
  const body = $('holidayBody');
  if (!body || !$('holidayCard').open) return;
  if (!state.customHolidays) { $('holidayForm').classList.add('hidden'); body.innerHTML = '<div class="hint">Bu bölüm için Kod.gs güncellenmeli.</div>'; return; }
  $('holidayForm').classList.remove('hidden');
  const today = todayIso(), off = busy ? 'disabled' : '';
  const own = state.customHolidays.filter(h => h.to >= today);
  const official = (state.holidays || []).filter(h => h.official && h.date >= today);
  let year = '';
  body.innerHTML = (own.length ? `<strong>Sizin eklediğiniz tatiller</strong>${own.map(h =>
    `<div class="hol-row"><div><b>${escapeHtml(h.name)}</b><small>${longDate(h.from)}${h.to !== h.from ? ` – ${longDate(h.to)}` : ''}</small></div><button type="button" data-hol-del="${escapeHtml(h.id)}" ${off}>Sil</button></div>`).join('')}` : '') +
    '<strong>Resmi tatiller</strong><div class="hint">O gün ders yapacaksanız “Ders var”a dokunun. Arife ve 28 Ekim yarım gündür, başta “Ders var” gelir.</div>' +
    official.map(h => {
      const head = h.date.slice(0, 4) !== year ? `<div class="hol-year">${year = h.date.slice(0, 4)}</div>` : '';
      return `${head}<div class="hol-row"><div><b>${escapeHtml(h.name)}</b><small>${longDate(h.date)}</small></div><div class="hol-pick">` +
        [[false, 'Tatil'], [true, 'Ders var']].map(([lesson, text]) => `<button type="button" data-hol-date="${h.date}" data-hol-lesson="${lesson}" class="${h.off !== lesson ? 'on' : ''}" aria-pressed="${h.off !== lesson}" ${off}>${text}</button>`).join('') + '</div></div>';
    }).join('');
}

async function send(payload) {
  if (busy) return false;
  const session = appState.coachSession || 0;
  busy = true;
  renderHolidays(appState);
  try {
    const res = await postJson({ pin: appState.pin, ...payload }, 30000);
    if (session !== (appState.coachSession || 0)) return false;
    appState.holidays = res.holidays;
    appState.customHolidays = res.customHolidays;
    return true;
  } catch (err) {
    alert(`Kaydedilemedi: ${err.message}`);
    return false;
  } finally {
    busy = false;
    renderHolidays(appState);
    changed();
  }
}

export function initHolidays(state, { onChanged }) {
  appState = state;
  changed = onChanged;
  $('holidayCard')?.addEventListener('toggle', () => renderHolidays(state));
  $('holidayFrom')?.addEventListener('change', e => { if (!$('holidayTo').value || $('holidayTo').value < e.target.value) $('holidayTo').value = e.target.value; });
  $('holidayForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('holidayName').value.trim(), from = $('holidayFrom').value, to = $('holidayTo').value || from;
    if (!name || !from) return alert('Tatilin adını ve başlangıç gününü girin.');
    if (to < from) return alert('Bitiş günü başlangıçtan önce olamaz.');
    if (await send({ action: 'add_holiday', name, from, to })) e.target.reset();
  });
  document.addEventListener('click', async e => {
    const pick = e.target.closest('[data-hol-date]'), del = e.target.closest('[data-hol-del]'), open = e.target.closest('[data-hol-open]');
    if (pick && !pick.classList.contains('on')) send({ action: 'set_holiday', date: pick.dataset.holDate, lesson: pick.dataset.holLesson === 'true' });
    else if (del) {
      const h = appState.customHolidays.find(x => x.id === del.dataset.holDel);
      if (h && confirm(`“${h.name}” silinsin mi? O günlerde yeniden ders görünür.`)) send({ action: 'remove_holiday', id: h.id });
    } else if (open && confirm(`${longDate(open.dataset.holOpen)} günü ders var mı? Velilerde de ders günü olarak görünür.`)) send({ action: 'set_holiday', date: open.dataset.holOpen, lesson: true });
  });
}
