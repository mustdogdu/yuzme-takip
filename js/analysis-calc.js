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
    ['Nabzı önce başka bir gün yeniden ölçün', 'Rahat tempoda uzun yüzüş: 4×100 m', 'Sürekli düşük kalırsa ailesine bilgi verin']);
  return out;
}

// Yaş grubu: aynı stilde ölçülmüş, doğum yılı en çok 1 fark eden sporcular arasında 25 m sırası
export function peerRank(results, meYear, time) {
  const times = results.filter(x => x.year && meYear && Math.abs(x.year - meYear) <= 1).map(x => x.r.cur?.time).filter(t => t > 0);
  if (!time || times.length < 4) return null;
  return { place: times.filter(t => t < time).length + 1, count: times.length };
}

// Sporcunun bütün değerlerinden yazılan değerlendirme. Eşikler uygulamanın kabaca ölçütleridir, tıbbi sınır değildir.
// ctx: { peers, rank, pbs, restHr, maxHr }
export function evaluation(r, ctx = {}) {
  const { peers = {}, rank = null, pbs = {}, restHr = null, maxHr = null } = ctx;
  const tr = (n, d = 2) => String(round(n, d)).replace('.', ',');
  const c = r.cur || {};
  const strong = [], improve = [], care = [], info = [];
  const good = (key, text) => strong.push({ key, text });
  const weak = (key, title, why, work) => improve.push({ key, title, why, work });

  // Önce dikkat: çok yüksek nabızda zorlu çalışma önerilmez
  const high = (restHr >= 110) || (maxHr >= 220);
  if (high) care.push(`Nabız değerleri yüksek${restHr >= 110 ? ` · dinlenik ${restHr}` : ''}${maxHr >= 220 ? ` · 100m Max ${maxHr}` : ''}. Sakin bir günde yeniden sayın. Yine böyle çıkarsa ailesi doktora danışsın; doktor uygun demeden maksimum tempo ve nabız testi yaptırmayın.`);
  else if (restHr >= 100) care.push(`Dinlenik nabız ${restHr}: heyecan ya da hareket yükseltmiş olabilir. Sakin bir günde yeniden sayın, hep böyle çıkarsa ailesine bilgi verin.`);

  // 25 m hızı
  if (rank && rank.place === 1) good('hızı', `25 m’de yaş grubunun en hızlısı: ${tr(c.time)} sn (${rank.count} sporcu içinde).`);
  else if (rank && rank.place <= Math.ceil(rank.count / 3)) good('hızı', `25 m hızı yaş grubunun üst sıralarında: ${tr(c.time)} sn (${rank.count} sporcu içinde ${rank.place}.).`);

  // Kulaç: boy ve tempo dengesi
  const tips = advice(r, peers);
  const shortStroke = tips.find(t => t.title.startsWith('Kulaç boyu kısa'));
  const slowTempo = tips.find(t => t.title.startsWith('Tempo düşük'));
  const reach = c.dps && r.height ? c.dps / (r.height / 100) : null;
  const busy = r.stroke === 'Serbest' && !shortStroke && c.tempo >= 90 && reach !== null && reach < 0.7;
  if (shortStroke) weak('kulaç boyu', shortStroke.title, shortStroke.why + (c.tempo >= 90 ? ` Tempo da yüksek (${c.tempo} /dk): hızını sık kulaçtan alıyor, bu çabuk yorar.` : ''), shortStroke.work);
  else if (busy) weak('kulacı uzatmak', `Hızı sık kulaçtan geliyor: tempo ${c.tempo} /dk, kulaç boyu ${tr(c.dps)} m`,
    'Kısa mesafede işe yarar, uzun mesafede yorar. Kulacı uzatırsa aynı hızı daha az yorularak bulur.',
    [`Kulaç sayarak 4×25 m: ${c.strokes} yerine ${c.strokes - 2} kulaç dene, hız fazla düşmesin`, 'Yakalamalı yüzüş (catch-up) 4×25 m']);
  else if (c.dps && peers.dps && c.dps >= peers.dps * 1.1) good('kulaç boyu', `Kulacı uzun: ${c.dps.toFixed(2).replace('.', ',')} m (yaş grubu ${tr(peers.dps)} m). Suyu iyi tutuyor.`);
  else if (c.dps && peers.dps) info.push(`Kulaç boyu ${tr(c.dps)} m, yaş grubuna yakın (${tr(peers.dps)} m).`);
  if (slowTempo) weak('tempo', slowTempo.title, slowTempo.why, slowTempo.work);

  // Dayanıklılık: 100 m derecesi, 50 m'nin iki katına göre
  const pair = r.stroke === 'Sırt' || r.stroke === 'Sırtüstü' ? ['50sirt', '100sirt'] : r.stroke === 'Serbest' ? ['50ser', '100ser'] : null;
  const p50 = pair && secOf(pbs[pair[0]]), p100 = pair && secOf(pbs[pair[1]]);
  if (p50 && p100) {
    const extra = p100 - 2 * p50, fade = p100 / (2 * p50);
    if (fade < 1) info.push('100 m derecesi 50 m’ye göre çok iyi: 50 m derecesi eski kalmış olabilir, yeniden ölçün.');
    else if (fade <= 1.12) good('dayanıklılığı', `100 m’de temposunu koruyor: 50 m’nin iki katından yalnızca ${tr(extra, 1)} sn fazla.`);
    else if (fade >= 1.18) weak('dayanıklılık', `100 m’de yavaşlıyor: 50 m’nin iki katından ${tr(extra, 1)} sn fazla`,
      'İlk yarıda fazla hızlı başlıyor ya da dayanıklılığı henüz yetmiyor.', ['4×50 m eşit tempo: ikinci 25 m ilkine yakın olsun', '100 m’yi rahat ve eşit tempoda 3 tekrar']);
    if (fade >= 1.35) info.push('50 ve 100 m dereceleri arasındaki fark çok büyük: 100 m derecesi eski olabilir, yeniden ölçün.');
  }
  const splitTip = tips.find(t => t.title.startsWith('100 m’de ikinci'));
  if (splitTip && !improve.some(x => x.key === 'dayanıklılık')) weak('tempo ayarı', splitTip.title, splitTip.why, splitTip.work);

  // Ayak ve su altı
  const kickTip = tips.find(t => t.title.startsWith('Ayak'));
  const uwTip = tips.find(t => t.title.startsWith('Su altı'));
  if (kickTip) weak('ayak vuruşu', kickTip.title, kickTip.why, kickTip.work);
  else if (r.ratio && r.ratio.ratio < 1.4) good('ayak vuruşu', `Ayak vuruşu güçlü: oran ${tr(r.ratio.ratio)}.`);
  else if (r.ratio) info.push(`Ayak oranı ${tr(r.ratio.ratio)}: normal${r.ratio.ratio > 1.5 ? ', üst sınıra (1,6) yakın; ayak çalışmasını sürdürün' : ''}.`);
  if (uwTip) weak('su altı', uwTip.title, uwTip.why, uwTip.work);
  else if (r.underwater && peers.underwater && r.underwater >= peers.underwater * 1.15) good('su altı', `Su altında iyi gidiyor: ${tr(r.underwater)} m (yaş grubu ${tr(peers.underwater)} m).`);

  // Toparlanma
  const hrTip = tips.find(t => t.area === 'hr');
  if (hrTip) weak('toparlanma', hrTip.title, hrTip.why, high ? ['Rahat tempoda teknik yüzüş, sık dinlenme'] : hrTip.work);
  else if (r.hr >= 25 && !high) good('toparlanması', `Çabuk toparlanıyor: nabzı 1 dakikada ${r.hr} düşüyor (uygulama hedefi 25).`);

  if (r.att && r.att.total >= 4 && r.att.pct < 60) info.push(`Son 30 günde ${r.att.total} dersten ${r.att.came} tanesine katıldı. Düzenli katılım bu çalışmaların etkisini artırır.`);
  const missing = [!c.time && '25 m süre', !c.strokes && 'kulaç', !r.ratio && 'ayak vuruşu', !r.underwater && 'su altı', r.hr === null && 'nabız', !r.height && 'boy'].filter(Boolean);
  if (missing.length) info.push(`Eksik ölçüm: ${missing.join(', ')}. Girilince yorum tamamlanır.`);

  const enough = Boolean(strong.length || improve.length || c.time || r.hr !== null || r.ratio);
  // Her zayıf noktadan önce birer çalışma, yer kalırsa ikinciler; yüksek nabızda yalnızca hafif çalışma
  const work = [];
  if (high) work.push('Rahat tempoda teknik yüzüş 4×25 m, arada bol dinlenme', 'Ok pozisyonunda duvar itişi 6 tekrar, acele etmeden');
  else {
    for (let i = 0; i < 2; i++) improve.forEach(x => { if (x.work[i] && work.length < 4) work.push(x.work[i]); });
    if (!work.length && enough) work.push('Şimdiki çalışma düzenini sürdürün', 'Kulaç sayarak 4×25 m: tekniği korumak için');
  }
  const names = list => list.length > 1 ? `${list.slice(0, -1).join(', ')} ve ${list.at(-1)}` : list[0];
  const s = [...new Set(strong.map(x => x.key))].slice(0, 3), w = [...new Set(improve.map(x => x.key))].slice(0, 2);
  const summary = !enough ? 'Değerlendirme için henüz yeterli ölçüm yok.'
    : [high ? 'Önce nabız kontrolü.' : '', s.length ? `Güçlü yanı: ${names(s)}.` : '', w.length ? `Öncelikli çalışma: ${names(w)}.` : (s.length ? 'Eldeki ölçümlerde belirgin bir zayıf nokta görünmüyor.' : 'Eldeki ölçümlerde öne çıkan güçlü ya da zayıf bir nokta yok.')].filter(Boolean).join(' ');
  return { summary, strong: strong.map(x => x.text), improve: improve.map(({ title, why }) => ({ title, why })), work, care, info, enough };
}
