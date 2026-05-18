// ============================================================
// LinkedIn Mezun Veri Aktarıcı — Ana Akış Kontrolörü
// ============================================================
// Tekrar enjeksiyon kontrolü, otomatik veri çekme (autoExtract),
// sayfa başlatma (init) ve SPA navigasyon takibi.
// Bağımlılıklar: constants.js, dom_parser.js, code_parser.js, ui.js
// ============================================================

// "use strict" kaldırıldı — Chrome content scripts zincirinde scope sorununa neden olabiliyor

// ── Tekrar Enjeksiyon Kontrolü ───────────────────────────────
if (window.__mezunAktariciYuklendi) {
  console.log("[Mezun Aktarıcı] Zaten yüklü, tekrar enjeksiyon engellendi.");
} else {
  window.__mezunAktariciYuklendi = true;

  // ── Otomatik Veri Çekme ──────────────────────────────────

  async function autoExtract() {
    try {
      // Otomatik çekme kapalıysa atla
      if (!autoExtractEnabled) {
        console.log("[Mezun Aktarıcı] Otomatik çekme KAPALI, atlanıyor. Manuel çekmek için 🎓 butonuna tıklayın.");
        return;
      }

      console.log("[Mezun Aktarıcı] Profil sayfası algılandı, veri çekiliyor...");

      var fab = document.getElementById("mezun-fab");
      if (fab) {
        fab.classList.add("mezun-fab-loading");
        fab.innerHTML = '<span class="mezun-spinner"></span>';
      }

      // 1. İlk deneme — sayfa zaten yüklenmişse veri mevcut olabilir
      extractedData = extractAlumniData();

      // 2. Veri yetersizse → scroll ile lazy-load tetikle ve tekrar dene
      if (!isDataSufficient(extractedData)) {
        console.log(
          "[Mezun Aktarıcı] İlk denemede yeterli veri bulunamadı, lazy-load tetikleniyor..."
        );
        await triggerLazyLoad();
        extractedData = extractAlumniData();
      }

      // 3. Hâlâ yetersizse → son bir deneme daha
      if (!isDataSufficient(extractedData)) {
        console.log("[Mezun Aktarıcı] İkinci deneme de yetersiz, son deneme...");
        await new Promise((r) => setTimeout(r, 1500));
        extractedData = extractAlumniData();
      }

      // ── Auto-Reload Fallback ──
      var currentPath = window.location.pathname;
      var reloadKey = "mezun_reloaded_" + currentPath;

      if (!isDataSufficient(extractedData)) {
        if (!sessionStorage.getItem(reloadKey)) {
          console.log("[Mezun Aktarıcı] Otomatik yenileme yapılıyor (Force Reload)...");
          sessionStorage.setItem(reloadKey, "true");
          if (fab) {
            fab.innerHTML = "🔄";
            fab.title = "Sayfa yenileniyor...";
          }
          window.location.reload();
          return;
        } else {
          console.warn("[Mezun Aktarıcı] Yenileme yapıldı ama yine veri yok. Döngüden çıkıldı.");
        }
      } else {
        sessionStorage.removeItem(reloadKey);
      }

      if (fab) {
        fab.classList.remove("mezun-fab-loading");
        fab.innerHTML = "🎓";
      }

      // Mini kartta göster
      updateMiniCard(extractedData);

      // Konsola yazdır
      if (extractedData.ad_soyad) {
        console.log(
          "[Mezun Aktarıcı] ✅ Veri çekildi:",
          extractedData.ad_soyad
        );
        console.log("[Mezun Aktarıcı] Tam veri:", extractedData);
      } else {
        console.warn("[Mezun Aktarıcı] ⚠️ Profil verisi bulunamadı");
      }

      // Storage'a kaydet
      if (extractedData.ad_soyad) {
        saveToHistory(extractedData);
      }
    } catch (err) {
      console.error("[Mezun Aktarıcı] autoExtract hatası:", err);
    }
  }

  // ── Başlatma ─────────────────────────────────────────────

  var lastUrl = "";

  function init() {
    if (!window.location.pathname.startsWith("/in/")) return;

    // URL değişmediyse tekrar tetikleme
    var currentUrl = window.location.pathname;
    if (currentUrl === lastUrl) return;
    lastUrl = currentUrl;

    // Eski veriyi temizle
    extractedData = null;

    // FAB oluştur
    createFAB();

    // Sayfa içeriğinin yüklenmesini bekle, sonra otomatik çek
    setTimeout(() => autoExtract(), 1800);
  }

  // İlk başlatma
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(init, 1000));
  } else {
    setTimeout(init, 1000);
  }

  // ── LinkedIn SPA Navigasyon Takibi ─────────────────────────
  // LinkedIn pushState/replaceState kullanıyor, bunları dinle

  function onUrlChange() {
    setTimeout(() => {
      if (window.location.pathname.startsWith("/in/")) {
        var currentUrl = window.location.pathname;
        if (currentUrl !== lastUrl) {
          init();
        }
      } else {
        var fabContainer = document.getElementById("mezun-fab-container");
        if (fabContainer) fabContainer.remove();
        lastUrl = "";
      }
    }, 500);
  }

  // popstate (geri/ileri butonu)
  window.addEventListener("popstate", onUrlChange);

  // pushState / replaceState monkey-patch
  var origPushState = history.pushState;
  history.pushState = function () {
    origPushState.apply(this, arguments);
    onUrlChange();
  };

  var origReplaceState = history.replaceState;
  history.replaceState = function () {
    origReplaceState.apply(this, arguments);
    onUrlChange();
  };

  // Fallback: periyodik kontrol (monkey-patch çalışmazsa)
  var urlCheckInterval = setInterval(() => {
    if (window.location.pathname.startsWith("/in/")) {
      var currentUrl = window.location.pathname;
      if (currentUrl !== lastUrl) {
        init();
      }
    } else {
      var fabContainer = document.getElementById("mezun-fab-container");
      if (fabContainer) fabContainer.remove();
      lastUrl = "";
    }
  }, 2000);

  // Sayfa kapatıldığında interval'ı temizle
  window.addEventListener("beforeunload", () => {
    clearInterval(urlCheckInterval);
  });

  console.log("[Mezun Aktarıcı] ✅ content.js (ana akış) yüklendi.");
}
