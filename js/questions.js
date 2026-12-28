// Quiz soru bankası. Her satır: soru | DOĞRU cevap | yanlış | (yanlış) | antrenör notu
// Seviye: 1 = 7 yaş ve altı, 2 = 8–10 yaş, 3 = 11 yaş ve üstü. Doğru cevap her zaman ilk sıradadır; ekranda karıştırılır.
const BANK = {
start: [`
Duvardan itince ellerin nasıl olmalı?|Üst üste, ileride ok gibi|İki yanda açık|Ok gibi eller suyu kolay yarar.
Havuza atlamadan önce ne yaparsın?|Antrenörün "tamam" demesini beklerim|Hemen atlarım|Güvenlik her zaman önce gelir.
Streamline ne demektir?|Vücudu ok gibi düz tutmak|Suda takla atmak|Düz vücut daha az su direnci görür.
Duvardan iterken ayakların nerede olmalı?|İkisi de duvarda|Havuzun tabanında|İki ayakla güçlü itiş daha uzağa götürür.
Başlangıç düdüğünü duymadan yüzmeye başlar mısın?|Hayır, sinyali beklerim|Evet, erken başlarım|Sabırlı olan temiz başlar.
Sığ suya balıklama atlanır mı?|Hayır, asla|Evet, eğlencelidir|Sığ suya atlamak yaralanmaya yol açar.
Duvardan ittikten sonra önce ne yaparsın?|Biraz süzülürüm|Hemen dururum|Süzülme bedava hızdır.
Ok gibi süzülürken kulakların nerede?|Kollarının arasında|Kollarının çok üstünde|Kollar kulakları sıkınca vücut düzleşir.
Süzülürken bacakların nasıl olmalı?|Bitişik ve uzun|Ayrık ve bükülü|Bitişik bacak daha az fren yapar.
Sırtüstü başlarken nerede olursun?|Suyun içinde, duvara dönük|Dışarıda, arkam suya|Sırtüstü yarışı suyun içinden başlar.
Duvara yaklaşınca ne yaparsın?|Dikkatle duvara dokunurum|Gözümü kapatıp hızlanırım|Duvarı görerek yaklaşmak güvenlidir.
Kenardan güvenli giriş nasıl yapılır?|Antrenörün gösterdiği gibi|İstediğim gibi koşarak|Koşarak girmek tehlikelidir.
Başlamadan önce gözlüğünü ne zaman takarsın?|Bloka çıkmadan önce|Atladıktan sonra|Hazırlık önceden yapılır.
`,`
Duvar itişinden sonra hangi sırayla devam edersin?|Süzülme, ayak vuruşu, kulaç|Kulaç, durma, ayak|Hız kaybolmadan sırayla devam edilir.
Serbestte takla dönüşünde duvara neyin değmesi yeterlidir?|Ayaklarının|İki elinin|Serbestte vücudun herhangi bir yeri değebilir; takla ile ayak değer.
Takla dönüşüne ne zaman başlarsın?|Duvara yaklaşık bir kulaç kala|Elim duvara değince|Erken ya da geç dönmek itişi zayıflatır.
Çıkış bloğunda "Yerlerinize" sesini duyunca ne yaparsın?|Pozisyon alıp kıpırdamadan beklerim|Hafifçe sallanırım|Sinyalden önce hareket hatalı çıkıştır.
Dönüşten sonra ne zaman nefes almak daha iyidir?|İlk kulaçtan sonra|Duvardan ayrılır ayrılmaz|İlk kulaçta nefes almamak hızı korur.
Suya girişte vücudun nasıl olmalı?|Tek noktadan giriyormuş gibi düz|Karın üstü yayılmış|Temiz giriş sıçratmaz ve hız kazandırır.
Su altında yunus vuruşu nereden başlar?|Karın ve kalçadan|Yalnız dizlerden|Dalga hareketi gövdeden başlar.
Duvardan ne kadar derinde itmek daha iyidir?|Yüzeyin biraz altında|Tam yüzeyde|Yüzeyin altında dalga direnci azdır.
Sırtüstü bayrakları görünce ne yaparsın?|Kulaçlarımı saymaya başlarım|Hemen dururum|Sayarak duvara güvenle yaklaşılır.
Yarışta duvara nasıl yaklaşırsın?|Hızımı düşürmeden|Yavaşlayarak|Son metrelerde yavaşlamak zaman kaybettirir.
Çıkışta gözlüğün çıkmaması için ne yaparsın?|Çenemi göğsüme yakın tutarım|Başımı kaldırırım|Baş kollar arasında olunca gözlük yerinde kalır.
Bitişte duvara nasıl dokunursun?|Kolumu uzatıp kayarak|Başımı kaldırıp yavaşlayarak|Uzanmış kol duvara daha erken ulaşır.
Duvardan çıkınca kollarını ne zaman ayırırsın?|Süzülme ve ayak vuruşundan sonra|Duvardayken|Erken açılan kol hızı keser.
`,`
İyi bir çıkışta ilk tepki neye verilir?|Sese|Yandaki sporcunun hareketine|Başkasına bakmak gecikme ve hata getirir.
Blokta grab/track çıkışında ağırlığın nerede olmalı?|Dengeli, fırlamaya hazır|Tamamen topuklarda|Dengeli duruş hızlı ve kurallı çıkış sağlar.
Su altı fazından yüzeye ne zaman çıkmalısın?|Su altı hızım yüzme hızıma inince|Her zaman en sona kadar|Su altında gereksiz kalmak yavaşlatır.
Takla dönüşünde dizlerin duvara temas anında nasıl olmalı?|Bükülü, itişe hazır|Tamamen düz|Bükülü diz güçlü itiş üretir.
Sırtüstü dönüşünde yüzüstü döndükten sonra ne yapılabilir?|Tek veya çift kol çekişle hemen takla|İstediğin kadar yüzüstü kulaç|Fazladan kulaç diskalifiyedir.
Yarış dönüşlerinde süreyi en çok ne kısaltır?|Hızlı takla ve düz süzülme|Duvarda uzun dinlenme|Dönüş, yarışın gizli mesafesidir.
Bayrak takımında sonraki yüzücü bloğu ne zaman terk edebilir?|Gelen yüzücü duvara dokununca|Gelen yüzücüyü görünce|Erken ayrılmak takımı diskalifiye ettirir.
Çıkıştan sonra ilk 15 metrede öncelik nedir?|Hızı koruyup temiz çıkış yapmak|Hemen en sık kulaç|Blok hızını korumak en büyük kazançtır.
Son 5 metrede nefes stratejisi ne olmalı?|Mümkünse nefes sayısını azaltmak|Her kulaçta nefes almak|Daha az nefes, daha az hız kaybı.
Duvardan itişte vücut hangi eksende düz olmalı?|El, baş, kalça, ayak tek çizgide|Kalça belirgin aşağıda|Tek çizgi direnci en aza indirir.
Dönüş antrenmanı neden ayrıca yapılır?|Yarışta ciddi süre kazandırdığı için|Dinlenmek için|Kısa havuzda dönüş sayısı fazladır.
Çıkışta reaksiyon süresini ne iyileştirir?|Sakin odaklanma ve tekrar|Sinyali tahmin etmek|Tahmin hatalı çıkışa yol açar.
Sırtüstü çıkışında kalça için hedef nedir?|Suyun üstünden yay çizerek geçmek|Suya sürtünerek gitmek|Yüksek kalça temiz giriş sağlar.
`],
free_back: [`
Serbest yüzerken nereye bakarsın?|Havuzun dibine|Karşı duvara|Aşağı bakınca bacaklar batmaz.
Sırtüstü yüzerken nereye bakarsın?|Tavana|Ayaklarıma|Tavana bakınca kalça yukarıda kalır.
Ayak vuruşu nereden başlar?|Kalçadan|Sadece ayak parmağından|Uzun bacak daha iyi iter.
Yüzerken nefesini nerede üflersin?|Suyun içinde|Hiç üflemem|Suda üflersen nefes almak kolaylaşır.
Serbestte nefes alırken başın ne yapar?|Yana döner|Öne kalkar|Yana dönmek vücudu düz tutar.
Ayak vururken ayakların nasıl olmalı?|Uzun, parmaklar ileride|Kanca gibi, parmaklar yukarıda|Uzun ayak palet gibi çalışır.
Sırtüstünde karnın nerede olmalı?|Suyun yüzeyine yakın|Dibe doğru|"Oturur" gibi yüzmek yavaşlatır.
Serbest yüzmede kollar nasıl çalışır?|Sırayla, biri öne biri arkaya|İkisi birden|Sırayla kulaç devamlı hız sağlar.
Ayak tahtasını ne için kullanırız?|Ayak vuruşu çalışmak için|Üstüne oturmak için|Tahta bacaklara odaklanmayı sağlar.
Yüzerken burnuna su kaçmasın diye ne yaparsın?|Burnumdan yavaşça hava veririm|Burnumdan su çekerim|Küçük kabarcıklar burnu korur.
Sırtüstü ayak vuruşunda dizler sudan çıkmalı mı?|Hayır, suyun altında kalır|Evet, yüksekte|Dizler çıkarsa hız azalır.
Yıldız duruşu ne işe yarar?|Su üstünde dengede kalmayı öğretir|Daha hızlı dalmayı|Denge, yüzmenin temelidir.
Sırtüstünde kollar nasıl çalışır?|Sırayla|İkisi hep birlikte|Bir kol çekerken diğeri toparlanır.
`,`
Serbestte el suya nereden girmeli?|Omuz hizasında, önde|Başın önünde çaprazlayarak|Çapraz giriş vücudu yılan gibi kıvırır.
Serbest çekişte dirsek nasıl olmalı?|Yüksek, elden yukarıda|Elden daha derinde|Yüksek dirsek daha çok su tutar.
Sırtüstünde el suya hangi parmakla girer?|Serçe parmakla|Baş parmakla|Serçe parmak girişi çekişe hazırlar.
Sırtüstü kulaçta omuzlar ne yapar?|Sırayla döner|Hiç kıpırdamaz|Gövde dönüşü kulacı uzatır.
Serbest nefeste gözlük nasıl görünür?|Bir camı suda kalır|İki camı da havada yüksek|Az dönmek hızı korur.
İki yana nefes almanın faydası nedir?|Dengeli teknik geliştirir|Hiç faydası yoktur|İki taraf da eşit çalışır.
Catch-up drill neyi geliştirir?|Uzanmayı ve zamanlamayı|Dalışı|Bir el diğerini beklerken kulaç uzar.
Kulacın sonunda el nereye kadar gider?|Uyluğun yanına kadar|Göğse kadar|Kulacı yarım bırakmak mesafe kaybettirir.
6 vuruşlu ayak ne demek?|Bir kulaç döngüsünde 6 ayak vuruşu|6 kulaçta 1 vuruş|Kısa mesafede güçlü ritim sağlar.
Sırtüstünde baş nasıl durmalı?|Sabit, kulaklar suda|Sağa sola sallanarak|Sabit baş düz yol demektir.
Kulaç sayını azaltmak için ne yaparsın?|Daha çok uzanıp süzülürüm|Daha küçük çekerim|Uzun kulaç verimdir.
Fermuar drill'inde ne yaparsın?|Parmak ucunu gövde boyunca gezdiririm|Elimi yumruk yaparım|Yüksek dirsek alışkanlığı kazandırır.
Tek kol drill'i neyi çalışır?|Her kolun çekişini ayrı ayrı|Sadece dalışı|Zayıf tarafı fark ettirir.
`,`
Serbest çekişte kuvvetin büyük kısmı nereden gelir?|Sırt ve göğüs kaslarından|Yalnız bilekten|Büyük kaslar daha dayanıklıdır.
"Catch" (suyu yakalama) anında önkol nasıl olmalı?|Dikeye yakın, arkaya bakan|Yatay ve düz|Dik önkol suyu geriye iter.
Gövde rotasyonu neden önemlidir?|Kulacı uzatır ve omzu korur|Sadece görünüş içindir|Dönüş omuz yükünü azaltır.
SWOLF neyi ölçer?|Süre ile kulaç sayısının toplamını|Nabzı|Düşük SWOLF daha verimli yüzmedir.
DPS ne demektir?|Kulaç başına alınan mesafe|Dakikadaki nefes|Yüksek DPS iyi su tutuşunu gösterir.
Fist drill (yumruk) neyi öğretir?|Önkolla suyu hissetmeyi|Ayak vuruşunu|El kapanınca önkol devreye girer.
Sırtüstünde kulaç temposu için omuz çıkışı nasıl olmalı?|Kol çıkmadan omuz önce yükselir|Omuz hep suda|Erken omuz direnci azaltır.
Sprintte nefes sıklığı nasıl planlanır?|Hızı bozmayacak kadar az|Her kulaçta mutlaka|50 metrede az nefes avantajdır.
Negatif split nedir?|İkinci yarıyı birinciden hızlı yüzmek|Geri geri yüzmek|Tempo kontrolü öğretir.
Kulaç frekansı ile boyu arasında ne aranır?|En iyi denge|Yalnız en yüksek frekans|Hız = boy × frekans.
Uzun mesafede ayak vuruşu genelde nasıl kullanılır?|Dengeli ve tasarruflu|Sürekli en sert|Bacaklar çok oksijen harcar.
Serbestte giriş yapan el hemen aşağı bastırırsa ne olur?|Denge bozulur, hız düşer|Hız artar|Önce uzan, sonra tut.
Sırtüstü çekişte kol nasıl olmalı?|Dirsekten bükülü itiş|Dümdüz derine|Bükülü kol daha güçlü iter.
`],
breast_fly: [`
Kurbağalamada ayaklar neye benzer?|Kurbağa gibi açılıp kapanır|Makas gibi sırayla vurur|Adı bu yüzden kurbağalama.
Kelebekte kollar nasıl çıkar?|İkisi birlikte|Sırayla|Kelebek iki kolla aynı anda yüzülür.
Kelebek ayağı neye benzer?|Yunus kuyruğuna|Bisiklet pedalına|İki bacak birlikte dalga yapar.
Kurbağalamada duvara kaç elle dokunulur?|İki elle|Bir elle|Kural böyle: iki el birlikte.
Kurbağalamada kulaçtan sonra ne yaparsın?|Biraz süzülürüm|Hemen dururum|Süzülme yol aldırır.
Kelebekte duvara nasıl dokunulur?|İki elle birlikte|Tek elle|Kelebekte de iki el gerekir.
Kurbağalamada kollar nereye kadar açılır?|Omuzdan biraz geniş|Arkaya, bacaklara kadar|Küçük ve güçlü çekiş yeter.
Yunus gibi dalga hareketi hangi stilde var?|Kelebekte|Sırtüstünde kollarla|Gövde dalgası kelebeğin kalbidir.
Kurbağalamada nefes ne zaman alınır?|Kollar suyu çekerken|Süzülürken|Çekişte baş doğal olarak yükselir.
Kurbağa ayağında ayak uçları nereye bakar?|Dışarıya|İçeriye, çapraz|Dışa dönük ayak suyu daha iyi iter.
Kelebek öğrenmeye nasıl başlanır?|Dalga hareketiyle|En hızlı kulaçla|Önce ritim, sonra güç.
Kurbağalamada iki bacak aynı anda mı hareket eder?|Evet, birlikte|Hayır, sırayla|Sırayla vurmak kural dışıdır.
Kelebekte nefesi nereden alırsın?|Önden|Sırtımdan|Kelebekte nefes önde alınır.
`,`
Kurbağalamada doğru sıra hangisi?|Çek, nefes, vur, süzül|Vur, çek, dur, nefes|Zamanlama hızın anahtarıdır.
Kurbağa ayağında topuklar nereye çekilir?|Kalçaya doğru|Karna doğru|Dizi öne çekmek fren yapar.
Kurbağalamada dizler ne kadar açık olmalı?|Kalça genişliği civarı|Olabildiğince çok|Geniş diz direnci artırır.
Kelebekte bir kulaç döngüsünde kaç yunus vuruşu yapılır?|İki|Beş|Biri girişte, biri çıkışta.
Kelebekte kollar su üstünden nasıl geçer?|Gevşek ve yanlardan|Dimdik yukarıdan|Alçak geçiş enerji korur.
Kelebek nefesinde çene nerede olmalı?|Suya yakın, öne|Yukarıda, yüksek|Yüksek baş kalçayı batırır.
Kurbağalamada ayaklar bitişte nasıl olur?|Birleşir ve uzar|Açık kalır|Bacakları kapatmak itişi tamamlar.
Kurbağalamada eller göğüs önünde birleşince?|Hemen ileri uzanır|Bekler|Bekleyen el fren olur.
Kelebekte ikinci vuruş neye yardım eder?|Kolların sudan çıkmasına|Dalmaya|Güçlü ikinci vuruş kolu kurtarır.
Karışık yüzmede (tek kişi) ilk stil hangisi?|Kelebek|Serbest|Sıra: kelebek, sırt, kurbağa, serbest.
Kurbağalama dönüşünden sonra ne yaparsın?|Süzülüp su altı çekişi yaparım|Hemen nefes alırım|Su altı fazı kurbağalamada çok değerlidir.
Kelebekte el suya nereden girer?|Omuz hizasında|Başın üstünde birleşerek|Omuz hizası giriş omzu korur.
Kurbağa ayağını öğrenirken ne yardım eder?|Havuz kenarında tutunup çalışmak|En derinde tek başına denemek|Tutunarak hareketi hissedersin.
`,`
Kurbağalama kulacında her döngüde baş ne yapmalı?|Su yüzeyini kırmalı|İstenirse su altında kalabilir|Başlangıç ve dönüş sonrası hariç zorunludur.
Kurbağalama su altı çekişinde kaç yunus vuruşu serbesttir?|Bir|İstediğin kadar|Fazlası diskalifiye sebebidir.
Kurbağalamada kalça yükselmesi neye bağlıdır?|Zamanlama ve gövde hareketine|Sadece kol kuvvetine|Kalça yüksekse direnç azalır.
Kelebekte dalga nereden başlar?|Göğüs ve kalçadan|Yalnız ayak bileğinden|Gövde öncü olur, bacak takip eder.
Kelebekte su altında kol toparlanabilir mi?|Hayır, kollar su üstünden gelir|Evet, serbesttir|Kural: toparlanma su üstünden.
Kurbağalamada eller kalça hizasını geçebilir mi?|Yalnız çıkış ve dönüş sonrası ilk çekişte|Her kulaçta|Bunun dışında kural ihlalidir.
Karışık bayrakta ilk yüzülen stil hangisi?|Sırtüstü|Kelebek|Sırtüstü suyun içinden başlayabildiği için ilktir.
Kurbağalamada en büyük itici güç genellikle nereden gelir?|Ayak vuruşundan|Nefesten|Bu yüzden bacak çalışması önemlidir.
200 kelebekte tempo nasıl olmalı?|Kontrollü başlayıp ritmi korumak|İlk 50'de her şeyi vermek|Erken yorulan tekniği kaybeder.
Kelebekte bacaklar arasında küçük açıklık olabilir mi?|Evet, ama birlikte hareket etmeli|Hayır, sırayla vurulur|Simetri ve eş zaman önemlidir.
Kurbağalamada süzülmeyi aşırı uzatmak ne yapar?|Hız düşer|Hız artar|Süzülme hız düşmeden bitmeli.
Kurbağalama bitişinde duvara dokunuş nerede olabilir?|Su üstünde, altında veya hizasında|Yalnız su üstünde|Önemli olan iki elin aynı anda dokunması.
Kelebek zamanlamasında ilk vuruş ne zaman gelir?|Eller suya girerken|Kollar havadayken|Giriş vuruşu kalçayı yükseltir.
`],
rules: [`
Havuz kenarında nasıl yürünür?|Yavaş yürüyerek|Koşarak|Islak zeminde koşmak düşürür.
Arkadaşını suya iter misin?|Hayır, asla|Evet, şaka olur|İtmek tehlikelidir.
Tuvalete gitmeden önce ne yaparsın?|Antrenöre haber veririm|Sessizce giderim|Antrenör herkesin nerede olduğunu bilmeli.
Kulvar ipine asılır mısın?|Hayır|Evet, salıncak gibi|İpler dalga kesmek içindir.
Antrenör konuşurken ne yaparsın?|Dinlerim|Suya vururum|Dinleyen hızlı öğrenir.
Havuza girmeden önce ne yapılır?|Duş alınır|Krem sürülür|Temiz havuz herkes için iyidir.
Kafana ne takarsın?|Bone|Şapka|Bone saçı toplar, suyu temiz tutar.
Suda kendini kötü hissedersen?|Hemen antrenöre söylerim|Kimseye söylemem|Söylemek cesarettir.
Sakızla yüzülür mü?|Hayır|Evet|Sakız boğazına kaçabilir.
Kulvarda hangi taraftan yüzülür?|Antrenörün gösterdiği taraftan, sırayla|Ortadan, istediğim gibi|Düzen çarpışmayı önler.
Ekipman işin bitince ne olur?|Yerine koyarım|Havuzda bırakırım|Düzenli takım, güvenli takım.
Antrenmana geç kalırsan?|Antrenöre haber verip katılırım|Gizlice suya girerim|Antrenör kimin suda olduğunu bilmeli.
Yarışta kazanan arkadaşa ne dersin?|Tebrik ederim|Küserim|Sporcu centilmen olur.
`,`
Yarışta kulvar değiştirirsen ne olur?|Diskalifiye olurum|Bir şey olmaz|Herkes kendi kulvarında kalır.
Serbest yarışta havuz tabanına basıp yürüyebilir misin?|Hayır, yürümek yasaktır|Evet, yorulunca|Yürümek diskalifiye sebebidir.
Serbest ve sırtüstünde su altında en fazla kaç metre?|15 metre|25 metre|15 metrede baş yüzeyi kırmalı.
Hatalı çıkış yapan ne olur?|Diskalifiye olur|İkinci hak alır|Tek çıkış kuralı uygulanır.
Sırtüstü yarışında ne zaman yüzüstü dönülebilir?|Yalnız dönüş sırasında|İstediğin zaman|Dönüş dışında sırtüstü kalınmalı.
Sırtüstü yarış nasıl bitirilir?|Sırtüstü pozisyonda dokunarak|Yüzüstü dönerek|Bitişte sırtüstü kalmak zorunlu.
Kısa kulvar havuzu kaç metredir?|25 metre|50 metre|Uzun kulvar 50 metredir.
Olimpik havuz kaç metredir?|50 metre|100 metre|Olimpiyatlar uzun kulvarda yapılır.
Yarışı bitirince ne yaparsın?|Hakem işaretine kadar kulvarımda beklerim|Hemen diğer kulvara geçerim|Diğerlerini engellememek gerekir.
Kulvarda hızlı biri arkadan gelirse?|Duvarda yol veririm|Ortada dururum|Saygılı kulvar düzeni.
Bayrak yarışında takım kaç kişidir?|Dört|İki|Her biri eşit mesafe yüzer.
Yarış öncesi hangi listeye bakarsın?|Seri ve kulvar listesine|Alışveriş listesine|Serini kaçırmamak için takip et.
Takım arkadaşının eşyasını?|İzinsiz almam|Alıp saklarım|Saygı takımı güçlü tutar.
`,`
Barajı geçmek ne demektir?|Belirlenen süreden daha iyi yüzmek|Yarışı bitirmek|Baraj, yaşa göre hedef süredir.
PB ne demektir?|Kişisel en iyi derece|Takım puanı|Her PB kendi zaferindir.
Kelebekte su altında makas ayak yapılırsa?|Diskalifiye olunur|Serbesttir|Ayaklar birlikte hareket etmeli.
Yarışta kulvar ipinden tutup ilerlemek?|Yasaktır|Serbesttir|İpten güç almak diskalifiyedir.
Serbest stil yarışında hangi teknik kullanılabilir?|İstenen herhangi bir stil|Yalnız krol|Kural adı "serbest"tir; karışık içindeki serbest farklıdır.
Karışık yarışta serbest bölümünde hangisi yapılamaz?|Sırt, kurbağa veya kelebek|Krol|O üç stil dışındaki yüzülmelidir.
Gözlüğün yarışta çıkarsa en doğrusu nedir?|Yüzmeye devam etmek|Durup düzeltmek|Antrenmanda gözlüksüz de dene.
Yarışta duyulan uzun düdük ne anlama gelir?|Bloka çık ya da suya gir|Yarış bitti|Ardından "Yerlerinize" komutu gelir.
Diskalifiye kararına itiraz kim aracılığıyla yapılır?|Antrenör aracılığıyla|Sporcu hakemle tartışarak|Sporcu sakin kalır, antrenör ilgilenir.
Elektronik zaman panosunda bitişi ne durdurur?|Pede yapılan sağlam dokunuş|Suyun sıçraması|Pede güçlü dokunmak gerekir.
Takım arkadaşı hatalı çıkarsa bayrak takımı ne olur?|Takım diskalifiye olur|Yalnız o kişi|Bayrakta herkes birbirine bağlıdır.
Yarış mayosunda ne önemlidir?|Kurallara uygun olması|En renkli olması|Onaylı mayo şartı büyük yarışlarda aranır.
Seri başlamadan toplanma alanına ne zaman gidilir?|Çağrıldığında, erkenden|Düdükten sonra|Geç kalan yarışı kaçırabilir.
`],
recovery: [`
Antrenmandan sonra ne içersin?|Su|Gazlı içecek|Su vücudun en iyi arkadaşı.
Güzel yüzmek için gece ne yaparsın?|Erken uyurum|Geç saate kadar tablet|Uyku kasları onarır.
Antrenmandan önce hangisi iyi?|Muz ya da hafif bir şey|Büyük bir kızartma|Hafif yiyecek mideyi yormaz.
Havuzdan çıkınca ne yaparsın?|Kurulanıp giyinirim|Islak beklerim|Üşümemek için hemen kurulan.
Ateşin varsa antrenmana gider misin?|Hayır, dinlenirim|Evet, gizlerim|Hasta vücut dinlenmek ister.
Sabah kahvaltısı önemli mi?|Evet, enerji verir|Hayır|Güne dolu depoyla başla.
Hangisi kasları güçlendirir?|Süt, yumurta, yoğurt|Şekerleme|Protein yapı taşıdır.
Kulağına su kaçarsa?|Başımı yana eğer, büyüğüme söylerim|Kulağıma bir şey sokarım|Kulağa cisim sokulmaz.
Susamadan su içilir mi?|Evet, azar azar|Hayır, asla|Havuzda da terleriz.
Meyve ve sebze ne verir?|Vitamin|Sadece şeker|Renkli tabak sağlıklı tabaktır.
Yorgun hissedersen?|Büyüğüme ve antrenöre söylerim|Saklarım|Dinlenmek de antrenmandır.
Isınma neden yapılır?|Kaslar hazırlansın diye|Vakit geçsin diye|Isınan kas daha az incinir.
`,`
Antrenmandan 1–2 saat önce ne yemek uygundur?|Hafif karbonhidrat ve su|Ağır yağlı yemek|Sindirimi kolay olan iyi gelir.
Antrenman sonrası toparlanmaya ne yardım eder?|Protein ve karbonhidratlı öğün|Hiç yememek|Kaslar onarım için yakıt ister.
Okul çağında kaç saat uyku iyidir?|9–11 saat|5 saat|Büyüme hormonu uykuda çalışır.
Soğuma (yavaş yüzme) neden yapılır?|Vücut sakince dinlenmeye geçsin diye|Ceza olarak|Soğuma toparlanmayı destekler.
Yarış sabahı ne yapılmalı?|Alışık olduğun kahvaltı|Yeni bir yiyecek denemek|Yarış günü sürpriz istemez.
Yarışta heyecanlanırsan?|Derin ve yavaş nefes alırım|Nefesimi tutarım|Sakin nefes bedeni rahatlatır.
Kötü geçen yarıştan sonra?|Ne öğrendiğime bakarım|Bırakırım|Her yarış bir derstir.
Omzun ağrırsa ne yaparsın?|Antrenöre hemen söylerim|Daha sert yüzerim|Ağrı uyarıdır, saklanmaz.
Enerji içeceği çocuk sporculara uygun mu?|Hayır|Evet, her gün|Su ve doğal besin yeterlidir.
Ekran süresi uykuyu nasıl etkiler?|Uykuya dalmayı zorlaştırır|İyileştirir|Yatmadan önce ekranı bırak.
Islak saçla soğuğa çıkmak?|Kurulayıp bere takmak daha iyi|Sorun olmaz, saçımı ıslak bırakırım|Üşümek toparlanmayı zorlaştırır.
Büyüme döneminde süt ürünleri neye iyi gelir?|Kemiklere|Gözlüğe|Kalsiyum kemik yapar.
Dinlenme günü ne işe yarar?|Vücudun güçlenmesine|Formu yok etmeye|Gelişim dinlenirken olur.
Suda mide krampı girerse?|Antrenöre haber verip çıkarım|Hızlanırım|Kramp dinlenme ister.
`,`
Yarış günü seriler arasında ne yaparsın?|Sıcak kalır, su içer, hafif atıştırırım|Islak mayoyla soğukta otururum|Kaslar sıcak kalmalı.
Sıvı kaybını basitçe nasıl takip edersin?|İdrar rengine bakarak|Saç kuruluğuna bakarak|Açık renk yeterli sıvı demektir.
Sabah dinlenik nabız belirgin yükselmişse?|Yorgunluk olabilir, antrenöre söylerim|Daha ağır çalışırım|Nabız vücudun uyarı ışığıdır.
1 dakikalık nabız düşüşü neyi gösterir?|Toparlanma durumunu|Kulaç boyunu|Hızlı düşüş iyi toparlanma işaretidir.
Büyüme döneminde demir ve kalsiyum?|Dengeli beslenmeyle alınmalı|Önemsizdir|Eksiklik yorgunluk yapabilir; doktora danışılır.
Takviye ürün kullanmadan önce?|Aile ve doktora danışırım|Arkadaşım ne kullanıyorsa alırım|Bilinçsiz takviye zararlı ve yasaklı olabilir.
Hedef nasıl konmalı?|Ölçülebilir ve ulaşılabilir|Belirsiz ve çok uzak|Küçük hedefler büyüğe götürür.
Zihinsel canlandırma nedir?|Yarışı kafanda adım adım yüzmek|Yarışı düşünmemek|Zihin provası güven verir.
Aşırı antrenman belirtisi hangisi?|Sürekli yorgunluk ve isteksizlik|Daha iyi uyku|Fark edersen konuş.
Antrenman günlüğü ne işe yarar?|Gelişimi ve hataları görmeye|Süre kaybettirir|Yazmak farkındalık sağlar.
Okul ve antrenman dengesinde en iyisi?|Haftayı planlamak|Uykudan kısmak|Plan stresi azaltır.
Ağrı ile kas yorgunluğu farkı?|Keskin ya da tek noktadaki ağrı bildirilmeli|Hepsi aynıdır, devam edilir|Keskin ağrı durma işaretidir.
Yarıştan önceki gece en iyisi?|Her zamanki saatte uyumak|Sabaha kadar video izlemek|Düzenli uyku güven verir.
`]
};

// Resimli sorular: çizim anahtarları figures.js içindedir
const PICTURES = [
  [1, 'start', 'Hangi süzülme duruşu doğru?', 'streamOk', 'streamBad', 'Kollar ileride kilitli, vücut düz.'],
  [1, 'free_back', 'Serbestte hangi baş duruşu doğru?', 'headOk', 'headBad', 'Baş aşağı bakınca bacaklar yukarıda kalır.'],
  [1, 'recovery', 'Hangi plank duruşu doğru?', 'plankOk', 'plankBad', 'Bel çökmeden düz gövde.'],
  [1, 'free_back', 'Sırtüstünde hangi duruş doğru?', 'backOk', 'backBad', 'Kalça yüzeye yakın, "oturma" yok.'],
  [2, 'start', 'Duvar itişinde hangisi daha hızlı?', 'streamOk', 'streamBad', 'Ok duruşu direnci azaltır.'],
  [2, 'free_back', 'Serbest çekişte hangi dirsek doğru?', 'elbowOk', 'elbowBad', 'Yüksek dirsek suyu daha iyi tutar.'],
  [2, 'recovery', 'Hangi çömelme doğru?', 'squatOk', 'squatBad', 'Sırt düz, kalça geriye.'],
  [2, 'free_back', 'Sırtüstünde hangi vücut çizgisi doğru?', 'backOk', 'backBad', 'Kalça düşerse hız düşer.'],
  [3, 'free_back', 'Catch anında hangisi doğru?', 'elbowOk', 'elbowBad', 'Önkol geriye bakmalı, dirsek yukarıda.'],
  [3, 'free_back', 'Serbestte hangi baş pozisyonu daha az direnç yaratır?', 'headOk', 'headBad', 'Nötr baş, düz gövde.'],
  [3, 'start', 'Su altında hangi duruş doğru?', 'streamOk', 'streamBad', 'Kollar kulakların arkasında, eller kilitli.'],
  [3, 'recovery', 'Kuru antrenmanda hangi gövde doğru?', 'plankOk', 'plankBad', 'Core sıkı, bel nötr.']
];

function makeId_(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'q' + (h >>> 0).toString(36);
}

export const QUIZ_POOL = [];
Object.entries(BANK).forEach(([theme, levels]) => {
  levels.forEach((block, i) => {
    block.trim().split('\n').forEach(line => {
      const parts = line.split('|');
      const q = parts[0];
      const note = parts[parts.length - 1];
      const options = parts.slice(1, -1);
      QUIZ_POOL.push({ id: makeId_(`${i + 1}|${q}`), level: i + 1, theme, q, options, correct: 0, note, type: options.length === 2 ? 'ab' : 'mcq' });
    });
  });
});
PICTURES.forEach(([level, theme, q, ok, bad, note]) => {
  QUIZ_POOL.push({ id: makeId_(`${level}|${q}|${ok}`), level, theme, q, options: [ok, bad], correct: 0, note, type: 'pic' });
});
