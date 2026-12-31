// Odak notu: çocuğa söylenen cümleler ve Analiz hedefiyle uyumu
// Kurallar: olumlu, kısa, "-ma/-me" ile bitmez ("uzatma" yasak gibi okunur); vücuda değil suya, duvara, hedefe bakar
// (dış odaklı yönerge: Chua ve ark. 2021; yüzmede Freudenheim ve ark. 2010, Stoate ve Wulf 2011)

// cümle: [konu, eski yazılışları]. Eski kayıt tabloda dursa da ekranda yeni cümleyle görünür
const SENTENCES = {
  'Suyu arkaya it, her kulaçta uzun kay': ['kulac', 'Kulacı uzatma'],
  'Suyu kucakla, arkaya güçlü it': ['kulac', 'Serbestte yüksek dirsekle çekiş'],
  'Suyun üstünde ok gibi uzan': ['kulac'],
  'Suya üfle, uzun uzun kay': ['kulac'],
  '25 metreyi daha az kulaçla geç': ['kulac', '25m kulaç sayısını (SPL) düşürme'],
  'Daha az kulaçla daha hızlı yüz': ['kulac', 'SWOLF verimlilik puanını iyileştirme'],
  'Dipteki çizgiyi takip et': ['kulac', 'Serbestte başı sabit tutma'],
  'Suyu arkaya it, ritmini hızlandır': ['tempo', 'Kulacı bozmadan tempoyu artırma'],
  'Duvardan ok gibi çık, hızını sona kadar koru': ['carry', '25 m hızını 50 m’ye taşıma'],
  'Rahat başla, sonu güçlü bitir': ['fade', '100 m’de hızı koruma'],
  'Suya düzenli üfle, sonu güçlü bitir': ['fade', 'Nefes ritmi ve dayanıklılık artışı'],
  '100 metrede iki 50’yi de aynı hızda yüz': ['fade', 'İlk 50m / ikinci 50m tempo dengesi'],
  '200 metrenin ikinci yarısında hızlan': ['fade', '200m dayanıklılık serisinde negatif split yüzme'],
  'Sağdan da soldan da nefes al': ['fade', 'İki taraftan nefes alışkanlığı'],
  'Ayaklarınla suyu kaynat': ['ayak', 'Kesintisiz ayak vuruşu', 'Ayak vuruşunu güçlendirme'],
  'Duvardan ok gibi çık': ['duvar', 'Duvardan çıkışı uzatma'],
  'Duvara hızlı gir, ok gibi çık': ['duvar', 'Dönüş ve çıkış tekniğini oturtma'],
  'Dönüşten sonra uzun uzun süzül': ['duvar', 'Dönüş sonrası süzülmeyi uzatma'],
  'Su altında yunus gibi süzül': ['duvar', 'Su altı süzülme ve vuruş senkronu'],
  'Bloktan şimşek gibi çık': ['duvar', 'Blok çıkışında reaksiyon ve giriş açısını iyileştirme'],
  '50 Serbest rekorunu kır': ['50ser', 'Serbest (Freestyle) PB 50m', '50 Serbest derecesini geliştirme'],
  '100 Serbest rekorunu kır': ['100ser', 'Serbest (Freestyle) PB 100m', '100 Serbest derecesini geliştirme'],
  '50 Sırt rekorunu kır': ['50sirt', 'Sırtüstü (Backstroke) PB 50m', '50 Sırt derecesini geliştirme'],
  '100 Sırt rekorunu kır': ['100sirt', 'Sırtüstü (Backstroke) PB 100m', '100 Sırt derecesini geliştirme'],
  '50 Kurbağa rekorunu kır': ['50kur', 'Kurbağalama (Breaststroke) PB 50m', '50 Kurbağa derecesini geliştirme'],
  'Bir üst yaşın barajını yakala': ['baraj', 'Üst yaş grubu barajına yaklaşma / geçme'],
  '5 branşın hepsinde derecen olsun': ['gozlem', 'Tüm 5 branşta kayıtlı PB tamamlama'],
  'Sırtta bayrakları gör, dönüşe hızlı gir': ['gozlem', 'Sırtüstü bayrak dönüşünde hız kaybını azaltma'],
  'Sırtta göbeğin suyun üstünde olsun': ['gozlem', 'Sırtüstünde kalçayı yukarıda tutma'],
  'Kurbağada çek, nefes al, vur, süzül': ['gozlem', 'Kurbağalama süzülme ve çekiş zamanlamasını sabitleme'],
  'Kurbağada suyu ayaklarınla geriye it': ['gozlem', 'Kurbağalamada ayak vuruşunu geliştirme'],
  'İlk yarışının tadını çıkar': ['moral', 'İlk resmi kulvar yarışı deneyimi'],
  'Yarıştan önce ısın, yarışını hayal et': ['moral', 'Yarış öncesi ısınma ve mental odak rutinini oturtma'],
  'Setten sonra derin ve sakin nefes al': ['moral', '1. dakika nabız toparlanmasını hızlandırma'],
  'Suyun tadını çıkar, kendine güven': ['moral', 'Suda özgüven ve keyifle yüzme'],
  'Her derste aramızda ol': ['moral', 'Derslere düzenli katılım']
};
export const SEASON_GOALS = Object.keys(SENTENCES);
const OLD = Object.fromEntries(Object.entries(SENTENCES).flatMap(([text, [, ...old]]) => old.map(o => [o, text])));
export const friendlyFocus = text => OLD[text] || text;

// Hedefe uyan konular. Teknik bir hedefin yanında "rekor kır" sonuçtur; yalnızca aynı mesafeyse uyar
const FITS = { kulac: ['kulac'], tempo: ['tempo'], carry: ['carry', 'duvar'], fade: ['fade'], kick: ['ayak'], uw: ['duvar', 'carry'], baraj: ['baraj', '50ser', '100ser', '50sirt', '100sirt', '50kur'], nabiz: ['moral'] };

/* same: öneriyle aynı · fit: aynı konu · own: ölçülemeyen konu, antrenörün gözlemi · diff: başka konu · none: odak yok */
export function focusState(goal, current) {
  if (!goal?.focus) return '';
  if (!current) return 'none';
  if (current === goal.focus) return 'same';
  const topic = SENTENCES[current]?.[0] || 'gozlem'; // elle yazılan özel not da gözlemdir
  if ((FITS[goal.key] || []).includes(topic) || (goal.focusAlso || []).includes(topic)) return 'fit';
  return goal.key !== 'nabiz' && (topic === 'gozlem' || topic === 'moral') ? 'own' : 'diff';
}
