// Analiz ekranının hesapları (ekrandan bağımsız)
import { kickRatio } from './kick.js';

export const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const HR_100M_FROM = '2026-12-30';
const num = v => (Number(v) > 0 ? Number(v) : null);
export const secOf = text => {
  const m = String(text || '').match(/^(\d{2}):(\d{2}\.\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// 25 m süre + kulaçtan türeyen değerler
export function techMetrics(e) {
  if (!e) return null;
  const time = num(e.pool25TimeSec), strokes = num(e.strokes25);
  return {
    date: e.date || '', stroke: e.stroke || 'Serbest', push: e.pushType || 'duvar', time, strokes,
    tempo: time && strokes ? Math.round(strokes * 60 / time) : null,
    dps: strokes ? round(25 / strokes) : null,
    swolf: time && strokes ? round(time + strokes, 1) : null,
    speed: time ? round(25 / time) : null
  };
}

// Kayıt yoksa sporcu kartındaki son değerler kullanılır
function techEntries(hist, science) {
  if (hist?.tech?.length) return hist.tech;
  if (!science || (!num(science.pool25TimeSec) && !num(science.strokes25))) return [];
  return [{ ...science, date: science.measuredAt || '' }];
}

export function strokesOf(hist, science) {
  return [...new Set(techEntries(hist, science).map(e => e.stroke || 'Serbest'))];
}

export function analyse(athlete, science, hist, wantedStroke) {
  const tech = techEntries(hist, science).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const strokes = strokesOf(hist, science);
  const stroke = strokes.includes(wantedStroke) ? wantedStroke
    : strokes.includes('Serbest') ? 'Serbest' : (tech.at(-1)?.stroke || 'Serbest');
  const mine = tech.filter(e => (e.stroke || 'Serbest') === stroke);
  const last = mine.at(-1);
  // Karşılaştırma yalnızca aynı çıkış tipiyle yapılır
  const before = last && mine.filter(e => e !== last && (e.pushType || 'duvar') === (last.pushType || 'duvar')).at(-1);
  const cur = techMetrics(last), prev = techMetrics(before);

  const kicks = (hist?.kicks || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  const kickLast = kicks.filter(k => num(k.kickSec)).at(-1);
  const free = tech.filter(e => (e.stroke || 'Serbest') === 'Serbest' && num(e.pool25TimeSec)).at(-1);
  const ratio = kickLast && free ? kickRatio(kickLast.kickSec, { pool25TimeSec: free.pool25TimeSec, stroke: 'Serbest' }) : null;
  const uw = kicks.filter(k => num(k.underwaterM));

  const splits = (hist?.splits || []).map(s => {
    const total = secOf(s.value), first = secOf(s.split);
    return total && first && first < total ? { date: s.date, event: s.event, diff: round(total - 2 * first) } : null;
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  const split = splits.filter(s => s.event === '100ser').at(-1) || splits.at(-1) || null;
  const splitPrev = split && splits.filter(s => s.event === split.event && s.date < split.date).at(-1) || null;

  const hr = (hist?.hr?.length ? hist.hr
    : science && num(science.maxHr200) && num(science.recHr1m) ? [{ ...science, date: science.measuredAt || '' }] : [])
    .filter(e => num(e.maxHr200) && num(e.recHr1m))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map(e => ({ date: e.date, drop: Math.round(e.maxHr200 - e.recHr1m) }));
  // 30.12.2026'dan önceki nabız testleri 200 m, sonrakiler 100 m: ikisi birbiriyle karşılaştırılmaz
  const hrLast = hr.at(-1);
  const hrBefore = hr.filter(e => e !== hrLast && (e.date >= HR_100M_FROM) === (hrLast?.date >= HR_100M_FROM)).at(-1);

  const anthro = science?.anthro || {};
  const att = hist?.att && hist.att.total ? { ...hist.att, pct: Math.round(hist.att.came * 100 / hist.att.total) } : null;

  return {
    name: athlete?.name || '', stroke, strokes, cur, prev, ratio,
    underwater: uw.at(-1)?.underwaterM ?? null, underwaterPrev: uw.at(-2)?.underwaterM ?? null,
    split, splitPrev, hr: hrLast?.drop ?? null, hrPrev: hrBefore?.drop ?? null,
    height: num(anthro.heightCm), heightPrev: num(anthro.prev?.heightCm), att
  };
}

// Kısa yorum: elle tutulan süredeki hata payı yüzünden 0,3 sn altındaki fark "aynı" sayılır
export function comments(r) {
  const out = [];
  const { cur, prev } = r;
  if (cur && cur.time && cur.strokes && prev && prev.time && prev.strokes) {
    const dt = round(cur.time - prev.time), ds = cur.strokes - prev.strokes;
    const time = dt <= -0.3 ? -1 : dt >= 0.3 ? 1 : 0;
    const n = ds <= -1 ? -1 : ds >= 1 ? 1 : 0;
    out.push({
      '-1-1': '✅ Daha az kulaçla daha hızlı yüzüyor: kulaç boyu uzamış.',
      '-10': '✅ Aynı kulaç sayısıyla daha hızlı.',
      '-11': '✅ Hızlanmış; hız tempodan geliyor. 👉 Kulaç boyunun kısalmasına dikkat.',
      '0-1': '✅ Aynı sürede daha az kulaç: su tutuşu gelişmiş.',
      '00': 'Son ölçüme göre belirgin fark yok.',
      '01': '👉 Aynı süre için daha çok kulaç: su tutuşuna bakın.',
      '1-1': '👉 Kulaç azalmış ama süre uzamış: fazla süzülüyor olabilir, tempoya bakın.',
      '10': '⚠️ Süre uzamış: yorgunluk ya da teknik kontrol edilmeli.',
      '11': '⚠️ Süre uzamış, kulaç artmış: su tutuşu ve vücut pozisyonuna bakın.'
    }[`${time}${n}`]);
  } else if (cur && cur.time && cur.strokes) {
    out.push('İlk ölçüm: karşılaştırma bir sonraki ölçümde.');
  }
  if (r.ratio && r.ratio.ratio > 1.6) out.push('👉 Ayak vuruşu zayıf: bilek esnekliği ve kalçadan vuruş çalışılmalı.');
  if (r.split && r.splitPrev) {
    const d = round(r.split.diff - r.splitPrev.diff);
    if (d >= 1) out.push('⚠️ 100 m’nin ikinci yarısındaki düşüş artmış: dayanıklılık ve tempo ayarı.');
    else if (d <= -1) out.push('✅ 100 m’de tempo dengesi düzelmiş.');
  }
  if (r.hr !== null && r.hr < 0) out.push('⚠️ Nabız değerleri tutarsız, yeniden ölçün.');
  if (r.att && r.att.total >= 4 && r.att.pct < 60) out.push('⚠️ Katılım düşük: değişimi bununla birlikte değerlendirin.');
  return out;
}

// Aynı stilde, doğum yılı en çok 1 fark eden en az 3 takım arkadaşının ortanca değeri
export function peerMedians(results, meYear) {
  const near = results.filter(x => x.year && meYear && Math.abs(x.year - meYear) <= 1);
  const median = pick => {
    const v = near.map(x => pick(x.r)).filter(n => n > 0).sort((a, b) => a - b);
    if (v.length < 4) return null; // kendisi + en az 3 kişi
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  };
  return { dps: median(r => r.cur?.dps), tempo: median(r => r.cur?.tempo), underwater: median(r => r.underwater) };
}

// Zayıf görünen değerler: neden önemli ve ne çalışmalı
export function advice(r, peers = {}) {
  const out = [];
  const tr = n => String(round(n, 2)).replace('.', ',');
  const add = (area, title, why, work) => out.push({ area, title, why, work });
  const c = r.cur;
  if (c?.dps && peers.dps && c.dps < peers.dps * 0.9) add('tech', `Kulaç boyu kısa: ${tr(c.dps)} m (yaş grubu ${tr(peers.dps)} m)`,
    'Her kulaçta daha az yol alıyor; suyu tam tutamıyor ya da vücudu suda fren yapıyor olabilir.',
    ['Yakalamalı yüzüş (catch-up) 4×25 m', 'Yumruk kapalı 25 m, ardından açık elle 25 m (4 tur)', 'Kulaç sayarak 4×25 m: her seferinde 1-2 kulaç azaltmayı dene']);
  if (c?.tempo && peers.tempo && c.tempo < peers.tempo * 0.9 && !(c.dps && peers.dps && c.dps > peers.dps * 1.1)) add('tech', `Tempo düşük: ${c.tempo} /dk (yaş grubu ${Math.round(peers.tempo)})`,
    'Kollar arasında bekleme uzun olabilir.',
    ['6×25 m: her tekrarda tempoyu biraz artır, tekniği bozma', 'Kısa mesafe hızlı yüzüş: 8×15 m, tam dinlenmeyle']);
  if (r.ratio && r.ratio.ratio > 1.6) add('kick', `Ayak vuruşu zayıf: oran ${tr(r.ratio.ratio)} (hedef 1,6 ve altı)`,
    'Ayak yeterince itmiyor; kalça batar ve kollar daha çok yorulur.',
    ['Tahtayla ayak 6×25 m, arada 20 sn dinlenme', 'Yan yatarak ayak 4×25 m', 'Dikey ayak 4×20 sn (derin suda, gözetim altında)', 'Karada ayak bileği esnetme']);
  if (r.underwater && peers.underwater && r.underwater < peers.underwater * 0.8) add('kick', `Su altı mesafesi kısa: ${tr(r.underwater)} m (yaş grubu ${tr(peers.underwater)} m)`,
    'Duvar itişindeki hızı çabuk kaybediyor.',
    ['Ok pozisyonunda duvar itişi 8 tekrar', 'İtişten sonra 3-5 yunus vuruşu, 6×15 m', 'Nefes tutma yarışı yaptırmayın; her tekrar arası rahatça nefes alsın']);
  if (r.split && r.splitPrev && r.split.diff - r.splitPrev.diff >= 1) add('tech', '100 m’de ikinci yarı düşüşü artmış',
    'İlk yarıda fazla yükleniyor ya da dayanıklılık yetmiyor.', ['4×50 m: ikinci 25 m ilkinden hızlı', '100 m’yi eşit tempoda 3 tekrar']);
  if (r.hr !== null && r.hr >= 0 && r.hr < 25) add('hr', `Nabız yavaş düşüyor: 1 dk’da ${r.hr} (uygulama hedefi 25)`,
    'Toparlanma yavaş. Yorgunluk, uykusuzluk, hastalık ya da sayım hatası da olabilir.',
    ['Önce başka bir gün yeniden ölçün', 'Rahat tempoda uzun yüzüş: 4×100 m', 'Sürekli düşük kalırsa ailesine bilgi verin']);
  return out;
}
