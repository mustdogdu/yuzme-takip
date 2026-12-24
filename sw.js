<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Çerkeş Yüzme • Mustafa Doğdu</title>
  <base href="/yuzme-takip/" />
  <link rel="manifest" href="./manifest.json?v=2026-12-25-01" />
  <meta name="theme-color" content="#0b1220" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="Çerkeş Yüzme" />
  <link rel="icon" type="image/png" sizes="192x192" href="./assets/icons/icon-192.png?v=2026-12-25-01" />
  <link rel="apple-touch-icon" sizes="180x180" href="./assets/icons/icon-180.png?v=2026-12-25-01" />
  <link rel="stylesheet" href="./css/app.css?v=2026-12-25-01" />
</head>
<body>
  <header class="app-header">
    <a id="brandHomeLink" class="brand-link" href="./" title="Anasayfaya dön / Panel bağlantısı">
      <img
        src="./assets/icons/icon-192.png?v=2026-12-25-01"
        alt="Çerkeş Yüzme • Mustafa Doğdu"
        class="brand-mark"
        onerror="this.outerHTML='<span class=\'brand-mark\' aria-hidden=\'true\'>MD</span>'"
      />
      <span class="brand-text">
        <strong>ÇERKEŞ YÜZME</strong>
        <small class="header-sub-text">Mustafa Doğdu • Performans Paneli</small>
      </span>
    </a>
    <div class="header-actions">
      <span id="modeBadge" class="pill role-badge">Veli</span>
      <button id="headerAuthBtn" type="button" class="primary">Giriş</button>
      <button id="headerLogoutBtn" type="button" class="mini danger hidden">Çıkış</button>
    </div>
  </header>

  <nav class="top-nav" aria-label="Ana menü">
    <div class="top-nav-inner">
      <button data-tab="overview" type="button">Barajlar</button>
      <button data-tab="athletes" type="button">Sporcular</button>
      <button data-tab="coach" type="button">Antrenör</button>
    </div>
  </nav>

  <main>
    <div id="apiNotice" class="err hidden"></div>
    <div id="ticker" class="ticker" title="Detayını görmek için tıkla">Duyurular yükleniyor...</div>
    <section id="birthdayPanel" class="bday-panel hidden"></section>

    <section class="kpis">
      <div class="kpi"><span>Sporcu</span><b id="kpiTotal">-</b></div>
      <div class="kpi"><span>Yeşil</span><b id="kpiGreen">-</b></div>
      <div class="kpi"><span>Sarı</span><b id="kpiYellow">-</b></div>
      <div class="kpi kpi-red"><span>Kırmızı</span><b id="kpiRed">-</b></div>
      <div class="kpi"><span>Katılım</span><b id="kpiAtt">-</b></div>
    </section>

    <section id="dailyQuizMount" class="hidden"></section>

    <section id="tab-overview" class="card hidden">
      <div class="row" style="margin-bottom:8px;"><strong>Baraj Tablosu (2022–2012)</strong><span class="pill">Yeşil / Sarı</span></div>
      <div class="table-wrap"><table id="benchTable"></table></div>
      <div class="bench-note">🟢 Yeşil: Hedef baraj · 🟡 Sarı: Koruma sınırı · ⬜ Gri: PB girilmemiş</div>
    </section>

    <section id="tab-athletes" class="card hidden">
      <div id="athleteContent" class="hidden">
        <div class="row" style="margin-bottom:10px;">
          <span id="activeAthleteSession" class="pill coach"></span>
          <div style="display:flex;gap:6px;">
            <button id="refreshBtn" type="button" class="mini">Yenile</button>
            <button id="athleteLogoutBtn" type="button" class="mini">Çıkış</button>
          </div>
        </div>
        <div id="listView">
          <div class="row" style="margin-bottom:10px;">
            <input id="searchInput" placeholder="Ad veya kod ara (örn. ÖİD2018)" style="flex:1;min-width:160px;" />
            <select id="yearFilter"><option value="">Tüm Yıllar</option></select>
          </div>
          <div id="athleteGrid" class="grid"></div>
        </div>
        <div id="focusView" class="focus-wrap hidden"></div>
      </div>
    </section>

    <section id="tab-coach" class="card hidden">
      <div id="pinPanel" class="row">
        <input id="pinInput" type="password" placeholder="PIN" style="max-width:160px;" />
        <button id="loginBtn" class="primary" type="button">Giriş</button>
      </div>
      <div id="coachPanel" class="hidden" style="display:grid;gap:12px;">
        <div class="row coach-only">
          <span class="pill coach">Antrenör Modu</span>
          <button id="logoutBtn" type="button">Çıkış</button>
        </div>
<div class="card coach-only" style="display:grid;gap:8px;background:var(--card2);">
  <strong>Mini Kulvar Testi · Kim Çözdü?</strong>
  <div id="coachQuizSummary" class="hint"></div>
  <div class="coach-table-wrap">
    <table class="coach-table">
      <thead>
        <tr><th>Sporcu</th><th>Kod</th><th>Bugün</th><th>Son Tarih</th><th>Toplam Doğru</th></tr>
      </thead>
      <tbody id="coachQuizTableBody"></tbody>
    </table>
  </div>
</div>
        <div id="lifeguardHeaderBar" class="row hidden">
          <span id="lifeguardModeBadge" class="pill staff">Cankurtaran Yoklama Modu</span>
          <button id="lifeguardLogoutBtn" type="button" class="mini">Çıkış</button>
        </div>

        <div id="attendanceCard" class="card" style="display:grid;gap:8px;background:var(--card2);">
          <div class="row">
            <strong>Toplu Yoklama</strong>
            <span id="attDraftSummary" class="pill">Taslak</span>
          </div>
          <div class="row">
            <input id="attDateInput" type="date" style="width:160px;" />
            <select id="attYearFilter"><option value="">Tüm Yıllar</option></select>
            <button id="attMarkAllPresentBtn" type="button" class="mini success">Tümünü Var Yap</button>
            <button id="attLoadDateBtn" type="button" class="mini">Tarihi Yükle</button>
            <button id="attSaveDraftBtn" type="button" class="mini">Taslağı Kaydet</button>
            <button id="attSaveSheetsBtn" type="button" class="mini primary">Sheets'e Kaydet</button>
            <button id="attExportCsvBtn" type="button" class="mini">Yoklama CSV</button>
          </div>
          <div id="attDraftList" class="att-row-list"></div>
          <div class="hint">İstediğin günün yoklamasını düzenleyip <b>Sheets'e Kaydet</b> dersen aynı Tarih + Kod satırı güncellenir (çoğalmaz).</div>
        </div>

        <form id="upsertForm" class="card coach-only" style="display:grid;gap:8px;background:var(--card2);">
          <strong>Sporcu Ekle / PB &amp; Bilimsel Derece Güncelle</strong>
          <div class="row">
            <input id="aName" placeholder="Ad Soyad" required style="flex:1.4;min-width:160px;" />
            <input id="aYear" type="number" min="2012" max="2022" value="2019" required style="width:92px;" />
            <input id="aBirthDate" placeholder="Doğum Tarihi (GG.AA.YYYY)" style="width:185px;" />
            <select id="aStatus"><option>Aktif</option><option>Pasif</option></select>
          </div>
          <div class="row">
            <input id="aFocusNote" list="seasonGoalsList" placeholder="Sezon Hedefi (15 seçenekten seç veya yaz)" style="flex:1;" />
            <datalist id="seasonGoalsList"></datalist>
          </div>
          <div class="pb-fields">
            <div class="pb-field"><label for="pb50ser">50Serb</label><input id="pb50ser" placeholder="50Serb" /></div>
            <div class="pb-field"><label for="pb100ser">100Serb</label><input id="pb100ser" placeholder="100Serb" /></div>
            <div class="pb-field"><label for="pb50sirt">50Sırt</label><input id="pb50sirt" placeholder="50Sırt" /></div>
            <div class="pb-field"><label for="pb100sirt">100Sırt</label><input id="pb100sirt" placeholder="100Sırt" /></div>
            <div class="pb-field"><label for="pb50kur">50Kur</label><input id="pb50kur" placeholder="50Kur" /></div>
          </div>

          <div class="card" style="display:grid;gap:8px;background:rgba(11,18,32,0.55);padding:10px;">
            <div class="row">
              <strong style="color:#38bdf8;">Bilimsel Dereceler (Kulaç &amp; Nabız)</strong>
              <span class="pill">science_json</span>
            </div>
            <div class="row">
              <select id="sciStroke" aria-label="Stil">
                <option value="Serbest">Serbest</option>
                <option value="Sırtüstü">Sırtüstü</option>
                <option value="Kurbağalama">Kurbağalama</option>
              </select>
              <select id="sciPushType" aria-label="Çıkış Tipi">
                <option value="duvar">Duvar İtişi</option>
                <option value="blok">Blok Çıkışı</option>
              </select>
              <select id="sciHrContext" aria-label="Nabız Ölçüm Koşulu">
                <option value="sabah">Sabah (Yatakta)</option>
                <option value="kenar">Havuz Kenarı</option>
              </select>
              <input id="sciMeasuredAt" type="date" aria-label="Ölçüm Tarihi" style="width:155px;" />
            </div>
            <div class="pb-fields">
              <div class="pb-field"><label for="sciPool25Time">25m Süre (sn)</label><input id="sciPool25Time" type="number" step="0.01" min="0" placeholder="Örn. 16.4" /></div>
              <div class="pb-field"><label for="sciStrokes25">25m Kulaç</label><input id="sciStrokes25" type="number" step="0.5" min="0" placeholder="Örn. 14" /></div>
              <div class="pb-field"><label for="sciRestHr">Dinlenik KAH</label><input id="sciRestHr" type="number" min="0" placeholder="Örn. 58" /></div>
              <div class="pb-field"><label for="sciMaxHr200">200m Max KAH</label><input id="sciMaxHr200" type="number" min="0" placeholder="Örn. 196" /></div>
              <div class="pb-field"><label for="sciRecHr1m">1. dk KAH</label><input id="sciRecHr1m" type="number" min="0" placeholder="Örn. 160" /></div>
            </div>
            <input id="sciFatigueNote" placeholder="İlk/İkinci Yarı &amp; PB Karşılaştırma Notu (isteğe bağlı)" />
            <div id="sciLivePreview" class="hint" style="color:#7dd3fc;">DPS: — · SWOLF: — · 50/100m Tahmin: — · Sabah · Duvar İtişi · 1dk ↓KAH: —</div>
          </div>

          <div class="row" style="justify-content:flex-end;">
            <button class="primary" type="submit">Kaydet</button>
          </div>
        </form>

        <form id="annForm" class="card coach-only" style="display:grid;gap:10px;background:var(--card2);">
          <div class="row">
            <strong>Yeni Duyuru</strong>
            <select id="annType"><option>Yarış</option><option>Ölçüm</option><option>Tatil</option><option>Duyuru</option></select>
          </div>
          <input id="annTitle" placeholder="Başlık" required />
          <textarea id="annDetail" rows="6" placeholder="Detay metni (Enter ile alt satıra geçebilirsin, satır sonları korunur)..." style="width:100%;min-height:140px;"></textarea>
          <div class="row" style="justify-content:flex-end;">
            <button class="primary" type="submit">Yayınla</button>
          </div>
        </form>

        <div class="card coach-only" style="display:grid;gap:8px;background:var(--card2);">
          <strong>Mevcut Duyurular</strong>
          <div id="coachAnnList" class="ann-list"></div>
        </div>

        <div class="card coach-only" style="display:grid;gap:8px;background:var(--card2);">
          <strong>Yedek / Dışa Aktarım</strong>
          <div class="row">
            <button id="exportCsvBtn" type="button" class="primary">Sporcu Yedek CSV İndir</button>
            <button id="exportJsonBtn" type="button">Tam JSON Yedek İndir</button>
          </div>
          <div class="hint">Sezon sonu veya veli toplantısı öncesi sporcu listesi, PB süreleri, bölgeler, yıldız ve katılım oranlarını tek dosyada alır.</div>
        </div>

        <div class="card coach-only" style="display:grid;gap:8px;background:var(--card2);">
          <strong>Sporcu / Cankurtaran Şifre Sıfırlama &amp; Durum Tablosu</strong>
          <div class="row">
            <input id="resetCodeInput" placeholder="Erişim kodu (örn. MESİAL2017 veya CK-01)" style="flex:1;min-width:180px;" />
            <button id="resetAuthBtn" type="button" class="mini primary">Şifreyi Sıfırla</button>
          </div>
          <div id="coachAuthSummary" class="hint"></div>
          <div class="row">
            <input id="authSearchInput" placeholder="Kod veya ad ara..." style="flex:1;min-width:160px;" />
            <select id="authStatusFilter">
              <option value="">Tüm Durumlar</option>
              <option value="Kurulum Bekliyor">Kurulum Bekliyor</option>
              <option value="Sıfırlandı">Sıfırlandı</option>
              <option value="Aktif">Aktif</option>
            </select>
          </div>
          <div class="coach-table-wrap">
            <table class="coach-table">
              <thead>
                <tr><th>Sporcu</th><th>Yıl</th><th>Kod</th><th>Durum</th><th>İşlem</th></tr>
              </thead>
              <tbody id="authStatusTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  </main>

  <div id="authModalBackdrop" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
    <div class="gate-card" style="margin:0;width:100%;">
      <div class="row">
        <strong id="authModalTitle" style="color:#38bdf8;">🔒 Veli / Cankurtaran Girişi</strong>
        <button id="authModalClose" type="button" class="mini">✕</button>
      </div>
      <div class="gate-tabs">
        <button id="gateModeLogin" type="button" class="active">Giriş Yap</button>
        <button id="gateModeActivate" type="button">Hesabını Aktifleştir</button>
      </div>
      <input id="gateCode" placeholder="Erişim Kodu (örn. MESİAL2017 veya CK-01)" autocomplete="username" />
      <input id="gatePass" type="password" placeholder="Şifreniz" autocomplete="current-password" />
      <input id="gatePassConfirm" type="password" class="hidden" placeholder="Şifreyi Tekrar Yazın (en az 6 karakter)" />
      <input id="gateHint" class="hidden" placeholder="Kurtarma ipucu (isteğe bağlı, örn. İlk havuz)" />
      <div id="gateMsg" class="err hidden"></div>
      <button id="gateSubmit" type="button" class="primary">Devam Et</button>
      <div class="hint">
        Yeni eklendiyseniz <b>Hesabını Aktifleştir</b> sekmesinden kodunuzla kendi şifrenizi belirleyin. Cankurtaran kodları: <b>CK-01</b>, <b>CK-02</b>.
      </div>
    </div>
  </div>

  <div id="annModalBackdrop" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="annModalTitle">
    <div class="modal-card">
      <div class="row">
        <strong id="annModalTitle" style="color:#38bdf8;">Duyuru Düzenle</strong>
        <button id="annModalClose" type="button" class="mini">✕</button>
      </div>
      <div class="row">
        <label style="flex:1;min-width:150px;">
          Tür
          <select id="annEditType">
            <option value="Yarış">Yarış</option>
            <option value="Ölçüm">Ölçüm</option>
            <option value="Tatil">Tatil</option>
            <option value="Duyuru">Duyuru</option>
          </select>
        </label>
        <label style="flex:2;min-width:200px;">
          Başlık
          <input id="annEditTitle" type="text" required />
        </label>
      </div>
      <label>
        Detay Metni (Satır geçişleri ve madde işaretleri korunur)
        <textarea id="annEditDetail" rows="10" style="min-height:220px;"></textarea>
      </label>
      <div class="row" style="justify-content:flex-end;">
        <button id="annModalCancel" type="button">İptal</button>
        <button id="annModalSave" type="button" class="primary">Kaydet</button>
      </div>
    </div>
  </div>

  <div id="annViewBackdrop" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="annViewTitle">
    <div class="modal-card">
      <div class="row">
        <span id="annViewType" class="pill coach">Duyuru</span>
        <button id="annViewClose" type="button" class="mini">✕</button>
      </div>
      <strong id="annViewTitle" style="font-size:18px;"></strong>
      <div id="annViewBody" class="ann-view-body"></div>
      <div class="row" style="justify-content:flex-end;">
        <button id="annViewCopy" type="button">Metni Kopyala</button>
        <button id="annViewWhatsApp" type="button" class="success">WhatsApp'ta Paylaş</button>
      </div>
    </div>
  </div>

  <div id="bdayModalBackdrop" class="bday-modal-backdrop hidden" role="dialog" aria-modal="true">
    <div class="bday-modal">
      <div class="row">
        <strong style="color:#fcd34d;">🎂 Doğum Günü Kartı Hazırla</strong>
        <button id="bdayModalClose" type="button" class="mini">✕</button>
      </div>
      <div id="bdayModalAthlete" style="font-size:13px;color:#94a3b8;"></div>
      <label>
1. En Güçlü Kulaç (20 seçenekten seç veya özel yaz)
  <select id="bdayStrokeSelect"></select>
</label>
<label id="bdayStrokeCustomWrap" class="hidden">
  Özel Kulaç Etiketi
  <input id="bdayStrokeInput" type="text" placeholder="Örn. 50m Serbest & Sırtüstü Yıldızı" />
</label>
      <label>
2. Yeni Sezon Dileği (20 seçenekten seç)
        <select id="bdayWishSelect"></select>
      </label>
      <div class="row" style="font-size:12px;color:#94a3b8;">
        <span>3. Takım Rozeti:</span>
        <strong id="bdayTeamPreview" style="color:#6ee7b7;"></strong>
      </div>
      <div class="row" style="justify-content:flex-end;padding-top:4px;">
        <button id="bdayModalCancel" type="button">İptal</button>
        <button id="bdayModalDownload" type="button" class="primary">PNG İndir</button>
      </div>
    </div>
  </div>

  <nav class="bottom" aria-label="Alt menü">
    <button data-tab="overview" type="button">Barajlar</button>
    <button data-tab="athletes" type="button">Sporcular</button>
    <button data-tab="coach" type="button">Antrenör</button>
  </nav>

  <script type="module" src="./js/app.js?v=2026-12-25-01"></script>
</body>
</html>
