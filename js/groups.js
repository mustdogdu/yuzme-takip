// Gruplar ve sıralama: Sporcular, Toplu Ölçüm ve Program Günleri aynı kuralı kullanır
export const WEEK = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const low = s => String(s || '').trim().toLocaleLowerCase('tr-TR');

export const parseDays = raw => String(raw || '').split(/[,\n;]+/).map(low).filter(Boolean);
// Performans grubu: program günlerinde Çarşamba ya da Perşembe yazan sporcu
export const isPerformance = a => /çarşamba|perşembe/.test(low(a.programDays));

export function pickOptionsHtml(athletes, current) {
  const perf = athletes.filter(isPerformance).length;
  return [['', 'Tümü'], ['name', 'İsme göre (A-Z)'], ['year', 'Doğum yılına göre'],
    ['perf', `Performans (${perf})`], ['mid', `Orta Seviye (${athletes.length - perf})`]]
    .map(([v, label]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${label}</option>`).join('');
}

// Doğum yılında küçük yaş üstte; aynı yıl içinde ve diğer seçimlerde isim sırası. "Tümü" gelen sırayı korur.
export function applyPick(athletes, pick) {
  const list = athletes.filter(a => (pick !== 'perf' || isPerformance(a)) && (pick !== 'mid' || !isPerformance(a)));
  if (pick) {
    list.sort((a, b) => (pick === 'year' ? (Number(b.birthYear) || 0) - (Number(a.birthYear) || 0) : 0)
      || String(a.name).localeCompare(String(b.name), 'tr'));
  }
  return list;
}
