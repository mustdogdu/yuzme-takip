import { ATH_AUTH_KEY, AUTH_RESET_LOG_KEY, COACH_WHATSAPP, LAST_CODE_KEY, REMEMBER_KEY, escapeHtml, getBasePath, postJson } from './config.js';

let gateMode = 'login';

export function getResetLog() {
  try { return JSON.parse(localStorage.getItem(AUTH_RESET_LOG_KEY) || '{}'); } catch (e) { return {}; }
}
export function markResetLocal(code) {
  const log = getResetLog();
  log[String(code || '').toUpperCase()] = new Date().toISOString();
  localStorage.setItem(AUTH_RESET_LOG_KEY, JSON.stringify(log));
}
export function getEffectiveAuthStatus(athlete) {
  const code = String((athlete && athlete.accessCode) || '').toUpperCase();
  const resetLog = getResetLog();
  if (athlete && athlete.authStatus) return athlete.authStatus;
  if (code && resetLog[code]) return 'Sıfırlandı';
  return 'Aktif';
}
export function normalizeWhatsAppPhone(raw) {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return '90' + digits.slice(1);
  if (digits.length === 10 && digits.startsWith('5')) return '90' + digits;
  return digits;
}
export function shareAccessCodeWhatsApp(athletes, name) {
  const a = (athletes || []).find(item => item.name === name);
  if (!a) return;
  const code = String(a.accessCode || '').trim();
  if (!code) return alert('Bu sporcu için erişim kodu bulunamadı.');
  const baseUrl = `${location.origin}${getBasePath() || '/yuzme-takip'}/`;
  const act = String(a.activationCode || '').trim();
  const panelUrl = `${baseUrl}?giris=1&mod=${act ? 'activate' : 'login'}`;
  const text =
    `Merhaba, ${a.name} için Yüzme Takip paneli erişim kodunuz: ${code}\n` +
    (act
      ? `Aktivasyon kodunuz: ${act}\n` +
        `"Hesabını Aktifleştir" sekmesinde bu iki kodu girip şifrenizi belirleyin.\n`
      : `Belirlediğiniz şifreyle giriş yapabilirsiniz.\n`) +
    `Panel Girişi: ${panelUrl}`;
  const phone = normalizeWhatsAppPhone(a.parentPhone || a.phone || a.whatsapp || '');
  const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener');
}
export function setGateMode(mode) {
  gateMode = mode;
  const isAct = mode === 'activate';
  document.getElementById('gateModeLogin').classList.toggle('active', !isAct);
  document.getElementById('gateModeActivate').classList.toggle('active', isAct);
  document.getElementById('gatePassConfirm').classList.toggle('hidden', !isAct);
  document.getElementById('gateHint').classList.toggle('hidden', !isAct);
  document.getElementById('gateActCode').classList.toggle('hidden', !isAct);
  document.getElementById('gateSubmit').textContent = isAct ? 'Hesabı Aktifleştir ve Gir' : 'Giriş Yap';
  document.getElementById('gateForgot').classList.toggle('hidden', isAct);
  document.getElementById('gatePass').placeholder = isAct ? 'Yeni şifreniz (en az 6 karakter)' : 'Şifreniz';
  document.getElementById('gatePass').autocomplete = isAct ? 'new-password' : 'current-password';
  document.getElementById('gateMsg').classList.add('hidden');
}
function showGateError(msg) {
  const el = document.getElementById('gateMsg');
  el.textContent = msg; el.classList.remove('hidden');
}
export function openAuthModal(state, targetTabAfter = 'athletes') {
  state.pendingTabAfterAuth = targetTabAfter;
  document.getElementById('gateMsg').classList.add('hidden');
  document.getElementById('authModalBackdrop').classList.remove('hidden');
  setPasswordVisible(false);
  const codeEl = document.getElementById('gateCode');
  if (!codeEl.value) {
    try { codeEl.value = localStorage.getItem(LAST_CODE_KEY) || ''; } catch (_) {}
  }
  document.getElementById(codeEl.value ? 'gatePass' : 'gateCode').focus();
}
function setPasswordVisible(visible) {
  ['gatePass', 'gatePassConfirm'].forEach(id => { document.getElementById(id).type = visible ? 'text' : 'password'; });
  const eye = document.getElementById('gateEye');
  eye.textContent = visible ? '🙈' : '👁';
  eye.setAttribute('aria-pressed', String(visible));
  eye.setAttribute('aria-label', visible ? 'Şifreyi gizle' : 'Şifreyi göster');
}
function forgotPassword() {
  const code = document.getElementById('gateCode').value.trim();
  const text = `Merhaba hocam, Yüzme Takip şifremi unuttum. Şifremi sıfırlayabilir misiniz?` +
    (code ? `\nErişim kodum: ${code}` : '\nÇocuğumun adı: ');
  const phone = normalizeWhatsAppPhone(COACH_WHATSAPP);
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
export function closeAuthModal() {
  document.getElementById('authModalBackdrop').classList.add('hidden');
}
export function renderCoachAuthTable(state, onReset) {
  const athletes = state.athletes || [];
  const q = (document.getElementById('authSearchInput').value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('authStatusFilter').value || '';
  const rows = athletes.filter(a => {
    const st = a.status === 'Pasif' && statusFilter !== 'Sıfırlandı' && statusFilter !== 'Kurulum Bekliyor' ? 'Pasif' : getEffectiveAuthStatus(a);
    return (!q || String(a.name || '').toLowerCase().includes(q) || String(a.accessCode || '').toLowerCase().includes(q))
      && (!statusFilter || st === statusFilter);
  });
  const pendingCount = athletes.filter(a => getEffectiveAuthStatus(a) === 'Kurulum Bekliyor').length;
  const resetCount = athletes.filter(a => getEffectiveAuthStatus(a) === 'Sıfırlandı').length;
  const passiveCount = athletes.filter(a => a.status === 'Pasif').length;
  document.getElementById('coachAuthSummary').textContent =
    `Toplam: ${athletes.length} · Pasif: ${passiveCount} · Kurulum Bekliyor: ${pendingCount} · Sıfırlandı: ${resetCount}`;
  const tbody = document.getElementById('authStatusTableBody');
  tbody.innerHTML = rows.length
    ? rows.map(a => {
        const st = getEffectiveAuthStatus(a);
        const cls = st === 'Kurulum Bekliyor' ? 'status-pending' : st === 'Sıfırlandı' ? 'status-reset' : 'status-active';
        const code = String(a.accessCode || '');
        const passive = a.status === 'Pasif';
        const pill = (c, t) => `<span class="status-pill ${c}">${escapeHtml(t)}</span>`;
        // Pasif sporcuda şifre durumu yalnızca "Aktif" değilse ayrıca yazılır
        const pills = passive ? pill('status-passive', 'Pasif') + (st !== 'Aktif' ? ' ' + pill(cls, st) : '') : pill(cls, st);
        return `<tr>
          <td>${escapeHtml(a.name)}</td>
          <td>${pills}</td>
          <td><code>${escapeHtml(code || '-')}</code>${a.activationCode ? `<div class="hint">Aktivasyon: <code>${escapeHtml(a.activationCode)}</code></div>` : ''}</td>
          <td style="display:flex;gap:4px;">
            <button type="button" class="mini success" data-wp-name="${escapeHtml(a.name)}">WP</button>
            <button type="button" class="mini" data-reset-code="${escapeHtml(code)}">Sıfırla</button>
          </td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="4" class="hint">Kayıt bulunamadı.</td></tr>';
  const authWrap = tbody.closest('.coach-table-wrap, .table-wrap');
  if (authWrap) authWrap.classList.add('auth-table-scroll');
  tbody.onclick = (e) => {
    const wpBtn = e.target.closest('button[data-wp-name]');
    if (wpBtn) return shareAccessCodeWhatsApp(athletes, wpBtn.getAttribute('data-wp-name'));
    const rstBtn = e.target.closest('button[data-reset-code]');
    if (rstBtn) return onReset(rstBtn.getAttribute('data-reset-code'));
  };
}
export function bindAuthEvents(state, { onAuthenticated, onReloadCoach }) {
  document.getElementById('authModalClose').addEventListener('click', closeAuthModal);
  document.getElementById('gateModeLogin').addEventListener('click', () => setGateMode('login'));
  document.getElementById('gateModeActivate').addEventListener('click', () => setGateMode('activate'));
  document.getElementById('gateEye').addEventListener('click', () => setPasswordVisible(document.getElementById('gatePass').type === 'password'));
  document.getElementById('gateForgot').addEventListener('click', forgotPassword);
  ['gateCode', 'gateActCode', 'gatePass', 'gatePassConfirm', 'gateHint'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); document.getElementById('gateSubmit').click(); }
    });
  });
  document.getElementById('gateSubmit').addEventListener('click', async () => {
    const submit = document.getElementById('gateSubmit');
    if (submit.disabled) return;
    const accessCode = document.getElementById('gateCode').value.trim().toUpperCase();
    const password = document.getElementById('gatePass').value;
    const confirmPass = document.getElementById('gatePassConfirm').value;
    const recoveryHint = document.getElementById('gateHint').value.trim();
    if (!accessCode || !password) return showGateError('Erişim kodu ve şifre zorunludur.');
    const idleLabel = submit.textContent;
    const busy = label => { submit.disabled = true; submit.textContent = label; };
    document.getElementById('gateMsg').classList.add('hidden');
    try {
      let role = 'athlete';
      if (gateMode === 'activate') {
        if (password.length < 6) return showGateError('Şifre en az 6 karakter olmalı.');
        if (password !== confirmPass) return showGateError('Şifreler eşleşmiyor.');
        const activationCode = document.getElementById('gateActCode').value.trim();
        if (!activationCode) return showGateError('Aktivasyon kodu zorunludur. Antrenörünüzden isteyin.');
        busy('Aktifleştiriliyor…');
        const actRes = await postJson({ action: 'activate_athlete_auth', accessCode, password, recoveryHint, activationCode });
        role = actRes.role || 'athlete';
      }
      busy('Giriş yapılıyor…');
      const remember = document.getElementById('gateRemember').checked;
      const verRes = await postJson({ action: 'verify_athlete_auth', accessCode, password, remember });
      const resolvedRole = verRes.role || role;
      const ownAthlete = (resolvedRole !== 'lifeguard' && Array.isArray(verRes.athletes) && verRes.athletes.length)
        ? verRes.athletes[0]
        : null;
      const session = {
        accessCode: verRes.accessCode || accessCode,
        role: resolvedRole,
        sessionToken: String(verRes.sessionToken || ''),
        athlete: ownAthlete,
        quizSummary: verRes.quizSummary || null,
        drylandSummary: verRes.drylandSummary || null,
        verified: true
      };
      sessionStorage.setItem(ATH_AUTH_KEY, JSON.stringify(session));
      try {
        localStorage.setItem(LAST_CODE_KEY, session.accessCode);
        // "L." ile başlayan anahtar, sunucunun uzun süreli oturum verdiğini gösterir
        if (session.sessionToken.startsWith('L.')) {
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ accessCode: session.accessCode, role: session.role, sessionToken: session.sessionToken }));
        } else localStorage.removeItem(REMEMBER_KEY);
      } catch (_) {}
      document.getElementById('gatePass').value = '';
      document.getElementById('gatePassConfirm').value = '';
      state.athleteAuth = session;
      if (Array.isArray(verRes.athletes) && verRes.athletes.length) state.athletes = verRes.athletes;
      if (verRes.quizSummary) state.quizProgress = [verRes.quizSummary];
      if (verRes.drylandSummary) state.drylandProgress = [verRes.drylandSummary];
      closeAuthModal();
      await onAuthenticated();
    } catch (e) {
      showGateError(e?.name === 'AbortError' ? 'Sunucu yanıt vermedi. Lütfen tekrar deneyin.' : e.message);
    } finally {
      submit.disabled = false;
      // Başarısızsa düğme eski yazısına döner
      if (submit.textContent.endsWith('…')) submit.textContent = idleLabel;
    }
  });
  document.getElementById('resetAuthBtn').addEventListener('click', async () => {
    const code = document.getElementById('resetCodeInput').value.trim().toUpperCase();
    if (!code) return alert('Erişim kodu girin.');
    try {
      const res = await postJson({ pin: state.pin, action: 'reset_athlete_auth', accessCode: code });
      markResetLocal(code);
      alert(`${code} için şifre sıfırlandı. Aktivasyon kodu: ${res.activationCode || '-'}`);
      await onReloadCoach();
    } catch (err) { alert(err.message); }
  });
}
