// Kuru antrenman hareket havuzu. doz: [7 yaş ve altı, 8–10 yaş, 11 yaş ve üstü]
// "20s" = saniye (sayaç çıkar), "10t" = tekrar; "2x20s" = 2 set
const x = (id, name, pose, d1, d2, d3, tip) => ({ id, name, pose, dose: [d1, d2, d3], tip });

export const EXERCISE_GROUPS = {
  // Esneklik ve duruş
  mobility: [
    x('streamline', 'Streamline Duruşu', 'armsUp', '2x10s', '3x20s', '3x30s', 'Eller üst üste, kollar kulak arkasında, karın sıkı.'),
    x('ankle', 'Ayak Bileği Esnetme', 'kneelAnkle', '2x15s', '2x30s', '3x30s', 'Topukların üzerine otur, ayak sırtını nazikçe esnet.'),
    x('wall_angels', 'Duvar Meleği', 'wallAngel', '1x8t', '2x10t', '3x12t', 'Sırt duvarda, kolları yavaşça yukarı-aşağı kaydır.'),
    x('arm_circles', 'Kol Çevirme', 'armCircle', '2x10t', '2x15t', '3x20t', 'Büyük daireler çiz; önce ileri, sonra geri.'),
    x('side_reach', 'Yana Uzanma', 'sideReach', '2x10s', '2x20s', '3x20s', 'Kalçan sabit, kolunu başının üstünden yana uzat.'),
    x('toe_touch', 'Öne Eğilme', 'toeTouch', '2x10s', '2x20s', '3x30s', 'Dizleri kilitlemeden yavaşça eğil, zorlama.'),
    x('butterfly_sit', 'Kelebek Oturuşu', 'butterflySit', '2x15s', '2x30s', '3x30s', 'Ayak tabanları birleşik, sırtın dik.'),
    x('lunge_stretch', 'Hamle Esnetme', 'lunge', '2x10s', '2x20s', '3x30s', 'Arka bacağı uzat, gövden dik; iki tarafı da yap.'),
    x('cobra', 'Kobra', 'cobra', '2x10s', '2x15s', '3x20s', 'Ellerle yerden göğsünü yavaşça kaldır.'),
    x('cat_cow', 'Kedi – İnek', 'catCow', '1x6t', '2x8t', '2x12t', 'Sırtını yuvarla, sonra yavaşça çukurlaştır.')
  ],
  // Karın ve sırt (core)
  core: [
    x('plank', 'Ön Plank', 'plankOk', '2x10s', '2x30s', '3x40s', 'Dirsekler omuz altında, bel çökmesin.'),
    x('side_plank', 'Yan Plank', 'sidePlank', '2x8s', '2x20s', '3x30s', 'Vücut tek çizgide; iki tarafı da yap.'),
    x('superman', 'Süpermen', 'superman', '2x8s', '2x15s', '3x20s', 'Kol ve bacakları yerden az kaldır, boynunu zorlama.'),
    x('hollow', 'Kayık Duruşu', 'hollow', '2x8s', '2x15s', '3x25s', 'Bel yere yapışık, kol ve bacaklar uzun.'),
    x('dead_bug', 'Ters Böcek', 'deadBug', '1x6t', '2x8t', '3x10t', 'Karşı kol ve bacağı birlikte uzat, belin yerde.'),
    x('bird_dog', 'Kuş – Köpek', 'birdDog', '1x6t', '2x8t', '3x10t', 'Karşı kol ve bacağı uzat, sallanmadan bekle.'),
    x('bridge', 'Köprü', 'bridge', '2x8t', '2x12t', '3x15t', 'Kalçanı kaldır, yukarıda bir saniye bekle.'),
    x('crunch', 'Mekik', 'crunch', '1x8t', '2x10t', '3x15t', 'Boynunu çekme, karnından kalk.'),
    x('v_sit', 'V Oturuşu', 'vSit', '2x5s', '2x15s', '3x20s', 'Sırtın düz, gerekirse dizlerini bük.'),
    x('push_up', 'Şınav', 'pushUp', '1x3t', '2x6t', '3x10t', 'Zorsa dizlerin yerde yap; vücut düz.')
  ],
  // Bacak, denge ve koordinasyon
  legs: [
    x('flutter', 'Kuru Ayak Vuruşu', 'flutter', '2x10s', '3x20s', '3x30s', 'Dizleri bükmeden kalçadan küçük, seri vur.'),
    x('balance_squat', 'Çıkış Squat’ı', 'squatOk', '1x8t', '2x10t', '3x15t', 'Kalça geriye, sırt düz, dizler parmak ucunu geçmesin.'),
    x('one_leg', 'Tek Ayak Denge', 'oneLeg', '2x10s', '2x20s', '3x30s', 'Bir noktaya bak; iki ayağı da çalıştır.'),
    x('jumping_jack', 'Jumping Jack', 'jumpJack', '1x10t', '2x15t', '3x25t', 'Yumuşak in, dizlerini kilitleme.'),
    x('stream_jump', 'Ok Sıçrayışı', 'jumpStream', '1x5t', '2x8t', '3x10t', 'Havada streamline yap, sessizce in.'),
    x('lunge_walk', 'Hamle Yürüyüşü', 'lunge', '1x6t', '2x8t', '3x12t', 'Her adımda arka diz yere yaklaşsın.'),
    x('mountain', 'Dağcı', 'mountain', '2x8s', '2x20s', '3x30s', 'Dizlerini sırayla göğsüne çek.'),
    x('skip_rope', 'İp Atlama (ipsiz olur)', 'skipRope', '2x15s', '2x30s', '3x45s', 'Parmak ucunda hafifçe sek.'),
    x('calf_raise', 'Parmak Ucuna Yükselme', 'stand', '1x10t', '2x12t', '3x20t', 'Yavaş yüksel, yavaş in.'),
    x('start_jump', 'Çömel – Uzan', 'squatOk', '1x6t', '2x8t', '3x12t', 'Çömel, sonra kollarını ok gibi yukarı uzat.')
  ]
};

export const SURPRISES = [
  { id: 's_stream_wall', pose: 'armsUp', name: 'Duvar Oku Meydan Okuması', desc: 'Sırtın duvarda, 60 saniye kusursuz streamline tut (dinlenip tamamlayabilirsin).' },
  { id: 's_family', pose: 'plankOk', name: 'Aile Plankı', desc: 'Evden biriyle birlikte 3 tur plank yapın.' },
  { id: 's_balance', pose: 'oneLeg', name: 'Gözler Kapalı Denge', desc: 'Güvenli bir yerde gözlerin kapalı tek ayak dur; en iyi süreni say.' },
  { id: 's_ankle', pose: 'kneelAnkle', name: 'Palet Ayaklar', desc: 'Film ya da kitap arasında 3 kez ayak bileği esnet.' },
  { id: 's_coach', pose: 'stand', name: 'Küçük Antrenör', desc: 'Ailenden birine doğru streamline duruşunu öğret.' },
  { id: 's_dry_swim', pose: 'armCircle', name: 'Karada Yüzme', desc: 'Ayna karşısında 4 stilin kol hareketini 10’ar kez yap.' },
  { id: 's_water', pose: 'stand', name: 'Su Ustası', desc: 'Bugün su şişeni yanında taşı ve gün boyu azar azar iç.' },
  { id: 's_bag', pose: 'toeTouch', name: 'Çantam Hazır', desc: 'Sonraki antrenman çantanı kendin hazırla.' }
];
