// ============================================================
// LinkedIn Mezun Veri Aktarıcı — UI Bileşenleri
// ============================================================
// Modal, FAB (Floating Action Button), mini bilgi kartı,
// JSON indirme/kopyalama ve geçmiş kayıt fonksiyonlarını içerir.
// Bağımlılıklar: constants.js, dom_parser.js, code_parser.js
// ============================================================

// use strict kaldırıldı — Chrome content scripts scope uyumluluğu için

// ── JSON İndirme ─────────────────────────────────────────────

function downloadJSON(data, filename) {
  var blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Panoya Kopyalama ─────────────────────────────────────────

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    var textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
    return true;
  }
}

// ── Modal UI ─────────────────────────────────────────────────

function createModal(data) {
  var existing = document.getElementById("mezun-aktarici-modal");
  if (existing) existing.remove();

  var overlay = document.createElement("div");
  overlay.id = "mezun-aktarici-modal";
  overlay.className = "mezun-modal-overlay";

  var mainFields = [
    { label: "Ad Soyad", value: data.ad_soyad, icon: "👤" },
    { label: "Başlık", value: data.baslik, icon: "💼" },
    { label: "Konum", value: data.konum, icon: "📍" },
    { label: "Üniversite", value: data.universite, icon: "🎓" },
    { label: "Bölüm", value: data.bolum, icon: "📚" },
    { label: "Derece", value: data.derece, icon: "📜" },
    { label: "Mevcut İş", value: data.mevcut_is, icon: "🏢" },
    { label: "Pozisyon", value: data.pozisyon, icon: "👔" },
  ];

  var fieldsHTML = mainFields
    .map(
      (f) => `
      <div class="mezun-field">
        <span class="mezun-field-icon">${f.icon}</span>
        <div class="mezun-field-content">
          <span class="mezun-field-label">${f.label}</span>
          <span class="mezun-field-value">${f.value || '<em class="mezun-empty">Bulunamadı</em>'}</span>
        </div>
      </div>
    `
    )
    .join("");

  var educationHTML = "";
  if (data.tum_egitimler && data.tum_egitimler.length > 0) {
    educationHTML = `
      <div class="mezun-section">
        <h4 class="mezun-section-title">🎓 Eğitim Geçmişi</h4>
        ${data.tum_egitimler
        .map(
          (edu) => `
          <div class="mezun-sub-card">
            <strong>${edu.okul || "Bilinmiyor"}</strong>
            ${edu.bolum ? '<span class="mezun-sub-detail">' + edu.bolum + "</span>" : ""}
            ${edu.derece ? '<span class="mezun-sub-detail">' + edu.derece + "</span>" : ""}
            ${edu.baslangic || edu.bitis ? '<span class="mezun-sub-date">' + (edu.baslangic || "?") + " - " + (edu.bitis || "Devam ediyor") + "</span>" : ""}
          </div>
        `
        )
        .join("")}
      </div>
    `;
  }

  var experienceHTML = "";
  if (data.tum_deneyimler && data.tum_deneyimler.length > 0) {
    experienceHTML = `
      <div class="mezun-section">
        <h4 class="mezun-section-title">💼 Deneyim Geçmişi</h4>
        ${data.tum_deneyimler
        .map(
          (exp) => `
          <div class="mezun-sub-card ${exp.aktif ? "mezun-active" : ""}">
            <strong>${exp.sirket || "Bilinmiyor"}</strong>
            ${exp.pozisyon ? '<span class="mezun-sub-detail">' + exp.pozisyon + "</span>" : ""}
            ${exp.konum ? '<span class="mezun-sub-detail">📍 ' + exp.konum + "</span>" : ""}
            <span class="mezun-sub-date">
              ${exp.baslangic || "?"} - ${exp.aktif ? "Devam ediyor ✅" : exp.bitis || "?"}
            </span>
          </div>
        `
        )
        .join("")}
      </div>
    `;
  }

  var jsonStr = JSON.stringify(data, null, 2);
  var filename =
    (data.ad_soyad + "_mezun").replace(/\s+/g, "_") + ".json";

  overlay.innerHTML = `
    <div class="mezun-modal">
      <div class="mezun-modal-header">
        <div class="mezun-modal-title">
          <span class="mezun-modal-icon">🎓</span>
          <div>
            <h3>Mezun Verisi Çıkarıldı</h3>
            <span class="mezun-modal-subtitle">${data.ad_soyad}</span>
          </div>
        </div>
        <button class="mezun-modal-close" id="mezun-close-btn">&times;</button>
      </div>
      
      <div class="mezun-modal-body">
        <div class="mezun-fields-grid">
          ${fieldsHTML}
        </div>
        
        ${educationHTML}
        ${experienceHTML}

        <div class="mezun-section">
          <h4 class="mezun-section-title">📋 JSON Önizleme</h4>
          <div class="mezun-json-preview">
            <pre><code>${jsonStr.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>
          </div>
        </div>
      </div>
      
      <div class="mezun-modal-footer">
        <div class="mezun-footer-left">
          <button class="mezun-btn mezun-btn-refresh" id="mezun-refresh-btn" title="Veriyi yeniden çek">
            🔄 Yenile
          </button>
          <label class="mezun-toggle" title="Profil sayfasına girdiğinizde otomatik veri çekme">
            <input type="checkbox" id="mezun-auto-toggle" ${autoExtractEnabled ? "checked" : ""}>
            <span class="mezun-toggle-slider"></span>
            <span class="mezun-toggle-label">Otomatik</span>
          </label>

        </div>
        <div class="mezun-footer-right">
          <button class="mezun-btn mezun-btn-secondary" id="mezun-copy-btn">
            📋 Kopyala
          </button>
          <button class="mezun-btn mezun-btn-primary" id="mezun-download-btn">
            ⬇️ JSON İndir
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  // ── Event Listeners ──

  document
    .getElementById("mezun-close-btn")
    .addEventListener("click", () => {
      overlay.classList.add("mezun-closing");
      setTimeout(() => overlay.remove(), 300);
    });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      overlay.classList.add("mezun-closing");
      setTimeout(() => overlay.remove(), 300);
    }
  });

  document
    .getElementById("mezun-download-btn")
    .addEventListener("click", () => {
      downloadJSON(data, filename);
      var btn = document.getElementById("mezun-download-btn");
      btn.textContent = "✅ İndirildi!";
      setTimeout(() => {
        btn.innerHTML = "⬇️ JSON İndir";
      }, 2000);
    });

  document
    .getElementById("mezun-copy-btn")
    .addEventListener("click", async () => {
      await copyToClipboard(jsonStr);
      var btn = document.getElementById("mezun-copy-btn");
      btn.textContent = "✅ Kopyalandı!";
      setTimeout(() => {
        btn.innerHTML = "📋 Kopyala";
      }, 2000);
    });

  saveToHistory(data);

  // Yenile butonu — modal içinden sıfırdan çekme
  document
    .getElementById("mezun-refresh-btn")
    .addEventListener("click", async () => {
      var btn = document.getElementById("mezun-refresh-btn");
      btn.innerHTML = '<span class="mezun-spinner-dark"></span> Çekiliyor...';
      btn.disabled = true;

      // Cache temizle ve yeniden çek
      extractedData = null;
      extractedData = extractAlumniData();

      if (!isDataSufficient(extractedData)) {
        await triggerLazyLoad();
        extractedData = extractAlumniData();
      }

      if (!isDataSufficient(extractedData)) {
        await new Promise((r) => setTimeout(r, 2000));
        extractedData = extractAlumniData();
      }

      // Modalı kapat ve yenisi ile aç
      overlay.classList.add("mezun-closing");
      setTimeout(() => {
        overlay.remove();
        updateMiniCard(extractedData);
        createModal(extractedData);
        if (extractedData.ad_soyad) {
          saveToHistory(extractedData);
        }
      }, 300);
    });

  // Otomatik çekme toggle
  document
    .getElementById("mezun-auto-toggle")
    .addEventListener("change", (e) => {
      autoExtractEnabled = e.target.checked;
      console.log(
        `[Mezun Aktarıcı] Otomatik çekme: ${autoExtractEnabled ? "AÇIK" : "KAPALI"}`
      );
      try {
        if (chrome && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ mezun_auto_extract: autoExtractEnabled });
        }
      } catch (e) {
        // Sessizce devam
      }
    });

  requestAnimationFrame(() => {
    overlay.classList.add("mezun-visible");
  });
}

// ── Geçmiş Kayıt ────────────────────────────────────────────

function saveToHistory(data) {
  try {
    if (chrome && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["mezun_gecmis"], (result) => {
        var history = result.mezun_gecmis || [];
        var existingIdx = history.findIndex(
          (h) => h.linkedin_url === data.linkedin_url
        );
        if (existingIdx >= 0) {
          history[existingIdx] = data;
        } else {
          history.unshift(data);
        }
        if (history.length > 100) history.pop();
        chrome.storage.local.set({ mezun_gecmis: history });
      });
    }
  } catch (e) {
    // Storage erişimi yoksa sessizce devam
  }
}

// ── Yüzen Buton (FAB) — Her Zaman Görünür ───────────────────

function createFAB() {
  // Mevcut FAB varsa kaldır
  var existing = document.getElementById("mezun-fab-container");
  if (existing) existing.remove();

  var container = document.createElement("div");
  container.id = "mezun-fab-container";
  container.className = "mezun-fab-container";

  // Mini bilgi kartı (otomatik çekilen veriyi gösterir)
  var miniCard = document.createElement("div");
  miniCard.id = "mezun-mini-card";
  miniCard.className = "mezun-mini-card";

  // Ana FAB butonu (🎓) — modal göster
  var fab = document.createElement("button");
  fab.id = "mezun-fab";
  fab.className = "mezun-fab";
  fab.innerHTML = "🎓";
  fab.title = "Mezun Verisi Göster";

  container.appendChild(miniCard);
  container.appendChild(fab);
  document.body.appendChild(container);

  // Ana FAB tıklama — cached veri varsa modal göster, yoksa çek
  fab.addEventListener("click", async () => {
    if (extractedData) {
      createModal(extractedData);
    } else {
      // Henüz veri yoksa yeniden çek
      await doFreshExtract(fab);
    }
  });

  return { container, miniCard, fab };
}

// ── Sıfırdan Çekme ──────────────────────────────────────────

/**
 * Sıfırdan veri çeker (cache temizler) ve modal gösterir.
 * Hangi butondan çağrıldıysa o butonun loading animasyonunu gösterir.
 */
async function doFreshExtract(triggerBtn) {
  // Cache temizle
  extractedData = null;

  // Loading göster
  var originalHTML = triggerBtn.innerHTML;
  triggerBtn.classList.add("mezun-fab-loading");
  triggerBtn.innerHTML = '<span class="mezun-spinner"></span>';

  // 1. İlk deneme
  extractedData = extractAlumniData();

  // 2. Yetersizse lazy-load tetikle
  if (!isDataSufficient(extractedData)) {
    console.log(
      "[Mezun Aktarıcı] Yeniden çekmede veri yetersiz, lazy-load tetikleniyor..."
    );
    await triggerLazyLoad();
    extractedData = extractAlumniData();
  }

  // 3. Hâlâ yetersizse son deneme
  if (!isDataSufficient(extractedData)) {
    await new Promise((r) => setTimeout(r, 2000));
    extractedData = extractAlumniData();
  }

  // Loading kaldır
  triggerBtn.classList.remove("mezun-fab-loading");
  triggerBtn.innerHTML = originalHTML;

  // Göster
  updateMiniCard(extractedData);
  createModal(extractedData);

  // Kaydet
  if (extractedData.ad_soyad) {
    saveToHistory(extractedData);
  }
}

// ── Mini Kart Güncelleme ─────────────────────────────────────

/**
 * Mini karttaki bilgileri günceller
 */
function updateMiniCard(data) {
  var miniCard = document.getElementById("mezun-mini-card");
  if (!miniCard) return;

  if (!data || !data.ad_soyad) {
    miniCard.innerHTML = `
      <div class="mezun-mini-status mezun-mini-warning">
        ⚠️ Veri bulunamadı
      </div>
    `;
    miniCard.classList.add("mezun-mini-visible");
    return;
  }

  var name = (data.ad_soyad || "").trim();
  var detail = data.baslik || data.universite || data.mevcut_is || "";

  miniCard.innerHTML = `
    <div class="mezun-mini-status mezun-mini-success">
      <div class="mezun-mini-name">✅ ${name}</div>
      ${detail ? '<div class="mezun-mini-detail">' + detail + "</div>" : ""}
      <div class="mezun-mini-hint">Detaylar için tıklayın</div>
    </div>
  `;
  miniCard.classList.add("mezun-mini-visible");
}

console.log("[Mezun Aktarıcı] ✅ ui.js yüklendi.");
