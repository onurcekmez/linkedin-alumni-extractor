// ============================================================
// LinkedIn Mezun Veri Aktarıcı — Service Worker (Background)
// ============================================================
// Eklenti yüklendiğinde veya güncellendiğinde, zaten açık olan
// LinkedIn sekmelerine content script'leri otomatik enjekte eder.
// ============================================================

chrome.runtime.onInstalled.addListener(async () => {
    console.log("[Mezun Aktarıcı] Eklenti yüklendi/güncellendi, mevcut sekmelere enjeksiyon yapılıyor...");

    const tabs = await chrome.tabs.query({ url: "https://www.linkedin.com/*" });

    for (const tab of tabs) {
        try {
            // Önce CSS enjekte et
            await chrome.scripting.insertCSS({
                target: { tabId: tab.id },
                files: ["styles.css"],
            });

            // Sonra JS dosyalarını sırayla enjekte et
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: [
                    "constants.js",
                    "dom_parser.js",
                    "code_parser.js",
                    "ui.js",
                    "content.js",
                ],
            });

            console.log(`[Mezun Aktarıcı] Tab ${tab.id} (${tab.url}) enjekte edildi.`);
        } catch (err) {
            console.warn(`[Mezun Aktarıcı] Tab ${tab.id} enjeksiyon hatası:`, err.message);
        }
    }
});
