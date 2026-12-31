import { API_URL, ATT_DRAFT_KEY, deviceToken, escapeHtml, fetchWithTimeout, handleSessionExpired, postJson, todayIso } from './config.js';
import { holidayOn } from './holidays.js';
import { downloadXlsx } from './xlsx.js';

const DAY_NAMES_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function normKey(val) {
  return String(val || '').trim().toLocaleUpperCase('tr-TR');
}

function parseProgramDays(raw) {
  return String(raw || '')
    .split(/[,\n;]+/)
    .map(part => part.trim().toLocaleLowerCase('tr-TR'))
    .filter(Boolean);
}

function getTurkishDayName(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return DAY_NAMES_TR[d.getDay()] || '';
}

function athleteHasProgramDay(athlete, dayName) {
  if (!dayName) return true;
  const raw = String(athlete?.programDays || athlete?.ProgramGunleri || '').trim();
  if (!raw) return true;
  const days = parseProgramDays(raw);
  return days.includes(dayName.toLocaleLowerCase('tr-TR'));
}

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
    if (card.parentElement !== coachPanel) coachPanel.insertBefore(card, coachPanel.querySelector('.add-athlete-row'));
    mount.classList.add('hidden');
  }
}

export async function fetchAttendanceForDate(state, dateStr) {
  if (!canTakeAttendance(state)) return null;
  let url = `${API_URL}?action=attendance&date=${encodeURIComponent(dateStr)}&_t=${Date.now()}`;
  if (state.mode === 'coach' && state.pin) {
    url += `&pin=${encodeURIComponent(state.pin)}&device=${encodeURIComponent(deviceToken())}`;
  } else if (isLifeguardSession(state)) {
    url += `&staffCode=${encodeURIComponent(state.athleteAuth.accessCode)}&sessionToken=${encodeURIComponent(state.athleteAuth.sessionToken || '')}`;
  } else {
    return null;
  }
  const res = await fetchWithTimeout(url, { cache: 'no-store' });
  const data = await res.json();
  if (handleSessionExpired(data)) return null;
  if (!data || !data.ok || !Array.isArray(data.records)) return null;
  const map = {};
  data.records.forEach(r => {
    const key = normKey(r.accessCode || r.name || '');
    if (key) map[key] = r.status || 'Var';
  });
  return map;
}

function getFilteredAthletes(state, dateStr, yearVal, showAllDays = false) {
  const dayName = getTurkishDayName(dateStr);
  return (state.athletes || []).filter(a => {
    if (yearVal && String(a.birthYear) !== yearVal) return false;
    if (!showAllDays && !athleteHasProgramDay(a, dayName)) return false;
    return true;
  });
}

export function renderCoachAttendanceDraft(state) {
  syncAttendanceMount(state);
  const athletes = state.athletes || [];
  const dateInput = document.getElementById('attDateInput');
  if (!dateInput) return;
  if (!dateInput.value) dateInput.value = todayIso();
  const dateStr = dateInput.value;
  const dayName = getTurkishDayName(dateStr);

  const yearSel = document.getElementById('attYearFilter');
  const curYear = yearSel ? yearSel.value : '';
  if (yearSel) {
    const years = [...new Set(athletes.map(a => a.birthYear).filter(Boolean))].sort((a, b) => b - a);
    yearSel.innerHTML = '<option value="">Tüm Yıllar</option>' + years.map(y => `<option ${String(y) === curYear ? 'selected' : ''}>${y}</option>`).join('');
  }

  const dayDraft = (getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {};
  const filtered = getFilteredAthletes(state, dateStr, curYear, false);
  const statuses = ['Var', 'Geç', 'Yok', 'İzinli'];

  const counts = { Var: 0, Geç: 0, Yok: 0, İzinli: 0 };
  filtered.forEach(a => {
    const st = dayDraft[normKey(a.accessCode || a.name)] || 'Var';
    if (counts[st] !== undefined) counts[st]++;
  });

  const summaryEl = document.getElementById('attDraftSummary');
  if (summaryEl) {
    const presentCount = counts.Var + counts.Geç;
    summaryEl.textContent = `${dayName ? dayName + ' · ' : ''}${presentCount}/${filtered.length} Katılım (Var:${counts.Var} Geç:${counts.Geç} Yok:${counts.Yok} İzinli:${counts.İzinli})`;
  }

  const listEl = document.getElementById('attDraftList');
  if (!listEl) return;
  // Tatilde liste ve kayıt kapalıdır; yanlışlıkla herkes "Var" yazılmaz
  const holiday = holidayOn(state, dateStr);
  ['attMarkAllPresentBtn', 'attSaveDraftBtn', 'attSaveSheetsBtn'].forEach(id => document.getElementById(id)?.classList.toggle('hidden', Boolean(holiday)));
  if (holiday) {
    if (summaryEl) summaryEl.textContent = 'Tatil';
    listEl.innerHTML = `<div class="att-holiday"><b>🎉 ${escapeHtml(holiday)}</b><span>${dateStr === todayIso() ? 'Bugün' : 'Bu gün'} ders yok, yoklama kapalı.</span>` +
      (state.mode === 'coach' ? `<button type="button" data-hol-open="${dateStr}">Bu gün ders var</button>` : '<span>Ders yapılacaksa antrenör açabilir.</span>') + '</div>';
    return;
  }
  listEl.innerHTML = filtered.length
    ? filtered.map(a => {
        const key = normKey(a.accessCode || a.name);
        const cur = dayDraft[key] || 'Var';
        return `<div class="att-row">
          <div><strong>${escapeHtml(a.name)}</strong> <span class="hint">(${a.birthYear})</span></div>
          <div class="att-seg">
            ${statuses.map(st => `<button type="button" class="mini ${cur === st ? 'active' : ''}" data-att-key="${escapeHtml(key)}" data-att-status="${st}">${st}</button>`).join('')}
          </div>
        </div>`;
      }).join('')
    : '<span class="hint">Bu gün için programda sporcu bulunamadı.</span>';
}

export function bindAttendanceEvents(state, { onSaved }) {
  const listEl = document.getElementById('attDraftList');
  if (listEl) {
    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-att-key][data-att-status]');
      if (!btn) return;
      const dateStr = document.getElementById('attDateInput').value || todayIso();
      const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
      dayDraft[normKey(btn.getAttribute('data-att-key'))] = btn.getAttribute('data-att-status');
      saveAttendanceDraft(dateStr, dayDraft);
      renderCoachAttendanceDraft(state);
    });
  }

  const dateInput = document.getElementById('attDateInput');
  if (dateInput) {
    dateInput.addEventListener('change', async () => {
      const dateStr = dateInput.value || todayIso();
      renderCoachAttendanceDraft(state);
      const drafts = getAttendanceDrafts();
      if (drafts[dateStr]?.records && Object.keys(drafts[dateStr].records).length) return;
      try {
        const remoteMap = await fetchAttendanceForDate(state, dateStr);
        if (remoteMap && Object.keys(remoteMap).length) {
          saveAttendanceDraft(dateStr, remoteMap);
          renderCoachAttendanceDraft(state);
        }
      } catch (_) {}
    });
  }

  const yearSel = document.getElementById('attYearFilter');
  if (yearSel) yearSel.addEventListener('change', () => renderCoachAttendanceDraft(state));

  const markAllBtn = document.getElementById('attMarkAllPresentBtn');
  if (markAllBtn) {
    markAllBtn.addEventListener('click', () => {
      const dateStr = document.getElementById('attDateInput').value || todayIso();
      const curYear = document.getElementById('attYearFilter').value;
      const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
      getFilteredAthletes(state, dateStr, curYear, false).forEach(a => {
        dayDraft[normKey(a.accessCode || a.name)] = 'Var';
      });
      saveAttendanceDraft(dateStr, dayDraft);
      renderCoachAttendanceDraft(state);
    });
  }

  const loadBtn = document.getElementById('attLoadDateBtn');
  if (loadBtn) {
    loadBtn.addEventListener('click', async () => {
      if (!canTakeAttendance(state)) return alert('Yoklama yüklemek için yetkili oturum gerekli.');
      const dateStr = document.getElementById('attDateInput').value || todayIso();
      loadBtn.disabled = true;
      try {
        const remoteMap = await fetchAttendanceForDate(state, dateStr);
        if (remoteMap && Object.keys(remoteMap).length) {
          saveAttendanceDraft(dateStr, remoteMap);
          renderCoachAttendanceDraft(state);
          alert(`${dateStr} kayıtlı yoklaması Sheets'ten yüklendi.`);
          return;
        }
      } catch (_) {} finally { loadBtn.disabled = false; }
      renderCoachAttendanceDraft(state);
      alert(`${dateStr} için cihazdaki taslak (varsa) yüklendi.`);
    });
  }

  const saveDraftBtn = document.getElementById('attSaveDraftBtn');
  if (saveDraftBtn) {
    saveDraftBtn.addEventListener('click', () => {
      const dateStr = document.getElementById('attDateInput').value || todayIso();
      const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
      getFilteredAthletes(state, dateStr, '', false).forEach(a => {
        const k = normKey(a.accessCode || a.name);
        if (!dayDraft[k]) dayDraft[k] = 'Var';
      });
      saveAttendanceDraft(dateStr, dayDraft);
      renderCoachAttendanceDraft(state);
      alert(`${dateStr} yoklama taslağı cihazda kaydedildi.`);
    });
  }

  const saveSheetsBtn = document.getElementById('attSaveSheetsBtn');
  if (saveSheetsBtn) {
    saveSheetsBtn.addEventListener('click', async () => {
      if (!canTakeAttendance(state)) return alert('Yoklama kaydetmek için Antrenör veya Cankurtaran girişi gerekli.');
      const dateStr = document.getElementById('attDateInput').value || todayIso();
      if (holidayOn(state, dateStr)) return;
      const dayDraft = { ...((getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {}) };
      const list = getFilteredAthletes(state, dateStr, '', false);
      const records = list.map(a => {
        const key = normKey(a.accessCode || a.name);
        const status = dayDraft[key] || 'Var';
        dayDraft[key] = status;
        return { accessCode: a.accessCode || key, name: a.name, birthYear: a.birthYear || '', status };
      });
      saveAttendanceDraft(dateStr, dayDraft);
      saveSheetsBtn.disabled = true;
      try {
        const payload = state.mode === 'coach' && state.pin
          ? { pin: state.pin, action: 'bulk_attendance', date: dateStr, records }
          : { staffCode: state.athleteAuth.accessCode, sessionToken: state.athleteAuth.sessionToken || '', action: 'bulk_attendance', date: dateStr, records };
        const res = await postJson(payload);
        alert(`${dateStr} yoklaması Google Sheets'e kaydedildi/güncellendi (${res.savedCount || records.length} sporcu).`);
        await onSaved();
      } catch (err) {
        alert(`Taslak cihazda güvende, ancak Sheets kaydı başarısız: ${err.message}`);
      } finally {
        saveSheetsBtn.disabled = false;
      }
    });
  }

  const exportCsvBtn = document.getElementById('attExportCsvBtn');
  if (exportCsvBtn) {
    exportCsvBtn.textContent = 'Excel İndir';
    exportCsvBtn.addEventListener('click', async () => {
      const dateStr = document.getElementById('attDateInput').value || todayIso();
      const dayDraft = (getAttendanceDrafts()[dateStr] && getAttendanceDrafts()[dateStr].records) || {};
      // Başka cihazdan girilen yoklama da dosyaya girsin diye kayıtlı olan okunur
      let remote = null;
      exportCsvBtn.disabled = true;
      try { remote = await fetchAttendanceForDate(state, dateStr); } catch (_) {} finally { exportCsvBtn.disabled = false; }
      if (!remote && !Object.keys(dayDraft).length) return alert('Kayıtlı yoklama okunamadı. İnternet bağlantısını kontrol edip tekrar deneyin.');
      const rows = [['Tarih', 'Ad Soyad', 'Doğum Yılı', 'Erişim Kodu', 'Program Günleri', 'Durum']];
      getFilteredAthletes(state, dateStr, '', false).forEach(a => {
        const k = normKey(a.accessCode || a.name);
        rows.push([dateStr.split('-').reverse().join('.'), a.name, a.birthYear || '', a.accessCode || '', a.programDays || '', remote?.[k] || dayDraft[k] || 'Girilmedi']);
      });
      downloadXlsx(`yuzme-yoklama-${dateStr}.xlsx`, rows, [12, 30, 11, 16, 24, 11]);
    });
  }
}
