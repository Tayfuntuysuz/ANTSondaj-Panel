/* ============================================================
   ⓘ AÇIKLAMALAR — sürüm 89 · not 230 (5)
   ------------------------------------------------------------
   Tayfun (6 Aralık): "Programın kullanışlı olmasını sağlayacak şey
   içerisindeki açıklamalar. Her kartın sağ üst köşesinde bu
   açıklamaların olması gerekiyor. Mesela Bütçe'ye tıkladığımız zaman
   neden bütçe sekmesinin olduğunu ve neye yarayacağının açıklaması
   yazması programı kullanmayı kolaylaştırır. Ben kontroller esnasında
   okuyup yorum yazarım."
   · sayfa: sayfanın başındaki "Bu sayfa ne işe yarar" kutusu
   · kart : [başlıkta geçen söz, açıklama] — kabuk, sayfadaki başlıklarda
            bu sözü arar ve kartın sağ üst köşesine ⓘ koyar (sonradan
            çizilen kartlar dahil).
   Bütün metinler burada; Tayfun'un yorumları buraya işlenir.
   Analizler sayfasının kartlarında sürüm 76'dan beri kendi "i"si var;
   orada yalnız sayfa açıklaması eklenir.
   ============================================================ */
window.ACIKLAMA = {
  panel: {
    sayfa: "Sahadan girilen vardiyaların gün gün özeti. Seçilen günde her şantiyede kaç metre delindiğini, hangi kulelerin çalıştığını, duruşları, arızaları ve onay bekleyen vardiyaları gösterir. Yönetici vardiyaları burada kontrol edip onaylar; onaylanan vardiya işverene açılır ve hakedişe girer. Her sabah ilk bakılacak sayfa.",
    kart: [
      ["Günün toplamı", "Seçilen günde bütün şantiyelerde delinen toplam metre. Gece vardiyası, gece yarısını geçse de başladığı günün raporuna yazılır."],
      ["Gündüz", "Gündüz vardiyalarının toplam metresi ve günün içindeki payı."],
      ["Gece", "Gece vardiyalarının toplam metresi ve günün içindeki payı."],
      ["Çalışan şantiye", "O gün en az bir vardiya girilmiş şantiye sayısı / etkin şantiye sayısı. Eksik şantiye varsa ya vardiya girilmemiştir ya da şantiye çalışmamıştır."],
      ["şantiyelere göre delinen metre", "Günün metresinin şantiyelere dağılımı; sarı gündüz, lacivert gece. En çok delen şantiye başlıkta yazar."],
      ["Son 7 gün", "Son yedi günün günlük metresi. Düşen bir gün varsa o güne basıp ayrıntısına bakılır."],
      ["Onay bekleyen vardiyalar", "Yöneticinin henüz kontrol edip onaylamadığı vardiyalar. Onaylanmadan işverene gitmez, hakedişe girmez."],
      ["İşverenin itiraz ettiği vardiyalar", "İşverenin İşveren Paneli'nden itiraz ettiği vardiyalar ve sebepleri. Yazışmadan yanıt verilir; işveren düzeltmeyi görünce aynı vardiyayı onaylar."],
      ["Kayıt girilmemiş günler", "Çalışması gereken ama vardiya girilmemiş günler. Ay kapanışından önce tamamlanmalı."],
      ["Sahadan bildirilenler", "Şeflerin sahadan gönderdiği notlar ve bildirimler (arıza, malzeme, iş güvenliği)."]
    ]
  },
  sefozet: {
    sayfa: "Şantiye şefinin kendi şantiyesine ait özeti: girilen vardiyalar, eksik günler, onay durumu ve yöneticinin dönüşleri. Vardiya girişi saha ekranından (Vardiya girişi) yapılır; bu sayfa girilenleri kontrol etmek içindir."
  },
  aykilidi: {
    sayfa: "Ay sonunun ilk adımı. Her şantiyede vardiya onayını, işveren onayını, puantajı, eksik kayıtları, açık arızaları ve fiyat listesini kontrol eder; eksikler burada giderilir, ay kapanır. Kapanan ayda şef kayıt değiştiremez, prim kesinleşir; hakediş yalnız kapanmış aydan kesilir (sıradaki adım: Hakediş hazırla). Maaş tablosu Finans'ta, aylık rapor Raporlar'da.",
    kart: [
      ["Puantaj eksikleri", "Kadroda olup o gün hiçbir kaydı (çalıştı, izin, rapor…) olmayan kişi-gün. Kayıtsız gün ücrete sayılmaz. \"İşle…\" ile günleri seçip çalıştı / izin / rapor / ücretsiz izin olarak işleyin."],
      ["Kişi kişi puantaj", "Bu ayın kişi kişi gün sayıları, avans (saha + ofis), prim (maaşla ödeniyorsa), hak edilen ve ödenecek. Maaş tablosunun kendisi Finans › Puantaj ve maaş'ta."],
      ["Kişi kişi prim", "Prim tablosuna göre kendiliğinden hesaplanan prim: makinenin ay metrajı kademeye girer, kişinin tutarı çalıştığı güne orantılı, şef kulelerin ortalamasından. Yönetici ✎ ile düzeltir (sebep zorunlu) ya da elle ekler. Ay kapanınca prim kesinleşir."],
      ["Geçmiş kapanışlar", "Daha önce kapatılan aylar, kimin ne zaman kapattığı. Gerekirse yönetici bir ayı yeniden açabilir; açılan ay iz kaydına yazılır."],
      ["Bilgi · kapanışı etkilemez", "Dikkat edilmesi iyi olan ama ayın kapanmasını engellemeyen konular."]
    ]
  },
  rapor: {
    sayfa: "Bir şantiyenin seçilen ayına ait aylık rapor: metraj, kuyular, makine ve sondör grafikleri, puantaj, prim, matkap ve yakıt takibi. İşverene ya da yönetime verilecek aylık raporun hazır hâli; yazdırılır ya da PDF olarak kaydedilir.",
    kart: [
      ["Ay özeti", "Ayın toplam metresi, vardiya sayısı, çalışan kule ve ortalamalar."],
      ["Puantaj tablosu", "Personelin gün gün çalıştığı, izinli ya da raporlu olduğu günler. Maaş bu tablodan hesaplanır."],
      ["Prim cetveli", "Sondörlerin metreye bağlı primleri; şirketin prim kuralına göre hesaplanır."],
      ["Matkap takibi", "Ay içinde takılan ve çıkan matkaplar, kaç metre deldikleri ve çıkış nedenleri."],
      ["Yakıt ve petrol harcama takibi", "Kule ve araçlara verilen yakıt; metre başına litre."],
      ["Kuyu bilgileri", "Ay içinde çalışılan kuyuların derinliği, durumu ve bu aydaki metresi."]
    ]
  },
  hakedis: {
    sayfa: "Bir projenin seçilen ayının hakedişi (işverene kesilecek fatura dökümü). Onaylanmış vardiyaların metresi sözleşmedeki fiyat listesiyle çarpılır; ek işler, beklemeler ve kesintiler eklenir. Kontrol edilip \"Hakedişi kes\" ile kesinleşir; kesilen hakediş değişmez, Hakedişler defterine düşer.",
    kart: [
      ["Delgi", "Bu ay hakedişe giren (onaylanmış) vardiyaların delgi metresi."],
      ["Hakediş tutarı", "Ek kalemler ve kesintilerden sonra KDV hariç hakediş tutarı."],
      ["Kesmeden önce", "Hakedişi kesmeden önce bakılması gerekenler: kapanmamış ay (hakediş yalnız kapanmış aydan kesilir), fiyatı olmayan satırlar, onay bekleyen vardiyalar."],
      ["İptal edilen kuyular", "İşverenin iptal ettiği kuyular hakedişe girmez; delinen metre 0 TL olarak yazılır. İşverenle bir kısmı için anlaşıldıysa \"Ücretlendir\" ile anlaşılan metre ve birim fiyat girilir (sebep zorunlu, dökümde görünür)."],
      ["Yapılan iş · kalem özeti", "Bu ay yapılan işin sözleşme kalemlerine göre özeti: çap ve derinlik aralığına göre metre, birim fiyat, tutar."],
      ["Kuyu kuyu döküm", "Her kuyuda bu ay delinen metre aralıkları ve hangi fiyatla hesaplandığı. İşverenin \"bu rakam nereden çıktı\" sorusunun cevabı. Satır ✎ ile revize edilir: miktar ve birim fiyat (sebep zorunlu); sözleşme fiyat listesi değişmez."],
      ["Kuyu bazında döküm", "Her kuyuda bu ay delinen metre aralıkları ve hangi fiyatla hesaplandığı."],
      ["Ek kalemler ve ek işler", "Fiyat listesinde olmayan işler (yol yapımı, nakliye, su temini…) ve beklemeler. Elle eklenir, açıklama yazılır."],
      ["Kesintiler", "Hakedişten düşülen tutarlar: avans mahsubu, teminat, ceza, malzeme bedeli."],
      ["Hakediş icmali", "Önceki hakedişler, bu hakediş ve bugüne kadar toplam; KDV ve tevkifatla birlikte ödenecek tutar."],
      ["İşveren onayı bekleyen vardiyalar", "İşverenin henüz onaylamadığı vardiyalar; hakedişe girmez. \"İşverenden onay iste\" ile işverene hatırlatılır."],
      ["Önceki aylardan onaylanan vardiyalar", "Önceki ayın hakedişi kesildikten sonra işverenin onayladığı vardiyalar; bu aya ayrı bölüm olarak eklenir."],
      ["Bekleme", "Ücretli bekleme sebeplerinin saatleri, sözleşmenin bekleme kuralına göre: her vardiyada ücretsiz ilk saatler, kesintisiz beklemenin (sondaj yapılmadan bekleme geçen ardışık günler) ilk günleri, günde en çok ücretlendirilen saat. Satırın altında kaç saatin neden düşüldüğü yazar. Kural Kayıtlar › Projeler › Fiyatlar › Bekleme'de."],
      ["Excel · işverenin şablonu", "İşveren kendi hakediş formatını istiyorsa Ayarlar › Hakediş şablonları'nda Excel şablonu yüklenir ve işverene bağlanır; düğme hakedişi o dosyaya doldurur. Kesilmiş hakediş, kesildiği andaki şablonla iner."]
    ]
  },
  hakedisler: {
    sayfa: "Kesilen bütün hakedişlerin defteri: hangi proje, hangi ay, tutar, faturası kesildi mi, ne kadarı tahsil edildi. Açık alacağı ve geciken tahsilatı buradan izlenir.",
    kart: [
      ["Kesilen hakediş", "Seçilen dönemde kesilen hakediş sayısı."],
      ["Kesilen tutar (net)", "Kesilen hakedişlerin KDV ve tevkifat sonrası ödenecek toplamı."],
      ["Tahsil edilen", "Bu hakedişler için alınan ödemelerin toplamı; aradaki fark açık alacaktır."],
      ["Fatura", "Hakedişe kesilen faturanın numarası ve tarihi."],
      ["Tahsilat", "Bu hakediş için alınan ödemeler / hakediş net tutarı."],
      ["Hakedişe bağlanmamış tahsilatlar", "Hangi hakedişe ait olduğu yazılmamış eski tahsilat kayıtları. Bağlanınca hakedişin tahsil edileni ve kalan alacak düzelir; tahsilat kalandan büyükse artanı ayrı satır olarak bağsız kalır."]
    ]
  },
  maaslar: {
    sayfa: "Puantaj ve maaş: personelin gün gün çalışma durumu (puantaj) ve buna göre aylık maaş, yevmiye, işverene maliyet. Puantaj vardiyalardan kendiliğinden türer; izin ve rapor elle işlenir. Ay kapanışından önce eksik puantaj tamamlanmalı.",
    kart: [
      ["Personel", "Listede görünen çalışan sayısı."],
      ["Aylık net ücret", "Çalışanların aylık net ücretlerinin toplamı (yevmiyeliler 30 gün sayılır)."],
      ["İşverene aylık maliyet", "Net ücret × işveren katsayısı (SGK, vergi vb.); maliyet hesaplarında bu rakam kullanılır."]
    ]
  },
  personel: {
    sayfa: "Puantaj: personelin gün gün çalıştığı, izinli ya da raporlu olduğu günler. Vardiya girilen günler kendiliğinden işlenir; izin, rapor ve devamsızlık elle girilir. Maaş bu tablodan hesaplanır. Ödenecek = hak edilen + prim (maaşla ödeniyorsa) − avans. Ofisten verilen avans \"Avanslar\"dan girilir."
  },
  muhasebe: {
    sayfa: "Şantiyelerin ve merkezin giderleri. Malzeme, matkap, mazot ve kiralama sondörün girdiği kullanımdan ve tanımlı fiyatlardan kendiliğinden hesaplanır; yemek, konaklama, nakliye, tamir gibi öbür giderler buraya yazılır. Maliyet hesapları (Analizler › Maliyet) buradaki giderleri kullanır.",
    kart: [
      ["Toplam gider", "Seçilen dönemdeki bütün giderlerin toplamı: kullanımdan hesaplanan, aylık sabit ve elle yazılan."],
      ["Kullanımdan", "Sondörün vardiyada yazdığı malzeme, takılan matkap ve kiralık ekipmanın çalıştığı günler; tanımlı fiyatla çarpılıp panelin kendisinin yazdığı gider. Mazot ayrı hesaplanır (Sahaya gelen yakıt)."],
      ["Aylık sabit", "Bir kez tanımlanıp her ay kendiliğinden yazılan giderler (ev kirası, sigorta gibi)."],
      ["Elle yazılan", "Şefin sahada, yöneticinin bu sayfada yazdığı öbür giderler."],
      ["Kesilen fatura", "Dönemde işverenlere kesilen faturaların toplamı."],
      ["Tahsilat", "Dönemde işverenlerden alınan ödemeler."],
      ["Açık alacak", "Kesilmiş ama henüz tahsil edilmemiş tutar."],
      ["Gider girişi", "Kullanımdan ve puantajdan hesaplanmayan giderler buraya yazılır: tarih, şantiye, gider türü, tutar. Malzeme, matkap, mazot, kiralama ile personelin maaşı, avansı ve SGK'sı listede yoktur; onları panel kendisi hesaplar."],
      ["Aylık sabit giderler", "Her ay aynı tutarda çıkan gider bir kez tanımlanır; panel her ayın gideri olarak kendisi yazar."],
      ["Bu dönemin giderleri", "Seçilen dönemin giderleri. \"kullanım\" ve \"sabit\" yazan satırları panel yazar; düzeltmek için kaynağı (vardiyadaki malzeme, fiyat, sabit gider tanımı) düzeltilir."],
      ["Fatura / hakediş kesimi", "Kesilen hakedişlere fatura bilgisi (numara, tarih) işlenir."],
      ["Tahsilat girişi", "İşverenden gelen ödemeler girilir ve ilgili faturaya bağlanır."],
      ["Sözleşme yükleme", "İmzalı sözleşmelerin dosyası saklanır."],
      ["Banka ekstresi aktarımı", "Bankanın Excel ekstresi yüklenir; satırlar harcama ya da tahsilat olarak eşleştirilir."],
      ["Süresi dolan ve dolmak üzere olan belgeler", "Araç muayenesi, sigorta, kasko gibi belgelerin bitiş tarihleri."],
      ["Dışa aktarım", "Seçilen dönemin hakediş, tahsilat, gider ve yakıt kayıtları kullandığınız mali programa Excel ya da CSV olarak verilir."],
      ["Gider grupları", "Harcama kategorilerinin listesi ve hangi maliyet kalemine düştükleri."]
    ]
  },
  ofis: {
    sayfa: "Merkez ofisin (şantiyelere ait olmayan) giderleri: ofis personeli, kira, elektrik, danışmanlık. Bu giderler her ay şantiyelere kulenin çalıştığı gün oranında dağıtılır; böylece Kârlılık'ta her şantiyenin gerçek maliyeti görülür.",
    kart: [
      ["Merkez ofis işçiliği", "Ofis personelinin seçilen dönemdeki maliyeti."],
      ["Genel giderler", "Kira, elektrik, mali müşavir gibi ofis giderlerinin toplamı."],
      ["Toplam dağıtılan", "Şantiyelere dağıtılan toplam merkez ofis gideri."],
      ["Ofis personeli", "Merkez ofiste çalışan kişi sayısı."],
      ["Merkez ofis personeli", "Şantiyeye bağlı olmayan çalışanlar; maaşları merkez ofis gideri sayılır."],
      ["Merkez ofis genel giderleri", "Projeye özel olmayan giderler buraya girilir."],
      ["Aylık dağıtım", "Her ayın merkez ofis giderinin şantiyelere kule-gün oranında dağılımı."]
    ]
  },
  analiz: {
    sayfa: "Şirketin bütün verisinin grafik ve tablolarla incelendiği yer: üretim, kule verimi, personel, kuyular, maliyet, malzeme ve kârlılık sekmeleri. Sorunun nerede olduğunu bulmak içindir: hangi kule az deliyor, nerede duruş çok, metre başı maliyet nerede yüksek. Her kartın sağ üstündeki \"i\" o kartın nasıl hesaplandığını anlatır."
  },
  butce: {
    sayfa: "Kurumsal · bütçe: her şantiyeye başta kalem kalem bütçe (işçilik, yakıt, makine, matkap, malzeme, bakım, genel gider) ve hedef metre girilir; program gerçekleşeni sahadan gelen kayıtlardan kendiliğinden hesaplar. Bütçenin ne kadarının harcandığını, işin bu hızla bitince ne kadar tutacağını ve hangi kalemin aştığını gösterir. Erken uyarı içindir: aşım ay sonunda değil, olurken görülür.",
    kart: [
      ["Delinen", "Bugüne kadar delinen metre / hedef metre."],
      ["Gerçekleşen", "Bugüne kadar harcanan (sahadan gelen kayıtlardan hesaplanan) maliyet / bütçe."],
      ["Makine maliyeti", "Kendi kulelerinin günlük maliyeti: amortisman (alış bedeli − hurda değeri, ömre bölünür) ya da günlük iç kira. Kulenin şantiyede vardiyası olan her gün maliyete yazılır."],
      ["Kalem kalem", "Her kalemin bütçesi, bugüne kadar gerçekleşen ve iş bu hızla bitince tahmini tutar. Kırmızı satır bütçeyi aşan ya da aşacak kalemdir."],
      ["Aylara dağıtım", "Bütçe isteğe bağlı olarak aylara bölünür; ay ay karşılaştırma bu dağıtıma göre yapılır."],
      ["Ay ay", "Her ayın bütçesi ve gerçekleşeni yan yana."],
      ["Kule kıyası", "Kulelerin metre başı maliyeti ve litre/metre yakıtı; yüklenici metre fiyatı girildiyse onunla kıyas."]
    ]
  },
  anaveri: {
    sayfa: "İşverenler, projeler (sözleşmeler) ve şantiyeler bu sayfada tanımlanır: işveren → proje → şantiye. Sözleşmenin fiyat listesi, vardiya düzeni ve işverenin panelde neyi göreceği de burada ayarlanır. Yeni bir iş başladığında ilk gelinecek sayfa. Kuyu listesi ve sapma ölçümleri şantiyenin Kuyular sekmesinde dosyadan yüklenebilir.",
    kart: [
      ["İşveren ne görür", "Bu işverenin İşveren Paneli'nde görebileceği başlıklar, panelin dili ve işveren kullanıcıları. Kapalı başlığın verisi işverene hiç gönderilmez. \"İşveren gözüyle gör\" paneli onun gördüğü gibi açar."],
      ["Proje fiyat listeleri", "Sözleşmedeki birim fiyatlar: çap ve derinlik aralığına göre metre fiyatı, bekleme, ek işler. Hakediş bu listeden hesaplanır."]
    ]
  },
  tanimlar: {
    sayfa: "Şirketin personeli ve ekipmanı: kişiler, kuleler, araçlar, malzemeler ve matkaplar. Her sekmede liste önde; satıra basınca sağda kartı açılır (kişi kartı, kule kartı, araç kartı). Ekleme ve düzeltme pencerede. Vardiya girişinde seçilen kişi, kule ve malzeme listeleri buradan gelir; maliyet hesapları buradaki ücret ve fiyatları kullanır.",
    kart: [
      ["Personel", "Kişiler; \"Şantiyeye göre\" görünümde şantiyenin kadrosu (kule başına 2 sondör, 4 yardımcı, 2 şoför ve 1 şef) eksik / fazla rozetleriyle. Kişi kartında çalışma, şantiye geçmişi, izin hakkı, maaş, PIN ve zimmet."],
      ["İzin düzenleri", "Haftalık, rotasyon (ör. 21 gün çalış / 7 gün izin), kıdeme göre yıllık ya da yılda sabit gün. Her göreve bir düzen; kişide istisna. Kullanılan izin puantajdaki izin günlerinden gelir."],
      ["Makineler", "Kuleler: bugün çalışıyor mu, bu ayın metresi, motor saati, bakıma kalan, tablet. Kule kartından taşıma ve bakım kaydı."],
      ["Araç ve ekipman", "Araçlar, zimmet, belgeler (muayene, sigorta, kasko) ve bu ayın yakıtı. Belgeler aracın kartından girilir; 30 gün kala uyarı çıkar. Aynı plaka ikinci kez kaydedilmez."],
      ["Malzeme", "Malzemeler gruplu; bu ayın kullanımı ve güncel alış fiyatı. Fiyatlar \"Fiyatları güncelle\" ile tek tarihle girilir."],
      ["Matkap", "Matkaplar: hangisi takılı, depoda, bitti; satıra basınca kule ve kuyu geçmişi. Markalar ve fiyatlar: çap başına alış fiyatı."]
    ]
  },
  ayarlar: {
    sayfa: "Üç sekme. Şirket: şirket bilgileri (belgelerin üst bilgisi), açık modüller, kullanıcılar ve yetkiler. İş akışı: saha akışı ve kule tabletleri, işveren onayı, puantaj ve prim, seçim listeleri, belge şablonları. Kişisel: hesabınız, görünüm ve dil.",
    kart: [
      ["Şirket bilgileri", "Unvan, vergi bilgileri, adres ve logo; hakediş, rapor ve PDF'lerin üst bilgisinde görünür."],
      ["İşveren onayı ve yazışma", "İşverenin vardiyayı kaç gün içinde onaylaması gerektiği ve şantiye şefinin işverene yanıt yazıp yazamayacağı."],
      ["Modüller", "Aboneliğinizde açık olan bölümler."],
      ["Kurumsal", "Kendi filosuyla çalışan firmalar için: çalışma biçimi, kişiye özel yetkiler, şirket hesabıyla (Microsoft / Google / SAML) giriş."],
      ["Saha", "Vardiyayı kim girer, kim onaylar. Kule tableti açılır; sondör adını seçip 4 haneli PIN'iyle girer, gönderir; şantiye şefi kontrol eder (onaylar, düzeltir, notla geri gönderir); yönetici onaylar, vardiya işverene açılır. \"Şef onayı yeter\" açıksa şefin onayı işverene açar."],
      ["Hakediş şablonları", "İşverenin istediği hakediş Excel'i. Hücrelere alan kodları yazılır ({{hakedis_no}}, {{net}}; kalem satırı için {{s.kalem}}); biçim şablondan, rakamlar programdan gelir. Şablon işverene, gerekirse projeye bağlanır."],
      ["Hesabım", "Giriş yaptığınız hesap, şifre değiştirme, çıkış ve başka hesapla yeni sekme (ör. yönetici ve işveren hesabını aynı tarayıcıda yan yana açmak için)."],
      ["Görünüm", "Yazı boyutu; renkler cihazın açık / koyu ayarını izler."],
      ["Dil ve bölge", "Sayı, para ve tarih biçimi."]
    ]
  },
  fatura: {
    sayfa: "İşverenlere kesilen faturalar. Kesilen hakedişlere fatura numarası ve tarihi işlenir; açık alacak buradan izlenir.",
    kart: [["Fatura / hakediş kesimi", "Kesilen hakedişlere fatura bilgisi (numara, tarih) işlenir."]]
  },
  tahsilat: {
    sayfa: "İşverenden gelen ödemeler girilir ve ilgili faturaya bağlanır. Açık alacak tahsilat girildikçe düşer.",
    kart: [["Tahsilat girişi", "İşverenden gelen ödemeler girilir ve ilgili faturaya bağlanır."]]
  },
  cek: {
    sayfa: "Alınan çek ve senetler vadesine göre: vadesi yaklaşan, geçen ve tahsil edilenler."
  },
  banka: {
    sayfa: "Bankanın Excel ekstresi yüklenir; satırlar harcama ya da tahsilat olarak eşleştirilir.",
    kart: [["Banka ekstresi aktarımı", "Bankanın Excel ekstresi yüklenir; satırlar harcama ya da tahsilat olarak eşleştirilir."]]
  },
  aktarim: {
    sayfa: "Seçilen dönemin hakediş, tahsilat, harcama ve yakıt kayıtları kullandığınız mali programa Excel ya da CSV olarak verilir (Kurumsal modül)."
  },
  sozlesme: {
    sayfa: "Projelerin imzalı sözleşmeleri saklanır; proje tanımının yanında durur.",
    kart: [["Sözleşme yükleme", "İmzalı sözleşmelerin dosyası saklanır."]]
  },
  aracbelge: {
    sayfa: "Araç muayenesi, sigorta, kasko gibi belgelerin bitiş tarihleri; süresi dolan ve dolmak üzere olanlar üstte.",
    kart: [["Süresi dolan ve dolmak üzere olan belgeler", "Araç muayenesi, sigorta, kasko gibi belgelerin bitiş tarihleri."]]
  },
  secimliste: {
    sayfa: "Formlardaki açılır listelerin seçenekleri (duruş sebepleri, çaplar, harcama türleri gibi). Buradaki değişiklik bütün şantiyelerde geçerli olur."
  },
  isveren: {
    sayfa: "Yüklenicinin size açtığı sondaj verisi. Vardiyalar: gün gün vardiyalar, onayınızı bekleyenler, itirazlar ve yazışmalar. Genel bakış: projenin rakamları ve son 7 gün. Kuyular: kesit ve ölçümler. Analizler: üretim ortalamaları, zaman ve duruş, kuyu ilerlemesi. Raporlar: dönem raporu (PDF / Excel); “Veri dosyası” onaylı vardiyaları başka programların alabileceği CSV ya da Excel olarak verir, “Fatura kontrolü” yüklenicinin faturasındaki metreleri onaylı vardiyalarla karşılaştırır. Yalnız yöneticinin kontrol edip onayladığı vardiyalar görünür. Vardiya onayı istenen projelerde her vardiyayı kartından onaylar ya da itiraz edersiniz; sorunuzu o vardiyanın kartına yazarsınız, yazışma kayıtlı kalır.",
    sayfa_en: "Drilling data released to you by the contractor. Shifts: day by day, those awaiting your approval, objections and messages. Overview: the project's figures and the last 7 days. Holes: section and surveys. Analysis: production averages, time and downtime, hole progress. Reports: period report (PDF / Excel). Only shifts checked and approved by the contractor's manager are shown. Where shift approval is requested, approve or object to each shift from its card; write your question on that shift's card and the conversation is kept.",
    kart: [
      ["Vardiya onayı", "Onayınızı bekleyen vardiyalar güne göre; \"Kartı aç\" ile vardiyanın ayrıntısı, yazışması ve onay düğmeleri açılır.", "Shifts awaiting your approval by day; \"Open card\" shows the shift details, messages and approval buttons."],
      ["Kuyular", "Projenin kuyuları, derinlikleri ve durumu; kuyuya basınca kesit ve ölçümler.", "The project's holes, depths and status; click a hole for its section and surveys."]
    ]
  },
  holding: {
    sayfa: "Holding görünümü: gruptaki şirketlerin metresi, çalışan kulesi, doğrudan maliyeti ve bütçesi yan yana. Hangi şirkette, hangi şantiyede, hangi kulede sorun olduğunu tek ekranda gösterir; \"Şirkete geç\" ile o şirketin ayrıntısına (salt okunur) girilir.",
    kart: [
      ["Delinen", "Gruptaki bütün şirketlerin dönemde deldiği metre."],
      ["Çalışan kule", "Dönemde en az bir vardiyası olan kule / toplam kule."],
      ["Duruş", "Dönemdeki arıza ve bekleme saati toplamı."],
      ["Metre başı maliyet", "Doğrudan maliyet (yakıt, harcama, işçilik, makine) ÷ delinen metre. Merkez ofis payı dahil değil."],
      ["Bütçe kullanımı", "Bütçesi girilmiş şantiyelerde harcanan / bütçe."],
      ["Şirketler", "Her şirketin dönemdeki metresi, çalışan kule sayısı, duruşu, doğrudan maliyeti (yakıt, harcama, işçilik, makine; merkez ofis payı hariç) ve bütçe kullanımı. Satıra basınca şantiyeleri açılır."],
      ["Şantiyeler · metre başı maliyet", "Gruptaki bütün şantiyeler ucuzdan pahalıya; metre başı doğrudan maliyet."],
      ["Kuleler · günlük verim", "Kulelerin çalıştığı gün başına metre; en verimliden en aza."],
      ["Dikkat", "Bütçesi aşılan şantiyeler, uzun süredir vardiyası olmayan kuleler ve onay bekleyen vardiyalar."]
    ]
  }
};
