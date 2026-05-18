// ============================================================
// LinkedIn Mezun Veri Aktarıcı — DOM Parser
// ============================================================
// LinkedIn profil sayfasının DOM yapısından veri çeken fonksiyonlar.
// Bağımlılıklar: constants.js (isSectionHeader, isDateString, vb.)
// ============================================================

// use strict kaldırıldı — Chrome content scripts scope uyumluluğu için

// ── Lazy-Load Tetikleme ──────────────────────────────────────

async function triggerLazyLoad() {
    console.log("[Mezun Aktarıcı] Lazy-load tetikleniyor (scroll)...");
    var sectionIds = ["experience", "education"];
    for (var i = 0; i < sectionIds.length; i++) {
        var el = document.getElementById(sectionIds[i]);
        if (el) {
            el.scrollIntoView({ behavior: "instant", block: "center" });
            await new Promise((r) => setTimeout(r, 800));
        }
    }
    // Sayfanın başına dön
    window.scrollTo(0, 0);
    // Code block'ların yüklenmesi için süre
    await new Promise((r) => setTimeout(r, 800));
    console.log("[Mezun Aktarıcı] Lazy-load tetikleme tamamlandı.");
}

// ── DOM Yardımcıları ─────────────────────────────────────────

/**
 * Bir section içindeki span'lardan anlamlı metin listesini çıkarır.
 * Section başlıklarını ve fazla kısa/uzun metinleri filtreler.
 */
function getVisibleTexts(sectionEl) {
    if (!sectionEl) return [];
    var spans = sectionEl.querySelectorAll("span[aria-hidden='true']");
    return Array.from(spans)
        .map((s) => s.textContent.trim())
        .filter(
            (t) => t.length > 1 && t.length < 300 && !isSectionHeader(t)
        );
}

/**
 * Bir section'daki li elemanlarını bulur
 */
function getSectionItems(sectionAnchor) {
    if (!sectionAnchor) return [];
    var section =
        sectionAnchor.closest("section") || sectionAnchor.parentElement;
    if (!section) return [];

    // LinkedIn'de her deneyim/eğitim bir <li> içinde
    var listItems = section.querySelectorAll(
        "ul > li.artdeco-list__item, ul > li[class*='artdeco-list'], div.pvs-list__outer-container ul > li, ul.pvs-list > li"
    );

    // Eğer li bulunamazsa, diğer container yapılarını dene
    if (listItems.length === 0) {
        var altItems = section.querySelectorAll(
            "div[data-view-name] > div, div.pvs-entity, div.pv-entity__summary-info"
        );
        return Array.from(altItems);
    }

    return Array.from(listItems);
}

// ── Deneyim Parsing ──────────────────────────────────────────

/**
 * Bir li elemanından deneyim bilgisi çıkarır
 */
function parseExperienceItem(liEl) {
    var spans = liEl.querySelectorAll("span[aria-hidden='true']");
    var texts = Array.from(spans)
        .map((s) => s.textContent.trim())
        .filter((t) => t.length > 1 && t.length < 300 && !isSectionHeader(t));

    if (texts.length === 0) return null;

    var sirket = "";
    var pozisyon = "";
    var konum = "";
    var tarih = "";
    var baslangic = null;
    var bitis = null;
    var aktif = false;

    // Metinleri sınıflandır
    var nonDateTexts = [];
    var konumTexts = [];
    for (var i = 0; i < texts.length; i++) {
        var t = texts[i];
        if (isDateString(t)) {
            tarih = t;
        } else if (isDurationString(t)) {
            // Süre bilgisi — atla
        } else if (isLocationString(t)) {
            konumTexts.push(t);
        } else {
            nonDateTexts.push(t);
        }
    }

    // Konum bilgisini ata
    if (konumTexts.length > 0) konum = konumTexts[0];

    // LinkedIn DOM'da iş türü eki (· Tam zamanlı, · Full-time vb.) şirket adıyla birlikte gelir.
    // Bu eki içeren metin şirkettir, diğeri pozisyondur.
    if (nonDateTexts.length >= 2) {
        var first = nonDateTexts[0];
        var second = nonDateTexts[1];
        var firstIsCompany = isCompanyString(first);
        var secondIsCompany = isCompanyString(second);
        var firstIsTitle = isTitleString(first);
        var secondIsTitle = isTitleString(second);

        if (firstIsCompany && !secondIsCompany) {
            // İlk metin şirket, ikinci pozisyon
            sirket = first;
            pozisyon = second;
        } else if (!firstIsCompany && secondIsCompany) {
            // İlk metin pozisyon, ikinci şirket (en yaygın durum)
            pozisyon = first;
            sirket = second;
        } else if (firstIsTitle && !secondIsTitle) {
            // İlk metin unvan gibi görünüyor → pozisyon, ikinci şirket
            pozisyon = first;
            sirket = second;
        } else if (!firstIsTitle && secondIsTitle) {
            // İkinci metin unvan gibi görünüyor → pozisyon, ilki şirket
            sirket = first;
            pozisyon = second;
        } else {
            // Heuristikler belirleyemedi — LinkedIn varsayılan sırası: pozisyon önce
            pozisyon = first;
            sirket = second;
        }
    } else if (nonDateTexts.length === 1) {
        pozisyon = nonDateTexts[0];
    }

    // 3. ve sonraki metinler — konum yoksa konum olabilir
    for (var k = 2; k < nonDateTexts.length; k++) {
        if (!konum && isLocationString(nonDateTexts[k])) {
            konum = nonDateTexts[k];
        }
    }

    // Tarihlerden yıl çıkar
    if (tarih) {
        var parts = tarih.split(/[-–]/).map((p) => p.trim());
        baslangic = extractYearFromDate(parts[0]);
        if (parts.length > 1) {
            if (/present|devam|current|halen|günümüz/i.test(parts[1])) {
                aktif = true;
                bitis = null;
            } else {
                bitis = extractYearFromDate(parts[1]);
            }
        }
    }

    return { sirket, pozisyon, konum, baslangic, bitis, aktif };
}

// ── Eğitim Parsing ───────────────────────────────────────────

/**
 * Bir li elemanından eğitim bilgisi çıkarır
 */
function parseEducationItem(liEl) {
    var spans = liEl.querySelectorAll("span[aria-hidden='true']");
    var texts = Array.from(spans)
        .map((s) => s.textContent.trim())
        .filter((t) => t.length > 1 && t.length < 300 && !isSectionHeader(t));

    if (texts.length === 0) return null;

    var okul = "";
    var bolum = "";
    var derece = "";
    var tarih = "";
    var baslangic = null;
    var bitis = null;

    var nonDateTexts = [];
    for (var i = 0; i < texts.length; i++) {
        var t = texts[i];
        if (isDateString(t)) {
            tarih = t;
        } else if (isDurationString(t)) {
            // skip
        } else {
            nonDateTexts.push(t);
        }
    }

    // İlk metin genellikle okul adı
    if (nonDateTexts.length >= 1) okul = nonDateTexts[0];
    // İkinci metin bölüm veya derece (ör: "Computer Engineering, Bachelor's degree")
    if (nonDateTexts.length >= 2) {
        var second = nonDateTexts[1];
        // Virgülle ayrılmışsa derece ve bölüm birlikte olabilir
        if (second.includes(",")) {
            var subParts = second.split(",").map((s) => s.trim());
            bolum = subParts[0];
            derece = subParts.slice(1).join(", ");
        } else {
            bolum = second;
        }
    }
    if (nonDateTexts.length >= 3) {
        derece = derece || nonDateTexts[2];
    }

    // Tarihlerden yıl çıkar
    if (tarih) {
        var parts = tarih.split(/[-–]/).map((p) => p.trim());
        baslangic = extractYearFromDate(parts[0]);
        if (parts.length > 1) {
            bitis = extractYearFromDate(parts[1]);
        }
    }

    // Heuristik: bolum derece gibi görünüyorsa swap yap
    if (bolum && isDegreeString(bolum) && derece && !isDegreeString(derece)) {
        var temp = bolum;
        bolum = derece;
        derece = temp;
    }

    return { okul, bolum, derece, baslangic, bitis };
}

// ── Ana DOM Çıkarma Fonksiyonu ───────────────────────────────

function extractFromDOM() {
    var result = {
        fullName: "",
        headline: "",
        location: "",
        currentCompany: "",
        currentTitle: "",
        schoolName: "",
        degreeName: "",
        fieldOfStudy: "",
        domEducations: [],
        domExperiences: [],
    };

    // İsim
    var nameEl =
        document.querySelector("h1.text-heading-xlarge") ||
        document.querySelector(".pv-top-card--list h1") ||
        document.querySelector('[data-anonymize="person-name"]') ||
        document.querySelector("h1.inline.t-24") ||
        document.querySelector("h1");
    if (nameEl) {
        result.fullName = nameEl.textContent.trim();
    }

    // Başlık
    var headlineEl =
        document.querySelector(".text-body-medium.break-words") ||
        document.querySelector(".pv-top-card--list .text-body-medium") ||
        document.querySelector('[data-anonymize="headline"]') ||
        document.querySelector("div.text-body-medium");
    if (headlineEl) {
        result.headline = headlineEl.textContent.trim();
    }

    // Konum
    var locationEl =
        document.querySelector(
            ".text-body-small.inline.t-black--light.break-words"
        ) ||
        document.querySelector(".pv-top-card--list-bullet .text-body-small") ||
        document.querySelector('[data-anonymize="location"]') ||
        document.querySelector("span.text-body-small.t-black--light");
    if (locationEl) {
        result.location = locationEl.textContent.trim();
    }

    // ── Deneyim bölümü ──
    var experienceAnchor =
        document.getElementById("experience") ||
        document.querySelector('[id*="experience"]');
    if (experienceAnchor) {
        var expSection =
            experienceAnchor.closest("section") ||
            experienceAnchor.parentElement;
        var expItems = getSectionItems(experienceAnchor);

        console.log(
            `[Mezun Aktarıcı] DOM'da ${expItems.length} deneyim li elemanı bulundu.`
        );

        for (var i = 0; i < expItems.length; i++) {
            var parsed = parseExperienceItem(expItems[i]);
            if (parsed && (parsed.sirket || parsed.pozisyon)) {
                result.domExperiences.push(parsed);
            }
        }

        // İlk aktif deneyimi mevcut iş olarak kaydet
        var activeExp = result.domExperiences.find((e) => e.aktif);
        var firstExp = result.domExperiences[0];
        if (activeExp) {
            result.currentCompany = activeExp.sirket;
            result.currentTitle = activeExp.pozisyon;
        } else if (firstExp) {
            result.currentCompany = firstExp.sirket;
            result.currentTitle = firstExp.pozisyon;
        }

        // Eğer li parse başarısız olduysa, eski yöntemle dene (filtrelenmiş)
        if (result.domExperiences.length === 0 && expSection) {
            var texts = getVisibleTexts(expSection);
            if (texts.length >= 1) result.currentCompany = texts[0];
            if (texts.length >= 2) result.currentTitle = texts[1];
        }
    }

    // ── Eğitim bölümü ──
    var educationAnchor =
        document.getElementById("education") ||
        document.querySelector('[id*="education"]');
    if (educationAnchor) {
        var eduSection =
            educationAnchor.closest("section") ||
            educationAnchor.parentElement;
        var eduItems = getSectionItems(educationAnchor);

        console.log(
            `[Mezun Aktarıcı] DOM'da ${eduItems.length} eğitim li elemanı bulundu.`
        );

        for (var j = 0; j < eduItems.length; j++) {
            var parsed = parseEducationItem(eduItems[j]);
            if (parsed && parsed.okul) {
                result.domEducations.push(parsed);
            }
        }

        // İlk eğitimi birincil olarak kaydet
        var firstEdu = result.domEducations[0];
        if (firstEdu) {
            result.schoolName = firstEdu.okul;
            result.degreeName = firstEdu.derece;
            result.fieldOfStudy = firstEdu.bolum;
        }

        // Eğer li parse başarısız olduysa, eski yöntemle dene (filtrelenmiş)
        if (result.domEducations.length === 0 && eduSection) {
            var texts = getVisibleTexts(eduSection);
            if (texts.length >= 1) result.schoolName = texts[0];
            if (texts.length >= 2) result.degreeName = texts[1];
            if (texts.length >= 3) result.fieldOfStudy = texts[2];
        }
    }

    console.log(
        `[Mezun Aktarıcı] DOM parsing sonucu: ${result.domExperiences.length} deneyim, ${result.domEducations.length} eğitim`
    );

    return result;
}

console.log("[Mezun Aktarıcı] ✅ dom_parser.js yüklendi.");
