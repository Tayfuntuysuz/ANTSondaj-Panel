/* ============================================================
   Sondaj Panel — ortak kabuk
   Her sayfa bunu yükler ve SP.boot({sayfa, baslik}) ile açılır.
   Kabuk şunları üstlenir:
     • dosyadan açılma uyarısı ve genel hata yakalama
     • bağlantı ayarları, kurulum ekranı, giriş ekranı
     • my_access() ile rol ve modüle göre menü kurulumu
     • yetkisiz sayfaya erişimin engellenmesi
     • ortak yardımcılar ve sondaj görselleri
   ============================================================ */
window.SP = (function(){
"use strict";

/* Ofis panellerinin sürümü, saha paneliyle AYNI diziden. Eskiden burada
   "2.0" yazıyordu, saha paneli 39'daydı; hangi dosyanın sunucuda olduğu
   anlaşılmıyordu (22 Ekim). Paket çıkarken ikisi birlikte artıyor. */
var SURUM = "106.49";

/* ---------- yardımcılar ---------- */
var $  = function(s, k){ return (k||document).querySelector(s); };
var $$ = function(s, k){ return Array.prototype.slice.call((k||document).querySelectorAll(s)); };
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){
  return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]; }); }
/* ---------- biçim: sayı, para, tarih ----------
   Dil ve para birimi tek yerden gelir. Dil kullanıcının seçimi (cihazda),
   para birimi firmanın ayarı. Koda "tr-TR" ya da "₺" yazılmaz. */
var BICIM = { dil:"tr-TR", para:"TRY", saat:"Europe/Istanbul" };
function bicimKur(){
  var d = oku("sp_dil"); if(d) BICIM.dil = d;
  if(erisim && erisim.para_birimi) BICIM.para = erisim.para_birimi;
  if(erisim && erisim.saat_dilimi) BICIM.saat = erisim.saat_dilimi;
}
/* Sürüm 100 · saatler firmanın saat diliminde (Ayarlar › Şirket bilgileri). İki tür zaman var:
     zamanYaz · GERÇEK AN (kayıt, onay, mesaj zamanı) → firmanın yerel saatine çevrilir.
     zamanSaf · SAHA SAATİ (arıza başlangıcı / bitişi) → sahada yazıldığı gibi, çevrilmez.
   Seçenek: {yilsiz:1} yılı yazmaz · {bos:"…"} değer yoksa yazılacak. */
function zamanParca(t, dilim){
  if(!t) return null;
  var d = new Date(t); if(isNaN(d)) return null;
  var p = {}, sec = {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23"};
  try{ sec.timeZone = dilim; new Intl.DateTimeFormat("en-GB", sec).formatToParts(d).forEach(function(x){ p[x.type] = x.value; }); }
  catch(e){ sec.timeZone = "Europe/Istanbul"; new Intl.DateTimeFormat("en-GB", sec).formatToParts(d).forEach(function(x){ p[x.type] = x.value; }); }
  if(p.hour === "24") p.hour = "00";
  return p;
}
function zamanBirlestir(p, o){
  if(!p) return (o && o.bos != null) ? o.bos : "—";
  return p.day + "." + p.month + (o && o.yilsiz ? "" : "." + p.year) + " " + p.hour + ":" + p.minute;
}
function zamanYaz(t, o){ return zamanBirlestir(zamanParca(t, BICIM.saat || "Europe/Istanbul"), o); }
function zamanSaf(t, o){ return zamanBirlestir(zamanParca(t, "UTC"), o); }
function tl(n,d){ d=(d===undefined?2:d);
  return Number(n||0).toLocaleString(BICIM.dil,{minimumFractionDigits:d,maximumFractionDigits:d}); }
function money(n){
  try{
    return Number(n||0).toLocaleString(BICIM.dil,
      {style:"currency", currency:BICIM.para, maximumFractionDigits:0});
  }catch(e){ return tl(n,0) + " " + BICIM.para; }
}
function iso(d){ d=d||new Date(); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); }
function trd(s){ if(!s) return "—"; var p=String(s).slice(0,10).split("-"); return p[2]+"."+p[1]+"."+p[0]; }
/* 106.16: şüpheli değer bir kez daha sorulur. Şüphe yoksa (metin boş) ya da aynı uyarıdan sonra yeniden basıldıysa true döner. */
function emin(b, el, metin){
  metin = (Array.isArray(metin) ? metin : [metin]).filter(Boolean).join(" ");
  if(!metin || b.dataset.eminMi === metin){ b.dataset.eminMi = ""; return true; }
  b.dataset.eminMi = metin; msg(el, metin + " Doğruysa “" + esc(b.textContent.trim()) + "” düğmesine yeniden basın.", "warn");
  b.disabled = true; setTimeout(function(){ b.disabled = false; }, 700);   /* çift basış onay sayılmaz */
  return false;
}
/* 106.41: form açıkken aynı kaydı başkası değiştirdiyse sessizce ezilmez; hangi alanların değiştiğini söyler.
   oku(): kaydın şimdiki hâlini verir. Okunamazsa ("" döner) kayıt yolu bağlantı hatasını kendi söyler. */
function degismis(eski, oku, alanlar){
  var y = function(x){ return x == null || x === "" ? "" : JSON.stringify(x); };
  return Promise.resolve().then(oku).then(function(taze){
    if(!eski || !taze) return "";
    var l = Object.keys(alanlar).filter(function(k){ return y(eski[k]) !== y(taze[k]); }).map(function(k){ return alanlar[k]; });
    return l.length ? "Siz ekranı açtıktan sonra başkası bunu değiştirdi: " + l.join(", ") + ". Kaydederseniz sizin ekranınızdaki geçer; son hâlini görmek için sayfayı yenileyin." : "";
  }).then(null, function(){ return ""; });
}
/* 106.40 (SQL 176): cevap yolda kaybolunca aynı bilgilerle yeniden basılan kayıt iki kez yazılmaz.
   Kimlik bilgilere bağlıdır; kayıt geçince (ya da form kapanınca) unutulur, aynı bilgilerle yeni kayıt yazılabilir. */
var KIMLIK = {};
function kimlik(ne, veri){
  var a = ne + "|" + JSON.stringify(veri), k = KIMLIK[a], s = Date.now();
  if(!k || s - k.t > 9e5) k = KIMLIK[a] = {t:s, u:(window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c){ var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); })};
  return k.u;
}
function kimlikBitti(ne){ Object.keys(KIMLIK).forEach(function(a){ if(!ne || a.indexOf(ne + "|") === 0) delete KIMLIK[a]; }); }
var AG_HATASI = /failed to fetch|networkerror|load failed|network request failed|timed? ?out/i;
function agMesaji(t){ return AG_HATASI.test(String(t || "")) ? "İnternet koptu; kayıt geçmemiş olabilir. Bilgileri değiştirmeden yeniden basın, iki kez yazılmaz." : t; }
function tekKayit(sb, ne, p){
  return Promise.resolve(sb.rpc("kayit_tek", {p_kimlik:kimlik(ne, p), p_ne:ne, p:p})).then(function(r){ return r; }, function(e){ return {data:null, error:{message:String((e && e.message) || e)}}; }).then(function(r){
    if(r.error) return {data:null, error:{message:agMesaji(r.error.message)}};
    kimlikBitti(ne); return r; });
}
/* 106.18: silen / geri alan düğme ilk basışta "Emin misiniz?" sorar; ikinci basışta true döner. 5 saniyede eski hâline döner. */
function sorSil(b){
  if(b.dataset.emin === "1"){ b.dataset.emin = ""; return true; }
  var y = b.innerHTML, g = b.style.width; b.dataset.emin = "1"; b.textContent = "Emin misiniz?"; b.style.width = "auto";
  b.disabled = true; setTimeout(function(){ b.disabled = false; }, 500);   /* çift basış onay sayılmaz */
  setTimeout(function(){ if(b.isConnected && b.dataset.emin === "1"){ b.dataset.emin = ""; b.innerHTML = y; b.style.width = g; } }, 5000);
  return false;
}
/* 106.18: "26.12.2026" → "26.12.2026'dan". Ek son sayının okunuşuna göre: 2025'ten, 2026'dan, 2027'den. */
function denli(s){
  var m = /(\d+)\D*$/.exec(String(s == null ? "" : s)); if(!m) return s;
  var n = Number(m[1].slice(-2)), b = n % 10, o = n - b;
  var ek = b ? ["", "den", "den", "ten", "ten", "ten", "dan", "den", "den", "dan"][b] : ({10:"dan", 20:"den", 30:"dan", 40:"tan", 50:"den", 60:"tan", 70:"ten", 80:"den", 90:"dan"})[o] || (Number(m[1]) ? "den" : "dan");
  return s + "'" + ek;
}
function msg(el,t,k){ if(!el) return; el.innerHTML = t ? '<div class="msg '+(k||"")+'">'+t+'</div>' : ""; }
function bashrf(ad){
  /* 94.2 · "Kamuran (Acacia)" → "KA" (eskisi "K(" yazıyordu): harfle başlamayan parça atlanır */
  var p=String(ad||"").replace(/[—-].*/,"").trim().split(/\s+/)
        .map(function(w){ return w.replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]/g,""); }).filter(Boolean);
  return (((p[0]||"")[0]||"")+((p[1]||"")[0]||"")).toLocaleUpperCase("tr");
}
var AYLAR=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran",
           "Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];

/* ---------- ikonlar ---------- */
var IC = {
  pano:'<path d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zM13 3v6h8V3h-8z"/>',
  kule:'<path d="M12 2v20M5 22 12 4l7 18M7.5 16h9M9 11h6"/>',
  matkap:'<path d="M12 2v6M8 8h8l-1.5 5h-5L8 8zM10 13l2 9 2-9"/>',
  kuyu:'<path d="M4 6h16M6 6v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6M10 10v8M14 10v8"/>',
  rapor:'<path d="M4 3h11l5 5v13H4V3zm11 0v5h5M8 13h8M8 17h5"/>',
  para:'<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  kisi:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/>',
  ofis:'<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h2M13 9h2M9 13h2M13 13h2M9 17h6"/>',
  ayar:'<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 14.6a1.6 1.6 0 0 0 .3 1.8 2 2 0 1 1-2.8 2.8 1.6 1.6 0 0 0-2.7 1.1 2 2 0 1 1-4 0 1.6 1.6 0 0 0-2.7-1.1 2 2 0 1 1-2.8-2.8 1.6 1.6 0 0 0-1.1-2.7 2 2 0 1 1 0-4 1.6 1.6 0 0 0 1.1-2.7 2 2 0 1 1 2.8-2.8 1.6 1.6 0 0 0 2.7-1.1 2 2 0 1 1 4 0 1.6 1.6 0 0 0 2.7 1.1 2 2 0 1 1 2.8 2.8 1.6 1.6 0 0 0 1.1 2.7 2 2 0 1 1 0 4 1.6 1.6 0 0 0-1.4.9z"/>',
  kalkan:'<path d="M9 12l2 2 4-4M12 3l8 4v5c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V7l8-4z"/>',
  saat:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  /* 22 Ekim: menüde dört ikon ikiz çıkmıştı (ayar 2, para 2, kişi 2,
     rapor 3). Tekrarlayan ikon ikonu işlevsiz yapıyor — göz ikona
     değil yazıya bakmak zorunda kalıyor. Her satıra kendi ikonu. */
  takvim:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4"/>',
  cuzdan:'<path d="M3 7a2 2 0 0 1 2-2h12v4M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9H5a2 2 0 0 1-2-2z"/><circle cx="17" cy="14" r="1.2"/>',
  grafik:'<path d="M3 3v18h18M7 16v-5M12 16V7M17 16v-8"/>',
  kilit:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  /* 23 Ekim · yedi gruplu menü: "Hakedişler" ile "Ay kilidi", "Teklifler"
     ile "Aylık rapor" aynı ikonu paylaşıyordu. İkiz ikon, ikonu
     işlevsiz yapıyor — göz ikona değil yazıya bakmak zorunda kalıyor. */
  fatura:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  teklif:'<path d="M4 3h10l6 6v12H4V3z"/><path d="M14 3v6h6"/><path d="M9 17l2 2 4-5"/>'
};
/* ⚠ 25 Kasım 2026'dan beri KULLANILMIYOR: menü ikonları kalktı.
   Silinmedi — ikon haritası (IC) yeniden gerekirse hazır dursun,
   SAYFALAR satırlarındaki `i:` alanları da yerinde. Bir daha
   kullanılmayacağına karar verilirse ikisi birlikte kalkar. */
function ikon(k){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" '+
         'stroke-linecap="round" stroke-linejoin="round">'+(IC[k]||IC.pano)+'</svg>';
}

/* ---------- menü tanımı: sayfa anahtarı -> dosya, ad, ikon, grup ---------- */
/* 22 Ekim · Tayfun: "Sol taraftaki menüyü kategorilendirip azaltalım."
   Eski hâli 6 grup / 11 satırdı; üç grupta tek satır vardı, "Merkez ofis"
   ve "Maaş tablosu" analiz grubunda duruyordu (ikisi de para), iki satır
   da olmayan sayfalara gidiyordu. Yeni hâli 32. dosyadaki karar:
   4 grup, rolüne göre 8 satıra kadar.

   Alanlar:
     k      yetki anahtarı (page_access)
     d      hedef · dv  rol listede değilse kullanılacak hedef
     g      grup · i  ikon (hiçbir ikon iki satırda tekrarlanmıyor)
     cift   eş sayfa kümesi — menüde TEK satır, sayfanın üstünde şerit
     bas    kümenin menüde görünen adını taşıyan satır
     sekme  şeritteki kısa ad
     yok    ekranı henüz yazılmadı — menüde hiç gösterilmez
     eylem  sayfaya gitmez, bir işlev çağırır (Ayarlar)
     herkes yetki anahtarı aranmaz, oturumu olan herkeste görünür

   23 Ekim · Tayfun: "Günlük / Ay Sonu / Finans / Teklifler / Anlizler /
   Proje yönetimi ve Tanımlamalar / Ayarlar — böyle not al."
   Önceki hâlinden farkları: Para → FİNANS, hakediş İKİYE ayrıldı
   (hazırlama Ay sonunda, takip Finansta), Teklifler kendi grubu,
   Analizler kendi grubu, tanımlamalar kendi grubu, ve AYARLAR menüye
   indi — bugüne kadar yalnız üst çubuktaki isme basarak giriliyordu,
   menüde hiç satırı yoktu. */
var SAYFALAR = [
  /* ============================================================
     SÜRÜM 92 · YENİ DÜZEN (241, 245) — Tayfun, 8 Aralık: "Puantaj ve
     maaş alt ana başlık olacak şekilde 1 numarayı seçelim."
     4 başlık, 9 satır: OPERASYON · FİNANS · ANALİZ VE RAPORLAR ·
     TANIMLAR; altta Ayarlar. Ayrıntı sayfanın üstünde sekme (cift).
     Eski anahtarlar ve dosya adları DEĞİŞMEDİ (yetki tablosu, yer imleri).
     modul: o satır firmanın aboneliğinde modül kapalıysa menüde yok
     ("Muhasebe ve finans" kapalıysa bütün Finans başlığı kalkar).
     Eski açıklamalar: 23 Ekim (gruplar), 25 Kasım (Puantaj, Kuyular,
     Hakediş hazırla), sürüm 78 (tek Analizler), sürüm 79 (Kayıtlar).
     ============================================================ */

  /* OPERASYON */
  {k:"panel",    d:"panel.html",     ad:"Genel bakış",        i:"pano",   g:"Operasyon",
                 cift:"genel", bas:1, sekme:"Günlük"},
  /* Sürüm 83: yönetici işverenin gördüğünü önizler; sürüm 92'de Genel bakış'ın sekmesi.
     İşveren kullanıcısında yan menü zaten yok. */
  {k:"isveren",  d:"isveren.html",   ad:"İşveren Paneli",     i:"kalkan", g:"Operasyon",
                 cift:"genel", sekme:"İşveren Paneli"},
  /* Sürüm 101 · ŞEF PANELİ (292, 293): şefin işi vardiya girmek değil, kontrol etmek.
     Altı satır tek sayfanın (sef.html) sekmeleri; yetki anahtarı "sef".
     Şef paneli açıksa eski üç satır (sefEski) şefin menüsünden çekilir. */
  {k:"sefk", yetki:"sef", d:"sef.html#kontrol", ad:"Vardiyalar", i:"pano",   g:"Operasyon", yalniz:{site_chief:1}},
  {k:"sefp", yetki:"sef", d:"sef.html#puantaj", ad:"Puantaj", i:"takvim", g:"Operasyon", yalniz:{site_chief:1}},
  {k:"sefg", yetki:"sef", d:"sef.html#gider",   ad:"Gider",   i:"pano",   g:"Operasyon", yalniz:{site_chief:1}},
  {k:"sefm", yetki:"sef", d:"sef.html#makine",  ad:"Makine",  i:"kule",   g:"Operasyon", yalniz:{site_chief:1}},
  {k:"sefz", yetki:"sef", d:"sef.html#malzeme", ad:"Malzeme", i:"pano",   g:"Operasyon", yalniz:{site_chief:1}},
  {k:"sefo", yetki:"sef", d:"sef.html#ozet",    ad:"Özet",    i:"pano",   g:"Operasyon", yalniz:{site_chief:1}},
  {k:"saha",     d:"index.html",     ad:"Vardiya girişi",     i:"kule",   g:"Operasyon", sefEski:1},
  /* Şef puantajı kendi PWA'sında girer (39. dosya); ofis Puantaj ve maaş'tan bakar. */
  {k:"puantaj",  d:"index.html#puantaj", yalniz:{site_chief:1}, sefEski:1,
                 ad:"Puantaj",          i:"takvim", g:"Operasyon"},
  {k:"sefozet",  d:"panel.html",     ad:"Saha özetim",        i:"pano",   g:"Operasyon", sefEski:1},
  /* 27 Kasım: "Ay kilidi" → "Ay kapanışı"; sürüm 92: "Ay sonu kapanışı". */
  {k:"aykilidi", d:"aykilidi.html",  ad:"Ay sonu kapanışı",   i:"kilit",  g:"Operasyon"},

  /* FİNANS — "Muhasebe ve finans" modülü (245). Hakediş, fatura ve
     tahsilat tek satırda art arda: hakedişin kesilmesinden paranın
     gelmesine kadar. Muhasebe sayfası bölündü (harcamalar.html?bolum=…). */
  {k:"hakedis",  d:"hakedis.html",   ad:"Hakediş ve tahsilat", i:"matkap", g:"Finans", modul:"finans",
                 cift:"hakedis", bas:1, sekme:"Hazırla"},
  {k:"hakedisler", yetki:"hakedis", d:"hakedisler.html", ad:"Hakedişler", i:"fatura", g:"Finans", modul:"finans",
                 cift:"hakedis", sekme:"Hakedişler"},
  /* 106.11 (Tayfun, 24 Aralık: "onları kaldıracağız faturalar tahsilatlar … çek senet muhasebenin kendi tutması gereken şeyler"):
     Faturalar ve Tahsilatlar sekmeleri kalktı. Fatura no ve tahsilat Hakedişler sayfasında, hakedişin üstünde. Eski adresler oraya gider. */
  {k:"fatura",   yetki:"muhasebe", d:"harcamalar.html?bolum=fatura",   ad:"Faturalar",   i:"fatura", g:"Finans", modul:"finans", yok:1,
                 cift:"hakedis", sekme:"Faturalar"},
  {k:"tahsilat", yetki:"muhasebe", d:"harcamalar.html?bolum=tahsilat", ad:"Tahsilatlar", i:"para",   g:"Finans", modul:"finans", yok:1,
                 cift:"hakedis", sekme:"Tahsilatlar"},
  {k:"cek",      yetki:"muhasebe", d:"harcamalar.html?bolum=cek",      ad:"Çek / senet",  i:"para",   g:"Finans", modul:"finans", yok:1,
                 cift:"hakedis", sekme:"Çek / senet"},
  {k:"banka",    yetki:"muhasebe", d:"harcamalar.html?bolum=banka",    ad:"Banka ekstresi", i:"para", g:"Finans", modul:"finans", yok:1,
                 cift:"hakedis", sekme:"Banka ekstresi"},
  {k:"muhasebe", d:"harcamalar.html",  ad:"Harcamalar",         i:"para",   g:"Finans", modul:"finans",
                 cift:"harcama", bas:1, sekme:"Harcamalar"},
  {k:"ofis",     d:"ofis.html",      ad:"Merkez ofis",        i:"ofis",   g:"Finans", modul:"finans",
                 cift:"harcama", sekme:"Merkez ofis"},
  /* 25 Kasım (114): Personel → [Puantaj | Maaş tablosu]; sürüm 79 adı "Puantaj ve maaş".
     Şef bu satırı görmüyor (haric): onun puantajı kendi ekranında. */
  {k:"personel", yetki:"puantaj", d:"puantaj.html", ad:"Puantaj ve maaş", i:"takvim",
                 g:"Finans", modul:"finans", haric:{site_chief:1},
                 cift:"personel", bas:1, sekme:"Puantaj"},
  {k:"maaslar",  d:"maaslar.html",   ad:"Maaş tablosu",       i:"cuzdan", g:"Finans", modul:"finans",
                 cift:"personel", sekme:"Maaş tablosu"},
  {k:"teklifler", d:"teklifler.html", ad:"Teklifler",         i:"teklif", g:"Finans", yok:1},

  /* ANALİZ VE RAPORLAR — sürüm 78 (165): tek "Analizler" satırı; altı
     sekme sayfanın içinde. Bütçe (kurumsal, 219) sürüm 92'de şeritte sekme. */
  {k:"analiz", d:"analiz.html", ad:"Analizler", i:"grafik", g:"Analiz ve raporlar", yetki:"santiyeler",
                 cift:"analiz", bas:1, sekme:"Analizler"},
  {k:"butce", d:"butce.html", ad:"Bütçe", i:"para", g:"Analiz ve raporlar", modul:"finans",
                 cift:"analiz", sekme:"Bütçe"},
  {k:"rapor",    d:"rapor.html",     ad:"Raporlar",           i:"rapor",  g:"Analiz ve raporlar",
                 cift:"rapor", bas:1, sekme:"Aylık rapor"},
  {k:"aktarim",  yetki:"muhasebe", d:"harcamalar.html?bolum=aktar", ad:"Dışa aktarım", i:"rapor",
                 g:"Analiz ve raporlar", modul:["finans","kurumsal"], cift:"rapor", sekme:"Dışa aktarım"},

  /* TANIMLAR — sürüm 79 (170) "Kayıtlar": Projeler · Personel ve ekipman (sürüm 94'e kadar "Kadro ve ekipman").
     Sözleşmeler Projeler'e geldi (241). Sürüm 94 (252): araç belgeleri araç kartında; şeritteki ayrı sekme kalktı
     (harcamalar.html?bolum=arac eski adresi araç sekmesine gider). */
  {k:"anaveri",  d:"yonetim.html",   ad:"Projeler",           i:"ofis", g:"Tanımlar",
                 cift:"proje", bas:1, sekme:"Projeler"},
  {k:"sozlesme", yetki:"muhasebe", d:"harcamalar.html?bolum=sozlesme", ad:"Projeler", i:"ofis", g:"Tanımlar",
                 modul:"finans", cift:"proje", sekme:"Sözleşmeler"},
  {k:"tanimlar", d:"yonetim.html?bolum=sirket", ad:"Personel ve ekipman", i:"ofis", g:"Tanımlar",
                 cift:"kadro", bas:1, sekme:"Personel ve ekipman"},
  {k:"kullanicilar", d:"kullanicilar.html", ad:"Kullanıcılar", i:"kisi", g:"Tanımlar", yok:1},

  /* AYARLAR — altta. Şirket bilgileri ve Seçim listeleri menüde satırsız ("gizli");
     Ayarlar'dan açılır, kırıntı "Ayarlar / …" (sürüm 92 · 244). */
  {k:"sirketbilgi", d:"ayarlar.html#sirket", ad:"Şirket bilgileri", i:"ofis", g:"Ayarlar",
                 yetki:"tanimlar", gizli:1},
  {k:"secimliste", d:"yonetim.html?bolum=liste", ad:"Seçim listeleri", i:"ofis", g:"Ayarlar",
                 yetki:"tanimlar", gizli:1},
  {k:"ayarlar",  d:"ayarlar.html",   ad:"Ayarlar",            i:"ayar",   g:"Ayarlar", herkes:1},

  /* Sürüm 88 · Kurumsal (220): holding kullanıcısı — en üstte */
  {k:"holding",  d:"holding.html",   ad:"Holding",            i:"grafik", g:"Holding"}
];
var GRUP_SIRA = ["Holding","Operasyon","Finans","Analiz ve raporlar","Tanımlar","Ayarlar","Raporlarım"];

/* ---------- durum ---------- */
var sb = null, erisim = null, cfg = {url:"", key:""}, AYAR = {};
/* Oturumdaki kullanıcı. my_access e-posta döndürmüyor; şifre sıfırlama
   bağlantısı için adres buradan okunuyor. */
var OTURUM = {};

function oku(k){ try{ return localStorage.getItem(k) || ""; }catch(e){ return ""; } }
function yaz(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
function sil(k){ try{ localStorage.removeItem(k); }catch(e){} }

/* ---------- tema ve yazı boyutu ----------
   Üç durum: "" (cihazı takip et) · "acik" · "koyu".
   Sayfa boyanmadan önce <head> içindeki küçük betik uygular; buradaki
   işlevler yalnız kullanıcı değiştirince çalışır. */
function temaOku(){ return ""; }
sil("sp_tema"); document.documentElement.removeAttribute("data-tema");
function temaYaz(v){
  if(v){ yaz("sp_tema", v); document.documentElement.setAttribute("data-tema", v); }
  else { sil("sp_tema"); document.documentElement.removeAttribute("data-tema"); }
}
function yaziOku(){ return oku("sp_yazi"); }
function yaziYaz(v){
  if(v){ yaz("sp_yazi", v); document.documentElement.setAttribute("data-yazi", v); }
  else { sil("sp_yazi"); document.documentElement.removeAttribute("data-yazi"); }
}

/* ---------- ekranlar ---------- */
function kabukKur(){
  var s = document.createElement("div");
  s.className = "sp-shell"; s.id = "sp-shell"; s.hidden = true;
  s.innerHTML =
    '<aside class="sp-side">' +
      /* ⚠ SOL ÜST KÖŞE ÜRÜNÜN KİMLİĞİ (24 Kasım 2026)
         2 Kasım'da (74. dosya) burası MÜŞTERİNİN adına ayrılmıştı,
         Collarlog yan barın altına konmuştu. O karar panel Anatolia'nın
         iç aracı iken doğruydu. Satılan bir üründe sol üst ürünün
         yeridir: her ekran görüntüsünde, her demoda, her yeni
         müşteride orada durur — altta kimsenin bakmadığı şeritte
         değil. Tayfun'un kararı.

         Müşterinin adı kaybolmadı, SAĞ ÜSTTEKİ kullanıcı kartına
         taşındı (ustKur): "hangi firmanın verisindeyim" sorusunun
         yeri başlık değil, kullanıcının yanı — çok kiracılı sistemde
         bu bir güvenlik sorusu.

         Müşteri logosu (erisim.logo) basılı evrakta duruyor
         (bkz. antet()); beyaz etiket istenirse buraya AYAR olarak
         dönebilir, varsayılan olarak değil.

         Yan bar temadan bağımsız koyu lacivert → her zaman beyaz
         sürüm (aynı kural yan barın altında da geçerliydi). */
      '<div class="sp-brand">' +
        '<img class="urun" src="logo/collarlog-logo-beyaz.svg" alt="Collarlog" ' +
          'onerror="this.onerror=null;this.src=\'logo.png\'">' +
      '</div>' +
      /* Sürüm 93 · 247: telefonda yatay menü yerine "Menü" düğmesi; menü
         soldan çekmece olarak açılır (grup başlıklarıyla). Masaüstünde gizli. */
      '<button class="sp-hamb" id="sp-hamb" type="button" aria-label="Menüyü aç" aria-expanded="false" aria-controls="sp-menu">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menü</span></button>' +
      '<div id="sp-menu"></div>' +
      '<div class="sp-perde" id="sp-perde" hidden></div>' +
      /* Ürün logosu 24 Kasım'da yukarı, sol üst köşeye taşındı.
         Burada iki kere görünmesi gerekmiyor; altta yalnız sürüm
         kalıyor. */
      '<div class="foot"><span>Sürüm ' + SURUM + '</span></div>' +
    '</aside>' +
    '<div class="sp-main">' +
      '<div class="sp-top">' +
        '<div><div class="yol" id="sp-yol"></div><h1 id="sp-baslik"></h1></div>' +
        '<div class="sp"><span id="sp-ust"></span><span id="sp-arac"></span>' +
          '<button class="sp-kisi" id="sp-kisi" type="button" ' +
            'aria-label="Ayarlar"><span class="av" id="sp-av"></span>' +
          '<span><span class="ad" id="sp-ad"></span><br>' +
          '<span class="rol" id="sp-rol2"></span></span></button>' +
          '<button class="sp-cik" id="sp-cik" type="button">Çıkış</button>' +   /* 106.19: her panelde, tek basış */
        '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(s);
  var ic = $("#sp-icerik");
  if(ic){ $(".sp-main", s).appendChild(ic); }
  else { var d=document.createElement("div"); d.id="sp-icerik"; d.className="sp-icerik";
         $(".sp-main", s).appendChild(d); }
  $("#sp-icerik").classList.add("sp-icerik");
  $("#sp-kisi").addEventListener("click", function(){ location.href = "ayarlar.html"; });
  $("#sp-cik").addEventListener("click", function(){ cik(this); });
  return s;
}

/* ---------- ayarlar ----------
   Her panelde aynı ekran. Alt menüye yeni bir sayfa eklenmiyor;
   üstteki kullanıcı adına basınca açılıyor.
   Burası KİŞİSEL ayar: tema, yazı boyutu, dil, şifre.
   Para birimi, hafta sonu, bakım aralığı gibi FİRMA ayarları
   yönetici ekranında kalır. */
function ayarSegment(ad, secenekler, simdi, uygula){
  return '<div class="ayar-not">'+esc(ad)+'</div><div class="segment" data-seg="'+esc(uygula)+'">' +
    secenekler.map(function(o){
      return '<button type="button" data-v="'+esc(o[0])+'" aria-pressed="' +
        (o[0] === simdi ? "true" : "false") + '">'+esc(o[1])+'</button>';
    }).join("") + '</div>';
}

/* Sürüm 80 · 173: Ayarlar penceresi (ayarlarAc) kalktı; ayarlar.html
   sayfası onun yerinde. Tema seçimi de kalktı: renkler cihazın açık /
   koyu ayarını izler. Eskiden kaydedilmiş tema seçimi temizlenir. */
function tamEkran(html){
  var d = document.createElement("div");
  d.className = "sp-tam"; d.innerHTML = html;
  document.body.appendChild(d);
  return d;
}
function temizle(){ $$(".sp-tam").forEach(function(e){ e.remove(); }); }

/* 106.48: adresten gelen bağlantı bilgisi (?u=…&k=…). Cihazda kayıtlı sunucu varsa hiç değiştirilmez; yoksa adres gösterilip sorulur.
   Yalnız https ve supabase.co kabul edilir. Dönüş: null (yok say) ya da {u,k}. */
function adrestenBaglanti(q, kayitli){
  var u = String(q.get("u") || "").trim().replace(/\/+$/, ""), k = String(q.get("k") || "").trim();
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(u) || k.length < 30){ window.alert("Bu bağlantıdaki sunucu adresi geçerli değil; kullanılmadı."); return null; }
  if(kayitli){ if(kayitli.replace(/\/+$/, "").toLowerCase() !== u.toLowerCase()) window.alert("Bu cihaz başka bir sunucuya bağlı; bağlantıdaki adres kullanılmadı.\n\nKayıtlı: " + kayitli + "\nBağlantıdaki: " + u); return null; }
  return window.confirm("Bu cihaz şu sunucuya bağlanacak:\n\n" + u + "\n\nBağlantıyı firmanızdan aldıysanız devam edin.") ? {u:u, k:k} : null;
}

function kurulumEkrani(hata){
  temizle();
  var d = tamEkran(
    '<div class="sp-orta"><div class="logo"><img src="logo/collarlog-logo.svg" ' +
      'alt="Collarlog" onerror="this.onerror=null;this.src=\'logo.png\'"></div>' +
    '<h2>Bağlantı kurulumu</h2>' +
    '<div class="hint">Bu adım bir kez yapılır; bilgiler bu tarayıcıya kaydedilir.</div>' +
    '<input id="cfg-url" type="url" placeholder="Proje adresi — https://xxxx.supabase.co" autocomplete="off">' +
    '<input id="cfg-key" type="text" placeholder="Erişim anahtarı (anon public)" autocomplete="off">' +
    '<button class="btn" id="cfg-kaydet" type="button">Kaydet ve devam et</button>' +
    '<button class="btn gh" id="cfg-temizle" type="button">Kayıtlı bilgileri temizle</button>' +
    '<div id="cfg-msg"></div></div>');
  $("#cfg-url").value = cfg.url || "";
  $("#cfg-key").value = cfg.key || "";
  if(hata) msg($("#cfg-msg"), esc(hata), "err");
  $("#cfg-kaydet").addEventListener("click", function(){
    var u = $("#cfg-url").value.trim().replace(/\/+$/,""), k = $("#cfg-key").value.trim();
    if(!/^https:\/\/.+/.test(u)){ msg($("#cfg-msg"), "Proje adresi https:// ile başlamalı.", "err"); return; }
    if(k.length < 30){ msg($("#cfg-msg"), "Erişim anahtarı eksik görünüyor.", "err"); return; }
    yaz("sp_url", u); yaz("sp_key", k); cfg.url = u; cfg.key = k; baglan();
  });
  $("#cfg-temizle").addEventListener("click", function(){
    try{ localStorage.removeItem("sp_url"); localStorage.removeItem("sp_key"); }catch(e){}
    cfg.url = ""; cfg.key = ""; $("#cfg-url").value=""; $("#cfg-key").value="";
    msg($("#cfg-msg"), "Temizlendi.", "ok");
  });
}

function girisEkrani(hata){
  temizle();
  tamEkran(
    '<div class="sp-orta"><div class="logo"><img src="logo/collarlog-logo.svg" ' +
      'alt="Collarlog" onerror="this.onerror=null;this.src=\'logo.png\'"></div>' +
    /* İşveren Paneli yabancı işverene de açılıyor; dil girişten SONRA
       bilindiği için giriş ekranı iki dilli (93. dosya, S6). */
    (AYAR.sayfa === "isveren"
      ? '<h2>Giriş · Sign in</h2>' +
        '<input id="gr-mail" type="email" placeholder="E-posta · Email" autocomplete="username">' +
        '<input id="gr-pass" type="password" placeholder="Parola · Password" autocomplete="current-password">' +
        '<button class="btn" id="gr-btn" type="button">Giriş yap · Sign in</button>' +
        '<button class="btn gh" id="gr-sso" type="button">Şirket hesabıyla giriş · Company sign-in</button>'
      : AYAR.platform
      ? '<h2 style="margin-bottom:2px">Collarlog Yönetim Paneli</h2><div class="hint" style="margin-bottom:14px">Collarlog çalışanı girişi · müşteri firmaların kullanıcıları buradan giremez</div>' +
        '<input id="gr-mail" type="email" placeholder="E-posta" autocomplete="username">' +
        '<input id="gr-pass" type="password" placeholder="Parola" autocomplete="current-password">' +
        '<button class="btn" id="gr-btn" type="button">Giriş yap</button>'
      : '<h2>Giriş</h2>' +
        '<input id="gr-mail" type="email" placeholder="E-posta" autocomplete="username">' +
        '<input id="gr-pass" type="password" placeholder="Parola" autocomplete="current-password">' +
        '<button class="btn" id="gr-btn" type="button">Giriş yap</button>' +
        /* Sürüm 88 · 223: şirketin Microsoft / Google / SAML hesabıyla giriş */
        '<button class="btn gh" id="gr-sso" type="button">Şirket hesabıyla giriş</button>') +
    (YER ? '<div class="hint gr-ayri"><b>' + esc(YERLER[YER].ad) + '</b> girişi. Bu oturum öbür panellerden ayrıdır; birine girmek ya da birinden çıkmak ötekileri etkilemez.</div>' : '') +
    (ayriSekme() ? '<div class="hint gr-ayri">Bu sekme <b>ayrı oturum</b>: burada girdiğiniz hesap yalnız bu sekmede geçerli; öbür sekmeler etkilenmez.</div>' : '') +
    '<div id="gr-msg"></div></div>');
  if(hata) msg($("#gr-msg"), esc(hata), "err");
  var dene = function(){
    var e = $("#gr-mail").value.trim(), p = $("#gr-pass").value;
    if(!e || !p){ msg($("#gr-msg"), "E-posta ve parola gerekli.", "err"); return; }
    msg($("#gr-msg"), "Kontrol ediliyor…");
    /* Sürüm 88: alan adı şirket hesabıyla girmeyi zorunlu tutuyorsa parola denenmez */
    Promise.resolve(sb.rpc("sso_bul", {p_eposta:e})).then(function(s){ return (s && !s.error && s.data) || {}; }, function(){ return {}; }).then(function(s){
    if(s.sso && s.zorunlu){ ssoGiris(e, true); return; }
    sb.auth.signInWithPassword({email:e, password:p}).then(function(r){
      if(r.error){ msg($("#gr-msg"), esc(r.error.message), "err"); return; }
      OTURUM = (r.data && r.data.user) || {email:e}; YENI_GIRIS = true;
      yetkiAl();
    }).catch(function(x){ msg($("#gr-msg"), esc(String(x && x.message || x)), "err"); });
    });
  };
  $("#gr-btn").addEventListener("click", dene);
  if($("#gr-sso")) $("#gr-sso").addEventListener("click", function(){ ssoGiris($("#gr-mail").value.trim(), false); });
  $("#gr-pass").addEventListener("keydown", function(e){ if(e.key === "Enter") dene(); });
}

/* ============================================================
   ŞİRKET HESABIYLA GİRİŞ — sürüm 88 · 223
   E-postanın alan adı Ayarlar › Kurumsal'da tanımlıysa (sso_bul) şirketin kimlik
   sağlayıcısına gider: SAML → signInWithSSO({domain}), Microsoft → azure, Google → google.
   Dönüşte oturum açılır; kişinin kaydı yoksa sso_profil_olustur ilk kaydı açar.
   ============================================================ */
function ssoGiris(eposta, zorunlu){
  var m = $("#gr-msg");
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(eposta || "")){ msg(m, "Önce iş e-postanızı yazın.", "err"); var x = $("#gr-mail"); if(x) x.focus(); return; }
  msg(m, "Şirketiniz soruluyor…");
  Promise.resolve(sb.rpc("sso_bul", {p_eposta:eposta})).then(function(r){
    var d = (r && !r.error && r.data) || {};
    if(!d.sso){ msg(m, "Bu e-posta için şirket hesabıyla giriş tanımlı değil; parolanızla girin.", "warn"); return; }
    msg(m, (zorunlu ? "Bu şirkette giriş şirket hesabıyla yapılır. " : "") + "Şirketinizin giriş sayfasına yönlendiriliyorsunuz…", "ok");
    var don = location.href.split("#")[0];
    var is = d.tur === "saml"
      ? sb.auth.signInWithSSO({domain:d.alan, options:{redirectTo:don}})
      : sb.auth.signInWithOAuth({provider:d.tur, options:{redirectTo:don, scopes:"email", queryParams:{login_hint:eposta}}});
    Promise.resolve(is).then(function(x){
      if(x && x.error){ msg(m, esc(x.error.message), "err"); return; }
      if(x && x.data && x.data.url) location.href = x.data.url;
    });
  });
}

/* Kullanicinin GERCEKTEN acabilecegi ilk sayfa. Reddetme ekranindaki
   dugme buraya gider: index.html artik yalniz saha sefinin ekrani
   (39. dosya), herkesi oraya yollamak ikinci bir duvara carptiriyordu. */
function ilkSayfa(){
  var izin = (erisim && erisim.sayfalar) || {};
  var s = SAYFALAR.filter(function(x){ return !x.yok && !x.yakinda && izin[yetkiAnahtari(x)]; })[0];
  return s ? sayfaHedef(s) : "index.html";
}
/* Reddetme ekrani HANGI HESAPLA girildigini soylemek ZORUNDA.
   21 Ekim: Tayfun yonetici panelini acmaya calisti, ekran "Santiye sefi
   rolu bu sayfayi goruntuleyemiyor, yoneticinizle gorusun" dedi. Kendisi
   zaten yonetici; tarayicida sef hesabiyla oturum acikti. Ekran ne hangi
   hesapla girildigini soyluyor ne de cikis yolu veriyordu — sirketin
   sahibine "yoneticinizle gorusun" demek bir sey anlatmiyor. */
function oturumSatiri(){
  if(!erisim || (!erisim.kullanici && !erisim.rol_adi)) return "";
  var kim = esc(erisim.kullanici || "");
  var rol = esc(erisim.rol_adi || "");
  return '<div class="sp-hesap">Açık oturum: <b>' + (kim || "—") + '</b>' +
         (rol ? ' · ' + rol : '') +
         (erisim.firma ? ' · ' + esc(erisim.firma) : '') + '</div>';
}
/* 106.19: çıkış tek yerde. Yalnız bu tarayıcının oturumu kapanır (aynı hesabın öbür cihazları açık kalır);
   sonra ortak giriş ekranına gidilir, giren hesap kendi paneline götürülür. */
function cik(b){
  if(b){ b.disabled = true; b.textContent = "Çıkılıyor…"; }
  var git = function(){ location.href = AYAR && AYAR.platform ? "collarlog-yonetim.html" : YER ? YERLER[YER].ev : "index.html"; };
  if(!sb){ git(); return; }
  API._cikiyor = true; Promise.resolve(sb.auth.signOut({scope:"local"})).then(git, git);
}
/* 106.19: rolün kendi paneli */
function evSayfa(){
  var r = erisim && erisim.rol;
  if(r === "rig_device") return "index.html";
  if(r === "site_chief") return "sef.html";
  if(r === "accountant" && (erisim.sayfalar || {}).muhasebe) return "harcamalar.html";
  if(erisim && erisim.isveren) return "isveren.html";
  return ilkSayfa();
}
var YENI_GIRIS = false;
function uyariEkrani(baslik, metin, cikisla, evsiz){
  temizle();
  var hedef = evSayfa();
  tamEkran('<div class="sp-orta"><h2>'+esc(baslik)+'</h2>' +
    '<div class="msg err">'+metin+'</div>' +
    oturumSatiri() +
    (evsiz ? '' : '<button class="btn gh" onclick="location.href=\''+hedef+'\'">Kendi panelime git</button>') +
    (cikisla === false ? '' :
      '<button class="btn gh" id="sp-cikis-uyari" type="button" style="margin-top:8px">' +
      'Çıkış yap ve başka hesapla gir</button>') +
    '</div>');
  var c = document.getElementById("sp-cikis-uyari");
  if(c) c.addEventListener("click", function(){
    cik(c);
  });
}

/* ---------- menü ---------- */
/* Menu satirinin hedefi. Satirda "roller" varsa ve oturumun rolu o listede
   DEGILSE, "dv" (varsayilan hedef) kullanilir. Yoksa her zaman "d". */
/* Satırın yetki anahtarı. Çoğunda menü anahtarıyla aynı; ama aynı
   yetkiyle iki ayrı satır olabiliyor (25 Kasım: şefin saha panelindeki
   Puantaj girişi ve ofisteki Personel → Puantaj, ikisi de "puantaj"
   yetkisiyle). O zaman satır `yetki:` taşıyor. */
function yetkiAnahtari(s){ return (s && s.yetki) || (s && s.k); }
function yetkisi(s){ return ((erisim && erisim.sayfalar) || {})[yetkiAnahtari(s)]; }

/* Sürüm 92 · 245: satırın modülü firmanın aboneliğinde açık mı. Bilgi yoksa açık sayılır. */
function modulAcik(m){
  if(!m) return true;
  var l = erisim && erisim.moduller;
  if(!Array.isArray(l)) return true;
  return [].concat(m).every(function(x){ return l.indexOf(x) > -1; });
}
function sayfaHedef(s){
  if(s.dv && s.roller && !s.roller[erisim.rol]) return s.dv;
  return s.d;
}

/* Kullanicinin acabildigi sayfalar, menude gosterilecek hale getirilmis:
   ekrani olmayanlar atiliyor, es sayfalar tek satira katlaniyor. */
function menuSatirlari(){
  var izin = erisim.sayfalar || {};
  var ciftler = {}, satirlar = [];
  SAYFALAR.forEach(function(s){
    if(s.yok || s.gizli) return;      /* ekrani henuz yok / menude satiri yok */
    /* "yalniz": satir yalnizca bu rollerde menude duruyor. Puantaj
       bunun tek ornegi — sef girer, ofis Personel ekranindan bakar. */
    if(s.yalniz && !s.yalniz[erisim.rol]) return;
    /* "haric": satır bu rollerde menüde YOK (Personel şefte yok — onun
       puantajı kendi saha panelinde). */
    if(s.haric && s.haric[erisim.rol]) return;
    /* 101: şef paneli açıksa şefin eski satırları menüde yok (sayfalar duruyor) */
    if(s.sefEski && erisim.rol === "site_chief" && izin.sef) return;
    /* "herkes" satirinin yetki anahtari yok: Ayarlar oturumu olan
       herkesin kendi ayarlari, page_access'te karsiligi aranmaz. */
    var y = s.herkes ? "gor" : izin[yetkiAnahtari(s)];
    if(!y) return;                    /* yetkisi yok */
    if(!modulAcik(s.modul)) return;   /* sürüm 92 · 245: modül kapalı */
    if(!s.cift){ satirlar.push({ad:s.ad, i:s.i, g:s.g, yakinda:s.yakinda,
                                uyeler:[{s:s, y:y}]}); return; }
    /* Es kume: menude TEK satir. Satirin adini "bas" tasiyor ama hedefi
       kullanicinin acabildigi ILK uye belirliyor — patron santiyeler'i
       goremeyip sirket'i gorebiliyor, satir yine calismali. */
    var c = ciftler[s.cift];
    if(!c){ c = ciftler[s.cift] = {uyeler:[]}; satirlar.push(c); }
    c.uyeler.push({s:s, y:y});
    /* Satirin adi "bas" uyesinden; o kullaniciya kapaliysa ilk acik
       uyenin adindan. Boylece satir her durumda bir ad tasiyor. */
    if(s.bas || !c.ad){ c.ad = s.ad; c.i = s.i; c.g = s.g; }
  });
  return satirlar.map(function(r){
    var ilk = r.uyeler[0];
    return {
      k: ilk.s.k,
      ad: r.ad, i: r.i, g: r.g,
      yakinda: !!r.yakinda,
      hedef: sayfaHedef(ilk.s),
      eylem: ilk.s.eylem || "",
      /* Satir, kumedeki herhangi bir sayfa acikken isaretli kalmali;
         yoksa Merkez ofis'teyken menude hicbir sey secili gorunmuyor. */
      anahtarlar: r.uyeler.map(function(u){ return u.s.k; }),
      /* "giris" etiketi: kumede yazma yetkisi olan tek bir uye varsa bile. */
      y: r.uyeler.some(function(u){ return u.y === "gir"; }) ? "gir" : "gor"
    };
  });
}

/* Sürüm 93 · 247: telefonda menü çekmecesi */
function cekmeceAc(ac){
  document.documentElement.classList.toggle("sp-menu-acik", !!ac);
  var b = document.getElementById("sp-hamb"), p = document.getElementById("sp-perde");
  if(b) b.setAttribute("aria-expanded", ac ? "true" : "false");
  if(p) p.hidden = !ac;
}
function cekmeceKur(){
  var b = document.getElementById("sp-hamb"); if(!b || b.dataset.kuruldu) return;
  b.dataset.kuruldu = "1";
  b.addEventListener("click", function(){ cekmeceAc(!document.documentElement.classList.contains("sp-menu-acik")); });
  document.getElementById("sp-perde").addEventListener("click", function(){ cekmeceAc(false); });
  document.addEventListener("click", function(e){ if(e.target.closest && e.target.closest("#sp-cek-kapat")) cekmeceAc(false); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") cekmeceAc(false); });
}
function menuKur(){
  var gruplar = {};
  menuSatirlari().forEach(function(r){ (gruplar[r.g] = gruplar[r.g] || []).push(r); });
  var acikGruplar = GRUP_SIRA.filter(function(g){ return gruplar[g]; });
  /* Rolun tek grubu varsa baslik hic yazilmiyor (32. dosya kurali):
     sef "GUNLUK" basligini okuyup bir sey ogrenmiyor.
     AYARLAR bu sayima girmiyor: herkeste var, tek basina baslik
     acmasi sefin temiz listesini bozardi. */
  var basliklar = acikGruplar.filter(function(g){ return g !== "Ayarlar"; }).length > 1;
  /* Tek satırlı grubun başlığı satırın adıyla aynıysa yazılmıyor:
     "PROJELER VE TANIMLAMALAR / Projeler ve tanımlamalar" aynı şeyi
     iki kere söylüyor. Aynı kural AYARLAR / Ayarlar için de geçerli. */
  var ayniMi = function(a, b){
    return a.toLocaleLowerCase("tr") === b.toLocaleLowerCase("tr"); };
  var html = acikGruplar.map(function(g){
    var tekrar = gruplar[g].length === 1 && ayniMi(gruplar[g][0].ad, g);
    /* Ayarlar grubu yan barın DİBİNE sabit (25 Kasım, Tayfun: "Ayarlar
       kısmı sol tarafta aşağıda olsun"). Yer CSS'te: margin-top:auto. */
    return '<div class="sp-grp' + (tekrar ? ' tek' : '') +
           (g === "Ayarlar" ? ' sp-grp-ayarlar' : '') + '">' +
      (basliklar && !tekrar ? '<div class="lbl">'+esc(g)+'</div>' : '') + '<nav class="sp-nav">' +
      gruplar[g].map(function(r){
        var aktif = r.anahtarlar.indexOf(AYAR.sayfa) >= 0;
        /* ⚠ İKON VE "giriş" ETİKETİ KALKTI (25 Kasım 2026, Tayfun'un
           isteği). İkonlar dokuz satırda birbirine benziyordu ve
           hiçbiri adın söylemediğini söylemiyordu; "giriş" etiketi
           de satırın yarısında duran, okunmayan bir tekrardı.
           Grup başlıkları zaten neyin ne olduğunu söylüyor. */
        if(r.yakinda){
          /* Basılamaz satır: nereye geleceğini söylüyor, tıklayınca
             hiçbir şey olmayan bir bağlantı değil. */
          return '<span class="yakinda"><span>'+esc(r.ad)+'</span>' +
                 '<span class="tag">yakında</span></span>';
        }
        return '<a href="'+r.hedef+'" class="'+(aktif?"on":"")+'"' +
               (r.eylem ? ' data-eylem="'+esc(r.eylem)+'"' : '') + '>' +
               '<span>'+esc(r.ad)+'</span></a>';
      }).join("") + '</nav></div>';
  }).join("");
  $("#sp-menu").innerHTML = '<div class="sp-cek-bas"><b>Menü</b>' +   /* logo yan barda tek (marka kuralı) */
    '<button type="button" class="sp-cek-kapat" id="sp-cek-kapat" aria-label="Menüyü kapat">✕</button></div>' +
    (html || '<div class="sp-grp"><div class="lbl">Menü boş</div></div>');
  /* 106.19: telefonda çıkış menünün sonunda */
  var mc = document.createElement("button"); mc.type = "button"; mc.className = "sp-cik-menu"; mc.textContent = "Çıkış yap";
  mc.addEventListener("click", function(){ cik(mc); }); $("#sp-menu").appendChild(mc);
  cekmeceKur();
  /* Eylem satirlari: sayfaya gitmiyor, islev cagiriyor. Dinleyici
     menuye BIR KERE takiliyor — menuKur yeniden cagrildiginda
     innerHTML degisiyor ama element ayni, dinleyici birikirdi. */
  var m = $("#sp-menu");
  if(!m.dataset.eylemBagli){
    m.dataset.eylemBagli = "1";
    m.addEventListener("click", function(e){
      var a = e.target.closest ? e.target.closest("a[data-eylem]") : null;
      if(!a) return;
      e.preventDefault();
      if(a.getAttribute("data-eylem") === "ayarlar") location.href = "ayarlar.html";
    });
  }
}

/* Es sayfalarin serit menusu — sayfanin ustunde, baslik ile icerik
   arasinda. Menuden bir satir eksilirken sayfalar birbirine baglaniyor;
   tek uye aciksa serit hic cizilmiyor, yoksa tek dugmelik bir sekme
   cubugu kullaniciya hicbir sey soylemez. */
function esSeridiKur(){
  var eski = document.getElementById("sp-serit");
  if(eski) eski.remove();
  var bu = SAYFALAR.filter(function(s){ return s.k === AYAR.sayfa; })[0];
  if(!bu || !bu.cift) return;
  var izin = erisim.sayfalar || {};
  var uyeler = SAYFALAR.filter(function(s){
    return s.cift === bu.cift && !s.yok && izin[yetkiAnahtari(s)] && modulAcik(s.modul) &&
           !(s.haric && s.haric[erisim.rol]); });
  /* Sürüm 92: büyük başlık bastığın şeyin adı — şerit varsa açık sekmenin adı,
     tek üyeliyse (şeridi çizilmeyen) menü satırının adı. Sayfa sonra
     SP.baslik ile kendi başlığını yazabilir (ör. Muhasebe bölümleri). */
  var bb = document.getElementById("sp-baslik");
  if(uyeler.length < 2){ if(bb && bu.bas && bu.ad) bb.textContent = bu.ad; return; }
  if(bb && bu.sekme) bb.textContent = bu.sekme;
  var d = document.createElement("div");
  d.className = "sp-serit"; d.id = "sp-serit";
  d.setAttribute("role", "tablist");
  d.innerHTML = uyeler.map(function(s){
    var aktif = (s.k === AYAR.sayfa);
    return '<a href="' + sayfaHedef(s) + '" role="tab" aria-selected="' + aktif + '"' +
           (aktif ? ' class="on"' : '') + '>' + esc(s.sekme || s.ad) + '</a>';
  }).join("");
  var ic = document.getElementById("sp-icerik");
  if(ic && ic.parentNode) ic.parentNode.insertBefore(d, ic);
}

/* ---- Sürüm 97 · 281: abonelik bandı ve zil ----
   Süresi dolan deneme / abonelik: firma yalnız okur (bant). Geciken ödeme: firma
   yöneticisine bant + zil. (Collarlog'un kendi uyarıları Collarlog Yönetim Panelinde.) */
function abonelikKur(){
  if(!erisim || !UST_ROL[erisim.rol]) return;
  var a = erisim.abonelik || {}, ynt = /^(tenant_admin|owner|platform_admin)$/.test(erisim.rol || ""), m = [], zil = [];
  var tarih = function(g){ return g ? String(g).slice(8, 10) + "." + String(g).slice(5, 7) + "." + String(g).slice(0, 4) : ""; };
  var ayAd = function(g){ return ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"][Number(String(g).slice(5, 7)) - 1] + " " + String(g).slice(0, 4); };
  var para = function(n, p){ return Number(n || 0).toLocaleString("tr-TR") + " " + ({TRY:"TL", USD:"USD", EUR:"EUR"}[p] || p || "TL"); };
  if(a.suresi_doldu) m.push(["uy", (a.durum === "deneme" ? "Deneme süreniz" : "Aboneliğiniz") + " " + tarih(a.bitis) + " tarihinde doldu. Verileriniz duruyor; yeni kayıt girmeye devam etmek için Collarlog ile görüşün."]);
  else if(a.durum === "deneme" && a.kalan != null && a.kalan <= 7) m.push(["bilgi", "Deneme süreniz " + a.kalan + " gün sonra (" + tarih(a.bitis) + ") bitiyor."]);
  if(ynt) (a.geciken || []).forEach(function(g){
    m.push(["kirmizi", "Collarlog ödemesi gecikti: " + ayAd(g.ay) + " · " + para(g.tutar, g.para) + " · " + g.gun + " gün" + (g.fatura_no ? " (fatura " + g.fatura_no + ")" : "") + "."]);
    zil.push({baslik:"Collarlog ödemesi gecikti", ayrinti:ayAd(g.ay) + " · " + para(g.tutar, g.para) + " · " + g.gun + " gün", hedef:"ayarlar.html"}); });
  if(m.length && !document.getElementById("sp-abon")){
    var d = document.createElement("div"); d.id = "sp-abon";
    d.innerHTML = m.map(function(x){
      var r = x[0] === "kirmizi" ? "#fde2e2;color:#7a1414;border-color:#d64545" : x[0] === "uy" ? "#fff3d6;color:#5c3d00;border-color:#e0a100" : "var(--accent-soft);color:var(--ink);border-color:var(--accent)";
      return '<div class="sp-abon" style="margin:0 0 10px;padding:9px 14px;border-radius:10px;border-left:4px solid;background:' + r + ';font-size:13.5px">' + esc(x[1]) + '</div>'; }).join("");
    var ic = document.getElementById("sp-icerik"); if(ic) ic.insertBefore(d, ic.firstChild);
  }
  var zilYaz = function(L){
    if(!L.length) return;
    var dene = 0, t = setInterval(function(){
      var u = document.getElementById("ust-uyari"), zb = document.getElementById("ust-zil");
      if(!u || !zb){ if(++dene > 40) clearInterval(t); return; }
      clearInterval(t);
      var bos = u.querySelector(".us.bos"); if(bos) bos.remove();
      u.insertAdjacentHTML("afterbegin", '<div class="ug">Collarlog</div>' + L.map(function(x){
        return '<a class="us yeni" href="' + esc(x.hedef) + '"><span class="ut onay">Collarlog</span><span class="ub">' + esc(x.baslik) + '<small>' + esc(x.ayrinti) + '</small></span></a>'; }).join(""));
      var n = document.getElementById("ust-zil-n");
      if(n) n.textContent = Number(n.textContent || 0) + L.length; else zb.insertAdjacentHTML("beforeend", '<b id="ust-zil-n">' + L.length + '</b>');
    }, 150);
  };
  zilYaz(zil);
}

/* ---- Üst şerit: arama kutusu ve uyarı zili (sürüm 69 · 73. adım) ----
   Yalnız ofis rollerinde. Merkezde 73. adım kurulu değilse ikisi de
   sessizce gizli kalır (fonksiyon bulunamaz → hiçbir şey çizilmez). */
var UST_ROL = {manager:1, tenant_admin:1, owner:1, platform_admin:1, accountant:1};
var UST_GOREV = {sondor:"Sondör", sondor_yardimcisi:"Sondör yardımcısı", yardimci:"Yardımcı personel",
  sofor:"Şoför", santiye_sefi:"Şantiye şefi", formen:"Formen", alt_eleman:"İşçi", isci:"İşçi", ofis:"Merkez ofis"};
var UST_TUR = {ariza:"Arıza", sessiz:"Kayıt yok", kontrol:"Kontrol", bakim:"Bakım", belge:"Belge", onay:"Onay",
  ariza_yeni:"Arıza", ariza_bitti:"Çalışıyor", bildirim:"Sahadan"};
/* Sürüm 72 · dil "Onay bekliyor / Onaylı" oldu. İki metin merkezden
   (73. ve 76. adım) eski sözle geliyor; SQL'li ilk pakette orada
   düzeltilecek, o güne kadar burada çevriliyor. */
function onayDili(s){
  return String(s || "").replace("günün vardiyaları işverene açılmadı", "günün vardiyaları onay bekliyor")
                        .replace("İşverene açılmamış vardiya", "Onay bekleyen vardiya");
}
function ustTarih(g){ return g ? g.slice(8, 10) + "." + g.slice(5, 7) + "." + g.slice(0, 4) : ""; }
function ustAraclarKur(){
  var k = $("#sp-ust"); if(!k || !erisim || !UST_ROL[erisim.rol] || !sb) return;
  var kapat = function(){
    var a = $("#ust-sonuc"), u = $("#ust-uyari"), z = $("#ust-zil");
    if(a) a.hidden = true; if(u) u.hidden = true; if(z) z.setAttribute("aria-expanded", "false"); };

  /* Zil — sayfa açılırken bir kez sorulur.
     Sürüm 73 · 141. dosya (78. adım) · Tayfun: "Orada durmalarının bir
     anlamı yok; makinanın arızası vs. olmaması gerekiyor." Zil iki
     grup gösterir:
       Yapılacaklar — tarihi olan işler (bakım, belge); çözülene kadar kalır
       Haberler     — bakmıyorken olanlar (arıza açıldı / giderildi,
                      sahadan bildirim); zil AÇILINCA görüldü sayılır,
                      sayıdan düşer
     Sayı = yapılacaklar + görülmemiş haberler. 78. adım kurulu değilse
     (liste 'grup' taşımıyor) hepsi tek liste hâlinde, eskisi gibi. */
  sb.rpc("uyarilar").then(function(r){
    if(r.error || !r.data) return;
    var l = r.data.liste || [];
    var yeniBicim = l.some(function(x){ return x.grup; }) || ("yeni" in r.data);
    var isler = l.filter(function(x){ return x.grup !== "haber"; });
    var haber = l.filter(function(x){ return x.grup === "haber"; });
    var sayi = yeniBicim ? Number(r.data.sayi || 0) : l.length;
    /* 106.11 (Tayfun, 24 Aralık: "zildeki uyarıya tıklayıp okuduktan sonra uyarılar kaybolsun"; önerim kabul edildi):
       · zil açılınca görülen her şey okunmuş sayılır, sayı kalkar
       · okunmuş haber sonraki açılışta listede olmaz
       · yapılacaklar iş bitene kadar listede kalır ama okunduktan sonra sayılmaz (yenisi gelince yeniden sayılır)
       Yapılacakların "görüldü" bilgisi bu tarayıcıda, kullanıcı başına tutulur (merkezde ayrı kaydı yok). */
    var zilAnahtar = "sp_zil_gorulen_" + String(erisim.eposta || erisim.kullanici || "x");
    var zilKod = function(x){ return (x.tur === "belge" ? [x.tur, x.baslik, x.hedef] : [x.tur, x.baslik, x.ayrinti, x.hedef]).join("|"); };   /* belgede "N gün kaldı" her gün değişir; yeniden sayılmasın */
    var gorulen = {}; try{ (JSON.parse(localStorage.getItem(zilAnahtar) || "[]") || []).forEach(function(k){ gorulen[k] = 1; }); }catch(e0){}
    /* 106.12 (SQL 153): yapılacakların "görüldü" bilgisi sunucuda (her satırda yeni, toplamda is_yeni). 153 kurulu değilse
       eskisi gibi bu tarayıcıda tutulur. */
    var sunucuIs = ("is_yeni" in r.data);
    if(yeniBicim){
      if(!sunucuIs) isler.forEach(function(x){ x.yeni = !gorulen[zilKod(x)]; });
      haber = haber.filter(function(x){ return x.yeni; });
      l = isler.concat(haber);
      sayi = isler.filter(function(x){ return x.yeni; }).length + haber.length;
    }
    var satir = function(x){
      return '<a class="us' + (x.yeni ? ' yeni' : '') + '" href="' + esc(x.hedef || "panel.html") + '"><span class="ut ' + esc(x.tur) + '">' +
        esc(UST_TUR[x.tur] || x.tur) + '</span><span class="ub">' + esc(x.baslik || "") +
        '<small>' + esc(onayDili(x.ayrinti)) + '</small></span></a>'; };
    var z = document.createElement("span"); z.className = "ust-zil";
    z.innerHTML = '<button type="button" id="ust-zil" aria-expanded="false" aria-label="Uyarılar' +
      (sayi ? ": " + sayi : "") + '"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>' +
      (sayi ? '<b id="ust-zil-n">' + sayi + '</b>' : '') + '</button>' +
      '<div class="ust-liste sag" id="ust-uyari" hidden>' +
      (l.length
        ? (yeniBicim
            ? (isler.length ? '<div class="ug">Yapılacaklar</div>' + isler.map(satir).join("") : '') +
              (haber.length ? '<div class="ug">Haberler</div>' + haber.map(satir).join("") : '')
            : l.map(satir).join(""))
        : '<div class="us bos">Dikkat isteyen bir şey yok.</div>') + '</div>';
    k.appendChild(z);
    /* Sürüm 82 · 196, 197: okunmamış mesajlar zilin en üstünde. Okunana
       kadar kalır (mesajı açınca okundu sayılır). Merkezde 92. adım
       yoksa sessizce atlanır. */
    var mesajN = 0;
    Promise.resolve(sb.rpc("yazisma_kutusu")).then(function(m){
      if(!m || m.error || !m.data) return;
      var ml = (m.data.konular || []).filter(function(x){ return Number(x.yeni) > 0; });
      if(!ml.length) return;
      mesajN = ml.reduce(function(t, x){ return t + Number(x.yeni || 0); }, 0);
      var u = $("#ust-uyari"), bos = u.querySelector(".us.bos"); if(bos) bos.remove();
      u.insertAdjacentHTML("afterbegin", '<div class="ug">Mesajlar</div>' + ml.map(function(x){
        var isv = x.kanal === "isveren", son = x.son || {};
        var hedef = "panel.html?gun=" + encodeURIComponent(x.gun || "") + (x.kule ? "&ac=" + encodeURIComponent(x.kule) : "&santiye=" + encodeURIComponent(x.proje)) + (x.vardiya_id ? "&vardiya=" + encodeURIComponent(x.vardiya_id) : "") + "&yz=" + x.kanal;
        return '<a class="us yeni" href="' + esc(hedef) + '"><span class="ut ' + (isv ? 'isveren' : 'mesaj') + '">' + (isv ? 'İşveren' : 'Şef') + '</span>' +
          '<span class="ub">' + esc(x.saha || "") + (x.kule ? ' · ' + esc(x.kule) : '') + (x.gun ? ' · ' + esc(ustTarih(x.gun)) : '') +
          '<small>' + esc((son.yazan ? son.yazan + ': ' : '') + (son.metin || "")) + '</small></span></a>'; }).join(""));
      var n = $("#ust-zil-n"), zb = $("#ust-zil");
      if(n) n.textContent = Number(n.textContent || 0) + mesajN;
      else zb.insertAdjacentHTML("beforeend", '<b id="ust-zil-n">' + mesajN + '</b>');
      zb.setAttribute("aria-label", "Uyarılar: " + $("#ust-zil-n").textContent);
    });
    var gorulduMu = !haber.some(function(x){ return x.yeni; }), islerGoruldu = !isler.some(function(x){ return x.yeni; });
    $("#ust-zil").addEventListener("click", function(e){
      e.stopPropagation();
      var u = $("#ust-uyari"), ac = u.hidden; kapat(); u.hidden = !ac;
      this.setAttribute("aria-expanded", ac ? "true" : "false");
      /* Açıldı: haberler görüldü. Sayı yapılacaklara iner; listedeki
         "yeni" işareti bu açılışta kalır ki neyin yeni olduğu okunsun. */
      var dugme = this, sayiYaz = function(){
        var n = $("#ust-zil-n"), kalan = mesajN;      /* okunmamış mesaj, mesaj açılana kadar sayılır */
        if(n){ if(kalan) n.textContent = kalan; else n.remove(); }
        dugme.setAttribute("aria-label", "Uyarılar" + (kalan ? ": " + kalan : "")); };
      if(ac && yeniBicim && !islerGoruldu){
        islerGoruldu = true;
        if(!sunucuIs){ try{ localStorage.setItem(zilAnahtar, JSON.stringify(isler.map(zilKod).slice(0, 300))); }catch(e1){} }
        /* sunucuda: aşağıdaki uyarilar_goruldu o an listedeki yapılacakları da görüldü yazar; haber yokken de çağrılır */
        if(gorulduMu){ if(sunucuIs) sb.rpc("uyarilar_goruldu").then(function(g){ if(!g.error) sayiYaz(); }); else sayiYaz(); }
      }
      if(ac && yeniBicim && !gorulduMu){
        gorulduMu = true;
        sb.rpc("uyarilar_goruldu").then(function(g){ if(g.error) return; sayiYaz(); });
      }
    });
  });

  /* Arama */
  var a = document.createElement("span"); a.className = "ust-ara";
  a.innerHTML = '<input id="ust-q" type="search" placeholder="Kuyu, kule ya da kişi ara" autocomplete="off" ' +
    'aria-label="Kuyu, kule ya da kişi ara"><div class="ust-liste" id="ust-sonuc" hidden></div>';
  k.insertBefore(a, k.firstChild);
  /* Sürüm 93 · 247: telefonda arama kutusu büyüteç düğmesine iner; basınca açılır */
  var ab = document.createElement("button"); ab.type = "button"; ab.className = "ust-ara-ac"; ab.id = "ust-ara-ac";
  ab.setAttribute("aria-label", "Ara");
  ab.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  a.insertBefore(ab, a.firstChild);
  ab.addEventListener("click", function(e){
    e.stopPropagation();
    var ac = !document.documentElement.classList.contains("ust-ara-acik");
    document.documentElement.classList.toggle("ust-ara-acik", ac);
    if(ac) setTimeout(function(){ var qq = $("#ust-q"); if(qq) qq.focus(); }, 30);
  });
  document.addEventListener("click", function(e){
    if(e.isTrusted === false || !document.documentElement.classList.contains("ust-ara-acik")) return;
    if(e.target.closest && e.target.closest(".ust-ara")) return;
    if(!($("#ust-q").value || "").trim()) document.documentElement.classList.remove("ust-ara-acik");
  });
  var q = $("#ust-q"), kutu = $("#ust-sonuc"), sayac = 0, bekle = null;
  var ciz = function(d, metin){
    var h = "";
    var grup = function(ad, liste, satir){ if(liste && liste.length) h += '<div class="ug">' + ad + '</div>' + liste.map(satir).join(""); };
    var bag = function(x, ac, alt){
      return x.gun
        ? '<a class="us" href="panel.html?gun=' + encodeURIComponent(x.gun) + (ac ? '&ac=' + encodeURIComponent(ac) : '') +
          '"><span class="ub">' + esc(x.ad) + '<small>' + esc(alt) + '</small></span></a>'
        : '<div class="us"><span class="ub">' + esc(x.ad) + '<small>' + esc(alt) + '</small></span></div>'; };
    grup("Kuyular", d.kuyu, function(x){
      return bag(x, x.ad, [x.saha, x.derinlik != null ? tl(x.derinlik) + (x.plan ? " / " + tl(x.plan, 0) : "") + " m" : "",
        x.gun ? "son vardiya " + ustTarih(x.gun) : "vardiyası yok"].filter(Boolean).join(" · ")); });
    grup("Kuleler", d.kule, function(x){
      return bag(x, x.ad, [x.saha || "şantiyesiz", x.arizali ? "arızada" : "",
        x.gun ? "son vardiya " + ustTarih(x.gun) : "vardiyası yok"].filter(Boolean).join(" · ")); });
    grup("Kişiler", d.kisi, function(x){
      return bag(x, null, [UST_GOREV[x.gorev] || x.gorev || "", x.aktif ? "" : "ayrıldı",
        x.gun ? "son vardiya " + ustTarih(x.gun) + (x.saha ? " · " + x.saha : "") : "vardiyada adı geçmiyor"].filter(Boolean).join(" · ")); });
    kutu.innerHTML = h || '<div class="us bos">“' + esc(metin) + '” için sonuç yok.</div>';
    kutu.hidden = false;
  };
  q.addEventListener("input", function(){
    var metin = q.value.trim(); clearTimeout(bekle);
    if(metin.length < 2){ kutu.hidden = true; kutu.innerHTML = ""; return; }
    bekle = setTimeout(function(){
      var no = ++sayac;
      sb.rpc("ara", {p_q:metin}).then(function(r){
        if(no !== sayac) return;
        if(r.error){ kutu.hidden = true; return; }
        ciz(r.data || {}, metin);
      });
    }, 220);
  });
  q.addEventListener("focus", function(){ if(kutu.innerHTML && q.value.trim().length >= 2){ var u = $("#ust-uyari"); if(u) u.hidden = true; kutu.hidden = false; } });
  q.addEventListener("keydown", function(e){
    if(e.key === "Escape"){ kapat(); q.blur(); }
    if(e.key === "Enter"){ var ilk = kutu.querySelector("a.us"); if(ilk){ e.preventDefault(); location.href = ilk.href; } }
  });
  /* 106.27: yalnız kullanıcının dokunuşu kapatır. Sayfa gidilen kulenin satırını kendisi tıklayıp açıyor (e.isTrusted false);
     açık liste o anda kapanıyor, zile ikinci basış kapatmak yerine yeniden açıyordu. */
  document.addEventListener("click", function(e){ if(e.isTrusted !== false && (!e.target.closest || !e.target.closest("#sp-ust"))) kapat(); });
}

function ustKur(){
  ustAraclarKur();
  sirketSecKur();
  $("#sp-ad").textContent    = erisim.kullanici || "";
  /* Firma adı 24 Kasım'da yan barın üstünden buraya taşındı; sol üst
     artık ürünün yeri. İŞVEREN hesabında firma adı YAZILMIYOR: ona
     görünmesi gereken kendi şirketidir, panelin sahibi olan kiracı
     değil. */
  $("#sp-rol2").textContent  = erisim.isveren
      ? (erisim.isveren_ad || "İşveren")
      : [erisim.firma, erisim.rol_adi].filter(Boolean).join(" · ");
  $("#sp-av").textContent    = bashrf(erisim.kullanici);
  if((ayriSekme() || YER) && !$("#sp-ayri")){
    var ay = document.createElement("span"); ay.id = "sp-ayri"; ay.className = "sp-ayri";
    ay.title = "Bu sekmenin oturumu yalnız bu sekmede geçerli"; ay.textContent = "ayrı oturum";
    if(YER){ ay.title = YERLER[YER].ad + " oturumu; öbür panellerin oturumu ayrıdır"; ay.textContent = YERLER[YER].kisa + " oturumu"; }
    var ki = $("#sp-kisi"); if(ki && ki.parentNode) ki.parentNode.insertBefore(ay, ki);
  }
  /* Bastığın satırın adıyla açılan sayfanın adı tutmalı (25 Kasım,
     menü yürüyüşü sınaması): şef "Saha özetim"e basıyor, panel.html
     açılıyor — başlık "Genel bakış" değil "Saha özetim" olmalı. Sayfa
     kendi anahtarıyla değil eş anahtarla açıldıysa o satırın adı. */
  var acan = (AYAR.anaSayfa && AYAR.sayfa !== AYAR.anaSayfa)
    ? SAYFALAR.filter(function(x){ return x.k === AYAR.sayfa; })[0] : null;
  $("#sp-baslik").textContent = (acan && acan.ad) || AYAR.baslik || "";
  var s = SAYFALAR.filter(function(x){ return x.k === AYAR.sayfa; })[0];
  /* Yol satırı MENÜDE nerede olduğunu söyler (grup / satır), büyük
     başlık hangi SEKMEDE olduğunu. Eş sayfalarda satırın adı "bas"
     üyeden: Puantaj da Maaş tablosu da "Finans / Personel" (25 Kasım —
     önce biri "Personel", öteki "Maaş tablosu" diyordu). */
  var bas = (s && s.cift)
    ? SAYFALAR.filter(function(x){ return x.cift === s.cift && x.bas; })[0] : null;
  /* Grup adı sayfa adıyla aynıysa kırıntı yazılmaz ("Analizler / Analizler") */
  $("#sp-yol").textContent = s && s.g !== (bas || s).ad ? (s.g + " / " + ((bas || s).ad)) : "";
  /* Kiracı logosu artık yan bara basılmıyor — orası ürünün.
     Basılı evrakta duruyor (antet). Beyaz etiket istenirse buraya
     ayar olarak döner. */
}

/* Sürüm 88 · 220: birden çok şirkete giren (holding) kullanıcıda üst çubukta şirket seçimi.
   Başka şirkette rol "Patron"dur (yalnız görür); kendi şirketine dönünce kendi rolü geri gelir. */
function sirketSecKur(){
  var l = (erisim && erisim.sirketler) || [], ust = $("#sp-ust");
  var eski = $("#sp-sirket"); if(eski) eski.remove();
  if(!ust || l.length < 2) return;
  var sel = document.createElement("select");
  sel.id = "sp-sirket"; sel.className = "sp-sirket"; sel.setAttribute("aria-label", "Şirket değiştir");
  sel.innerHTML = l.map(function(x){ return '<option value="' + esc(x.id) + '"' + (x.simdiki ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join("");
  ust.parentNode.insertBefore(sel, ust);
  sel.addEventListener("change", function(){
    sel.disabled = true;
    Promise.resolve(sb.rpc("sirket_degistir", {p_tenant:sel.value})).then(function(r){
      if(r.error){ sel.disabled = false; sel.title = r.error.message; sel.classList.add("hata"); return; }
      try{ localStorage.removeItem("sp_proje"); }catch(e){}
      location.href = AYAR.sayfa === "holding" ? "holding.html" : "panel.html";
    });
  });
}

/* ---------- açılış zinciri ---------- */
/* ============================================================
   COLLARLOG YÖNETİM PANELİ (sürüm 97.1 · 283)
   Tayfun: "Collarlog yönetimi başlı başına ayrı bir panel olması gerekiyor."
   Firma panelinden ayrı giriş ve kabuk; firma profili gerekmez, yalnız
   platform_yoneticileri. Firma menüsü, arama, firma zili yok.
   ============================================================ */
var PLATFORM_MENU = [["Yönetim", [["ozet","Özet"],["firma","Firmalar"],["odeme","Ödemeler"],["paket","Paketler"]]],
                     ["Collarlog", [["ekip","Ekip"],["ayar","Ayarlar"]]]];
function platformYetkiAl(){
  Promise.all([Promise.resolve(sb.rpc("platform_mi")), Promise.resolve(sb.rpc("my_access")).then(null, function(){ return {}; })]).then(function(c){
    if(c[0].error){ girisEkrani("Yetki okunamadı: " + c[0].error.message); return; }
    if(!c[0].data){
      uyariEkrani("Bu panel yalnız Collarlog çalışanları içindir",
        "Firma kullanıcıları kendi panellerinden girer. Collarlog çalışanıysanız Ekip'e eklenmeyi isteyin.", true);
      return;
    }
    var m = (c[1] && c[1].data) || {};
    erisim = {kullanici:m.kullanici || OTURUM.email || "", eposta:OTURUM.email || "", rol:"platform", rol_adi:"Platform yöneticisi", platform:true, sayfalar:{}};
    AYAR.yetki = "gir";
    $("#sp-shell").hidden = false;
    platformKabuk(); oturumIzle();
    if(typeof AYAR.hazir === "function") AYAR.hazir(erisim, "gir");
  }).catch(function(e){ kurulumEkrani("Sunucuya ulaşılamadı: " + (e && e.message ? e.message : e)); });
}
function platformKabuk(){
  var ak = AYAR.platformSekme || "ozet";
  $("#sp-menu").innerHTML = '<div class="sp-cek-bas"><b>Menü</b><button type="button" class="sp-cek-kapat" id="sp-cek-kapat" aria-label="Menüyü kapat">✕</button></div>' +
    PLATFORM_MENU.map(function(g){
      return '<div class="sp-grp"><div class="lbl">' + esc(g[0]) + '</div><nav class="sp-nav">' + g[1].map(function(x){
        return '<a href="collarlog-yonetim.html?sekme=' + x[0] + '" class="' + (x[0] === ak ? 'on' : '') + '"' + (x[0] === ak ? ' aria-current="page"' : '') + '><span>' + esc(x[1]) + '</span></a>'; }).join("") + '</nav></div>'; }).join("");
  cekmeceKur();
  $("#sp-ad").textContent = erisim.kullanici || "";
  $("#sp-rol2").textContent = "Collarlog · Platform yöneticisi";
  $("#sp-av").textContent = bashrf(erisim.kullanici || "");
  $("#sp-baslik").textContent = AYAR.baslik || "";
  $("#sp-yol").textContent = "Collarlog Yönetim Paneli";
  document.title = "Collarlog Yönetim · " + (AYAR.baslik || "");
  /* zil: gecikmiş ödeme ve biten deneme sayısı */
  var k = $("#sp-ust"); if(!k) return;
  Promise.resolve(sb.rpc("abonelik_durumu")).then(function(r){
    var p = r && r.data && r.data.platform, n = p ? Number(p.geciken || 0) + Number(p.deneme_biten || 0) : 0;
    var z = document.createElement("span"); z.className = "ust-zil";
    z.innerHTML = '<button type="button" id="ust-zil" aria-label="Uyarılar' + (n ? ": " + n : "") + '" title="' +
      (p ? esc("Gecikmiş ödeme: " + (p.geciken || 0) + " · deneme bitiyor / bitti: " + (p.deneme_biten || 0)) : "") + '">' +
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>' + (n ? '<b id="ust-zil-n">' + n + '</b>' : '') + '</button>';
    z.querySelector("button").addEventListener("click", function(){ location.href = "collarlog-yonetim.html?sekme=ozet"; });
    k.appendChild(z);
  }, function(){});
}

function yetkiAl(){
  temizle();
  if(AYAR.platform){ platformYetkiAl(); return; }
  sb.rpc("my_access").then(function(r){
    if(r.error){ girisEkrani("Yetki okunamadı: " + r.error.message); return; }
    erisim = r.data || {};
    /* Sürüm 75 · 132. dosya: stok takibi kapalı firmada stokla ilgili
       bölümler (app.css'te body.stoksuz) görünmez. Bilgi yoksa (79. adım
       kurulu değil) açık sayılır — bugünkü davranış. */
    if(document.body) document.body.classList.toggle("stoksuz", erisim.stok === false);
    /* Sürüm 88: şirket hesabıyla ilk giriş — kayıt yoksa bir kez açmayı dener */
    if(!erisim.kullanici && !erisim.rol && !yetkiAl.sso){
      yetkiAl.sso = true;
      Promise.resolve(sb.rpc("sso_profil_olustur")).then(function(k){
        if(k && !k.error && k.data && k.data.olusturuldu){ yetkiAl(); return; }
        uyariEkrani("Hesap tanımlı değil", "Bu kullanıcı için firma profili oluşturulmamış. " +
          esc((k && k.data && k.data.sebep) || "Yöneticinizden hesabınızı tanımlamasını isteyin."));
      }, function(){ uyariEkrani("Hesap tanımlı değil", "Yöneticinizden hesabınızı tanımlamasını isteyin."); });
      return;
    }
    if(erisim.sso_gerekli){
      uyariEkrani("Şirket hesabıyla giriş gerekli",
        "Şirketiniz bu panele <b>şirket hesabıyla</b> (Microsoft, Google ya da şirketin giriş sayfası) girilmesini istiyor. " +
        "Parolayla açılan oturum veriye ulaşamaz. Çıkış yapıp giriş ekranında <b>Şirket hesabıyla giriş</b>'e basın.");
      return;
    }
    /* 106.30: kapatılmış hesap (SQL 168: firma adı dönmez) "aboneliğinizde yok" diye görünüyordu.
       İşverenin muhatabı yöneticisi değil yüklenicisi; işveren yabancı da olabildiği için iki dilli. */
    if(erisim.kullanici && !erisim.firma && !erisim.platform && !(erisim.abonelik && erisim.abonelik.durum === "askida")){   /* askıdaki firmanın kendi yazısı aşağıda */
      if(erisim.isveren) uyariEkrani("Hesabınız kapalı · Account closed",
        "Bu hesap yükleniciniz tarafından kapatılmış. Yeniden açılması için yüklenicinizle görüşün.<br><br>" +
        "This account has been closed by your contractor. Please contact your contractor to reopen it.", true, true);
      else uyariEkrani("Hesabınız kapalı", "Bu hesap kapatılmış. Yeniden açılması için firma yöneticinizle görüşün.", true, true);
      return;
    }
    if(YER && erisim.rol && !AYAR.platform && yerRol() !== YER){ yerUyari(); return; }
    if(!erisim.kullanici && !erisim.rol){
      uyariEkrani("Hesap tanımlı değil",
        "Bu kullanıcı için firma profili oluşturulmamış. Yöneticinizden hesabınızı tanımlamasını isteyin.");
      return;
    }
    /* Bir dosya birden fazla yetki anahtarıyla açılabiliyor: panel.html
       yöneticide "panel", şefte "sefozet". Tek anahtara bakılınca şefin
       menüsündeki "Saha özetim" satırı kendi reddetme duvarına
       çarpıyordu — satır menüde duruyor, tıklayınca "erişiminiz yok"
       diyor. 22 Ekim'de düzenek yakaladı.
       Eşleşen anahtar AYAR.sayfa'ya yazılıyor ki menüde doğru satır
       işaretli kalsın. */
    AYAR.anaSayfa = AYAR.sayfa;
    var izin = (erisim.sayfalar || {})[AYAR.sayfa];
    if(!izin){
      /* Her rolün girdiği sayfa (Ayarlar) */
      var hk = SAYFALAR.filter(function(x){ return x.k === AYAR.sayfa && x.herkes; })[0];
      if(hk) izin = "gor";
    }
    if(!izin){
      var buSayfa = SAYFALAR.filter(function(x){ return x.k === AYAR.sayfa; })[0];
      if(buSayfa && buSayfa.yetki) izin = (erisim.sayfalar || {})[buSayfa.yetki];
    }
    if(!izin && AYAR.esanahtar){
      [].concat(AYAR.esanahtar).some(function(k){
        var y = (erisim.sayfalar || {})[k];
        if(y){ izin = y; AYAR.sayfa = k; return true; }
        return false;
      });
    }
    /* Sürüm 96 · 277: sayfa firmanın aboneliğinde kapalı bir modüldeyse bunu söyle */
    if(!izin){
      var mk = SAYFALAR.filter(function(x){ return x.k === AYAR.sayfa; })[0];
      var ma = mk && (mk.modul || ({rapor:"rapor", puantaj:"prim", maaslar:"finans", muhasebe:"finans", ofis:"finans", hakedis:"finans",
                 sirket:"yonetim", santiyeler:"yonetim", isveren:"isveren"})[yetkiAnahtari(mk)]);
      var mad = {finans:"Finans", prim:"Puantaj ve prim", yonetim:"Yönetim ve analizler", isveren:"İşveren paneli", rapor:"Raporlar", stok:"Malzeme ve stok", kurumsal:"Kurumsal"}[ma];
      if(ma && mad && Array.isArray(erisim.moduller) && erisim.moduller.indexOf(ma) < 0){
        uyariEkrani("Bu bölüm aboneliğinizde yok",
          "<b>" + esc(mk.ad || "") + "</b> sayfası <b>" + esc(mad) + "</b> modülünde; bu modül firmanızın aboneliğinde açık değil. " +
          "Açık modülleri Ayarlar › Modüller’de görebilirsiniz. Açtırmak için Collarlog ile görüşün.");
        return;
      }
    }
    /* 106.19: yeni giren hesap, önceki hesabın panelinde duvara çarpmaz; kendi paneline gider */
    /* 106.29: /yonetici adresi muhasebe gibi öbür ofis hesaplarını da kendi sayfasına götürür */
    if(YER === "yonetici" && !izin && AYAR.anaSayfa === "panel") YENI_GIRIS = true;
    if(YENI_GIRIS && (!izin || erisim.rol === "site_chief") && AYAR.anaSayfa !== "sef" && !AYAR.platform){
      var ev = evSayfa(); YENI_GIRIS = false;
      if(location.pathname.split("/").pop() !== ev.split(/[?#]/)[0]){ location.replace(ev); return; }
    }
    if(!izin){
      uyariEkrani("Bu sayfaya erişiminiz yok",
        "<b>"+esc(erisim.rol_adi||"")+"</b> rolü bu sayfayı görüntüleyemiyor. " +
        "Yetkiniz olması gerekiyorsa başka bir hesapla girmiş olabilirsiniz — " +
        "aşağıda açık oturumun kimin olduğu yazıyor.");
      return;
    }
    AYAR.yetki = izin;
    bicimKur();
    $("#sp-shell").hidden = false;
    /* Sürüm 97 · 281: askıdaki firma */
    if(erisim.abonelik && erisim.abonelik.durum === "askida"){
      $("#sp-shell").hidden = true;
      uyariEkrani("Firma hesabı askıda",
        "Bu firmanın Collarlog hesabı şu an askıda; veriler silinmedi. Yeniden açmak için Collarlog ile görüşün.", true);
      return;
    }
    menuKur(); ustKur(); esSeridiKur(); oturumIzle(); aciklamaKur(); abonelikKur();
    if(erisim && !erisim.eposta && OTURUM.email) erisim.eposta = OTURUM.email;
    if(typeof AYAR.hazir === "function") AYAR.hazir(erisim, izin);
  }).catch(function(e){
    kurulumEkrani("Sunucuya ulaşılamadı: " + (e && e.message ? e.message : e) +
                  " — proje adresi ve anahtarı doğru mu?");
  });
}

/* ============================================================
   AYRI OTURUMLU SEKME — sürüm 89 · 228
   ------------------------------------------------------------
   Tayfun: "Tarayıcıda hem işveren sayfasını hem yönetici sayfasını iki
   sekmede açamıyorum; birini açınca diğeri için çıkış yapmam gerekiyor.
   Girişlerde de hata gösteriyor." Sebep: oturum sitenin bütün
   sekmelerinin ortak kutusunda (localStorage). Bir sekmede başka hesapla
   girilince açık duran öbür sekme de o hesaba geçiyor ve ham hatalar
   veriyordu.
   · ?ayri=1 ile açılan sekme oturumunu yalnız kendinde tutar (bu sekmede
     gezilen bütün sayfalar dahil).
   · Ortak oturum başka sekmede değişirse ham hata yerine tek uyarı.
   ============================================================ */
/* ============================================================
   PANEL ADRESLERİ — sürüm 106.29
   ------------------------------------------------------------
   Tayfun: "sondör, şef, yönetici ve işveren panellerine bir adres yazıp girmek istiyorum;
   birine girmişken ondan çıkmak zorunda kalmak istemiyorum."
   /yonetici  /sef  /sondor  /isveren  → her adresin KENDİ oturumu var (localStorage'da ayrı anahtar):
   dördü aynı tarayıcıda yan yana açık durur, sekme kapanınca da silinmez.
   Sekmenin hangi panelde olduğu sessionStorage "sp_yer"de; o sekmede gezilen bütün sayfalar aynı oturumdadır.
   Adres yazmadan (eski adresle) girilen sekmede hiçbir şey değişmez. index.html'de eşi var.
   ============================================================ */
var YERLER = {yonetici:{ad:"Yönetici paneli", kisa:"Yönetici", ev:"panel.html"}, sef:{ad:"Şef paneli", kisa:"Şef", ev:"sef.html"},
              sondor:{ad:"Sondör paneli", kisa:"Sondör", ev:"index.html"}, isveren:{ad:"İşveren paneli", kisa:"İşveren", ev:"isveren.html"}};
var YER = (function(){
  try{
    var s = window.sessionStorage, q = new URLSearchParams(location.search), son = location.pathname.split("/").pop();
    var y = q.get("yer"), kisaAdres = YERLER.hasOwnProperty(son);
    if(kisaAdres) y = son;                       /* site "/sef" yazılınca klasörü değil sef.html'i verebiliyor */
    if(q.get("ayri") === "1") s.removeItem("sp_yer");
    else if(y && YERLER.hasOwnProperty(y)){
      if(s.getItem("sp_yer") !== y) ["sp_ayri", "sb-collarlog-ayri-oturum", "sf_durum", "sp_eski", "isv_onay_goruldu"].forEach(function(k){ s.removeItem(k); });
      s.setItem("sp_yer", y); q.delete("yer");
      history.replaceState(null, "", (kisaAdres ? location.pathname.replace(/[^\/]*$/, YERLER[y].ev) : location.pathname) + (q.toString() ? "?" + q.toString() : "") + location.hash);
    }
    var v = s.getItem("sp_yer"); if(!v || !YERLER.hasOwnProperty(v)) return "";
    /* sekmenin adı panelle başlar; sayfalar başlığı sonradan yazabildiği için izlenir */
    var on = YERLER[v].kisa, baslik = function(){ if(document.title.indexOf(on + " · ") !== 0) document.title = on + " · " + document.title.replace(" · " + on, ""); };
    baslik(); var te = document.querySelector("title"); if(te && window.MutationObserver) new MutationObserver(baslik).observe(te, {childList:true, characterData:true, subtree:true});
    return v;
  }catch(e){ return ""; }
})();
/* Yeni sekmede açılan bağlantı da aynı panelin oturumunda kalsın (yeni sekme sp_yer'i devralmaz) */
["mousedown", "contextmenu", "click"].forEach(function(t){ document.addEventListener(t, function(e){
  if(!YER) return;
  var a = e.target.closest && e.target.closest("a[href]"); if(!a || a.origin !== location.origin) return;
  if(!(t === "contextmenu" || e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey || a.target === "_blank")) return;
  try{ var u = new URL(a.href); if(!/\.html$/.test(u.pathname) || u.searchParams.has("yer") || u.searchParams.has("ayri")) return;
    u.searchParams.set("yer", YER); a.href = u.href; }catch(x){}
}, true); });
function yerRol(){ var r = erisim && erisim.rol; return erisim && erisim.isveren ? "isveren" : r === "site_chief" ? "sef" : r === "rig_device" ? "sondor" : "yonetici"; }
/* Adresin paneliyle hesabın türü tutmuyorsa sorulur; öbür panellerin oturumuna dokunulmaz */
function yerUyari(){
  var y = YERLER[YER], b = yerRol();
  uyariEkrani("Bu adres " + y.ad + " için",
    "Girdiğiniz hesap <b>" + esc(erisim.rol_adi || YERLER[b].kisa) + "</b> hesabı. Çıkıp " + esc(y.kisa.toLocaleLowerCase("tr")) + " hesabıyla girin; ya da bu hesabı kendi adresinde açın: " +
    '<a href="' + b + '/">' + esc(YERLER[b].ad) + '</a>. Öbür sekmelerdeki oturumlar açık kalır.', true, true);
}
function ayriSekme(){
  try{ return window.sessionStorage.getItem("sp_ayri") === "1"; }catch(e){ return false; }
}
function ayriSekmeAc(){
  var yol = location.pathname.replace(/[^\/]*$/, "") + "index.html?ayri=1";   /* 106.19: ortak giriş; hesap kendi paneline gider */
  window.open(yol, "_blank", "noopener");
}
/* Sürüm 103 · 295 (8): ayrı oturumlu sekmelerin hepsi oturumu aynı adla saklıyor; giriş
   kitaplığı aynı adı taşıyan sekmelere "şu hesap açık" diye haber yolluyor (BroadcastChannel).
   İki ayrı sekmede iki hesap açıkken (şef paneli + kule tableti) biri öne gelince öbürü
   "oturum başka sekmede değişti" diyordu; oturum aslında değişmiyordu. Ayrı sekme haber
   yollamaz, almaz; uyarıdan önce de sekmenin KENDİ oturumuna bakılır. */
function ayriKanalKapat(c){
  if(!ayriSekme()) return;
  try{ var a = c && c.auth; if(a && a.broadcastChannel){ a.broadcastChannel.close(); a.broadcastChannel = null; } }catch(e){}
}
function oturumIzle(){
  if(API._izliyor || !sb || !sb.auth || typeof sb.auth.onAuthStateChange !== "function") return;
  API._izliyor = true;
  var ilk = OTURUM && OTURUM.id;
  sb.auth.onAuthStateChange(function(olay, ses){
    var yeni = ses && ses.user;
    if(ayriSekme()){
      setTimeout(function(){
        Promise.resolve(sb.auth.getSession()).then(function(r){
          var u = r && r.data && r.data.session && r.data.session.user;
          if(!u){ if(olay === "SIGNED_OUT") oturumUyari(null); return; }
          if(ilk && u.id && u.id !== ilk) oturumUyari(u);
        }, function(){});
      }, 400);
      return;
    }
    if(olay === "SIGNED_OUT"){ setTimeout(function(){ oturumUyari(null); }, 400); return; }
    if(ilk && yeni && yeni.id && yeni.id !== ilk) oturumUyari(yeni);
  });
}
function oturumUyari(yeni){
  if(API._cikiyor || document.getElementById("sp-oturum-uyari")) return;
  var d = document.createElement("div");
  d.id = "sp-oturum-uyari"; d.className = "sp-oturum-uyari"; d.setAttribute("role", "alert");
  d.innerHTML = '<span><b>' + (yeni ? 'Bu sekmedeki oturum başka bir sekmede değişti' : 'Oturum başka bir sekmede kapatıldı') + '</b>' +
    (yeni ? ' (şimdi: ' + esc(yeni.email || "başka hesap") + ').' : '.') +
    ' Ekrandaki bilgiler eski oturuma ait; yenileyin. İki hesabı aynı anda açmak için Ayarlar › Hesabım › <b>Başka hesapla yeni sekme</b>.</span>' +
    '<button class="btn sm" type="button">Yenile</button>';
  document.body.appendChild(d);
  d.querySelector("button").addEventListener("click", function(){ location.reload(); });
}

/* ============================================================
   ⓘ AÇIKLAMALAR — sürüm 89 · not 230 (5)
   ------------------------------------------------------------
   Metinler aciklamalar.js'te (tek yerde; Tayfun okuyup yorum yazar).
   · Sayfanın başında "Bu sayfa ne işe yarar" (açılır-kapanır; tercih
     tarayıcıda hatırlanır).
   · Başlığında listedeki söz geçen kartın sağ üst köşesine ⓘ; basınca
     açıklama. Sonradan çizilen kartlar için sayfa izlenir.
   ============================================================ */
var ACIK_GIZLI = "sp_ne_kapali";
function aciklamaKur(){
  if(window.ACIKLAMA){ aciklamaUygula(); return; }
  if(document.getElementById("sp-aciklama-js")) return;
  var sc = document.createElement("script");
  sc.id = "sp-aciklama-js"; sc.src = "aciklamalar.js?v=" + SURUM;
  sc.onload = aciklamaUygula;
  document.head.appendChild(sc);
}
function aciklamaDil(){ return (AYAR.sayfa === "isveren" && document.documentElement.lang === "en") ? "en" : "tr"; }
function aciklamaUygula(){
  var A = (window.ACIKLAMA || {})[AYAR.sayfa]; if(!A) return;
  var ic = document.getElementById("sp-icerik"); if(!ic) return;
  var en = aciklamaDil() === "en", metin = en ? A.sayfa_en : A.sayfa;
  if(metin && !document.getElementById("sp-ne")){
    var kapali = {}; try{ kapali = JSON.parse(localStorage.getItem(ACIK_GIZLI) || "{}"); }catch(e){}
    var d = document.createElement("details");
    d.id = "sp-ne"; d.className = "sp-ne no-print";
    /* Sürüm 93 · 247: telefonda kapalı gelir (başlığı durur, dokununca açılır) */
    var telefonda = window.matchMedia && window.matchMedia("(max-width:900px)").matches;
    /* Sürüm 105.3 · 315 (Tayfun: "sayfa açılınca açık gelmesin, kenarda köşede bir yerde olsun"):
       kutu her sayfada KAPALI açılır ve sağ üstte küçük bir düğme gibi durur; basınca açılır. */
    d.innerHTML = '<summary><span class="sp-ne-i" aria-hidden="true">i</span>' + (en ? "What is this page for?" : "Bu sayfa ne işe yarar?") + '</summary><div class="sp-ne-m">' + esc(metin) + '</div>';
    d.addEventListener("toggle", function(){
      try{ var k = JSON.parse(localStorage.getItem(ACIK_GIZLI) || "{}"); if(d.open) delete k[AYAR.sayfa]; else k[AYAR.sayfa] = 1;
           localStorage.setItem(ACIK_GIZLI, JSON.stringify(k)); }catch(e){}
    });
    ic.insertBefore(d, ic.firstChild);
  }
  if(!(A.kart || []).length) return;
  var calis = function(){ aciklamaKartlar(A, en); };
  calis();
  if(!API._acikGozcu && window.MutationObserver){
    var bekle = null;
    API._acikGozcu = new MutationObserver(function(){ clearTimeout(bekle); bekle = setTimeout(calis, 250); });
    API._acikGozcu.observe(ic, {childList:true, subtree:true});
  }
}
function aciklamaKartlar(A, en){
  var ic = document.getElementById("sp-icerik"); if(!ic) return;
  var adaylar = ic.querySelectorAll("h2, h3, h4, summary b, .tile .k, .kutu .k, .ac-kutu .k, .k-ust .k, .go-k > span:first-child, div.k > span:first-child, [data-aciklama]");
  var norm = function(t){ return String(t || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("tr"); };
  Array.prototype.forEach.call(adaylar, function(h){
    if(h.closest(".sp-ne, .sp-bilgi-pop, #sp-oturum-uyari")) return;
    var kap = h.closest(".go-k, div.k, .card, .kart, section, .tile, .kutu, .ac-kutu, .ac-kart, .pj-isveren, details.iva, .kp-ust") || h.parentNode;
    if(!kap || kap.dataset.bilgi || kap.querySelector(":scope > .sp-bilgi, :scope > summary > .sp-bilgi")) return;
    if(kap === ic || kap.id === "sp-icerik") return;
    var t = norm(h.getAttribute("data-aciklama") || h.textContent);
    var e = (A.kart || []).filter(function(k){ var s = norm(k[0]); return s.length < 12 ? (t === s || t.indexOf(s + " ") === 0) : t.indexOf(s) >= 0; })[0];
    if(!e) return;
    var m = en ? (e[2] || "") : e[1]; if(!m) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "sp-bilgi no-print"; b.textContent = "i";
    b.setAttribute("aria-label", (en ? "About: " : "Açıklama: ") + e[0]);
    b.dataset.baslik = e[0]; b.dataset.metin = m;
    if(kap.tagName === "DETAILS" && kap.querySelector("summary")){ b.classList.add("satir"); kap.querySelector("summary").appendChild(b); return; }
    /* Başlık satırında sağda başka şey varsa (lejant, düğme) ⓘ onun üstüne binmesin: satırın sonuna, akışa girer */
    if(getComputedStyle(h).display.indexOf("flex") >= 0 && h.children.length){
      b.classList.add("satir"); h.appendChild(b); kap.dataset.bilgi = "1"; return; }
    var sat = h.parentElement;
    if(sat && sat !== kap && getComputedStyle(sat).display.indexOf("flex") >= 0 && sat.children.length > 1){
      b.classList.add("satir"); sat.appendChild(b); kap.dataset.bilgi = "1"; return; }
    if(getComputedStyle(kap).position === "static") kap.classList.add("sp-bilgi-kap");
    kap.appendChild(b);
  });
}
document.addEventListener("click", function(ev){
  var b = ev.target.closest && ev.target.closest(".sp-bilgi");
  var acik = document.getElementById("sp-bilgi-pop");
  if(!b){ if(acik && !ev.target.closest("#sp-bilgi-pop")) acik.remove(); return; }
  ev.preventDefault(); ev.stopPropagation();
  if(acik){ var ayni = acik._b === b; acik.remove(); if(ayni) return; }
  var p = document.createElement("div");
  p.id = "sp-bilgi-pop"; p.className = "sp-bilgi-pop"; p.setAttribute("role", "dialog"); p._b = b;
  p.innerHTML = '<b>' + esc(b.dataset.baslik) + '</b><div>' + esc(b.dataset.metin) + '</div>';
  document.body.appendChild(p);
  var r = b.getBoundingClientRect(), w = Math.min(340, window.innerWidth - 24);
  p.style.width = w + "px";
  p.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.right - w)) + window.scrollX + "px";
  p.style.top = (r.bottom + 6 + window.scrollY) + "px";
}, true);
document.addEventListener("keydown", function(ev){ if(ev.key === "Escape"){ var p = document.getElementById("sp-bilgi-pop"); if(p) p.remove(); } });

function baglan(){
  temizle();
  if(!window.supabase){
    kurulumEkrani("Supabase kitaplığı yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin.");
    return;
  }
  if(!cfg.url || !cfg.key){ kurulumEkrani(""); return; }
  try{
    /* Sürüm 89 · 228: "Başka hesapla yeni sekme" ile açılan sekmenin oturumu yalnız o sekmede
       (sessionStorage, ayrı anahtar); öbür sekmeler ortak oturumda kalır. */
    var ao = {persistSession:true, autoRefreshToken:true};
    if(YER) ao.storageKey = "sb-collarlog-" + YER;
    else if(ayriSekme()){ ao.storage = window.sessionStorage; ao.storageKey = "sb-collarlog-ayri-oturum"; }
    sb = window.supabase.createClient(cfg.url, cfg.key, {auth:ao});
    ayriKanalKapat(sb);
    API.sb = sb;
  }catch(e){
    kurulumEkrani("Bağlantı bilgisi geçersiz: " + (e && e.message ? e.message : e));
    return;
  }
  sb.auth.getSession().then(function(r){
    if(r.error) throw r.error;
    OTURUM = (r.data && r.data.session && r.data.session.user) || {};
    if(r.data && r.data.session) yetkiAl(); else girisEkrani();
  }).catch(function(e){
    kurulumEkrani("Sunucuya ulaşılamadı: " + (e && e.message ? e.message : e));
  });
}

/* ============================================================
   ⚠ ONDALIK VİRGÜLÜ (86. dosya) — saha panelindekinin aynısı
   ------------------------------------------------------------
   `input[type=number]` virgülü atıyor: "128,5" → "1285", on kat, ve
   `validity.valid` true kalıyor — hiçbir yerde uyarı çıkmıyor.
   Ofis sayfalarında da 18 sayı kutusu var (muhasebe tutarları, maaş,
   yönetim). Tutar alanında aynı kaza parayı on katına çıkarır.
   Yazılan harfi `beforeinput`ta yakalayıp noktaya çeviriyoruz; dinleyici
   belgede olduğu için sonradan çizilen kutular da kapsanıyor.
   ============================================================ */
function virgulYakala(e){
  var el = e.target;
  if(!el || el.tagName !== "INPUT" || el.type !== "number") return;
  if(typeof e.data !== "string" || e.data.indexOf(",") < 0) return;
  e.preventDefault();
  var yeni = e.data.replace(/,/g, ".");
  if(!el.value && yeni === ".") return;
  try{ document.execCommand("insertText", false, yeni); }
  catch(err){
    el.value = el.value + yeni;
    el.dispatchEvent(new Event("input", {bubbles:true}));
  }
}

function boot(ayar){
  AYAR = ayar || {};
  document.addEventListener("beforeinput", virgulYakala, true);
  window.addEventListener("error", function(ev){
    if($("#sp-fatal")) return;
    var d = document.createElement("div"); d.id = "sp-fatal"; d.className = "sp-icerik";
    d.innerHTML = '<div class="kart"><div class="govde"><div class="msg err"><b>Sayfa hatası</b><br>' +
      esc(String(ev.message || "bilinmeyen hata")) + '</div></div></div>';
    (document.body || document.documentElement).appendChild(d);
  });

  if(location.protocol === "file:"){
    tamEkran('<div class="sp-orta"><h2>Dosyadan açıldı</h2><div class="msg err">' +
      '<b>Bu sayfa bilgisayardaki bir dosyadan açılmış.</b><br>Tarayıcı, dosyadan açılan ' +
      'sayfaların sunucuya bağlanmasına izin vermez. Dosyaları siteye yükleyip ' +
      '<b>https://</b> ile başlayan adresten açın.</div></div>');
    return;
  }

  // adresten gelen bağlantı bilgisi (işverene gönderilen bağlantı)
  try{
    var q = new URLSearchParams(location.search);
    if(q.get("ayri") === "1"){
      /* yeni ayrı oturumlu sekme: kendi kutusu boş başlar → giriş ekranı */
      window.sessionStorage.setItem("sp_ayri", "1");
      window.sessionStorage.removeItem("sb-collarlog-ayri-oturum");
      q.delete("ayri");
      history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q.toString() : ""));
    }
    if(q.get("u") && q.get("k")){
      history.replaceState(null, "", location.pathname);
      var bg = adrestenBaglanti(q, oku("sp_url"));
      if(bg){ yaz("sp_url", bg.u); yaz("sp_key", bg.k); }
    }
  }catch(e){}

  cfg.url = oku("sp_url"); cfg.key = oku("sp_key");
  kabukKur();
  baglan();
}

/* ---------- ortak çizimler ---------- */
function kutular(el, liste){
  el.innerHTML = liste.map(function(x){
    return '<div class="kutu '+(x[3]||"")+'"><div class="k">'+esc(x[0])+'</div>' +
      '<div class="v num">'+x[1]+'</div>' +
      '<div class="a">'+(x[2]||"")+'</div></div>';
  }).join("");
}
function tablo(cols, rows, bos, foot){
  if(!rows || !rows.length) return '<div class="hint" style="padding:12px 15px">'+esc(bos||"Kayıt yok.")+'</div>';
  return '<div class="scroll"><table><thead><tr>' +
    cols.map(function(c){ return '<th>'+c[0]+'</th>'; }).join("") + '</tr></thead><tbody>' +
    rows.map(function(r){ return '<tr>' +
      cols.map(function(c){ return '<td>'+c[1](r)+'</td>'; }).join("") + '</tr>'; }).join("") +
    '</tbody>'+(foot?'<tfoot><tr>'+foot+'</tr></tfoot>':'')+'</table></div>';
}
function cubuklar(el, rows, anahtar, etiket, bicim, renk){
  if(!rows || !rows.length){ el.innerHTML = '<div class="hint">Veri yok.</div>'; return; }
  var mx = Math.max.apply(null, rows.map(function(r){ return Number(r[anahtar])||0; })) || 1;
  el.innerHTML = rows.map(function(r){
    var v = Number(r[anahtar])||0;
    return '<div class="bar"><span>'+esc(r[etiket])+'</span><span class="track"><i style="width:' +
      (v/mx*100)+'%'+(renk?';background:'+renk(v):'')+'"></i></span>' +
      '<span class="val">'+bicim(v)+'</span></div>';
  }).join("");
}

/* ---------- sondaj görselleri ---------- */
var CAP_RENK = {PQ:"var(--pq)", HQ:"var(--hq)", NQ:"var(--nq)", PW:"var(--pw)"};

function kuleKart(k){
  var svg = '<svg class="sil" viewBox="0 0 40 48" fill="none" stroke="currentColor" ' +
    'stroke-width="1.6" stroke-linecap="round"><path d="M20 3v30"/><path d="M8 33 20 5l12 28"/>' +
    '<path d="M11.5 26h17M13.5 20h13M15.5 14h9"/><path d="M4 33h32"/><path d="M20 33v6"/>' +
    '<path d="M14 39h12l-1.6 6H15.6z" fill="currentColor" fill-opacity=".14"/></svg>';
  return '<div class="kule '+(k.durum||"bosta")+'">'+svg+
    '<div class="gvd">' +
      '<div class="ust"><span class="kod">'+esc(k.kod)+'</span>' +
        '<span class="drm"><i></i>'+esc(k.etiket||"")+'</span></div>' +
      '<div class="kuyu">'+esc(k.kuyu||"—")+'</div>' +
      '<div class="der num">'+(k.derinlik ? tl(k.derinlik)+'<small> m</small>' : "—")+'</div>' +
    '</div></div>';
}

/* Kuyu kesiti. p = well_profile() çıktısı */
/* 106.8 · 317: devralınan kuyuda panele girmeden önce delinen bölüm (açılış derinliği); kayıtlı çaplar ondan önce başlıyorsa yok */
function panelOncesi(p){
  var a = Number(p && p.acilis) || 0; if(!(a > 0)) return 0;
  var c = ((p && p.caplar) || []).filter(function(g){ return (Number(g.son) || 0) > (Number(g.bas) || 0); });
  var ilk = c.length ? Math.min.apply(null, c.map(function(g){ return Number(g.bas) || 0; })) : a;
  return ilk > 0.005 ? Math.min(a, ilk) : 0;
}
function kuyuKesiti(p){
  var plan = Number(p.planlanan) || Number(p.derinlik) || 100;
  var simdi = Number(p.derinlik) || 0;
  if(plan < simdi) plan = simdi;
  var H = 340, W = 300, X = 96, GEN = 52, UST = 26;
  var m2p = function(m){ return UST + (plan ? m/plan*H : 0); };
  var adim = plan > 600 ? 100 : (plan > 250 ? 50 : (plan > 100 ? 25 : 10));

  var s = '<svg viewBox="0 0 '+W+' '+(H+54)+'" width="100%" style="max-width:300px">';
  s += '<line x1="16" y1="'+UST+'" x2="'+(W-10)+'" y2="'+UST+'" stroke="#c9d7de" stroke-width="1.4"/>';
  s += '<text x="16" y="'+(UST-8)+'" font-size="10" fill="#7e9aa8">Zemin 0,00 m</text>';
  for(var d=0; d<=plan+0.01; d+=adim){
    var y = m2p(d);
    s += '<line x1="70" y1="'+y+'" x2="78" y2="'+y+'" stroke="#c9d7de" stroke-width="1"/>';
    s += '<text x="64" y="'+(y+3.4)+'" font-size="9.5" text-anchor="end" fill="#7e9aa8">'+d+'</text>';
  }
  s += '<text x="64" y="'+(m2p(plan)+20)+'" font-size="9" text-anchor="end" fill="#7e9aa8">metre</text>';
  s += '<rect x="'+X+'" y="'+UST+'" width="'+GEN+'" height="'+H+'" fill="#f0f4f7" ' +
       'stroke="#dbe5ea" stroke-width="1" rx="2"/>';

  var po = panelOncesi(p);
  if(po > 0){
    s += '<defs><pattern id="kk-tara" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#cfd8df"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8fa3b3" stroke-width="2.2"/></pattern></defs>' +
         '<rect id="kk-oncesi" x="'+X+'" y="'+m2p(0)+'" width="'+GEN+'" height="'+(m2p(po)-m2p(0))+'" fill="url(#kk-tara)" stroke="#8fa3b3"/>' +
         '<text x="'+(X+GEN+14)+'" y="'+((m2p(0)+m2p(po))/2)+'" font-size="10.5" font-weight="700" fill="#48606f">Panel öncesi</text>' +
         '<text x="'+(X+GEN+14)+'" y="'+((m2p(0)+m2p(po))/2+13)+'" font-size="10" fill="#6b7f8c">0–'+tl(po, Math.abs(po-Math.round(po)) < 0.005 ? 0 : 1)+' m · çap kaydı yok</text>';
  }
  (p.caplar||[]).forEach(function(g){
    var b = Number(g.bas)||0, so = Number(g.son)||0;
    if(so <= b) return;
    var y = m2p(b), h = m2p(so) - m2p(b);
    s += '<rect x="'+X+'" y="'+y+'" width="'+GEN+'" height="'+h+'" fill="' +
         (CAP_RENK[g.cap] || "var(--accent)") + '"/>';
    if(h > 19) s += '<text x="'+(X+GEN/2)+'" y="'+(y+h/2+4)+'" font-size="11.5" font-weight="600" ' +
      'fill="#fff" text-anchor="middle" font-family="Barlow Condensed">'+esc(g.cap)+'</text>';
  });

  /* Sürüm 93: çap geçişlerinde kesikli çizgi ve derinlik (kaça kadar PQ ile inildi) */
  var gecisler = (p.caplar||[]).filter(function(g){ return (Number(g.son)||0) > (Number(g.bas)||0); }), sonY = -99;
  gecisler.slice(0, -1).forEach(function(g, i){
    var e = Number(g.son)||0, ye = m2p(e), sonraki = gecisler[i+1];
    s += '<line class="ks-gecis" x1="70" y1="'+ye+'" x2="'+(X+GEN+6)+'" y2="'+ye+'" stroke="#E8731A" stroke-width="1.3" stroke-dasharray="4 3"/>';
    if(ye - sonY >= 20){ sonY = ye;
      s += '<rect x="'+(X+GEN+18)+'" y="'+(ye-10)+'" width="96" height="19" rx="5" fill="#fff" stroke="#E8731A"/>' +
           '<text class="ks-gecis-m" x="'+(X+GEN+24)+'" y="'+(ye+4)+'" font-size="10.5" font-weight="700" fill="#c2410c">'+
           esc(g.cap)+(sonraki ? ' → '+esc(sonraki.cap) : '')+' · '+tl(e, Math.abs(e-Math.round(e)) < 0.005 ? 0 : 1)+' m</text>'; }
  });

  (p.olcumler||[]).forEach(function(o){
    if(o.derinlik == null) return;
    var y = m2p(Number(o.derinlik));
    s += '<circle cx="'+(X+GEN+9)+'" cy="'+y+'" r="3.1" fill="#fff" stroke="var(--accent)" stroke-width="1.6"/>';
  });
  if((p.olcumler||[]).length)
    s += '<text x="'+(X+GEN+16)+'" y="'+(UST+12)+'" font-size="9.5" fill="#7e9aa8">ölçüm</text>';

  if(simdi > 0){
    var my = m2p(simdi);
    s += '<line x1="'+(X-14)+'" y1="'+my+'" x2="'+(X+GEN+6)+'" y2="'+my+'" stroke="#0d1f2b" stroke-width="1.6"/>';
    s += '<rect x="'+(X-14)+'" y="'+(my+4)+'" width="96" height="17" rx="4" fill="#0d1f2b"/>';
    s += '<text x="'+(X-8)+'" y="'+(my+16)+'" font-size="10.5" fill="#fff">'+tl(simdi)+' m · şu an</text>';
  }
  if(p.planlanan){
    var py = m2p(plan);
    s += '<line x1="'+(X-10)+'" y1="'+py+'" x2="'+(X+GEN+10)+'" y2="'+py+'" stroke="#9db4c0" ' +
         'stroke-width="1.4" stroke-dasharray="4 3"/>';
    s += '<text x="'+(X+GEN+14)+'" y="'+(py+3.4)+'" font-size="9.5" fill="#7e9aa8">plan '+tl(plan,0)+' m</text>';
  }
  return s + '</svg>';
}

var AKT_AD = {delgi:"Delgi", manevra:"Manevra", kuyu_hazirlik:"Kuyu hazırlığı",
  ariza:"Arıza", bekleme:"Bekleme", tasima:"Taşıma", bakim:"Bakım", diger:"Diğer"};
var AKT_RENK = {delgi:"#12708f", manevra:"#4bb3d6", kuyu_hazirlik:"#a8815a",
  ariza:"#a93a2f", bekleme:"#c9a227", tasima:"#7e9aa8", bakim:"#6f5b9a", diger:"#9db4c0"};

function aktiviteSeridi(satirlar){
  var top = (satirlar||[]).reduce(function(a,b){ return a + Number(b.saat||0); }, 0);
  if(!top) return '<div class="hint">Bu vardiya için aktivite saati girilmemiş.</div>';
  var s = '<div class="serit">' + satirlar.map(function(a){
    var g = Number(a.saat)/top*100;
    return '<i style="width:'+g+'%;background:'+(AKT_RENK[a.tur]||"#9db4c0")+'">' +
      (g > 7 ? '<span>'+tl(a.saat,1)+' sa</span>' : '') + '</i>';
  }).join("") + '</div>';
  s += '<div class="serit-lejant">' + satirlar.map(function(a){
    return '<span><i style="background:'+(AKT_RENK[a.tur]||"#9db4c0")+'"></i>' +
      esc(AKT_AD[a.tur]||a.tur)+' '+tl(a.saat,1)+' sa</span>';
  }).join("") + '</div>';
  return s;
}

function antet(sag){
  var lg = (erisim && erisim.logo) ? erisim.logo : "logo-mark.png";
  return '<img src="'+esc(lg)+'" alt="" onerror="this.onerror=null;this.src=\'icon.svg\'">' +
    '<div class="ad">'+esc(erisim ? erisim.firma : "")+'</div>' +
    '<div class="sg">'+esc(sag||"")+'</div>';
}

/* ---------- sayı kutuları (Sürüm 82 · 188) ----------
   Tayfun: "Kenarda minik oklar var, tıklayınca 0,01 TL artıp azalıyor.
   Saçma sapan." Oklar app.css'te kalktı; burada iki şey daha:
   1 · Fare tekerleği kutudaki sayıyı değiştirmez (kutu odaktayken
       tekerlek dönerse odak bırakılır, sayfa kayar).
   2 · Para kutusu (`data-para`): yazarken düz sayı, kutudan çıkınca
       "18.500,00". Virgül de nokta da ondalık kabul edilir. Kutunun
       `.value`'su HER ZAMAN düz sayıdır ("18500.5") — sayfaların okuma
       ve kaydetme kodu değişmedi; biçim yalnız görüntü. */
document.addEventListener("wheel", function(e){
  var a = document.activeElement;
  if(a && a === e.target && a.tagName === "INPUT" && (a.type === "number" || a.hasAttribute("data-para"))) a.blur();
}, {passive:true});
function paraDuz(x){
  var t = String(x == null ? "" : x).replace(/[\s₺]/g, "");
  if(t === "") return "";
  var eksi = t.charAt(0) === "-"; t = t.replace(/[^0-9.,]/g, "");
  if(t.indexOf(",") > -1) t = t.replace(/\./g, "").replace(",", ".");          /* 18.500,5 → 18500.5 */
  else if(/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");            /* 18.500 → 18500 */
  var p = t.split("."); if(p.length > 2) t = p.shift() + "." + p.join("");
  if(t === "" || t === ".") return "";
  return (eksi ? "-" : "") + t;
}
function paraYaz(ham){
  if(ham === "" || ham == null || isNaN(Number(ham))) return ham || "";
  return Number(ham).toLocaleString("tr-TR", {minimumFractionDigits:2, maximumFractionDigits:2});
}
function paraKur(el){
  if(!el || el._para || el.tagName !== "INPUT") return; el._para = 1;
  var d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  /* Programın yazdığı değer düz sayıdır ("4700.50"): nokta HER ZAMAN
     ondalık. Binlik sezgisi yalnız kullanıcının yazdığına uygulanır. */
  var prog = function(x){ var t = String(x == null ? "" : x).trim().replace(",", "."); return t === "" || isNaN(Number(t)) ? "" : t; };
  var ham = prog(d.get.call(el));
  el.type = "text"; el.inputMode = "decimal"; el.autocomplete = "off";
  var odakta = function(){ return document.activeElement === el; };
  var goster = function(){ d.set.call(el, odakta() ? ham.replace(".", ",") : paraYaz(ham)); };
  Object.defineProperty(el, "value", { configurable:true,
    get:function(){ return odakta() ? paraDuz(d.get.call(el)) : ham; },
    set:function(x){ ham = prog(x); goster(); } });
  el.addEventListener("focus", function(){ d.set.call(el, ham.replace(".", ",")); try{ el.select(); }catch(e){} });
  el.addEventListener("input", function(){ ham = paraDuz(d.get.call(el)); });
  el.addEventListener("blur", function(){ ham = paraDuz(d.get.call(el)); d.set.call(el, paraYaz(ham)); });
  goster();
}
function paraTara(kok){
  if(!kok || !kok.querySelectorAll) return;
  if(kok.matches && kok.matches("input[data-para]")) paraKur(kok);
  Array.prototype.forEach.call(kok.querySelectorAll("input[data-para]"), paraKur);
}
(function(){
  if(typeof MutationObserver === "undefined") return;
  var basla = function(){
    paraTara(document.body);
    new MutationObserver(function(l){ l.forEach(function(m){
      Array.prototype.forEach.call(m.addedNodes || [], function(n){ if(n.nodeType === 1) paraTara(n); }); }); })
      .observe(document.body, {childList:true, subtree:true});
  };
  if(document.body) basla(); else document.addEventListener("DOMContentLoaded", basla);
})();

/* ---------- dışa açılan arayüz ---------- */
var API = {
  paraKur: paraKur, paraDuz: paraDuz, paraYaz: paraYaz,
  boot: boot, sb: null,
  get erisim(){ return erisim; },
  yetki: function(){ return AYAR.yetki; },
  girebilir: function(){ return AYAR.yetki === "gir"; },
  sayfaVar: function(k){ return !!(erisim && erisim.sayfalar && erisim.sayfalar[k]); },
  modulVar: function(m){ return !!(erisim && (erisim.moduller||[]).indexOf(m) > -1); },
  modulAcik: function(m){ return modulAcik(m); },
  arac: function(html){ var e = $("#sp-arac"); if(e) e.innerHTML = html; },
  ayarlar: function(){ location.href = "ayarlar.html"; },
  ayriSekmeAc: ayriSekmeAc, ayriSekme: ayriSekme, yer: YER ? YERLER[YER].ad : "", tema: temaOku, temaSec: temaYaz, yaziSec: yaziYaz,
  get bicim(){ return BICIM; },
  baslik: function(t){ AYAR.baslik = t; var e = $("#sp-baslik"); if(e) e.textContent = t; },
  /* Sürüm dışarıya da açık: düzenek "altbilgideki numara koddakiyle
     aynı mı" diye soruyor; sabit sayı yazılırsa her pakette sınama
     kırılır, kırılmasın diye de güncellenmez olur. */
  surum:SURUM,
  $:$, $$:$$, esc:esc, tl:tl, money:money, iso:iso, trd:trd, msg:msg, emin:emin, degismis:degismis, sorSil:sorSil, kimlik:kimlik, kimlikBitti:kimlikBitti, agMesaji:agMesaji, tekKayit:tekKayit, cik:cik, denli:denli, bashrf:bashrf,
  zamanYaz:zamanYaz, zamanSaf:zamanSaf,
  AYLAR:AYLAR, ikon:ikon, kutular:kutular, tablo:tablo, cubuklar:cubuklar,
  kuleKart:kuleKart, kuyuKesiti:kuyuKesiti, panelOncesi:panelOncesi, aktiviteSeridi:aktiviteSeridi,
  AKT_AD:AKT_AD, AKT_RENK:AKT_RENK, CAP_RENK:CAP_RENK, antet:antet, onayDili:onayDili
};
return API;
})();
