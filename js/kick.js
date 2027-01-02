// Ayak vuruşu ve su altı: 4 hafta kuralı ve ayak oranı
export const KICK_WAIT_DAYS = 28;
const DAY = 86400000;
const toTime = d => Date.parse(`${d}T00:00:00Z`);
export const shortDate = d => String(d).split('-').reverse().join('.');

export const nextKickDay = last => new Date(toTime(last) + KICK_WAIT_DAYS * DAY).toISOString().slice(0, 10);

// Aynı gün düzeltme serbesttir; 1–27 gün arayla yeni ölçüm kabul edilmez. Kilitliyse açılacağı tarih döner
export function lockedUntil(last, date) {
  if (!last) return '';
  const gap = Math.abs(toTime(date) - toTime(last)) / DAY;
  return gap > 0 && gap < KICK_WAIT_DAYS ? nextKickDay(last) : '';
}

// Başlangıç basamağı: henüz derecesi ve 25 m yüzme ölçümü olmayan çocuk. Ölçütü 25 m tahtalı ayaktır
export const isStarter = (athlete, science, hist) => !(Number(science?.pool25TimeSec) > 0)
  && !(hist?.tech || []).some(e => Number(e.pool25TimeSec) > 0)
  && !Object.values(athlete?.pbs || {}).some(v => /[1-9]/.test(String(v || '')));

// Ayak oranı = 25 m ayak süresi ÷ 25 m serbest süresi
export function kickRatio(kickSec, science) {
  const free = Number(science?.pool25TimeSec);
  if (!kickSec || !free || (science.stroke && science.stroke !== 'Serbest')) return null;
  const ratio = Math.round(kickSec / free * 100) / 100;
  const [label, cls] = ratio < 1.4 ? ['Güçlü', 'ok'] : ratio <= 1.6 ? ['Normal', 'ok'] : ['Geliştirilmeli', 'warn'];
  return { ratio, label, cls, free, text: `Ayak oranı ${ratio.toFixed(2).replace('.', ',')} · ${label}` };
}
