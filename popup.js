// ============================================================
// LinkedIn Mezun Veri Aktarıcı — Popup Script
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
    checkPageStatus();
    loadHistory();
    setupButtons();
});

/**
 * Aktif sekmenin LinkedIn profil sayfası olup olmadığını kontrol eder
 */
function checkPageStatus() {
    const statusCard = document.getElementById("status-card");
    const statusIcon = document.getElementById("status-icon");
    const statusTitle = document.getElementById("status-title");
    const statusDetail = document.getElementById("status-detail");

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0];
        const url = tab?.url || "";

        if (url.match(/https:\/\/www\.linkedin\.com\/in\//)) {
            statusCard.classList.add("active");
            statusCard.classList.remove("inactive");
            statusIcon.textContent = "✅";
            statusTitle.textContent = "LinkedIn Profili Algılandı";
            statusDetail.textContent = "Sayfadaki butonu kullanarak veri çekebilirsiniz";
        } else if (url.includes("linkedin.com")) {
            statusCard.classList.remove("active");
            statusCard.classList.add("inactive");
            statusIcon.textContent = "ℹ️";
            statusTitle.textContent = "LinkedIn Sayfası";
            statusDetail.textContent = "Veri çekmek için bir profil sayfasına gidin (/in/...)";
        } else {
            statusCard.classList.remove("active");
            statusCard.classList.add("inactive");
            statusIcon.textContent = "⚠️";
            statusTitle.textContent = "LinkedIn Sayfası Değil";
            statusDetail.textContent = "Lütfen linkedin.com/in/... adresine gidin";
        }
    });
}

/**
 * Geçmiş verileri yükler
 */
function loadHistory() {
    chrome.storage.local.get(["mezun_gecmis"], (result) => {
        const history = result.mezun_gecmis || [];
        const listEl = document.getElementById("history-list");
        const countEl = document.getElementById("history-count");
        const emptyEl = document.getElementById("history-empty");

        countEl.textContent = history.length;

        if (history.length === 0) {
            listEl.innerHTML = "";
            emptyEl.style.display = "block";
            return;
        }

        emptyEl.style.display = "none";
        listEl.innerHTML = "";

        history.slice(0, 20).forEach((item) => {
            // ad_soyad alanı varsa onu kullan, yoksa eski ad+soyad formatı
            const fullName = item.ad_soyad || ((item.ad || "") + " " + (item.soyad || "")).trim();
            const nameParts = fullName.split(/\s+/);
            const initials =
                (nameParts[0]?.[0] || "?").toUpperCase() +
                (nameParts[nameParts.length - 1]?.[0] || "?").toUpperCase();

            const date = item.cekme_tarihi
                ? new Date(item.cekme_tarihi).toLocaleDateString("tr-TR", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                })
                : "";

            const detail =
                item.universite || item.mevcut_is || item.baslik || "";

            const itemEl = document.createElement("div");
            itemEl.className = "history-item";
            itemEl.innerHTML = `
        <div class="history-avatar">${initials}</div>
        <div class="history-info">
          <div class="history-name">${fullName || "İsimsiz"}</div>
          <div class="history-detail">${detail}</div>
        </div>
        <div class="history-date">${date}</div>
      `;

            listEl.appendChild(itemEl);
        });
    });
}

/**
 * Alt butonları ayarlar
 */
function setupButtons() {
    // Tümünü İndir
    document.getElementById("export-all-btn").addEventListener("click", () => {
        chrome.storage.local.get(["mezun_gecmis"], (result) => {
            const history = result.mezun_gecmis || [];
            if (history.length === 0) {
                alert("Henüz çıkarılmış veri yok!");
                return;
            }

            const blob = new Blob([JSON.stringify(history, null, 2)], {
                type: "application/json;charset=utf-8",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `mezun_verileri_${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            const btn = document.getElementById("export-all-btn");
            btn.textContent = "✅ İndirildi!";
            setTimeout(() => {
                btn.innerHTML = "⬇️ Tümünü İndir";
            }, 2000);
        });
    });

    // Geçmişi Temizle
    document.getElementById("clear-btn").addEventListener("click", () => {
        if (confirm("Tüm geçmiş veriler silinecek. Emin misiniz?")) {
            chrome.storage.local.remove(["mezun_gecmis"], () => {
                loadHistory();
                const btn = document.getElementById("clear-btn");
                btn.textContent = "✅ Temizlendi!";
                setTimeout(() => {
                    btn.innerHTML = "🗑️ Geçmişi Temizle";
                }, 2000);
            });
        }
    });
}
