// ============================================================
// LinkedIn Mezun Veri Aktarıcı — Code Block Parser
// ============================================================
// LinkedIn sayfalarındaki gizli <code> bloklarından Voyager API
// verilerini çeker ve yapılandırılmış formata dönüştürür.
// Bağımlılıklar: constants.js, dom_parser.js
// ============================================================

// use strict kaldırıldı — Chrome content scripts scope uyumluluğu için

/**
 * Bir metnin derece (degree) adı olup olmadığını tahmin eder.
 * LinkedIn bazen fieldOfStudy ve degreeName'i ters gönderir.
 */
function isDegreeString(text) {
    if (!text) return false;
    var lower = text.toLowerCase().trim();
    return /\b(phd|ph\.d|doctor|doktora|master|yüksek lisans|bachelor|lisans\b|associate|diploma|mba|msc|bsc|bs|ba|ms|degree|derece|mezun)\b/i.test(lower);
}

/**
 * companyName ve title alanlarının yer değiştirip değiştirmediğini kontrol eder.
 * LinkedIn API bazen companyName'e unvan, title'a şirket koyuyor.
 * @param {string} rawCompany - API'den gelen companyName
 * @param {string} rawTitle - API'den gelen title
 * @returns {boolean} - true ise swap yapılmalı
 */
function needsSwap(rawCompany, rawTitle) {
    if (!rawCompany || !rawTitle) return false;

    var companyIsTitle = isTitleString(rawCompany);
    var titleIsTitle = isTitleString(rawTitle);
    var companyIsCompany = isCompanyString(rawCompany);
    var titleIsCompany = isCompanyString(rawTitle);

    // Durum 1: companyName unvan gibi ve title unvan gibi DEĞİL → swap
    if (companyIsTitle && !titleIsTitle && !companyIsCompany) return true;

    // Durum 2: title şirket gibi (· içeriyor) ve companyName şirket DEĞİL → swap
    if (titleIsCompany && !companyIsCompany) return true;

    // Durum 3: title unvan DEĞİL ve companyName unvan → swap
    // (Durum 1 ile aynı, ama açıkça tekrar)

    return false;
}

// ── Code Block Parsing ───────────────────────────────────────

function parseCodeBlocks(publicId) {
    var codeElements = document.querySelectorAll("code");
    var allIncluded = [];

    codeElements.forEach((codeEl) => {
        try {
            var text = codeEl.textContent || "";
            if (text.length < 50) return;

            // Performans: "included" içermeyen code block'ları atla
            if (!text.includes("included")) return;

            // publicId filtresi gevşetildi — bazı profillerde ID code block'ta bulunmuyor
            // if (publicId && !text.includes(publicId)) return;

            text = decodeHTMLEntities(text);
            text = decodeUnicodeEscapes(text);

            var data = JSON.parse(text);
            var included = data.included || [];

            included.forEach((item) => {
                if (item && typeof item === "object") {
                    allIncluded.push(item);
                }
            });
        } catch (e) {
            // JSON parse hatası — loglayalım
            if (text.length > 200) {
                console.debug("[Mezun Aktarıcı] Code block parse hatası:", e.message, "(uzunluk:", text.length, ")");
            }
        }
    });

    return allIncluded;
}

// ── Profil Çıkarma ───────────────────────────────────────────

function extractProfileFromIncluded(items, publicId) {
    var profiles = items.filter(
        (item) =>
            item.$type === PROFILE_TYPE ||
            (item.$type && item.$type.includes("identity.profile.Profile"))
    );

    // Önce tam eşleşen profili bul
    var ownerProfile = profiles.find(
        (p) => p.publicIdentifier === publicId
    );

    // Tam eşleşme yoksa URL-decoded deneme
    if (!ownerProfile && publicId) {
        ownerProfile = profiles.find(
            (p) => p.publicIdentifier && decodeURIComponent(p.publicIdentifier) === publicId
        );
    }

    // Hala yoksa ve tek profil varsa onu kullan (fallback)
    if (!ownerProfile && profiles.length === 1) {
        console.log("[Mezun Aktarıcı] publicId eşleşmedi ama tek profil var, kullanılıyor.");
        ownerProfile = profiles[0];
    }

    // Birden fazla profil ama hiçbiri eşleşmiyorsa, log yaz
    if (!ownerProfile && profiles.length > 1) {
        console.warn(`[Mezun Aktarıcı] ${profiles.length} profil bulundu ama publicId eşleşmedi. Aranan: ${publicId}`);
    }

    return ownerProfile || null;
}

// ── Pozisyon Çıkarma ─────────────────────────────────────────

function extractCurrentPosition(items) {
    var positions = items.filter(
        (item) =>
            item.$type === POSITION_TYPE ||
            (item.$type && item.$type.includes("identity.profile.Position"))
    );

    var currentPosition = positions.find((p) => {
        var dateRange = p.dateRange || p.timePeriod || {};
        return !dateRange.end && !dateRange.endDate;
    });

    if (!currentPosition && positions.length > 0) {
        currentPosition = positions[0];
    }

    return currentPosition;
}

// ── Eğitim Çıkarma ──────────────────────────────────────────

function extractEducation(items) {
    return items.filter(
        (item) =>
            item.$type === EDUCATION_TYPE ||
            (item.$type && item.$type.includes("identity.profile.Education"))
    );
}

// ── Veri Yeterliliği Kontrolü ────────────────────────────────

/**
 * Verinin yeterli olup olmadığını kontrol eder.
 * En az isim VEYA eğitim VEYA deneyim bilgisi bulunmalı.
 */
function isDataSufficient(data) {
    if (!data) return false;
    var hasName = data.ad_soyad && data.ad_soyad.trim().length > 0;
    var hasEdu =
        data.universite && !isSectionHeader(data.universite);
    var hasExp =
        data.mevcut_is && !isSectionHeader(data.mevcut_is);
    var hasEduList = data.tum_egitimler && data.tum_egitimler.length > 0;
    var hasExpList = data.tum_deneyimler && data.tum_deneyimler.length > 0;
    return hasName || hasEdu || hasExp || hasEduList || hasExpList;
}

// ── Ana Veri Çıkarma Fonksiyonu ──────────────────────────────

function extractAlumniData() {
    var publicId = getPublicIdentifier();
    var items = parseCodeBlocks(publicId);
    var domData = extractFromDOM();

    console.log(
        `[Mezun Aktarıcı] Code block'lardan ${items.length} adet included item bulundu.`
    );

    var profile = extractProfileFromIncluded(items, publicId);
    var currentPos = extractCurrentPosition(items);
    var educations = extractEducation(items);

    console.log(
        `[Mezun Aktarıcı] Code block: ${educations.length} eğitim, ${currentPos ? "1" : "0"} mevcut pozisyon.`
    );
    console.log(
        `[Mezun Aktarıcı] DOM verileri:`,
        `fullName="${domData.fullName || ''}", school="${domData.schoolName || ''}", company="${domData.currentCompany || ''}",`,
        `domEdu=${(domData.domEducations || []).length}, domExp=${(domData.domExperiences || []).length}`
    );

    var rawAd = profile?.firstName?.trim() || "";
    var rawSoyad = profile?.lastName?.trim() || "";
    var domFull = domData.fullName || "";
    var fullName = (rawAd + " " + rawSoyad).trim() || domFull;

    var result = {
        ad_soyad: fullName,
        baslik: profile?.headline || domData.headline || "",
        konum:
            profile?.locationName ||
            profile?.geoLocationName ||
            domData.location ||
            "",
        universite: "",
        bolum: "",
        derece: "",
        mevcut_is: "",
        pozisyon: "",
        tum_egitimler: [],
        tum_deneyimler: [],
        linkedin_url: window.location.href.split("?")[0],
        kaynak: "LinkedIn",
        cekme_tarihi: new Date().toISOString(),
    };

    // ── Eğitim: Önce code block, yoksa DOM ──
    if (educations.length > 0) {
        var primaryEdu = educations[0];
        result.universite = primaryEdu.schoolName || domData.schoolName || "";
        var pBolum = primaryEdu.fieldOfStudy || domData.fieldOfStudy || "";
        var pDerece = primaryEdu.degreeName || domData.degreeName || "";
        // Heuristik: fieldOfStudy derece gibi görünüyorsa swap yap
        if (pBolum && isDegreeString(pBolum) && pDerece && !isDegreeString(pDerece)) {
            result.bolum = pDerece;
            result.derece = pBolum;
        } else {
            result.bolum = pBolum;
            result.derece = pDerece;
        }
        result.tum_egitimler = educations.map((edu) => {
            var rawBolum = edu.fieldOfStudy || "";
            var rawDerece = edu.degreeName || "";
            // Heuristik: fieldOfStudy derece gibi görünüyorsa swap yap
            if (rawBolum && isDegreeString(rawBolum) && rawDerece && !isDegreeString(rawDerece)) {
                var temp = rawBolum;
                rawBolum = rawDerece;
                rawDerece = temp;
            }
            return {
                okul: edu.schoolName || "",
                bolum: rawBolum,
                derece: rawDerece,
                baslangic:
                    edu.dateRange?.start?.year ||
                    edu.timePeriod?.startDate?.year ||
                    null,
                bitis:
                    edu.dateRange?.end?.year || edu.timePeriod?.endDate?.year || null,
            };
        });
    } else if (domData.domEducations && domData.domEducations.length > 0) {
        // DOM'dan çekilen eğitim listesi
        var primaryEdu = domData.domEducations[0];
        result.universite = primaryEdu.okul || "";
        result.bolum = primaryEdu.bolum || "";
        result.derece = primaryEdu.derece || "";
        result.tum_egitimler = domData.domEducations.map((edu) => ({
            okul: edu.okul || "",
            bolum: edu.bolum || "",
            derece: edu.derece || "",
            baslangic: edu.baslangic || null,
            bitis: edu.bitis || null,
        }));
    } else if (domData.schoolName) {
        result.universite = domData.schoolName;
        result.bolum = domData.fieldOfStudy || "";
        result.derece = domData.degreeName || "";
    }

    // ── Pozisyon: Önce code block, yoksa DOM ──
    if (currentPos) {
        var rawCompany = currentPos.companyName || domData.currentCompany || "";
        var rawTitle = currentPos.title || domData.currentTitle || "";
        // Heuristik: swap gerekip gerekmediğini kontrol et
        var shouldSwap = needsSwap(rawCompany, rawTitle);
        if (shouldSwap) {
            result.mevcut_is = rawTitle;
            result.pozisyon = rawCompany;
        } else {
            result.mevcut_is = rawCompany;
            result.pozisyon = rawTitle;
        }
    } else if (domData.currentCompany) {
        result.mevcut_is = domData.currentCompany;
        result.pozisyon = domData.currentTitle || "";
    }

    // ── Tüm pozisyonlar: Önce code block, yoksa DOM ──
    var allPositions = items.filter(
        (item) =>
            item.$type === POSITION_TYPE ||
            (item.$type && item.$type.includes("identity.profile.Position"))
    );
    if (allPositions.length > 0) {
        result.tum_deneyimler = allPositions.map((pos) => {
            var rawSirket = pos.companyName || "";
            var rawPoz = pos.title || "";
            // Heuristik: swap gerekip gerekmediğini kontrol et
            if (needsSwap(rawSirket, rawPoz)) {
                var temp = rawSirket;
                rawSirket = rawPoz;
                rawPoz = temp;
            }
            return {
                sirket: rawSirket,
                pozisyon: rawPoz,
                konum: pos.locationName || "",
                baslangic:
                    pos.dateRange?.start?.year ||
                    pos.timePeriod?.startDate?.year ||
                    null,
                bitis:
                    pos.dateRange?.end?.year || pos.timePeriod?.endDate?.year || null,
                aktif: !(pos.dateRange?.end || pos.timePeriod?.endDate),
            };
        });
    } else if (domData.domExperiences && domData.domExperiences.length > 0) {
        // DOM'dan çekilen deneyim listesi
        result.tum_deneyimler = domData.domExperiences.map((exp) => ({
            sirket: exp.sirket || "",
            pozisyon: exp.pozisyon || "",
            konum: exp.konum || "",
            baslangic: exp.baslangic || null,
            bitis: exp.bitis || null,
            aktif: exp.aktif || false,
        }));
    }

    return result;
}

console.log("[Mezun Aktarıcı] ✅ code_parser.js yüklendi.");
