// Veli neleri görsün: ölçüm grupları için kulüp geneli anahtarlar (yalnızca antrenör)
import { escapeHtml, postJson } from './config.js';

export const VIS_GROUPS = [
  ['anthro', 'Boy ve kulaç açıklığı'],
  ['tech', 'Kulaç verimi (25 m, kulaç, SWOLF)'],
  ['hr', 'Nabız'],
  ['kick', 'Ayak ve su altı']
];
let saving = false;

export function renderParentVis(state) {
  const body = document.getElementById('visBody');
  if (!body) return;
  if (!state.parentVis) {
    body.innerHTML = '<div class="hint">Bu ayar için Code.gs güncellenmeli.</div>';
    return;
  }
  body.innerHTML = '<div class="hint">Açtığınız grubu veliler yalnızca kendi çocuğu için görür. Kilo ve BKİ hiçbir zaman gösterilmez.</div>' +
    VIS_GROUPS.map(([key, label]) =>
      `<label class="vis-row"><span>${escapeHtml(label)}</span><em>${state.parentVis[key] ? 'Açık' : 'Gizli'}</em><input type="checkbox" data-vis="${key}" ${state.parentVis[key] ? 'checked' : ''} ${saving ? 'disabled' : ''}></label>`).join('');
}

export function bindParentVis(state) {
  document.getElementById('visCard')?.addEventListener('change', async e => {
    const input = e.target.closest('input[data-vis]');
    if (!input || saving || !state.parentVis) return;
    const session = state.coachSession || 0;
    saving = true;
    renderParentVis(state);
    try {
      const res = await postJson({ action: 'set_parent_vis', pin: state.pin, key: input.dataset.vis, value: input.checked }, 30000);
      if (session === (state.coachSession || 0)) state.parentVis = res.parentVis;
    } catch (err) {
      alert(`Ayar kaydedilemedi: ${err.message}. Kartı kontrol edin.`);
    } finally {
      saving = false;
      renderParentVis(state);
    }
  });
}
