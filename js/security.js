// Antrenör girişi: yeni cihazda e-posta kodu, tanınan cihazlar kartı
import { DEVICE_KEY, escapeHtml, postJson } from './config.js';

const $ = id => document.getElementById(id);
let waiting = null; // { ticket, pin }

function deviceName() {
  const ua = navigator.userAgent;
  const kind = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows bilgisayar' : /Mac/.test(ua) ? 'Mac' : 'Cihaz';
  const app = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /OPR\//.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  return [kind, installed ? 'ana ekran uygulaması' : app].filter(Boolean).join(' · ');
}

function showMsg(text) {
  $('codeMsg').textContent = text || '';
  $('codeMsg').classList.toggle('hidden', !text);
}

export function openCodePanel(info, pin) {
  waiting = { ticket: info.ticket, pin };
  $('codeNote').textContent = info.note || '';
  $('codeInput').value = '';
  showMsg('');
  $('pinForm').classList.add('hidden');
  $('codeForm').classList.remove('hidden');
  $('codeInput').focus();
}

export function closeCodePanel() {
  waiting = null;
  $('codeForm')?.classList.add('hidden');
  $('pinForm')?.classList.remove('hidden');
}

const when = ms => new Date(ms).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function renderSecurity(state) {
  const body = $('secBody');
  if (!body) return;
  const s = state.security;
  if (!s) { body.innerHTML = '<div class="hint">Bu bölüm için Kod.gs güncellenmeli.</div>'; return; }
  const others = s.devices.filter(d => !d.me).length;
  body.innerHTML = `<div class="hint">${s.fails ? `Son 7 günde tanınmayan cihazlardan <strong>${s.fails} hatalı PIN denemesi</strong> yapıldı. Sonuncusu: ${when(s.lastFail)}.` : 'Son 7 günde tanınmayan cihazlardan hatalı PIN denemesi yok.'}</div>` +
    s.devices.map(d => `<div class="sec-row"><strong>${escapeHtml(d.name)}${d.me ? ' (bu cihaz)' : ''}</strong><span>Eklendi: ${when(d.added)} · Son giriş: ${when(d.last)}</span></div>`).join('') +
    (others ? '<button type="button" id="secForget">Diğer cihazları unut</button>' : '') +
    '<div class="hint">Tanımadığınız bir cihaz görürseniz ya da telefonunuzu kaybederseniz diğer cihazları unutturun ve PIN kodunuzu değiştirin.</div>';
}

export function initSecurity(state, { onVerified }) {
  $('codeForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('codeBtn'), now = waiting;
    const code = $('codeInput').value.replace(/\D/g, '');
    if (btn.disabled || !now) return;
    if (code.length !== 6) return showMsg('E-postanıza gelen 6 rakamı girin. Buraya PIN yazılmaz.');
    showMsg('');
    btn.disabled = true;
    btn.textContent = 'Kontrol ediliyor…';
    try {
      const res = await postJson({ action: 'verify_coach_code', ticket: now.ticket, code, deviceName: deviceName() }, 30000);
      if (waiting !== now) return;
      try { localStorage.setItem(DEVICE_KEY, res.device); } catch (_) { return showMsg('Bu tarayıcı cihazı hatırlayamıyor. Gizli sekmeden çıkıp tekrar deneyin.'); }
      closeCodePanel();
      onVerified(now.pin);
    } catch (err) {
      if (waiting !== now) return;
      if (err.codeExpired) $('codeInput').value = '';
      showMsg(err?.name === 'AbortError' ? 'Sunucu yanıt vermedi. Tekrar deneyin.' : err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Onayla';
    }
  });
  $('codeBack')?.addEventListener('click', closeCodePanel);
  $('secCard')?.addEventListener('click', async e => {
    const btn = e.target.closest('#secForget');
    if (!btn || btn.disabled || !confirm('Bu cihaz dışındaki bütün cihazlar unutulsun mu? O cihazlarda yeniden e-posta kodu istenir.')) return;
    const session = state.coachSession || 0;
    btn.disabled = true;
    try {
      const res = await postJson({ action: 'forget_devices', pin: state.pin }, 30000);
      if (session === (state.coachSession || 0)) state.security = res.security;
    } catch (err) {
      alert(`Yapılamadı: ${err.message}`);
    }
    renderSecurity(state);
  });
}
