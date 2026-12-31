export const API_URL = 'https://script.google.com/macros/s/AKfycbzPFUpdZsfPIw4wnU4EBdVQm8ZAGFNDpGNwGY6ISSNbrNcusJzB4pw5OPvLhLMRXZMl/exec';
export const SW_VERSION = '2026-12-31-11';
export const PIN_STORAGE_KEY = 'yt_coach_pin_session';
export const ATH_AUTH_KEY = 'yt_athlete_auth_v1';
export const REMEMBER_KEY = 'yt_remember_v1';
// Sporcunun son gelen bilgileri: uygulama açılınca beklemeden gösterilir
export const DATA_CACHE_KEY = 'yt_athlete_data_v1';
export const LAST_CODE_KEY = 'yt_last_code_v1';
// "Şifremi unuttum" mesajının gideceği numara, ör. '905321234567'.
// Boş bırakılırsa veli WhatsApp'ta kişiyi kendisi seçer; numaranız sitede görünmez.
export const COACH_WHATSAPP = '';
export const AUTH_RESET_LOG_KEY = 'yt_coach_reset_log_v1';
export const ATT_DRAFT_KEY = 'yt_attendance_draft_v1';
export const TAB_PATHS = { overview: 'Barajlar', athletes: 'Sporcular', coach: 'Antrenor', analysis: 'Analiz' };
export const PATH_TABS = { barajlar: 'overview', sporcular: 'athletes', antrenor: 'coach', 'antrenör': 'coach', analiz: 'analysis' };
export const BIRTHDAY_WINDOW_DAYS = 10;

export const BIRTHDAY_WISHES = [
  'Yeni yaşında kulaçların daha akıcı, hedeflerin daha yakın olsun!',
  'Suyun enerjisi her kulaçta seni biraz daha ileri taşısın.',
  'Yeni yaşın sana sağlık, neşe ve bol kürsü getirsin!',
  'Sabrın ve emeğin bu sezonda en güzel derecelere dönüşsün.',
  'Çıkışların ok gibi, dönüşlerin jilet gibi olsun!',
  'Yeni yaşında her antrenman bir keyfe, her yarış bir bayrama dönüşsün.',
  'Kulvarın hep açık, nefesin hep güçlü olsun!',
  'Küçük adımlarla başlayan büyük hikâyenin en güzel sayfası bu yaş olsun.',
  'Disiplininle parladığın bu yeni yaşta hayallerine dokun!',
  'Kulaçların ritmini bulsun, özgüvenin hiç eksilmesin.',
  'Yeni yaşında rekorlar kadar dostluklar da biriktir!',
  'Suyla kurduğun bu güzel bağ seni çok daha uzaklara taşısın.',
  'Her sabah havuza gülümseyerek girdiğin harika bir yıl dilerim.',
  'Emeklerinin karşılığını madalyalar ve gülümsemelerle alacağın bir yaş olsun!',
  'Yeni yaşın cesaret, hız ve bolca mutluluk getirsin.',
  'Zorlandığın anlarda bile pes etmeyen yüreğinle gurur duyuyoruz.',
  'Suyun sakinliği ruhuna, hızı kulvarına yansısın.',
  'Bu sezon senin sezonun olsun; nice mutlu yaşlara!',
  'Yeni yaşında her kulaçta kendi sınırlarını aş!',
  'Sağlıklı, mutlu ve kupalarla dolu bir yeni yaş dilerim!'
];

export const SEASON_GOALS = [
  'Serbest (Freestyle) PB 50m',
  'Serbest (Freestyle) PB 100m',
  'Sırtüstü (Backstroke) PB 50m',
  'Sırtüstü (Backstroke) PB 100m',
  'Kurbağalama (Breaststroke) PB 50m',
  'Dönüş ve çıkış tekniğini oturtma',
  'Su altı süzülme ve vuruş senkronu',
  'Nefes ritmi ve dayanıklılık artışı',
  'İlk resmi kulvar yarışı deneyimi',
  'Tüm 5 branşta kayıtlı PB tamamlama',
  '25m kulaç sayısını (SPL) düşürme',
  'SWOLF verimlilik puanını iyileştirme',
  'İlk 50m / ikinci 50m tempo dengesi',
  '1. dakika nabız toparlanmasını hızlandırma',
  'Üst yaş grubu barajına yaklaşma / geçme',
  'Blok çıkışında reaksiyon ve giriş açısını iyileştirme',
  '200m dayanıklılık serisinde negatif split yüzme',
  'Sırtüstü bayrak dönüşünde hız kaybını azaltma',
  'Kurbağalama süzülme ve çekiş zamanlamasını sabitleme',
  'Yarış öncesi ısınma ve mental odak rutinini oturtma',
  'Serbestte başı sabit tutma',
  'Serbestte yüksek dirsekle çekiş',
  'İki taraftan nefes alışkanlığı',
  'Sırtüstünde kalçayı yukarıda tutma',
  'Kesintisiz ayak vuruşu',
  'Kurbağalamada ayak vuruşunu geliştirme',
  'Dönüş sonrası süzülmeyi uzatma',
  'Suda özgüven ve keyifle yüzme',
  'Derslere düzenli katılım'
];

export const EVENT_META = [
  ['50ser', '50Serb', 0, 1],
  ['100ser', '100Serb', 2, 3],
  ['50sirt', '50Sırt', 4, 5],
  ['100sirt', '100Sırt', 6, 7],
  ['50kur', '50Kur', 8, 9]
];

// Yaş grubu (yüzmede doğum yılına göre): 1 = 7 yaş ve altı, 2 = 8–10, 3 = 11 ve üstü
export function ageLevel(athlete) {
  const year = Number(athlete?.birthYear || 0);
  if (!year) return 2;
  const age = new Date().getFullYear() - year;
  return age <= 7 ? 1 : age <= 10 ? 2 : 3;
}

// Karakter sistemi bu tarihte (Türkiye saati) kendiliğinden açılır
export const LAUNCH_DATE = '2027-01-01';
export function isLaunched() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }) >= LAUNCH_DATE;
}

export function escapeHtml(val) {
  return String(val || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function normalizeNewlines(val) {
  return String(val || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}
export function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function getBasePath() {
  const p = location.pathname;
  if (p.indexOf('/yuzme-takip') !== -1) return '/yuzme-takip';
  const parts = p.split('/').filter(Boolean);
  if (parts.length && PATH_TABS[parts[parts.length - 1].toLowerCase()]) parts.pop();
  return parts.length ? '/' + parts.join('/') : '';
}
export function normalizeEventLabel(lbl) {
  const s = String(lbl || '').trim();
  const map = {
    '50ser': '50Serb', '50s': '50Serb', '100ser': '100Serb', '100s': '100Serb',
    '200ser': '200Serb', '200s': '200Serb', '400ser': '400Serb', '400s': '400Serb',
    '50sirt': '50Sırt', '100sirt': '100Sırt', '50kur': '50Kur'
  };
  return map[s.toLowerCase()] || s;
}
export async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...options, redirect: 'follow', signal: controller.signal }); }
  finally { clearTimeout(timer); }
}
// Sunucu oturumu geçersiz saydığında cihazdaki oturumu kapatıp giriş ekranına döner
export function handleSessionExpired(data) {
  if (!data || !data.sessionExpired) return false;
  sessionStorage.removeItem(ATH_AUTH_KEY);
  try { localStorage.removeItem(REMEMBER_KEY); localStorage.removeItem(DATA_CACHE_KEY); } catch (_) {}
  sessionStorage.removeItem(DATA_CACHE_KEY);
  sessionStorage.removeItem('yt_staff_cache_v1');
  sessionStorage.setItem('yt_session_expired', '1');
  location.reload();
  return true;
}
// Antrenörün tanınan cihazı: anahtar yalnızca PIN'li isteklerle gider
export const DEVICE_KEY = 'yt_coach_device_v1';
export const deviceToken = () => { try { return localStorage.getItem(DEVICE_KEY) || ''; } catch (_) { return ''; } };
export async function postJson(payload, timeoutMs) {
  const body = payload.pin ? { ...payload, device: deviceToken() } : payload;
  const res = await fetchWithTimeout(API_URL, { method: 'POST', body: JSON.stringify(body) }, timeoutMs);
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch (e) { throw new Error('API JSON yanıtı vermedi'); }
  handleSessionExpired(data);
  if (!data.ok) throw Object.assign(new Error(data.error || 'İşlem başarısız'), { codeExpired: data.codeExpired });
  return data;
}
