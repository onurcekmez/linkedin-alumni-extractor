# LinkedIn Mezun Veri Aktarıcı (LinkedIn Alumni Data Extractor) 🎓

Bir Chrome Eklentisi (Chrome Extension) projesi olan **LinkedIn Mezun Veri Aktarıcı**, LinkedIn üzerindeki profillerden "eğitim, deneyim, yetenek" gibi bilgileri tek tıkla çekip (scrape) yapılandırılmış JSON formatında dışa aktarmanızı sağlayan pratik bir araçtır.

## ✨ Özellikler

- **Otomatik Veri Algılama**: Hedef kişinin LinkedIn profiline (`/in/...`) girildiğinde sayfa içerisinden ve kaynak kod içerisindeki (Voyager API verileri) gizli JSON bloklarından mezun/çalışan bilgilerini derler.
- **Akıllı Çözümleme (Parse)**: `dom_parser.js` ve `code_parser.js` gibi modüler yapıları sayesinde sayfa dilinden bağımsız olarak çok daha tutarlı ve eksiksiz veri çekimi sağlar.
- **Kullanıcı Dostu Arayüz (UI)**: Sayfaya her an erişilebilir yüzen bir buton (FAB) ekler. Verileri önizleyebileceğiniz temiz ve modern bir modal penceresi sunar.
- **Geçmiş (History) Yönetimi**: Çekilen veriler eklenti hafızasına (`chrome.storage`) kaydedilir, daha sonra tarayıcınızın uzantılar menüsündeki arayüzden (Popup) izlenebilir.
- **Tek Tıkla Kopyala / Toplu İndir**: Çıkarılan yapılandırılmış veriyi anında panoya kopyalayabilir, tekil profil olarak indirebilir veya geçmişinizdeki profilleri `Tümünü İndir` özelliği ile toplu olarak JSON formatında dışa aktarabilirsiniz.

## 🛠️ Kurulum (Installation)

Projeyi indirdikten veya klonladıktan sonra şu adımları izleyerek Chrome'a ekleyebilirsiniz:

1. Google Chrome tarayıcınızı açın.
2. Adres çubuğuna `chrome://extensions/` yazın ve Enter'a basın.
3. Sağ üst köşedeki **Geliştirici modu** (Developer mode) seçeneğini aktif hale getirin.
4. Sol üstte beliren **"Paketlenmemiş öğe yükle"** (Load unpacked) butonuna tıklayın.
5. Bu projenin bulunduğu (içinde `manifest.json` dosyası olan) dizini seçin.
6. Eklenti tarayıcınıza eklenecektir. 🎉

## 📖 Kullanım (Usage)

1. LinkedIn'de herhangi bir kişinin profil sayfasına (`https://www.linkedin.com/in/kullanici-adi/`) gidin.
2. Sayfada sağ alt köşede **🎓** simgeli mavi renkli yüzen butonu göreceksiniz.
3. Butona tıklayarak kişinin eğitim ve deneyim verilerinin anında çıkarılıp önizlenmesini sağlayabilirsiniz.
4. Açılan pencerede **"⬇️ JSON İndir"** butonuna basarak veriyi cihazınıza kaydedebilirsiniz.
5. Sağ üstteki uzantılar menüsünden eklentinin kendi ikonuna (Popup) tıklayarak bugüne kadar çektiğiniz profillerin listesini (History) görebilir, dilerseniz hepsini tek bir JSON dosyası halinde indirebilirsiniz.

## 🗂️ Proje Yapısı

- `manifest.json`: Eklentinin temel ayarları ve izinleri (Manifest V3 mimarisi).
- `background.js`: Service worker. Eklenti yüklendiğinde halihazırda açık olan sekmelere içerik dosyalarını (content scripts) enjekte etmekten sorumludur.
- `content.js`: LinkedIn sayfasında çalışan ana kontrol dosyamız.
- `code_parser.js` & `dom_parser.js`: LinkedIn verilerini (hem API yanıtlarından hem de sayfa DOM'undan) analiz edip temizleyen çekirdek bileşenler.
- `ui.js` & `styles.css`: Sayfa içindeki modalların (veri önizleme penceresi vb.) tasarımı ve arayüz fonksiyonları.
- `popup.html` & `popup.js`: Chrome uzantı menüsündeki açılır penceremizin tasarım ve geçmiş kayıtları işleme mantığı.
- `constants.js`: Tüm modüllerin ortak kullandığı sabitler, global değişkenler ve yardımcı (utility) fonksiyonlar.

## 🛡️ Güvenlik ve Gizlilik
Bu eklenti, hiçbir şekilde uzak bir sunucuya veri göndermez. Bütün veriler tarayıcınızın kendi güvenli yerel depolama (`chrome.storage.local`) alanında tutulur. Veri çıkarma ve dışa aktarma işlemleri tamamen yerel cihazınızda (client-side) gerçekleşir.

## ⚠️ Yasal Uyarı (Disclaimer)
Bu proje **sadece eğitim amaçlı** (educational purposes) ve kişisel yetkinlikleri sergilemek üzere geliştirilmiştir. LinkedIn'in Kullanım Koşullarını (TOS) ihlal etme niyeti taşımaz ve otomatize edilmiş devasa bir veri kazıma (mass scraping) botu değildir. Proje LinkedIn tarafından desteklenmemekte, onaylanmamakta veya LinkedIn ile herhangi bir resmi bağı bulunmamaktadır. Aracın kullanımıyla ilgili tüm sorumluluk kullanıcıya aittir.
