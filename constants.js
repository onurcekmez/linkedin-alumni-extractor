// ============================================================
// LinkedIn Mezun Veri Aktarıcı — Sabitler ve Yardımcı Fonksiyonlar
// ============================================================
// Tüm modüller tarafından kullanılan sabitler, global state
// ve yardımcı (utility) fonksiyonları içerir.
// ============================================================

// use strict kaldırıldı — Chrome content scripts scope uyumluluğu için

// ── Voyager API Tip Sabitleri ─────────────────────────────────
var PROFILE_TYPE = "com.linkedin.voyager.dash.identity.profile.Profile";
var POSITION_TYPE = "com.linkedin.voyager.dash.identity.profile.Position";
var EDUCATION_TYPE = "com.linkedin.voyager.dash.identity.profile.Education";

// ── Global State ──────────────────────────────────────────────
var extractedData = null;
var autoExtractEnabled = true;

// ── chrome.storage'dan Tercih Yükleme ─────────────────────────
try {
    if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(["mezun_auto_extract"], (result) => {
            if (result.mezun_auto_extract !== undefined) {
                autoExtractEnabled = result.mezun_auto_extract;
                console.log(
                    `[Mezun Aktarıcı] Otomatik çekme: ${autoExtractEnabled ? "AÇIK" : "KAPALI"}`
                );
            }
        });
    }
} catch (e) {
    // Sessizce devam
}

// ── Section Başlığı Filtreleme ────────────────────────────────
var SECTION_HEADER_KEYWORDS = [
    "experience",
    "education",
    "deneyim",
    "eğitim",
    "skills",
    "licenses & certifications",
    "licenses",
    "certifications",
    "volunteer",
    "recommendations",
    "projects",
    "publications",
    "honors & awards",
    "courses",
    "organizations",
    "languages",
    "interests",
    "show all",
    "tümünü göster",
    "daha fazla göster",
    "see more",
    "see less",
    "daha az göster",
];

function isSectionHeader(text) {
    var lower = text.toLowerCase().trim();
    return SECTION_HEADER_KEYWORDS.some(
        (kw) => lower === kw || lower === kw + " " || lower.startsWith(kw + " (")
    );
}

// ── Yardımcı Fonksiyonlar ─────────────────────────────────────

function decodeHTMLEntities(text) {
    return text
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#61;/g, "=")
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'");
}

function decodeUnicodeEscapes(text) {
    return text.replace(/\\u([0-9A-Fa-f]{4})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
    );
}

function getPublicIdentifier() {
    var match = window.location.pathname.match(/\/in\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

// ── Tarih / Süre Yardımcıları ─────────────────────────────────

/**
 * Tarih pattern'i olup olmadığını kontrol eder
 * Örnekler: "2020 - 2024", "Oca 2021 - Haz 2023", "Jan 2020 - Present"
 */
function isDateString(text) {
    return (
        /\d{4}/.test(text) &&
        (/[-–]/.test(text) || /present|devam|current|halen|günümüz/i.test(text))
    );
}

/**
 * Süre pattern'i olup olmadığını kontrol eder
 * Örnekler: "3 yıl 2 ay", "1 yr 5 mos", "6 months"
 */
function isDurationString(text) {
    return /\d+\s*(yr|yıl|year|mo|ay|month)/i.test(text);
}

/**
 * Tarih metninden yıl bilgisi çıkarır
 */
function extractYearFromDate(dateText) {
    if (!dateText) return null;
    var match = dateText.match(/(\d{4})/);
    return match ? parseInt(match[1]) : null;
}

/**
 * Metnin bir şirket adı olup olmadığını tahmin eder.
 * LinkedIn'de şirket adları genellikle iş türü eki içerir: "· Tam zamanlı", "· Full-time", vb.
 */
function isCompanyString(text) {
    // İş türü eki var mı?
    if (/·/.test(text)) return true;
    // Yaygın iş türü kalıpları
    if (/tam zamanlı|yarı zamanlı|serbest|dönemsel|sözleşmeli|staj/i.test(text)) return true;
    if (/full.?time|part.?time|freelance|contract|internship|self.?employed/i.test(text)) return true;
    return false;
}

/**
 * Metnin bir pozisyon/unvan olup olmadığını tahmin eder.
 * Code block'tan gelen verilerde companyName ve title ters gelebiliyor.
 */
function isTitleString(text) {
    if (!text) return false;
    return /\b(ceo|cfo|cto|coo|cio|cso|vp|chairman|chairwoman|chairperson|president|vice.?president|officer|board|member|manager|director|engineer|developer|analyst|intern|lead|head|chief|founder|co.?founder|coordinator|specialist|consultant|designer|architect|scientist|researcher|professor|profesör|doçent|doç\.?\s|dr\.?\s|dr\.?$|assistant|associate|senior|junior|müdür|mühendis|geliştirici|uzman|stajyer|koordinatör|başkan|eğitmen|öğretmen|asistan|rektor|rektör|teacher|fellow|advisor|strategist|planner|executive|supervisor|editor|auditor|counsel|attorney|advocate|ambassador|general\s+manager|genel\s+müdür|product\s|project\s)\b/i.test(text);
}

/**
 * Metnin bir konum bilgisi olup olmadığını kontrol eder.
 * Örnekler: "İstanbul, Türkiye", "Remote", "Ankara · Ofisten"
 */
function isLocationString(text) {
    // Kısa konum kalıpları
    if (/türkiye|turkey|deutschland|germany|united|kingdom|states/i.test(text) && text.length < 80) return true;
    // Şehir, Ülke formatı
    if (/^[A-ZÀ-ÖÙ-Ýa-zà-öù-ÿçÇğĞıİöÖşŞüÜ\s]+,\s*[A-ZÀ-ÖÙ-Ýa-zà-öù-ÿçÇğĞıİöÖşŞüÜ\s]+$/.test(text) && text.length < 80) return true;
    // Çalışma türü konumları
    if (/ofisten|uzaktan|hibrit|remote|on.?site|hybrid/i.test(text) && text.length < 80) return true;
    return false;
}

console.log("[Mezun Aktarıcı] ✅ constants.js yüklendi.");
