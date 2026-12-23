import { API_URL, ATT_DRAFT_KEY, csvEscape, escapeHtml, fetchWithTimeout, postJson, todayIso, triggerDownload } from './config.js';

export function getAttendanceDrafts() {
  try { return JSON.parse(localStorage.getItem(ATT_DRAFT_KEY) || '{}'); } catch (e) { return {}; }
}
export function saveAttendanceDraft(dateStr, records) {
  const drafts = getAttendanceDrafts();
  drafts[dateStr] = { updatedAt: new Date().toISOString(), records };
  localStorage.setItem(ATT_DRAFT_KEY, JSON.stringify(drafts));
}
export function isLifeguardSession(state) {
  return state.mode !== 'coach' && Boolean(state.athleteAuth && state.athleteAuth.verified) && state.athleteAuth.role === 'lifeguard';
}
export function canTakeAttendance(state) {
  return state.mode === 'coach' || isLifeguardSession(state);
}
export function syncAttendanceMount(state) {
  const card = document.getElementById('attendanceCard');
  const mount = document.getElementById('lifeguardAttendanceMount');
  const coachPanel = document.getElementById('coachPanel');
  if (!card || !mount || !coachPanel) return;
  if (isLifeguardSession(state)) {
    if (card.parentElement !== mount) mount.appendChild(card);
    mount.classList.remove('hidden');
  } else {
    if (card.parentElement !== coachPanel) coachPanel.prepend(card);
    mount.classList.add('hidden');
  }
}
export function renderCoachAttendanceDraft(state) {
  syncAttendanceMount(state);
  const athletes = state.athletes || [];
  const dateInput = document.getElementById('attDateInput');
  if (!dateInput.value) dateInput.value = todayIso();
  const dateStr = dateInput.value;

  const yearSel = document.getElementById('attYearFilter');
  const curYear = yearSel.value;
  const years = [...new Set(athletes.map(a => a.birthYear).filter(Boolean))].sort((a, b) => b - a);
  yearSel.innerHTML = '<option value="">Tüm Yıllar</option>' + years.map(y => `<option ${String(y) === curYear ? 'selected' : ''}>${y}</option>`).join('');

  const dayDraft = (getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {};
  const filtered = athletes.filter(a => !curYear || String(a.birthYear) === curYear);
  const statuses = ['Var', 'Geç', 'Yok', 'İzinli'];

  let presentCount = 0;
  filtered.forEach(a => {
    const st = dayDraft[String(a.accessCode || a.name)] || 'Var';
    if (st === 'Var' || st === 'Geç') presentCount++;
  });
  document.getElementById('attDraftSummary').textContent = `${presentCount}/${filtered.length} Katılım`;

  document.getElementById('attDraftList').innerHTML = filtered.length
    ? filtered.map(a => {
        const key = String(a.accessCode || a.name);
        const cur = dayDraft[key] || 'Var';
        return `<div class="att-row">
          <div><strong>${escapeHtml(a.name)}</strong> <span class="hint">(${a.birthYear} · ${escapeHtml(a.accessCode || '-')})</span></div>
          <div class="att-seg">
            ${statuses.map(st => `<button type="button" class="mini ${cur === st ? 'active' : ''}" data-att-key="${escapeHtml(key)}" data-att-status="${st}">${st}</button>`).join('')}
          </div>
        </div>`;
      }).join('')
    : '<span class="hint">Sporcu bulunamadı.</span>';
}
export function bindAttendanceEvents(state, { onSaved }) {
  document.getElementById('attDraftList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-att-key][data-att-status]');
    if (!btn) return;
    const dateStr = document.getElementById('attDateInput').value || todayIso();
    const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
    dayDraft[btn.getAttribute('data-att-key')] = btn.getAttribute('data-att-status');
    saveAttendanceDraft(dateStr, dayDraft);
    renderCoachAttendanceDraft(state);
  });
  document.getElementById('attDateInput').addEventListener('change', () => renderCoachAttendanceDraft(state));
  document.getElementById('attYearFilter').addEventListener('change', () => renderCoachAttendanceDraft(state));
  document.getElementById('attMarkAllPresentBtn').addEventListener('click', () => {
    const dateStr = document.getElementById('attDateInput').value || todayIso();
    const curYear = document.getElementById('attYearFilter').value;
    const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
    (state.athletes || []).forEach(a => {
      if (curYear && String(a.birthYear) !== curYear) return;
      dayDraft[String(a.accessCode || a.name)] = 'Var';
    });
    saveAttendanceDraft(dateStr, dayDraft);
    renderCoachAttendanceDraft(state);
  });
  document.getElementById('attLoadDateBtn').addEventListener('click', async () => {
    if (!canTakeAttendance(state)) return alert('Yoklama yüklemek için yetkili oturum gerekli.');
    const dateStr = document.getElementById('attDateInput').value || todayIso();
    const btn = document.getElementById('attLoadDateBtn');
    btn.disabled = true;
    try {
      let url = `${API_URL}?action=attendance&date=${encodeURIComponent(dateStr)}&_t=${Date.now()}`;
      if (state.mode === 'coach' && state.pin) url += `&pin=${encodeURIComponent(state.pin)}`;
      else if (isLifeguardSession(state)) url += `&staffCode=${encodeURIComponent(state.athleteAuth.accessCode)}&staffHash=${encodeURIComponent(state.athleteAuth.staffHash || '')}`;
      const res = await fetchWithTimeout(url, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.records) && data.records.length) {
        const map = {};
        data.records.forEach(r => { const k = String(r.accessCode || r.name || ''); if (k) map[k] = r.status || 'Var'; });
        saveAttendanceDraft(dateStr, map);
        renderCoachAttendanceDraft(state);
        alert(`${dateStr} kayıtlı yoklaması Sheets'ten yüklendi.`);
        return;
      }
    } catch (_) {} finally { btn.disabled = false; }
    renderCoachAttendanceDraft(state);
    alert(`${dateStr} için cihazdaki taslak (varsa) yüklendi.`);
  });
  document.getElementById('attSaveDraftBtn').addEventListener('click', () => {
    const dateStr = document.getElementById('attDateInput').value || todayIso();
    const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
    (state.athletes || []).forEach(a => { const k = String(a.accessCode || a.name); if (!dayDraft[k]) dayDraft[k] = 'Var'; });
    saveAttendanceDraft(dateStr, dayDraft);
    alert(`${dateStr} yoklama taslağı cihazda kaydedildi.`);
  });
  document.getElementById('attSaveSheetsBtn').addEventListener('click', async () => {
    if (!canTakeAttendance(state)) return alert('Yoklama kaydetmek için Antrenör veya Cankurtaran girişi gerekli.');
    const dateStr = document.getElementById('attDateInput').value || todayIso();
    const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
    const records = (state.athletes || []).map(a => {
      const key = String(a.accessCode || a.name);
      const status = dayDraft[key] || 'Var';
      dayDraft[key] = status;
      return { accessCode: a.accessCode || key, name: a.name, birthYear: a.birthYear || '', status };
    });
    saveAttendanceDraft(dateStr, dayDraft);
    const btn = document.getElementById('attSaveSheetsBtn');
    btn.disabled = true;
    try {
      const payload = state.mode === 'coach' && state.pin
        ? { pin: state.pin, action: 'bulk_attendance', date: dateStr, records }
        : { staffCode: state.athleteAuth.accessCode, staffHash: state.athleteAuth.staffHash || '', action: 'bulk_attendance', date: dateStr, records };
      const res = await postJson(payload);
      alert(`${dateStr} yoklaması Google Sheets'e kaydedildi/güncellendi (${res.savedCount || records.length} sporcu).`);
      await onSaved();
    } catch (err) { alert(`Taslak cihazda güvende, ancak Sheets kaydı başarısız: ${err.message}`); }
    finally { btn.disabled = false; }
  });
  document.getElementById('attExportCsvBtn').addEventListener('click', () => {
    const dateStr = document.getElementById('attDateInput').value || todayIso();
    const dayDraft = (getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {};
    const lines = [['Tarih', 'Ad Soyad', 'Doğum Yılı', 'Erişim Kodu', 'Durum'].map(csvEscape).join(';')];
    (state.athletes || []).forEach(a => {
      const k = String(a.accessCode || a.name);
      lines.push([dateStr, a.name, a.birthYear || '', a.accessCode || '', dayDraft[k] || 'Var'].map(csvEscape).join(';'));
    });
    triggerDownload(`yuzme-yoklama-${dateStr}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8;');
  });
}
