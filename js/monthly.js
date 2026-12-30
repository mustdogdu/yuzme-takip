// Aylık Rapor: biten ayın özeti, WhatsApp'a gönderilecek tek görsel (yalnızca antrenör)
import { escapeHtml, postJson } from './config.js';
import { CARD_ITEMS } from './techcard.js';
import { downloadMonthPng } from './sharecard.js';

export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MEDALS = { baraj: 'Baraj Avcısı', rekor: 'Rekor', stil: 'Tam Stilci', yildiz: 'Yıldız', ust_yas: 'Üst Yaş Sürprizi', hiz: 'Hız Makinesi', ders: 'Ders Ustası', tam: 'Tam Katılım', soru: 'Soru Ustası', kuru: 'Kuru Antrenman Ustası', surpriz: 'Sürpriz Avcısı' };
const NOTE_MAX = 220;
const EVENTS = { '50ser': '50 m Serbest', '100ser': '100 m Serbest', '50sirt': '50 m Sırtüstü', '100sirt': '100 m Sırtüstü', '50kur': '50 m Kurbağa' };

export const monthName = key => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

// Sunucu verisini görseldeki bölümlere çevirir; boş bölüm hiç çıkmaz
export function monthSections(data, note) {
  const out = [];
  const add = (title, lines) => { if (lines.length) out.push({ title, lines }); };
  const att = data.attendance;
  add('Katılım', att && att.total ? [`${att.came} / ${att.total} derse katıldı${att.excused ? ` · ${att.excused} izinli` : ''}`] : []);
  add('Yenilenen dereceler', (data.improved || []).map(r => {
    const label = EVENTS[r.event] || r.event;
    return `${label}: ${r.value}${r.gain ? ` (${r.gain.toFixed(2).replace('.', ',')} sn daha hızlı)` : ''}`;
  }));
  const tech = level => Object.entries(data.cards || {}).map(([stroke, card]) => {
    const names = CARD_ITEMS.filter(([k]) => card.scores?.[k] === level).map(([, label]) => label);
    return names.length ? `${stroke}: ${names.join(', ')}` : '';
  }).filter(Boolean);
  add('⭐ Güçlü yönleri', tech(3));
  add('🌱 Geliştireceklerimiz', tech(1));
  add('Bu ay kazandığı madalyalar', (data.medals || []).map(m => MEDALS[m]).filter(Boolean));
  add('Antrenör notu', note.trim() ? [note.trim().slice(0, NOTE_MAX)] : []);
  return out;
}

export async function openMonthlyReport(state, name) {
  const a = (state.athletes || []).find(x => x.name === name);
  if (!a) return;
  const session = state.coachSession || 0;
  document.getElementById('monthModal')?.remove();
  const el = document.createElement('div');
  el.id = 'monthModal';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="month-box"><strong>📅 Aylık Rapor</strong><div>${escapeHtml(a.name)}</div><div class="hint" data-month-info>Yükleniyor…</div>` +
    `<textarea maxlength="${NOTE_MAX}" rows="4" placeholder="Antrenör notu (isteğe bağlı)"></textarea>` +
    '<div class="month-actions"><button type="button" data-month="close">Vazgeç</button><button type="button" class="primary" data-month="make" disabled>Görseli hazırla</button></div></div>';
  document.body.appendChild(el);
  const info = el.querySelector('[data-month-info]');
  const make = el.querySelector('[data-month="make"]');
  let data = null;
  el.addEventListener('click', e => {
    const act = e.target.closest('[data-month]')?.dataset.month;
    if (act === 'close') el.remove();
    if (act !== 'make' || !data) return;
    const sections = monthSections(data, el.querySelector('textarea').value);
    if (!sections.length) return alert('Bu ay için kayıt yok. Bir not yazarsanız görsel yine hazırlanır.');
    el.remove();
    downloadMonthPng(a, monthName(data.month), sections);
  });
  try {
    const res = await postJson({ action: 'get_month_report', pin: state.pin, accessCode: a.accessCode }, 30000);
    if (session !== (state.coachSession || 0) || !el.isConnected) return el.remove();
    data = res;
    const found = monthSections(res, '').map(s => s.title.replace(/^[⭐🌱]\s*/u, ''));
    info.textContent = `${monthName(res.month)} · ${found.length ? found.join(', ') : 'bu ay için kayıt yok'}`;
    make.disabled = false;
  } catch (_) {
    info.textContent = 'Alınamadı. Code.gs güncel mi kontrol edip yeniden deneyin.';
  }
}

export const closeMonthlyReport = () => document.getElementById('monthModal')?.remove();
