// Barajlar sekmesi: seçilen doğum yılının süreleri, sporcunun kendi derecesi ve antrenör özeti
import { EVENT_META, escapeHtml } from './config.js';
import { cleanTime, fmtDiff_, getNextBaraj, parseSec } from './cards.js';

const NAMES = { '50ser': '50 Serbest', '100ser': '100 Serbest', '50sirt': '50 Sırt', '100sirt': '100 Sırt', '50kur': '50 Kurbağa' };
const NEAR_SEC = 2; // antrenör görünümü: hedefe bu kadar saniye kalanlar listelenir
let pickedYear = 0;
let pickedFor = '';
let openEvent = '';
let showAll = false;
let last = null;

const pbsOf = a => a.pbs || a.personalBests || a.pb || {};

// Sticky başlık, üstteki sabit menülerin altında dursun
function setStickyTop_() {
  const h = [...document.querySelectorAll('header, nav.top-nav')]
    .filter(el => el.offsetParent !== null || getComputedStyle(el).position === 'sticky')
    .reduce((sum, el) => sum + el.offsetHeight, 0);
  document.documentElement.style.setProperty('--bench-top', `${h}px`);
}

function defaultYear_(years, own, athletes) {
  if (own && years.includes(own)) return own;
  const count = {};
  athletes.forEach(a => { count[a.birthYear] = (count[a.birthYear] || 0) + 1; });
  return [...years].sort((a, b) => (count[b] || 0) - (count[a] || 0))[0] || 0;
}

function myNote_(state, athlete, key, pb, green, year) {
  if (pb === null) return 'Henüz derece yok';
  if (green === null) return '';
  if (pb > green) return `⏳ ${fmtDiff_(pb - green)} sn kaldı`;
  if (year !== Number(athlete.birthYear)) return '✓ Geçtin';
  const next = getNextBaraj(state, athlete, key);
  if (next && next.done && next.passed && next.passed.year !== next.own) return '✓ Geçtin · Tüm barajlar tamam 🏆';
  if (next && !next.done) return `✓ Geçtin · ${next.year} barajına ${fmtDiff_(next.diff)} sn kaldı`;
  return '✓ Geçtin';
}

// Notu renkli etiketlere böler; saniye büyük ve kalın görünür
function noteHtml_(note) {
  if (!note) return '';
  const chips = note.split(' · ').map(part => {
    const cls = part.startsWith('✓') ? 'ng' : part.startsWith('Henüz') ? 'nn' : 'nw';
    const text = part.startsWith('✓') || part.startsWith('Henüz') || part.startsWith('⏳') ? part : `🎯 ${part}`;
    return `<span class="${cls}">${escapeHtml(text).replace(/([\d:.]+ sn)/, '<b>$1</b>')}</span>`;
  });
  return `<small class="bnote">${chips.join('')}</small>`;
}

// view: 'guest' | 'athlete' | 'coach' | 'staff'
export function renderBenchView(state, view, athlete, athletes) {
  last = [state, view, athlete, athletes];
  const mount = document.getElementById('benchView');
  const full = document.getElementById('benchFull');
  if (!mount || !full) return;

  if (view === 'guest') {
    full.classList.add('hidden');
    mount.innerHTML = `<div class="guest-lock"><i>🔒</i><strong>Barajlar sporcularımıza özel</strong><span>Görmek için giriş yapın.</span><button type="button" class="primary" data-open-login>Giriş Yap</button></div>`;
    return;
  }

  const bench = state.benchmarks || [];
  const years = bench.map(b => Number(b.year)).sort((a, b) => b - a);
  if (!years.length) {
    full.classList.add('hidden');
    mount.innerHTML = '<div class="hint">Barajlar yükleniyor…</div>';
    return;
  }

  const own = view === 'athlete' && athlete ? Number(athlete.birthYear) : 0;
  const forWho = `${view}|${own}`;
  if (forWho !== pickedFor || !years.includes(pickedYear)) {
    pickedFor = forWho;
    pickedYear = defaultYear_(years, own, view === 'coach' ? athletes : []);
  }
  const year = pickedYear;
  const values = bench.find(b => Number(b.year) === year).values || [];
  const coach = view === 'coach';
  const cols = view === 'athlete' && athlete ? 'Sen' : coach ? 'Geçen' : '';

  const rows = EVENT_META.map(([key, , gIdx, yIdx]) => {
    const green = parseSec(values[gIdx]);
    const yellow = parseSec(values[yIdx]);
    let extra = '';
    let below = '';
    let attrs = '';
    if (cols === 'Sen') {
      const raw = pbsOf(athlete)[key];
      const pb = parseSec(raw);
      const color = pb === null || green === null ? 'mn' : pb <= green ? 'mg' : (yellow !== null && pb <= yellow) ? 'my' : 'mr';
      extra = `<span class="bm ${color}">${escapeHtml(pb === null ? '—' : cleanTime(raw))}</span>`;
      below = noteHtml_(myNote_(state, athlete, key, pb, green, year));
    } else if (coach) {
      const list = athletes
        .filter(a => Number(a.birthYear) === year && String(a.status || '').toLocaleLowerCase('tr-TR') !== 'pasif')
        .map(a => ({ name: a.name, raw: pbsOf(a)[key], sec: parseSec(pbsOf(a)[key]) }))
        .filter(x => x.sec !== null && green !== null)
        .sort((a, b) => a.sec - b.sec);
      const passed = list.filter(x => x.sec <= green);
      const near = list.filter(x => x.sec > green && x.sec - green <= NEAR_SEC);
      const open = openEvent === key;
      extra = `<span class="bm">${passed.length} ${open ? '▾' : '▸'}</span>`;
      attrs = ` role="button" tabindex="0" aria-expanded="${open}" data-bench-event="${key}"`;
      if (open) {
        const items = (arr, text) => arr.length ? arr.map(x => `<li><span>${escapeHtml(x.name)}</span><b>${escapeHtml(text(x))}</b></li>`).join('') : '<li><span>Yok</span></li>';
        below = `<div class="bench-who"><p class="G">✓ Geçenler (${passed.length})</p><ul>${items(passed, x => cleanTime(x.raw))}</ul>` +
          `<p class="Y">⏳ ${NEAR_SEC} sn içinde (${near.length})</p><ul>${items(near, x => `+${fmtDiff_(x.sec - green)} sn`)}</ul></div>`;
      }
    }
    return `<div class="br"${attrs}><strong>${NAMES[key]}</strong><span class="G">${escapeHtml(cleanTime(values[gIdx]))}</span><span class="Y">${escapeHtml(cleanTime(values[yIdx]))}</span>${extra}${below}</div>`;
  }).join('');

  const scroll = mount.querySelector('.bench-years')?.scrollLeft;
  mount.innerHTML =
    `<div class="hint">Doğum yılı</div>` +
    `<div class="bench-years">${years.map(y => `<button type="button" class="${y === year ? 'on' : ''}" data-bench-year="${y}" aria-pressed="${y === year}">${y}${y === own ? '<small>Sen</small>' : ''}</button>`).join('')}</div>` +
    `<div class="bench-list${cols ? '' : ' no-extra'}"><div class="br bh"><span>Stil</span><span>🟢 Hedef</span><span>🟡 Yakın</span>${cols ? `<span>${cols}</span>` : ''}</div>${rows}</div>` +
    `<button type="button" class="bench-all" data-bench-all aria-expanded="${showAll}">${showAll ? 'Tüm yılları gizle' : 'Tümünü gör (bütün yıllar)'}</button>` +
    `<div class="bench-info">🟢 <b>Hedef Baraj:</b> bu süreye ulaşan, barajı geçer.<br>🟡 <b>Hedefe Yakın:</b> bu süreye ulaşan, hedefe yaklaşıyor.<br>Barajlar her yıl 31 Aralık gece yarısı güncellenir; sporcunun yalnızca doğum yılına bakılır.</div>`;
  full.classList.toggle('hidden', !showAll);
  setStickyTop_();

  const strip = mount.querySelector('.bench-years');
  if (scroll !== undefined) strip.scrollLeft = scroll;
  else {
    const on = strip.querySelector('.on');
    if (on) strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2 + on.clientWidth / 2;
  }
}

document.addEventListener('click', e => {
  const year = e.target.closest('[data-bench-year]');
  const row = e.target.closest('[data-bench-event]');
  const all = e.target.closest('[data-bench-all]');
  if (e.target.closest('[data-open-login]')) {
    document.getElementById('headerAuthBtn')?.click();
    return;
  }
  if (!last || !(year || row || all)) return;
  if (year) pickedYear = Number(year.dataset.benchYear);
  else if (row) openEvent = openEvent === row.dataset.benchEvent ? '' : row.dataset.benchEvent;
  else showAll = !showAll;
  renderBenchView(...last);
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-bench-event]')) {
    e.preventDefault();
    e.target.click();
  }
});
