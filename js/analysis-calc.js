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
  const timed = kicks.filter(k => num(k.kickSec));
  const kickLast = timed.at(-1);
  const free = tech.filter(e => (e.stroke || 'Serbest') === 'Serbest' && num(e.pool25TimeSec)).at(-1);
  const ratio = kickLast && free ? kickRatio(kickLast.kickSec, { pool25TimeSec: free.pool25TimeSec, stroke: 'Serbest' }) : null;
  const uw = kicks.filter(k => num(k.underwaterM));

  const splits = (hist?.splits || []).map(s => {
    const total = secOf(s.value), first = secOf(s.split);
    return total && first && first < total ? { date: s.date, event: s.event, first, second: round(total - first), diff: round(total - 2 * first) } : null;
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  const split = splits.filter(s => s.event === '100ser').at(-1) || splits.at(-1) || null;
  const splitPrev = split && splits.filter(s => s.event === split.event && s.date < split.date).at(-1) || null;

  const hr = (hist?.hr?.length ? hist.hr
    : science && num(science.maxHr200) && num(science.recHr1m) ? [{ ...science, date: science.measuredAt || '' }] : [])
    .filter(e => num(e.maxHr200) && num(e.recHr1m))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map(e => ({ date: e.date, max: num(e.maxHr200), rec: num(e.recHr1m), drop: Math.round(e.maxHr200 - e.recHr1m) }));
  // 30.12.2026'dan önceki nabız testleri 200 m, sonrakiler 100 m: ikisi birbiriyle karşılaştırılmaz
  const hrLast = hr.at(-1);
  const hrBefore = hr.filter(e => e !== hrLast && (e.date >= HR_100M_FROM) === (hrLast?.date >= HR_100M_FROM)).at(-1);

  const anthro = science?.anthro || {};
  const att = hist?.att && hist.att.total ? { ...hist.att, pct: Math.round(hist.att.came * 100 / hist.att.total) } : null;

  return {
    name: athlete?.name || '', stroke, strokes, cur, prev, ratio, kickSec: kickLast?.kickSec ?? null,
    kicks: timed.map(k => ({ date: k.date, sec: num(k.kickSec) })),
    underwater: uw.at(-1)?.underwaterM ?? null, underwaterPrev: uw.at(-2)?.underwaterM ?? null,
    split, splitPrev, splits, hr: hrLast?.drop ?? null, hrPrev: hrBefore?.drop ?? null, hrTest: hrLast || null,
    height: num(anthro.heightCm), heightPrev: num(anthro.prev?.heightCm), span: num(anthro.wingspanCm), att
  };
}

// Son ölçümle fark: elle tutulan sürede 0,3 sn, sayılan kulaçta 1 kulaç hata payıdır; bunlar "aynı" sayılır
export function comments(r) {
  const out = [];
  const { cur, prev } = r;
  if (cur && cur.time && cur.strokes && prev && prev.time && prev.strokes) {
    const dt = round(cur.time - prev.time), ds = cur.strokes - prev.strokes;
    const time = dt <= -0.3 ? -1 : dt >= 0.3 ? 1 : 0;
    const n = ds <= -2 ? -1 : ds >= 2 ? 1 : 0;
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
  if (r.split && r.splitPrev) {
    const d = round(r.split.diff - r.splitPrev.diff);
    if (d >= 1) out.push('⚠️ 100 m’nin ikinci yarısındaki düşüş artmış: dayanıklılık ve tempo ayarı.');
    else if (d <= -1) out.push('✅ 100 m’de tempo dengesi düzelmiş.');
  }
  if (r.hr !== null && r.hr < 0) out.push('⚠️ Nabız değerleri tutarsız, yeniden ölçün.');
  return out;
}

export const medianOf = list => {
  const v = list.filter(n => n > 0).sort((a, b) => a - b), m = Math.floor(v.length / 2);
  return !v.length ? null : v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/* Başlangıç basamağı: 25 m tahtalı ayak. Bu yaş için yayımlanmış bir tablo bulunamadı; çocuk önce kendi süresiyle,
   sonra yaş grubunun ortasıyla (en az 4 çocuk) kıyaslanır. Ölçüm payı 1 sn ya da sürenin %3'ü, hangisi büyükse
   (antrenörlük payı; bu test için yayımlanmış bir güvenirlik değeri bulunamadı). */
export const kickMargin = sec => Math.max(1, round(sec * 0.03, 1));
export const kickChange = (diff, from) => (Math.abs(diff) < kickMargin(from) ? 'same' : diff < 0 ? 'faster' : 'slower');
export function starterStep(r, peers = []) {
  const last = r.kicks.at(-1), before = r.kicks.at(-2);
  if (!last) return { state: 'none' };
  const mid = peers.length >= 4 ? medianOf(peers) : null;
  const out = { state: 'first', last, group: mid ? { count: peers.length, mid, diff: round(last.sec - mid), level: kickChange(round(last.sec - mid), mid) } : null };
  if (!before) return out;
  const diff = round(last.sec - before.sec), first = r.kicks[0].sec, total = round(last.sec - first);
  return { ...out, state: kickChange(diff, before.sec), before, diff, weeks: Math.round((Date.parse(last.date) - Date.parse(before.date)) / 604800000),
    count: r.kicks.length, total: r.kicks.length > 2 && kickChange(total, first) === 'faster' ? total : null };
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
  return { dps: median(r => r.cur?.dps), underwater: median(r => r.underwater) };
}

// Yaş grubu: aynı stilde ölçülmüş, doğum yılı en çok 1 fark eden sporcular arasında 25 m sırası
export function peerRank(results, meYear, time) {
  const times = results.filter(x => x.year && meYear && Math.abs(x.year - meYear) <= 1).map(x => x.r.cur?.time).filter(t => t > 0);
  if (!time || times.length < 4) return null;
  return { place: times.filter(t => t < time).length + 1, count: times.length };
}

/* --- Değerlendirme ---
   Ölçütler yayımlanmış çocuk yüzücü çalışmalarından alınır (SOURCES). Kaynağı olmayanlar "antrenörlük hesabı"dır
   ve ekranda öyle yazılır. Tıbbi sınır değildir. */
const PUSH_M = [4, 5], PUSH_SEC = 2.4;     // duvar itişinde kulaçsız geçen yol ve süre (varsayım)
const REACH = [1.15, 1.23];                // bir sağ + bir solda alınan yol ÷ kulaç açıklığı, eğitimli 12 yaş
const RATE = [46, 56];                     // dakikada sağ + sol devir, 25 m tam hız
const FREE_1112 = [17.5, 15.4];            // 25 m serbest, yarışan 11-12 yaş: başlangıç, orta (sn)
const KICK_1112 = [26.3, 23.1];            // 25 m tahtayla ayak, aynı grup
const CARRY = [1.04, 1.1];                 // 50 m derecesi ÷ (2 × 25 m): antrenörlük hesabı
const HR_FULL = 176;                       // altı: tam zorlanma yok (180, elle sayımda bir atım payı)
const PAIRS = { Serbest: ['50ser', '100ser'], 'Sırtüstü': ['50sirt', '100sirt'], 'Kurbağalama': ['50kur', null] };
export const EVENT_NAMES = { '50ser': '50 Serbest', '100ser': '100 Serbest', '50sirt': '50 Sırt', '100sirt': '100 Sırt', '50kur': '50 Kurbağa' };
export const GOAL_NAMES = {
  nabiz: 'Önce nabız kontrolü', kulac: 'Kulacı uzatmak', tempo: 'Tempoyu artırmak', carry: '25 m hızını 50 m’ye taşımak',
  fade: '100 m’de hızı korumak', kick: 'Ayak vuruşu', uw: 'Duvardan çıkış', baraj: 'Derecesini geliştirmek'
};
const STRONG_NAMES = { hız: 'hızı', kulac: 'kulaç boyu', tempo: 'temposu', carry: 'hızını 50 m’ye taşıması', fade: '100 m’de hızını koruması', kick: 'ayak vuruşu', uw: 'duvardan çıkışı', hr: 'toparlanması', karne: 'tekniği' };
export const SOURCES = [
  ['Kulaç boyu ve tempo: 12 yaş civarı 53 yüzücü, aynı 25 m testi (2023)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10255363/'],
  ['25 m hız, ayak ve dönüş: yarışan 72 çocuk, 11–12 yaş (2026)', 'https://www.mdpi.com/2411-5142/11/3/278'],
  ['Sezon boyu gelişimde tempo ve kulaç boyunun payı, 12 yaş ve altı', 'https://www.scielo.br/j/motriz/a/vyCzx3JTXsGwVpPYw8H5Bbh/?lang=en'],
  ['Hızı ve temposu değişen 2×(6×25 m), haftada 2, 8 hafta (2022)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9222770/'],
  ['Kısa aralıklı çalışma, 9–11 yaş, 5 hafta (2010)', 'https://pubmed.ncbi.nlm.nih.gov/20683609/'],
  ['Yarış temposunda 25 m’lik tekrarlar, 20 sn ara, yaş grubu yüzücüleri (2023)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10537129/'],
  ['100 m’nin ikinci yarısındaki yavaşlama', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7313021/'],
  ['Dinlenik nabız sınırları, 0–18 yaş (Lancet, 2011)', 'https://ora.ox.ac.uk/objects/uuid:d7afbf70-40f7-4027-bcbb-b729f59298ac'],
  ['Çocuklarda en yüksek nabız', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9984157/'],
  ['1 dakikada toparlanma, 8–18 yaş (Ten Harkel ve ark., 2011)', ''],
  ['Çocuğa suyu ya da hedefi gösteren cümleler: 2021 tarihli geniş derleme', 'https://digitalscholarship.unlv.edu/kns_fac_articles/428'],
  ['Nefes tutma yarışının tehlikesi (ABD Yüzme, Kızılhaç, YMCA)', 'https://www.usaswimming.org/docs/default-source/risk-management/safety-and-operational-risk/hypoxic-blackout-presentation.pdf']
];

const dec = (n, d = 1) => n.toFixed(d).replace('.', ',');
// 38,1 sn · 1:46,7
const clock = (sec, d = 1) => {
  const s = round(sec, d);
  return s < 60 ? `${dec(s, d)} sn` : `${Math.floor(s / 60)}:${dec(s % 60, d).padStart(d ? d + 3 : 2, '0')}`;
};
const span2 = (a, b) => (b < 60 ? `${dec(a, 0)}–${dec(b, 0)} sn` : `${clock(a, 0)}–${clock(b, 0)}`).replace(' sn–', '–');
// Dinlenik nabızda yaşın %90 ve %99 sınırı
const restLimits = age => (!age || age >= 15 ? [92, 104] : age >= 12 ? [96, 108] : age >= 8 ? [103, 115] : [111, 117]);

/* ctx: { age, peers, rank, pbs, greens: {branş: sn}, next: [getNextBaraj…], restHr, hrContext, card: {ölçüt: 1-3} | null | undefined }
   Dönen: care, goal, strong, improve, normal, events, clarify, info, enough, summary */
export function evaluation(r, ctx = {}) {
  const { age = null, peers = {}, rank = null, pbs = {}, greens = {}, next = [], restHr = null, hrContext = '', card } = ctx;
  const c = r.cur || {}, T = c.time, N = c.strokes;
  const free = r.stroke === 'Serbest';
  const norm = age === 11 || age === 12; // yayımlanmış 11-12 yaş süreleri
  const small = age !== null && age <= 9;
  const reps = small ? 4 : age >= 13 ? 8 : 6, sets = small ? 2 : age >= 13 ? 4 : 3;
  const strong = [], improve = [], normal = [], clarify = [], info = [], care = [], goals = [];
  const row = (list, key, label, text, ok = false) => list.push({ key, label, text, ok });
  const goal = (key, score, g) => goals.push({ key, score, ...g });

  // Nabız: yaşın %99 sınırının üstü ya da 220 ve üstü ise performans hedefi konmaz
  const [hr90, hr99] = restLimits(age);
  const test = r.hrTest;
  const high = restHr > hr99 || (test && test.max >= 220);
  const poolside = hrContext === 'kenar' ? ' Havuz kenarında ölçülmüş; sabah kalkmadan ölçülen değer daha doğrudur.' : '';
  if (!high && restHr > hr90) care.push(`Dinlenik nabız ${restHr}. Bu yaşta 10 çocuktan 9’u ${hr90} atımın altındadır.${poolside} Sabah yeniden sayılsın; hep böyle çıkarsa ailesine bilgi verin.`);

  // 1) 25 m hızı
  if (T) {
    const parts = [`25 m ${dec(T, 2)} sn.`];
    if (rank) parts.push(rank.place === 1 ? `Takımda yaş grubunun en hızlısı (${rank.count} sporcu).` : `Takımda yaş grubunda ${rank.count} sporcu içinde ${rank.place}. sırada.`);
    if (free && norm && T <= FREE_1112[0]) parts.push(T <= FREE_1112[1] ? `Yarışan 11–12 yaşın orta düzeyinden (${dec(FREE_1112[1])}) hızlı.`
      : `Yarışan 11–12 yaşta başlangıç (${dec(FREE_1112[0])}) ile orta (${dec(FREE_1112[1])}) düzey arasında.`);
    else if (free && age >= 11) parts.push(`Yarışan 11–12 yaşta başlangıç düzeyi ${dec(FREE_1112[0])}, orta ${dec(FREE_1112[1])} sn.`);
    const top = (rank && rank.place <= Math.ceil(rank.count / 3)) || (free && norm && T <= FREE_1112[1]);
    row(top ? strong : normal, 'hız', 'Hız', parts.join(' '));
  }

  // 2) Kulaç boyu: kol boyuna göre beklenen kulaç sayısı
  const span = r.span || r.height; // kulaç açıklığı yoksa boy (bu yaşta birbirine çok yakındır)
  const ref = free && N && span ? { lo: 200 * (25 - PUSH_M[1]) / (REACH[1] * span), hi: 200 * (25 - PUSH_M[0]) / (REACH[0] * span) } : null;
  const over = ref ? N / ref.hi - 1 : null;
  const range = ref ? `${Math.round(ref.lo)}–${Math.round(ref.hi)}` : '';
  // 9 yaş ve altında teknik henüz oturmadığı için pay daha geniştir (antrenörlük payı)
  let length = null; // good | mid | weak
  if (ref) length = over <= (small ? 0.25 : 0.1) ? 'good' : 'weak';
  else if (c.dps && peers.dps) length = c.dps >= peers.dps * 1.1 ? 'good' : c.dps >= peers.dps * 0.9 ? 'mid' : 'weak';
  const lengthList = length === 'good' ? strong : length === 'mid' ? normal : improve;
  if (ref) row(lengthList, 'kulac', 'Kulaç boyu', `25 m’de ${N} kulaç, kol boyuna göre beklenen ${range}${
    length === 'weak' ? `: en az ${N - Math.round(ref.hi)} kulaç fazla` : over <= 0 ? ': suyu iyi tutuyor' : over <= 0.1 ? ', çok yakın: suyu iyi tutuyor' : ': yaşına göre iyi'}.`);
  else if (length) row(lengthList, 'kulac', 'Kulaç boyu', `Kulaç başına ${dec(c.dps, 2)} m, takımda yaş grubu ${dec(peers.dps, 2)} m.`);

  // 3) Tempo
  const rate = free && T && N ? N * 30 / (T - PUSH_SEC) : null;
  const tr = rate ? RATE.map(x => Math.round(x * 2 * (T - PUSH_SEC) / T)) : null;
  const pace = !rate ? null : rate < RATE[0] * 0.97 ? 'low' : rate > RATE[1] * 1.03 ? 'high' : 'ok';
  if (pace) row(pace === 'low' && length !== 'weak' ? improve : normal, 'tempo', 'Tempo', `${c.tempo} /dk, 25 m tam hızda alışılmış ${tr[0]}–${tr[1]}${
    pace === 'low' ? ': düşük' : pace === 'high' ? (length === 'weak' ? ': yüksek; kısa kulacı sık atarak kapatıyor' : ': yüksek')
      : c.tempo <= tr[0] ? ': alt sınırda' : c.tempo >= tr[1] ? ': üst sınırda' : ': yeterli'}.`, pace === 'ok');

  // 4) 25 → 50 m
  const pair = PAIRS[r.stroke] || [];
  const p50 = secOf(pbs[pair[0]]), p100 = pair[1] ? secOf(pbs[pair[1]]) : null;
  const carry = T && p50 ? p50 / (2 * T) : null;
  const e50 = T ? CARRY.map(x => 2 * T * x) : null;
  const old50 = carry >= 1.22;
  if (old50) clarify.push(`${EVENT_NAMES[pair[0]]} derecesini yeniden ölçün: kayıtlı ${clock(p50)}, 25 m hızına göre ${span2(...e50)} beklenir. Derece eski kalmış görünüyor.`);
  else if (carry && carry < 1) clarify.push(`25 m testini tekrarlayın: 50 m derecesi (${clock(p50)}) 25 m süresinin iki katından iyi, testte tam hızlanmamış olabilir.`);
  else if (carry) row(carry <= 1.08 ? strong : carry <= 1.14 ? normal : improve, 'carry', '25’ten 50 m’ye',
    `50 m ${clock(p50)}, 25 m hızına göre beklenen ${span2(...e50)}${carry <= 1.08 ? ': hızını taşıyor' : carry <= 1.14 ? ': yakın' : `: ${dec(p50 - e50[1])} sn geride`}.`, carry <= 1.14);

  // 5) 50 → 100 m: oran antrenörün kendi baraj tablosundan
  const dropOf = ([a, b]) => {
    const x = secOf(pbs[a]), y = secOf(pbs[b]), k = greens[a] && greens[b] ? greens[b] / greens[a] : null;
    return x && y && k ? { x, y, want: x * k, late: y / (x * k) - 1 } : null;
  };
  const drop = pair[1] ? dropOf(pair) : null;
  const other = free ? dropOf(PAIRS['Sırtüstü']) : r.stroke === 'Sırtüstü' ? dropOf(PAIRS.Serbest) : null;
  if (drop && !old50) row(drop.late <= -0.03 ? strong : drop.late <= 0.05 ? normal : improve, 'fade', '50’den 100 m’ye',
    `100 m ${clock(drop.y)}, 50 m derecesine göre beklenen ${clock(drop.want)} civarı${drop.late <= -0.03 ? ': hızını iyi koruyor' : drop.late <= 0.05 ? ': yakın' : `: ${dec(drop.y - drop.want)} sn geride`}.`, drop.late <= 0.05);

  // 6) Ayak ve su altı
  const ratio = r.ratio?.ratio || null;
  const kick = r.kickSec;
  if (ratio) {
    const scale = norm ? ` Yarışan 11–12 yaşta ayak: başlangıç ${dec(KICK_1112[0])}, orta ${dec(KICK_1112[1])} sn.` : '';
    row(ratio > 1.6 ? improve : ratio < 1.4 ? strong : normal, 'kick', 'Ayak vuruşu',
      `25 m ayak ${dec(kick, 2)} sn, serbestin ${dec(ratio, 2)} katı (alışılmış 1,4–1,6)${ratio > 1.5 && ratio <= 1.6 ? '; üst sınıra yakın, sıradaki konu olabilir' : ''}.${scale}`, ratio <= 1.5);
  }
  const uw = r.underwater;
  if (uw && peers.underwater) row(uw < peers.underwater * 0.8 ? improve : uw >= peers.underwater * 1.15 ? strong : normal, 'uw', 'Duvardan çıkış',
    `Su altında ${dec(uw)} m, takımda yaş grubu ${dec(peers.underwater)} m.`);
  else if (uw) row(normal, 'uw', 'Duvardan çıkış', `Su altında ${dec(uw)} m. Yaş grubunda en az 4 ölçüm olunca kıyaslanır.`);

  // 7) Toparlanma: yalnızca test tam zorlanmaya ulaştıysa yorumlanır
  if (test && !high && test.drop >= 0) {
    if (test.max < HR_FULL) clarify.push(`Nabız testi yorumlanmadı: 100 m sonrası ${test.max}. Çocuklarda tam zorlanmada 180 ve üstü beklenir; tam hız yüzmemiş ya da sayım geç başlamış olabilir.`);
    else if (restHr && test.max - restHr >= 60) {
      const back = Math.round((test.max - test.rec) * 100 / (test.max - restHr));
      row(back >= 30 ? strong : normal, 'hr', 'Toparlanma', `En yüksek ve dinlenik nabız arasındaki farkın %${back} kadarı 1 dakikada kapanıyor; sağlıklı çocuklarda 30–40 arası${
        back >= 30 ? '' : ': yavaş görünüyor, başka bir gün yeniden ölçün'}.`);
    }
  }

  // Teknik karne: nedeni gösterir
  const marks = card || {};
  const CARD = { vucut: 'vücut pozisyonu', nefes: 'nefes', ayak: 'ayak vuruşu', kol: 'kol çekişi', cikis: 'çıkış', sualti: 'su altı', donus: 'dönüş', bitiris: 'bitiriş' };
  const marked = v => Object.keys(CARD).filter(k => marks[k] === v).map(k => CARD[k]);
  if (marked(3).length) row(strong, 'karne', 'Teknik karne', `Çok iyi: ${marked(3).join(', ')}.`);
  if (marked(1).length) row(improve, 'karne', 'Teknik karne', `Gelişiyor: ${marked(1).join(', ')}.`);
  // Karnede 🌱 olan madde öne alınır
  const look = list => list.map((x, i) => ({ ...x, i, weak: x.k ? marks[x.k] === 1 : false })).sort((a, b) => b.weak - a.weak || a.i - b.i).slice(0, 3)
    .map(x => ({ see: x.see + (x.weak ? ' (karnede 🌱)' : ''), fix: x.fix }));

  // --- Hedef adayları. Puan: fark kapanırsa kazanılacak süre payı × güven ---
  if (length === 'weak' && N) {
    const aim = Math.max(N - Math.min(4, Math.max(2, Math.round(N * 0.07))), ref ? Math.round(ref.hi) : 0);
    const kol = { k: 'kol', see: 'Dirsek düşüyor, el suyu arkaya değil aşağı itiyor', fix: 'Yumruk kapalı 25 m, sonra açık elle 25 m; 4 tur' };
    const vucut = { k: 'vucut', see: 'Kalça ve bacaklar batıyor', fix: 'Yan yatarak 6 ayak vuruşu + 1 kulaç, 4×25 m' };
    const uzan = { see: 'Kol tam uzanmadan çekişe başlıyor', fix: 'Yakalamalı yüzüş (catch-up), 4×25 m' };
    const nefes = { k: 'nefes', see: 'Nefes alırken başını kaldırıyor', fix: 'Bir gözlük camı suda kalarak nefes, 4×25 m' };
    goal('kulac', ref ? over * 0.8 : (1 - c.dps / peers.dps) * 0.6, {
      title: `Kulacı uzatmak: ${N} kulaçtan ${aim} kulaca`,
      // Neden biliniyorsa (karne ya da ayak oranı) cümle doğrudan onu söyler
      ...(marks.kol === 1 ? { focus: 'Suyu kucakla, arkaya güçlü it' } : marks.vucut === 1 ? { focus: 'Suyun üstünde ok gibi uzan' }
        : marks.nefes === 1 ? { focus: 'Suya üfle, uzun uzun kay' } : ratio > 1.6 || marks.ayak === 1 ? { focus: 'Ayaklarınla suyu kaynat', focusAlso: ['ayak'] }
          : ratio && ratio < 1.4 ? { focus: 'Suyu kucakla, arkaya güçlü it' } : { focus: 'Suyu arkaya it, her kulaçta uzun kay' }),
      proof: `25 m’yi ${N} kulaçta yüzüyor; ${ref ? `kol boyuna göre beklenen ${range}` : `kulaç başına ${dec(c.dps, 2)} m ile yaş grubunun (${dec(peers.dps, 2)} m) gerisinde`}.${
        pace === 'high' ? ` Tempo ${c.tempo} /dk, alışılmışın (${tr[0]}–${tr[1]}) üstünde: hızı uzun kulaçtan değil, sık kulaçtan geliyor.` : pace === 'ok' ? ` Temposu yeterli (${c.tempo} /dk): hızı artıracak yer kulaç boyu.` : pace === 'low' ? ` Tempo da düşük (${c.tempo} /dk), ama kulaçtaki fark daha büyük: önce kulaç, sonra tempo.` : ''}${
        ratio && ratio < 1.4 ? ' Ayağı iyi, geride kalan kolları.' : ratio > 1.6 ? ' Ayağı da zayıf: bacakların batması kulacı kısaltıyor olabilir.' : ''}`,
      why: 'Aynı yaşta hızlı yüzen çocuklar, her kulaçta daha çok yol alıyor.',
      look: look(ratio > 1.6 ? [vucut, uzan, kol, nefes] : ratio && ratio < 1.4 ? [kol, uzan, vucut, nefes] : [uzan, kol, vucut, nefes]),
      work: [`Önce suda gördüğünüz kusurun alıştırması (4×25 m).`, `Sonra 2×(${reps}×25 m), arada 20–30 sn. Hızı sırayla değiştirin: yavaş, orta, hızlı. Hızlıda bile ${N - 1} kulacı geçmesin.`],
      cue: `Bugün 25 metreyi ${aim} kulaçta geçmeyi deneyelim. Kolunu uzat, suyu ayaklarına doğru it.`,
      retest: `25 m en çok ${aim} kulaç${T ? `, süre ${dec(T + 0.3)} sn’yi geçmeden` : ''}.`,
      sure: over > 0.4 ? ['yüksek', 'fark, 1 kulaçlık sayım hatasından çok büyük'] : ['orta', 'tek ölçüme dayanıyor'],
      brief: 'yakalamalı yüzüş ve kulaç sayarak 4×25 m.'
    });
  }
  if (pace === 'low' && length !== 'weak') {
    const ten = 10 * (T - PUSH_SEC) / N, aim = ten * 0.96;
    goal('tempo', (1 - rate / RATE[0]) * 0.7, {
      title: 'Kulacı bozmadan tempoyu artırmak', focus: 'Suyu arkaya it, ritmini hızlandır',
      proof: `${length === 'good' ? 'Kulacı uzun' : 'Kulacı yeterli'} (${N} kulaç${range ? `, beklenen ${range}` : ''}) ama tempo düşük: ${c.tempo} /dk, alışılmış ${tr[0]}–${tr[1]}.`,
      why: 'Kulacı uzun olan çocukta hız en kolay tempodan gelir. 12 yaş ve altında yapılan bir çalışmada sezon boyu gelişimi en çok tempodaki değişim açıklamış.',
      look: look([{ k: 'kol', see: 'Öndeki el, diğer kol gelene kadar bekliyor', fix: 'Bir el girerken öbürü itsin: 6×12 m' }, { see: 'Çekiş bitince el kalçada duruyor', fix: 'Elini sudan hızlı çıkar: 4×25 m' }, { k: 'ayak', see: 'Ayak duruyor, vücut yavaşlıyor', fix: 'Kesintisiz ayakla 4×25 m' }]),
      work: [`2×(4×25 m), arada 30 sn. 10 kulacın süresini tutun: şimdi ${dec(ten)}, hedef ${dec(aim)} sn. Kulaç ${N + 1} sayısını geçerse bir önceki tempoya dönün.`, '6×12–15 m tam hız, arada 45 sn dinlenme.'],
      cue: 'Kulacın çok güzel, onu bozma. Biri suya girerken öbürü itsin; ritmi biraz hızlandır.',
      retest: `25 m ${dec(PUSH_SEC + (N + 0.5) * aim / 10)} sn ya da altı, en çok ${N + 1} kulaç.`,
      sure: ['orta', 'süre ve kulaç elle sayıldı'],
      brief: `10 kulacı ${dec(ten)} yerine ${dec(aim)} sn’de atarak 4×25 m.`
    });
  }
  if (carry > 1.14 && !old50) {
    const aim = Math.max(e50[1], p50 * 0.97), per = aim / 2;
    const near = next.find(x => x.key === pair[0]);
    const agree = drop && drop.late <= -0.03;
    goal('carry', (carry / CARRY[1] - 1) * (agree ? 0.85 : 0.7), {
      title: '25 m hızını 50 m’ye taşımak', focus: 'Duvardan ok gibi çık, hızını sona kadar koru', focusAlso: [pair[0]],
      proof: `25 m ${dec(T, 2)} sn. Bu hızla 50 m’de ${span2(...e50)} beklenir, derecesi ${clock(p50, 2)}.${agree ? ' 100 m derecesi de 50 m için daha iyisini gösteriyor.' : ''}${
        near && near.sec >= e50[1] ? ` ${near.year} barajına (${clock(near.sec)}) ${dec(near.diff, near.diff < 1 ? 2 : 1)} sn kaldı: farkın bir kısmını kapatması yeter.` : ''}`,
      why: 'Fark çıkışta, dönüşte ya da ikinci 25 m’de bozulan kulaçta kaybolur. 5 dakikalık test yerini gösterir.',
      test: '50 m tam hız yüzsün. İlk 25 m süresini tutun, iki 25 m’nin kulacını ayrı sayın.',
      look: [
        { see: `İlk 25 m ${dec(T + 0.3)} sn’den yavaş`, fix: 'Çıkış: 6 çıkış, her biri 15 m hızlı' },
        { see: `İkinci 25 m ${dec(T * 1.1 + 1)} sn’den yavaş`, fix: 'Dönüş: 6 tekrar, 5 m hızlı gir, 5 m hızlı çık' },
        ...(N ? [{ see: `İkinci 25 m’de ${N + 3} ya da daha çok kulaç`, fix: 'Kulaç sayarak 4×50 m rahat: iki 25 m arası en çok 2 kulaç fark' }] : []),
        { see: 'Hiçbiri değil', fix: 'Eski derecesi geride kalmış (ya da 50 m havuzda yüzülmüş): yenisini girin' }
      ],
      work: [`2×(${reps}×25 m), her biri ${dec(per)} sn civarı, arada 35–40 sn. Bu, 50 m’de ${clock(aim)} temposudur.`,
        `Her derste 6 dönüş; duvara son 5 m ile çıkışta ilk 5 m’nin toplam süresini tutun${norm && free ? ' (yarışan 11–12 yaşta başlangıç 7,4, orta 6,5 sn)' : ''}.`],
      cue: 'İlk 25’in çok hızlı! İkinci 25’te de aynı kulaç: duvara hızlı gir, ok gibi çık.',
      retest: `50 m ${clock(aim)} civarı${N ? ', ikinci 25 m’de kulaç en çok 2 artsın' : ''}.`,
      sure: agree ? ['yüksek', '25 m ve 100 m aynı şeyi söylüyor'] : ['orta', '50 m derecesi eski olabilir; test bunu gösterir'],
      brief: `6 dönüş ve ${reps}×25 m, her biri ${dec(per)} sn.`
    });
  }
  if (drop && drop.late > 0.05 && !old50) {
    const first = drop.x * 1.12, lap = drop.want * 1.03 / 4, aim = Math.max(drop.want * 1.03, drop.y * 0.93);
    const only = other && other.late <= 0.05, both = other && other.late > 0.05;
    const split = r.splits?.filter(s => s.event === pair[1]).at(-1);
    const nefes = { k: 'nefes', see: 'Yavaşlıyor; nefesini suda tutuyor ya da başını kaldırıyor', fix: 'Suda sürekli nefes ver, 2–3 kulaçta bir al: 4×50 m rahat' };
    const guc = { see: 'Yavaşlıyor; kulaç sayısı artıyor', fix: 'Dayanıklılık: aşağıdaki çalışma' };
    goal('fade', drop.late * (drop.late >= 0.2 ? 0.6 : 0.75), {
      title: '100 m’de hızı korumak', focus: free && only ? 'Suya düzenli üfle, sonu güçlü bitir' : 'Rahat başla, sonu güçlü bitir', focusAlso: [pair[1]],
      proof: `50 m derecesine göre 100 m’de ${clock(drop.want)} civarı beklenir, derecesi ${clock(drop.y)}: ${dec(drop.y - drop.want)} sn geride.${
        only ? (free ? ' Sırtta 50’den 100’e geçişi normal. Demek ki sorun büyük olasılıkla genel dayanıklılık değil; serbestte nefes düzeni ya da hızlı başlangıç.' : ' Serbestte geçişi normal: sırta özgü bir sorun var.')
          : both ? ` ${free ? 'Sırtta' : 'Serbestte'} da aynı düşüş var: dayanıklılık ve tempo birlikte çalışılmalı.` : ''}${
        split ? ` Son ölçümde ilk 50 m ${clock(split.first)}, ikinci 50 m ${clock(split.second)}.` : ''}`,
      why: 'Her yaşta 100 m’nin ikinci yarısı yavaşlar. Kaybı küçülten, ilk 50 m’yi ölçülü yüzmek ve nefesi düzenli almaktır.',
      test: `100 m yüzsün, ilk 50 m’yi bilerek ${dec(first, 0)} sn civarında geçsin. İki 50 m’yi ayrı tutun, nefesine ve kulaç sayısına bakın.`,
      look: [{ see: `İkinci 50 m ${dec(first * 1.12, 0)} sn’den hızlı`, fix: 'Sorun hızlı başlangıçmış: bu tempoyla devam, yeni dereceyi girin' }, ...look(free ? [nefes, guc] : [guc])],
      work: [`${sets}×(4×25 m), her biri ${dec(lap)} sn civarı; arada 20 sn, turlar arası 2 dk. Bu, 100 m’de ${clock(drop.want * 1.03)} temposudur.`,
        'Süre 1 sn’den fazla uzarsa orada bitirin ve kaç tane yüzdüğünü yazın: sayı arttıkça dayanıklılık artıyor demektir.'],
      cue: 'İlk 50’yi ölçülü yüz, gücünü sakla. Yarışı ikinci 50’de kazan.',
      retest: `100 m ${clock(aim)} ya da daha iyisi; ikinci 50 m, ilkinden en çok %10 yavaş.`,
      sure: drop.late >= 0.2 ? ['orta', 'fark çok büyük; 100 m derecesi eski ya da ilk denemesi olabilir'] : other ? ['yüksek', 'iki stil birlikte karşılaştırıldı'] : ['orta', 'tek stilin derecelerine dayanıyor'],
      brief: `${sets}×(4×25 m), her biri ${dec(lap)} sn; arada 20 sn.`
    });
  }
  if (ratio > 1.6) {
    const aim = Math.max(1.5 * r.ratio.free, kick * 0.95);
    goal('kick', (ratio / 1.5 - 1) * 0.35, { // ayağın hıza payı kollardan küçüktür
      focus: 'Ayaklarınla suyu kaynat',
      title: `Ayak vuruşunu güçlendirmek: ${dec(kick)} sn’den ${dec(aim)} sn’ye`,
      proof: `Ayakla 25 m ${dec(kick, 2)} sn: serbestin ${dec(ratio, 2)} katı. Yarışan 11–12 yaşta bu oran 1,5 civarında.`,
      why: 'Ayak hem iter hem kalçayı yukarıda tutar; zayıf kalırsa kulaç da kısalır.',
      look: look([{ k: 'ayak', see: 'Dizden vuruyor, baldır sudan çıkıyor', fix: 'Yan yatarak ayak, 4×25 m' }, { see: 'Ayak bileği sert, parmaklar aşağı bakıyor', fix: 'Karada ayak bileği esnetme, 2×30 sn' }, { see: 'Vuruş geniş ve yavaş', fix: 'Küçük ve seri vuruş, 6×15 m' }]),
      work: [`${reps}×25 m tahtayla ayak, her biri ${dec(kick * 1.05, 0)} sn civarı, arada 20–30 sn.`, 'Dikey ayak 4×15 sn: derin suda, siz yanındayken.'],
      cue: 'Kalçandan vur, dizlerin yumuşak, parmakların uzun. Su kaynasın ama sıçramasın.',
      retest: `25 m ayak ${dec(aim)} sn.`,
      sure: ratio > 1.7 ? ['yüksek', 'fark ölçüm hatasından büyük'] : ['orta', 'sınıra yakın bir değer'],
      brief: `${reps}×25 m tahtayla ayak ve karada ayak bileği esnetme.`
    });
  }
  if (uw && peers.underwater && uw < peers.underwater * 0.8) goal('uw', 0.02, {
    focus: 'Duvardan ok gibi çık',
    title: `Duvardan çıkışı uzatmak: ${dec(uw)} m’den ${dec(Math.min(peers.underwater, uw * 1.15))} m’ye`,
    proof: `Su altında ${dec(uw)} m gidiyor, takımda yaş grubu ${dec(peers.underwater)} m.`,
    why: 'Yüzüşün en hızlı bölümü duvar itişidir; ok pozisyonu bozulunca bu hız boşa gider.',
    look: look([{ k: 'sualti', see: 'Baş kolların arasında değil', fix: 'Ok pozisyonunda duvar itişi, 8 tekrar' }, { see: 'İtiş yukarı ya da aşağı gidiyor', fix: 'Karada ok duruşu 2×20 sn, sonra 6 itiş' }, { k: 'donus', see: 'Hız bitince beklemeye devam ediyor', fix: 'Yavaşlamadan ilk kulacı at: 6×12 m' }]),
    work: ['Her derste 8 duvar itişi; her tekrar arasında rahatça nefes alsın.', 'Nefes tutma yarışı yaptırmayın.'],
    cue: 'Duvardan ok gibi çık. Yavaşladığını hissedince ilk kulacını at.',
    retest: `Su altında ${dec(Math.min(peers.underwater, uw * 1.15))} m.`,
    sure: ['orta', 'yalnızca takım içi kıyas var'],
    brief: 'ok pozisyonunda 8 duvar itişi.'
  });

  // Branşlar: kendi yaş barajına (yeşil) göre en güçlü ve gelişmeye en açık olan
  const events = [];
  let top = null;
  const ranked = Object.keys(EVENT_NAMES).map(k => ({ k, sec: secOf(pbs[k]), green: greens[k] })).filter(x => x.sec && x.green)
    .map(x => ({ ...x, rel: x.sec / x.green, gap: x.sec - x.green })).sort((a, b) => a.rel - b.rel);
  if (ranked.length > 1) {
    const best = ranked[0], last = ranked.at(-1);
    top = best;
    if (last.rel - best.rel >= 0.03) events.push(`Gelişmeye en açık: ${EVENT_NAMES[last.k]}, yaş ${last.gap > 0 ? `barajına ${dec(last.gap)} sn var` : `barajını ${dec(-last.gap)} sn ile geçiyor`}.`);
  }
  const own = next.filter(x => pair.includes(x.key));
  const near = (free || !own.length ? next : own).slice().sort((a, b) => a.diff / a.sec - b.diff / b.sec)[0];
  if (!near && ranked.length) {
    const best = ranked.find(x => pair.includes(x.k)) || ranked[0], aim = best.sec * 0.98, name = EVENT_NAMES[best.k], hundred = best.k.startsWith('100'), lap = aim / (hundred ? 4 : 2);
    goal('baraj', 0, {
      title: `${name}: ${clock(best.sec)} → ${clock(aim)}`, event: name, focus: `${name} rekorunu kır`,
      proof: `Belirgin bir zayıf nokta görünmüyor ve ölçülen branşlarda geçilecek baraj kalmamış. Sıradaki hedef kendi derecesi: ${clock(best.sec, 2)}.`,
      why: 'Belirgin bir eksik yokken en verimli yol, hedef derecenin temposunu kısa parçalarla öğretmektir.',
      look: [],
      work: [hundred ? `${sets}×(4×25 m), her biri ${dec(lap)} sn civarı; arada 20 sn, turlar arası 2 dk.` : `2×(${reps}×25 m), her biri ${dec(lap)} sn civarı, arada 35–40 sn.`],
      cue: `Her 25 metreyi ${dec(lap)} saniyede yüz, yeni rekor senin.`, retest: `${name} ${clock(aim)}.`, sure: ['orta', 'zayıf nokta bulunmadığı için genel bir hedef'], brief: ''
    });
  }
  if (near) {
    const name = EVENT_NAMES[near.key], left = dec(near.diff, near.diff < 1 ? 2 : 1), far = near.diff / near.sec > 0.1;
    // En güçlü branş ile en yakın baraj aynıysa tek satır yazılır
    if (!far) {
      if (top?.k === near.key) {
        events.unshift(top.gap > 0 ? `En güçlü ve baraja en yakın: ${name}, ${left} sn kaldı.` : `En güçlü: ${name}, yaş barajından ${dec(-top.gap)} sn hızlı; ${near.year} barajına ${left} sn kaldı.`);
        top = null;
      } else events.push(`En yakın baraj: ${name} ${near.year}, ${left} sn kaldı.`);
    }
    const aim = Math.max(near.sec, near.pbSec * 0.97), step = aim > near.sec, hundred = near.key.startsWith('100'), lap = aim / (hundred ? 4 : 2);
    goal('baraj', 0, {
      title: far ? `${name}: ${clock(near.pbSec)} → ${clock(aim)}` : `En yakın hedef: ${name} ${near.year} barajı`, event: name, focus: `${name} rekorunu kır`,
      proof: `${T ? 'Ölçümlerinde belirgin bir zayıf nokta görünmüyor.' : drop ? 'Derecelerinde belirgin bir zayıf nokta görünmüyor.' : 'Elde yalnızca derecesi var; zayıf noktayı bulmak için 25 m ölçümü gerekir.'} ${name} derecesi ${clock(near.pbSec, 2)}, ${near.year} barajı ${clock(near.sec, 2)}: ${left} sn kaldı.`,
      why: T || drop ? 'Belirgin bir eksik yokken en verimli yol, hedef derecenin temposunu kısa parçalarla öğretmektir.' : 'O zamana kadar en güvenli yol, hedef derecenin temposunu kısa parçalarla öğretmektir.',
      look: [],
      work: [hundred ? `${sets}×(4×25 m), her biri ${dec(lap)} sn civarı; arada 20 sn, turlar arası 2 dk.` : `2×(${reps}×25 m), her biri ${dec(lap)} sn civarı, arada 35–40 sn.`, `Bu, ${name} için ${clock(aim)} temposudur${step ? '; baraja giden ilk basamak' : ''}.`],
      cue: `Her 25 metreyi ${dec(lap)} saniyede yüz, ${step ? 'yeni rekor' : 'baraj'} senin.`,
      retest: `${name} ${step ? clock(aim) : `${clock(aim, 2)} ya da altı`}.`,
      sure: ['yüksek', 'kendi derecesi ve kendi barajı'], brief: ''
    });
  }

  if (top) events.unshift(`En güçlü: ${EVENT_NAMES[top.k]}, yaş barajından ${dec(Math.abs(top.gap))} sn ${top.gap <= 0 ? 'hızlı' : 'geride'}.`);

  goals.sort((a, b) => b.score - a.score);
  let main = goals[0] || null;
  if (high) main = {
    key: 'nabiz', title: 'Önce nabız kontrolü', focus: 'Suyun tadını çıkar, kendine güven',
    proof: [restHr ? `Dinlenik ${restHr}${restHr > hr99 ? `; bu yaşta 100 çocuktan 99’u ${hr99} atımın altındadır` : ''}` : '', test ? `100 m sonrası ${test.max}` : ''].filter(Boolean).join('. ') + `.${poolside}`,
    why: 'Sabah kalkmadan 1 dakika sayılsın. Yine yüksekse ailesi doktora danışsın; doktor uygun demeden tam hız ve nabız testi yaptırmayın.',
    look: [], work: ['Rahat tempoda teknik yüzüş 4×25 m, arada bol dinlenme.', 'Ok pozisyonunda duvar itişi 6 tekrar, acele etmeden.'],
    cue: 'Bugün yarış yok. Yavaş ve güzel yüzüyoruz.', retest: 'Nabız netleşince hedef konur.', light: true, sure: ['yüksek', 'sağlık her hedeften önce gelir']
  };

  // Gelişim alanları: sıra puana göredir
  const order = key => { const i = goals.findIndex(g => g.key === key); return i === -1 ? 99 : i; };
  improve.sort((a, b) => order(a.key) - order(b.key));
  // Ana hedef kartta zaten yazar; listede yalnızca ötekiler kalır
  const others = improve.filter(x => x.key !== main?.key);
  others.forEach(x => {
    const g = goals.find(y => y.key === x.key);
    if (g) x.brief = !high ? g.brief : x.key === 'kulac' ? 'yalnızca rahat tempoda, yakalamalı yüzüş 4×25 m.' : '';
  });

  // Yorumu netleştirecek ölçümler, işe yarama sırasıyla. Nabzı yüksek çocuktan yeni hız testi istenmez
  if (high) clarify.length = 0;
  else {
    if (!T || !N) clarify.unshift(`25 m süre ve kulaç${free ? ' (Serbest)' : ''}: hız, kulaç boyu ve tempo yorumu buna bağlı.`);
    else if (free && !span) clarify.unshift('Boy ve kulaç açıklığı: kulaç sayısının iyi olup olmadığı kol boyuna göre anlaşılır.');
    if (test && test.max >= HR_FULL && !restHr) clarify.push('Dinlenik nabız: toparlanma, dinlenik ve en yüksek nabız birlikte bilinince yorumlanır.');
    if (free && T && !ratio) clarify.push('25 m tahtayla ayak: hızının ne kadarının bacaktan geldiğini gösterir.');
  }
  if (card === null && (T || p50)) clarify.push('Teknik karne: doldurursanız zayıf noktanın nedeni de burada öne çıkar.');

  if (r.att && r.att.total >= 4 && r.att.pct < 60) info.push(`Son 30 günde ${r.att.total} dersten ${r.att.came} tanesine geldi. Bu çalışmalar haftada 2 tekrar ister; önce katılımı konuşun.`);
  const grew = r.height && r.heightPrev ? round(r.height - r.heightPrev, 1) : 0;
  if (grew >= 2 && r.prev?.strokes && N && N < r.prev.strokes) info.push(`Önceki ölçümden beri ${dec(grew)} cm uzamış: kulaç sayısındaki azalmanın bir kısmı boydandır.`);

  const enough = Boolean(main || strong.length || improve.length || normal.length);
  const names = list => list.length > 1 ? `${list.slice(0, -1).join(', ')} ve ${list.at(-1)}` : list[0];
  const s = strong.map(x => STRONG_NAMES[x.key]).slice(0, 3);
  const fine = normal.filter(x => x.ok).map(x => STRONG_NAMES[x.key]).slice(0, 2);
  const summary = !enough ? 'Değerlendirme için henüz yeterli ölçüm yok.'
    : `${s.length ? `Güçlü yanı: ${names(s)}. ` : fine.length ? `Yeterli yanı: ${names(fine)}. ` : ''}${
      !main ? 'Hedef seçmek için ölçüm eksik.' : `Öncelik: ${main.key === 'baraj' ? `${main.event} derecesi` : GOAL_NAMES[main.key].charAt(0).toLocaleLowerCase('tr-TR') + GOAL_NAMES[main.key].slice(1)}.`}`;
  return { summary, care, goal: main, strong, improve: others, normal, events, clarify: clarify.slice(0, 4), info, enough };
}
