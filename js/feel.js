// Ders sonrası dokunuşu: sporcu derse geldiği gün tek dokunuşla yazar, yalnızca antrenör görür
import { escapeHtml, handleSessionExpired, postJson } from './config.js';

const FEELS = [[3, '😀', 'Harikaydı'], [2, '🙂', 'İyiydi'], [1, '😓', 'Zorlandım']];
let thanksFor = '';

export function renderFeel(state) {
  const mount = document.getElementById('feelMount');
  if (mount) {
    const code = String(state.athleteAuth?.accessCode || '');
    const athlete = state.mode !== 'coach' && state.athleteAuth?.role !== 'lifeguard' && code;
    const ask = athlete && state.live && state.feel?.ask;
    const thanks = athlete && thanksFor === code;
    mount.classList.toggle('hidden', !ask && !thanks);
    mount.innerHTML = thanks
      ? '<div class="card feel-card"><strong>👍 Teşekkürler, antrenörüne iletildi.</strong></div>'
      : ask
        ? '<div class="card feel-card"><strong>🏊 Bugünkü ders nasıldı?</strong><div class="feel-row">' +
          FEELS.map(([v, icon, label]) => `<button type="button" data-feel="${v}"><i>${icon}</i>${label}</button>`).join('') +
          '</div></div>'
        : '';
  }

  const box = document.getElementById('feelSummary');
  if (!box) return;
  const sum = state.mode === 'coach' ? state.feelSummary : null;
  box.classList.toggle('hidden', !sum);
  if (!sum) { box.innerHTML = ''; return; }
  const nameOf = c => (state.athletes || []).find(a => String(a.accessCode || '').toUpperCase() === c)?.name || c;
  const total = sum.counts[3] + sum.counts[2] + sum.counts[1];
  box.innerHTML = `<strong>💬 Ders sonrası · ${escapeHtml(sum.date.split('-').reverse().join('.'))}</strong>` +
    `<div class="hint">😀 ${sum.counts[3]} &nbsp; 🙂 ${sum.counts[2]} &nbsp; 😓 ${sum.counts[1]} &nbsp;·&nbsp; ${total} cevap</div>` +
    sum.hard.map(h => `<div class="feel-line"><span>${escapeHtml(nameOf(h.code))}</span><span>😓${h.streak > 1 ? ` üst üste ${h.streak} ders` : ''}</span></div>`).join('');
}

export function bindFeel(state) {
  document.getElementById('feelMount')?.addEventListener('click', async e => {
    const button = e.target.closest('[data-feel]');
    if (!button) return;
    const buttons = [...button.parentElement.children];
    buttons.forEach(b => { b.disabled = true; });
    const code = String(state.athleteAuth?.accessCode || '');
    try {
      const res = await postJson({ action: 'save_feel', accessCode: code, sessionToken: state.athleteAuth.sessionToken || '', value: Number(button.dataset.feel) }, 30000);
      if (handleSessionExpired(res)) return;
      if (!res.ok) throw new Error(res.error || 'Kaydedilemedi');
      state.feel = { ask: false };
      thanksFor = code;
      renderFeel(state);
    } catch (_) {
      buttons.forEach(b => { b.disabled = false; });
      alert('Gönderilemedi. İnternet bağlantısını kontrol edip tekrar dokunun.');
    }
  });
}
