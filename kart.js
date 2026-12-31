/* ============================================================
   VARDİYA KARTI — tek kaynak, iki ekran
   ============================================================
   63. dosya · Tayfun: "Ben vardiyayı tek seferde görmek istediğim zaman
   göremiyorum."

   Hem saha uygulaması (index.html) hem yönetici paneli (panel.html) bu
   dosyayı yükler. İki ayrı kart yazılmadı: biri düzeltilip diğeri
   unutulduğunda aynı vardiya iki yerde iki türlü görünürdü.

   Bağımsız: kendi biçimleyicileri var, app-shell'e ya da index.html'in
   içindeki yardımcılara dayanmıyor.

   Veri: vardiya_karti(p_shift) — SALT OKUMA. Kart açmak kaydı
   açmıyor, kilit denetimi çalıştırmıyor, iz bırakmıyor.
   ============================================================ */
window.VKART = (function(){
"use strict";

function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g, function(c){
  return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]; }); }
function tl(n, d){ d = (d===undefined?2:d);
  return Number(n||0).toLocaleString("tr-TR",
    {minimumFractionDigits:d, maximumFractionDigits:d}); }
function trd(s){ if(!s) return "—";
  var p = String(s).slice(0,10).split("-"); return p[2]+"."+p[1]+"."+p[0]; }
function saat(s){ return s ? String(s).slice(0,5) : "—"; }
function anTarih(s){
  if(!s) return "—";
  var t = String(s);
  return trd(t.slice(0,10)) + (t.length > 11 ? " " + t.slice(11,16) : "");
}
/* Sürüm 100: kaydın yazıldığı an firmanın yerel saatiyle (eskiden sunucu saati yazıyordu: 3 saat geri).
   anTarih saha saatleri içindir (arıza); onlar yazıldığı gibi kalır. */
function anYerel(s){
  if(!s) return "—";
  return (window.SP && SP.zamanYaz && String(s).length > 11) ? SP.zamanYaz(s) : anTarih(s);
}

var GOREV = {formen:"Formen", yardimci:"Yardımcı personel", sondor:"Sondör", sondor_yardimcisi:"Sondör yardımcısı",
  alt_eleman:"İşçi", sofor:"Şoför", santiye_sefi:"Şantiye şefi", ofis:"Merkez ofis",
  destek:"Destek", diger:"Diğer"};
var BEKLEME_AD = {su:"Su temini", musteri:"Yer teslimi / talimat", malzeme:"İşverenin malzemesi",
  hava:"Hava koşulları", yol:"Yol / erişim", diger:"Diğer", ariza:"Arıza",
  bekleme:"Bekleme", nakliye:"Nakliye", bakim:"Bakım"};
/* 53. adımda `metraj` ve `manevra` eklendi: manevra_degistir() artık
   metraj değişikliğini de ize yazıyor. Önceden metraj izsiz
   değişiyordu. */
var DEGISEN_AD = {tarih:"Tarih", vardiya:"Vardiya", mazot:"Mazot", matkap:"Matkap",
  form_no:"Form no", kuyu:"Kuyu", kuyu_durumu:"Kuyu durumu",
  metraj:"Metraj", manevra:"Manevra",
  motor_sayac:"Motor sayacı", kule:"Kule", malzeme:"Malzeme", kaldirildi:"Kayıt"};
var KUYU_DURUM = {kuyu_sonu:"Kuyu sonu", kuyu_iptali:"Kuyu iptali"};

/* Bir bölüm: içi boşsa HİÇ çıkmıyor. "ARIZA —" satırı ekranda yer
   kaplamasın; panelin başka yerlerindeki kuralla aynı. */
/* 106.8 · vardiya kartı her panelde aynı görünsün (Tayfun, 22 Aralık; kararlar 323): bölümler şef panelindeki
   yeni kart gibi kutu içinde, başlığı konuya göre tonlu (iş mavi · kayıt kum · kişi yeşil · hedef mor · öbürleri gri).
   Yalnız görünüm: sınıf adları, bölüm sırası ve içerik aynı. Koyu eski saha ekranında (index.html) eski görünüm kalır. */
var TON = {"Manevra":"is", "Operasyonlar":"is", "İlerleme":"is", "Arıza":"is", "Bekleme":"is", "Motor":"is",
  "Mazot":"kay", "Malzeme":"kay", "O günün giderleri":"kay", "Kuyu durumu":"kay", "Ekip":"kisi"};
function bolum(baslik, ic){
  if(!ic) return "";
  return '<div class="vk-bol" data-ton="' + (TON[baslik] || "gri") + '"><div class="vk-bas">' + esc(baslik) + '</div>' +
         '<div class="vk-ic">' + ic + '</div></div>';
}
function satirlar(liste){ return liste.filter(Boolean).join(""); }

/* ------------------------------------------------------------
   Bölüm gövdeleri AYRI fonksiyonlar.
   Sebebi: düzeltme ekranı (A2) bunların bir kısmını tek başına
   çiziyor. İki yere kopyalanırsa biri düzeltilip öteki unutulur —
   bu dosyanın var olma sebebi tam olarak o. */
function arizaIc(d){
  return (d.arizalar || []).map(function(a){
    return '<div class="vk-sat"><span>' + esc(a.tur || "") + '</span><span>' +
           anTarih(a.bas) + (a.bit ? " → " + anTarih(a.bit) : " → açık") +
           '</span></div>' +
           (a["not"] ? '<div class="vk-kucuk">' + esc(a["not"]) + '</div>' : ''); }).join("");
}
/* Bekleme: veride saat ARALIĞI yok, yalnız süre var. */
function beklemeIc(d){
  return (d.beklemeler || []).map(function(b){
    return '<div class="vk-sat"><span>' +
           esc(BEKLEME_AD[b.sebep] || BEKLEME_AD[b.tur] || b.tur || "") +
           (b.otomatik ? ' <span class="vk-kucuk">(kendiliğinden)</span>' : '') +
           '</span><span>' + tl(b.saat, 1) + ' saat</span></div>' +
           (b["not"] ? '<div class="vk-kucuk">' + esc(b["not"]) + '</div>' : ''); }).join("");
}
/* 70. adım · Operasyon listesi şefin girdiği SIRAYLA (119. dosya).
   Önce bütün operasyonlar "Bekleme" başlığı altında, türe göre ve
   saatsiz çıkıyordu; delgi "0,0 saat" görünüyordu. */
var OP_AD = {delgi:"Delgi", muhafaza:"Muhafaza borusu", bekleme:"Bekleme",
  ariza:"Arıza", nakliye:"Nakliye", takim:"Takım çekme / indirme",
  temizlik:"Kuyu temizleme", kuyu_bitimi:"Kuyu bitimi",
  manevra:"Manevra", kuyu_hazirlik:"Kuyu hazırlık", bakim:"Bakım", diger:"Diğer"};
var OP_SEBEP = {operasyonel:"yüklenici kaynaklı", operasyonel_degil:"operasyonel değil",
  /* 106.5: yüklenici kaynaklı dört sebep (sabit); işveren / saha sebeplerinin adı Seçim listelerinden (BEKLEME_AD) */
  yuk_ekip:"yüklenici kaynaklı · ekip / personel eksik", yuk_yakit:"yüklenici kaynaklı · yakıt bitti",
  yuk_malzeme:"yüklenici kaynaklı · malzeme / takım bekleniyor", yuk_arac:"yüklenici kaynaklı · araç / servis bekleniyor",
  /* Sürüm 84 (189): operasyonel olmayan beklemenin sebebi — hakedişte ücretli beklemeyi bu belirler */
  musteri:"yer teslimi / talimat", su:"su temini", malzeme:"işverenin malzemesi", hava:"hava koşulları", yol:"yol / erişim", diger:"diğer sebep",
  kuyu_sonu:"kuyu sonu", kuyu_iptali:"kuyu iptali"};
/* Sürüm 73 · 143. dosya · Tayfun: "Her operasyonun karşısında zaman
   aralığı yazıyor, delgi hariç. Delginin de yazması gerekiyor."
   Delginin kendi saati yok; manevralardan çıkar. Bir delgi satırına,
   kendinden önceki saatli operasyonun bitişi ile sonraki saatli
   operasyonun başlangıcı arasına düşen manevralar yazılır; aralık
   ilkinin başı – sonuncunun sonu. Gece vardiyası gece yarısını
   geçtiği için saatler vardiyanın ilk saatine göre sıralanır.
   Manevralar saatsizse (sürüm 62 öncesi) satır eskisi gibi kalır. */
function delgiAraliklari(d){
  var ops = d.operasyonlar || [], mv = (d.manevralar || []).filter(function(r){ return r.bas && r.bit; });
  if(!mv.length) return {};
  var dk = function(s){ var m = /^(\d{1,2}):(\d{2})/.exec(String(s || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  var hepsi = [];
  ops.forEach(function(o){ if(o.bas) hepsi.push(dk(o.bas)); });
  mv.forEach(function(r){ hepsi.push(dk(r.bas)); });
  hepsi = hepsi.filter(function(x){ return x != null; });
  if(!hepsi.length) return {};
  /* Vardiyanın başı: gündüzse en küçük saat; gece ise 12:00'den sonraki
     en küçük saat (20:00 … 08:00). Ondan küçük saatler ertesi güne sayılır. */
  var ogleSonra = hepsi.filter(function(x){ return x >= 720; }), sabah = hepsi.filter(function(x){ return x < 720; });
  var vd = String(d.vardiya || "").toLocaleLowerCase("tr");
  var gece = ogleSonra.length && sabah.length &&
    (vd ? (vd.indexOf("gece") >= 0 || vd === "2") : Math.min.apply(null, ogleSonra) >= 960);
  var taban = gece ? Math.min.apply(null, ogleSonra) : Math.min.apply(null, hepsi);
  var g = function(s){ var x = dk(s); return x == null ? null : (x < taban ? x + 1440 : x); };
  var sonuc = {};
  ops.forEach(function(o, i){
    if(o.tur !== "delgi" || (o.bas && o.bit)) return;
    var alt = null, ust = null, j;
    for(j = i - 1; j >= 0; j--) if(ops[j].tur !== "delgi" && ops[j].bit){ alt = g(ops[j].bit); break; }
    for(j = i + 1; j < ops.length; j++) if(ops[j].tur !== "delgi" && ops[j].bas){ ust = g(ops[j].bas); break; }
    var ic = mv.filter(function(r){ var b = g(r.bas), s = g(r.bit);
      return (alt == null || b >= alt) && (ust == null || s <= ust); });
    if(!ic.length) return;
    var bas = ic[0], son = ic[0];
    ic.forEach(function(r){ if(g(r.bas) < g(bas.bas)) bas = r; if(g(r.bit) > g(son.bit)) son = r; });
    sonuc[i] = {bas: bas.bas, bit: son.bit, saat: (g(son.bit) - g(bas.bas)) / 60};
  });
  return sonuc;
}
function operasyonIc(d){
  var DA = delgiAraliklari(d);
  return (d.operasyonlar || []).map(function(o, oi){
    if(DA[oi]) o = Object.assign({}, o, DA[oi]);
    var ek = [];
    if(o.sebep) ek.push(OP_SEBEP[o.sebep] || BEKLEME_AD[o.sebep] || o.sebep);
    if(o.from_m != null || o.to_m != null)
      ek.push(tl(o.from_m) + '–' + tl(o.to_m) + ' m' + (o.cap ? ' · ' + o.cap : ''));
    else if(o.cap) ek.push(o.cap);
    if(o.tur === "delgi") ek.push("manevralar yukarıda");
    if(o.otomatik) ek.push("program hesapladı");
    var sag = o.bas && o.bit ? esc(o.bas) + '–' + esc(o.bit) + ' · ' + tl(o.saat, 1) + ' sa'
            : (o.saat ? tl(o.saat, 1) + ' saat' : '');
    return '<div class="vk-sat"><span>' + esc(OP_AD[o.tur] || o.tur || "") +
           (ek.length ? ' <span class="vk-kucuk">' + esc(ek.join(" · ")) + '</span>' : '') +
           '</span><span>' + sag + '</span></div>' +
           (o["not"] && !o.otomatik ? '<div class="vk-kucuk">' + esc(o["not"]) + '</div>' : ''); }).join("");
}
function malzemeIc(d){
  return (d.malzeme || []).map(function(m){
    return '<div class="vk-sat"><span>' + esc(m.ad) +
           (m.kuyuda_kaldi ? ' <span class="vk-kucuk">kuyuda kaldı</span>' : '') +
           '</span><span>' + tl(m.miktar, 0) + ' ' + esc(m.birim || "") +
           '</span></div>'; }).join("");
}
/* Ölçüm: KUYU + TARİH bazlı, vardiyaya bağlı değil. */
function olcumIc(d){
  return (d.gun_olcumleri || []).map(function(o){
    return '<div class="vk-sat"><span>' + tl(o.derinlik) + ' m</span><span>' +
           (o.azimut == null ? '—' : 'azimut ' + tl(o.azimut,1) + '°') +
           (o.egim == null ? '' : ' · eğim ' + tl(o.egim,1) + '°') +
           '</span></div>'; }).join("");
}
/* Gider: PROJE + TARİH bazlı, vardiyaya bağlı değil. */
function giderIc(d){
  return (d.gun_giderleri || []).map(function(g){
    return '<div class="vk-sat"><span>' + esc(g.kalem || "—") +
           (g.aciklama ? ' <span class="vk-kucuk">' + esc(g.aciklama) + '</span>' : '') +
           '</span><span>' + tl(g.tutar, 0) + '</span></div>'; }).join("");
}

function izIc(d){
  return (d.duzeltmeler || []).map(function(x){
    var deg = x.degisenler || {};
    var liste = Object.keys(deg).map(function(k){
      var v = deg[k] || {};
      /* Manevra listesi tek satıra sığmaz; kaç satırdan kaça gittiği
         yazılıyor, metrenin rakamını metraj satırı veriyor. */
      if(k === "manevra"){
        return "Manevra: " + (v.eski || []).length + " satır → " +
               (v.yeni || []).length + " satır";
      }
      if(k === "metraj"){
        return "Metraj: " + tl(v.eski) + " m → " + tl(v.yeni) + " m";
      }
      /* Sürüm 82 · 153: yönetici düzeltmesinin yeni izleri */
      if(k === "sebep") return "";
      if(k === "operasyon"){
        return "Operasyonlar: " + (v.eski || []).length + " satır → " + (v.yeni || []).length + " satır";
      }
      if(k === "ekip"){
        var es = v.eski || [], ye = v.yeni || [];
        var cikan = es.filter(function(x){ return ye.indexOf(x) < 0; }), giren = ye.filter(function(x){ return es.indexOf(x) < 0; });
        return "Ekip: " + [cikan.length ? "çıkan " + esc(cikan.join(", ")) : "", giren.length ? "giren " + esc(giren.join(", ")) : ""].filter(Boolean).join(" · ");
      }
      if(k === "zincir"){
        return "Önceki vardiyanın düzeltmesiyle metreler " + (Number(v.yeni) > 0 ? "+" : "") + tl(v.yeni) + " m kaydırıldı";
      }
      return (DEGISEN_AD[k] || k) + ": " + esc(String(v.eski == null ? "—" : v.eski)) +
             " → " + esc(String(v.yeni == null ? "—" : v.yeni)); }).filter(Boolean).join(" · ");
    if(deg.sebep) liste += (liste ? '<br>' : '') + 'Sebep: ' + esc(deg.sebep);
    return '<div class="vk-sat"><span>' + anYerel(x.ne_zaman) +
           (x.kim ? ' · ' + esc(x.kim) : '') + '</span></div>' +
           (liste ? '<div class="vk-kucuk">' + liste + '</div>' : ''); }).join("");
}
/* 53. adımdan sonra METRAJ da iz bırakıyor. İzin KAPSAMADIĞI alanlar
   yazılmaya devam ediyor: kullanıcı değişmemiş sanmasın. */
function izNotu(d){
  return (d.duzeltmeler || []).length
    ? '<div class="vk-kucuk">Yönetici düzeltmeleri sebebiyle birlikte iz bırakır. ' +
      'Şefin kendi formundan yaptığı ekip ve kontrol listesi değişikliği iz bırakmaz.</div>' : "";
}

function ciz(d){
  if(!d) return '<div class="vk-kart"><div class="vk-bos">Vardiya bulunamadı.</div></div>';

  /* Sürüm 82 · 195 · Tayfun: "Gece ve gündüz vardiya şeritlerinin olduğu
     kısım biraz daha belirgin olsun, bir başlık havasında." Kartın başı
     renkli şerit: solda vardiya rozeti (satırdaki Gündüz / Gece
     rozetleriyle aynı renk), kuyu adı büyük, altında tarih · kule · form. */
  var gece = /gece/i.test(String(d.vardiya || ""));
  var ust =
    '<div class="vk-ust vk-serit ' + (gece ? 'vk-c' : 'vk-g') + '">' +
      '<div class="vk-kim"><span class="vk-vr">' + (gece ? '☾ Gece' : '☀ ' + esc(d.vardiya || "Gündüz")) + '</span>' +
        '<span class="vk-ad"><b>' + esc(d.kuyu || "kuyu yok") + '</b>' +
        '<small>' + trd(d.tarih) + ' · ' + esc(d.makine || "") +
        (d.fis_no ? ' · form ' + esc(d.fis_no) : '') + '</small></span></div>' +
      '<div class="vk-metraj">' + tl(d.metraj) + ' m</div>' +
    '</div>';

  /* ---- ekip: sondör önce, şef en sonda ayrı satır (54. dosya) ---- */
  var ekip = (d.ekip || []).map(function(k){
    return '<div class="vk-sat"><span>' + esc(GOREV[k.gorev] || k.gorev) +
           '</span><span>' + esc(k.ad) + '</span></div>'; }).join("");
  if(d.sef){
    ekip += '<div class="vk-sat"><span>Şantiye şefi</span><span>' +
            esc(d.sef) + '</span></div>';
  }

  /* ---- motor ---- */
  var motor = (d.motor_bas || d.motor_bit)
    ? saat(d.motor_bas) + " – " + saat(d.motor_bit) : "";

  /* ---- manevralar ---- */
  /* 70. adım: manevra saati de geliyor (şef 62. sürümden beri giriyor);
     hiçbir manevrada saat yoksa sütun çıkmıyor (eski kayıtlar). */
  var mvSaat = (d.manevralar || []).some(function(r){ return r.bas || r.bit; });
  var mv = (d.manevralar || []).length
    ? '<table class="vk-tbl"><thead><tr>' + (mvSaat ? '<th>Saat</th>' : '') +
      '<th>Çap</th><th class="s">Başlangıç</th>' +
      '<th class="s">Bitiş</th><th class="s">Metre</th></tr></thead><tbody>' +
      d.manevralar.map(function(r){
        return '<tr>' + (mvSaat ? '<td>' + esc(r.bas || '') + (r.bit ? '–' + esc(r.bit) : '') + '</td>' : '') +
               '<td>' + esc(r.cap) + '</td><td class="s">' + tl(r.from_m) +
               '</td><td class="s">' + tl(r.to_m) + '</td><td class="s"><b>' +
               tl(r.metre) + '</b></td></tr>'; }).join("") +
      '</tbody></table>'
    : "";

  /* ---- vardiya açıklaması (48. adım · 53. adımda her vardiyaya açıldı)
     Aynı alan iki şey anlatıyor ve hangisi olduğunu METRAJ söylüyor:
     metraj sıfırsa "ilerleme olmadı", sıfır değilse "vardiyada şu da
     yapıldı". İkisini aynı cümleyle yazmak yanlış olurdu. */
  var iyMetraj = Number(d.metraj || 0);
  var iy = d.ilerleme_yok
    ? '<div class="vk-uy">' + esc(d.ilerleme_yok.ad || d.ilerleme_yok.sebep) +
      (d.ilerleme_yok["not"] ? ' — ' + esc(d.ilerleme_yok["not"]) : '') +
      '<div class="vk-kucuk">' + (iyMetraj > 0
        ? 'Metraj yapıldı (' + tl(iyMetraj) + ' m), vardiyada bu da yapıldı.'
        : 'Metraj ilerlemedi, makine çalıştı.') + '</div></div>'
    : "";

  var ar = arizaIc(d), bk = beklemeIc(d), ml = malzemeIc(d),
      ol = olcumIc(d), gd = giderIc(d);

  /* ---- kontrol listesi ---- */
  /* Sürüm 82 · 194 · Tayfun: "1 madde uygun değil uyarısı var; kartı
     açtığımda hiç dikkat çekmiyor ne olduğu." Uygunsuz madde kartın en
     üstünde şerit olarak da çıkar (aşağıda `kontrolSerit`); bu bölümde
     kırmızı ✗ ile listelenir. Şefin açıklaması vardiya notunun sonuna
     "… | Kontrol: …" diye gömülü geliyor; oradan ayrılıp buraya alınır.
     "İşaretlenmeyen" sözü kalktı: şef maddeyi unutmadı, uygun değil dedi. */
  var kn = "", sorun = [], notMetni = d["not"] ? String(d["not"]) : "", kontrolNot = "";
  var ki = notMetni.lastIndexOf("Kontrol: ");
  if(ki === 0 || (ki > 0 && notMetni.slice(ki - 3, ki) === " | ")){
    kontrolNot = notMetni.slice(ki + 9).trim();
    notMetni = ki === 0 ? "" : notMetni.slice(0, ki - 3).trim();
  }
  if(d.kontrol && typeof d.kontrol === "object"){
    var anahtar = Object.keys(d.kontrol);
    if(anahtar.length){
      var uygun = anahtar.filter(function(k){ return d.kontrol[k]; }).length;
      kn = uygun + " / " + anahtar.length + " uygun";
      sorun = anahtar.filter(function(k){ return !d.kontrol[k]; });
      if(sorun.length) kn += '<ul class="vk-uyg">' + sorun.map(function(k){ return '<li>' + esc(k) + '</li>'; }).join("") + '</ul>' +
        (kontrolNot ? '<div class="vk-kucuk">Şefin açıklaması: ' + esc(kontrolNot) + '</div>' : '');
    }
  }
  if(!sorun.length && kontrolNot){ notMetni = d["not"] ? String(d["not"]) : ""; kontrolNot = ""; }
  var kontrolSerit = sorun.length
    ? '<div class="vk-kontrol" role="note"><b>⚠ Ön kontrolde uygunsuzluk</b>' +
        '<ul>' + sorun.map(function(k){ return '<li>' + esc(k) + '</li>'; }).join("") + '</ul>' +
        (kontrolNot ? '<div class="vk-kn">Şefin açıklaması: ' + esc(kontrolNot) + '</div>' : '') + '</div>'
    : "";

  /* ---- düzeltme izi ---- */
  var dz = izIc(d), izNot = izNotu(d);

  /* ---- saat özeti (sürüm 68): delgi · duruş · diğer ----
     Delgi saati manevra aralıklarından; manevralar saatsizse ve metraj
     varsa kalan süre delgiye sayılır. Vardiya 12 saat kabul edilir;
     kayıtlı saatler onu aşıyorsa çubuk toplamı esas alır. */
  var dkS = function(x){ var p = String(x || "").split(":"); return p.length < 2 ? null : Number(p[0]) * 60 + Number(p[1]); };
  var sDelgi = null, sDurus = 0, sDiger = 0;
  (d.manevralar || []).forEach(function(r){
    var a = dkS(r.bas), z = dkS(r.bit); if(a == null || z == null) return;
    sDelgi = (sDelgi || 0) + ((z - a + (z < a ? 1440 : 0)) / 60);
  });
  (d.operasyonlar || []).forEach(function(o){
    var s = Number(o.saat || 0); if(!s || o.tur === "delgi") return;
    if(o.tur === "bekleme" || o.tur === "ariza") sDurus += s; else sDiger += s;
  });
  if(sDelgi == null) sDelgi = Number(d.metraj || 0) > 0 ? Math.max(12 - sDurus - sDiger, 0) : 0;
  var sTop = Math.max(12, sDelgi + sDurus + sDiger);
  var ozet = (d.operasyonlar && (sDelgi + sDurus + sDiger) > 0)
    ? '<div class="vk-ozet"><div class="vk-sb"><i style="width:' + (sDelgi / sTop * 100) + '%"></i><b style="width:' +
        (sDurus / sTop * 100) + '%"></b><u style="width:' + (sDiger / sTop * 100) + '%"></u></div>' +
      '<span class="d">Delgi ' + tl(sDelgi, 1) + ' sa</span><span class="r">Duruş ' + tl(sDurus, 1) +
      ' sa</span><span class="g">Diğer ' + tl(sDiger, 1) + ' sa</span></div>'
    : "";

  /* ---- iki sütun (sürüm 68) ----
     Geniş yerde solda işin kendisi (manevra, operasyonlar, ilerleme,
     arıza), sağda geri kalanı. Dar yerde (telefon, yan kart) tek sütun
     ve ESKİ sıra: her bölüm sıra numarasını taşıyor. */
  var SOL = {"Manevra":1, "Operasyonlar":1, "İlerleme":1, "Arıza":1, "Bekleme":1};
  var sol = [], sag = [], sira = 0;
  var koy = function(baslik, ic){
    if(!ic) return;
    sira++;
    var h = bolum(baslik, ic).replace('<div class="vk-bol"', '<div class="vk-bol" style="order:' + sira + '"');
    (SOL[baslik] ? sol : sag).push(h);
  };
  koy("Ekip", ekip);
  koy("Motor", motor);
  koy("Manevra", mv);
  /* Merkezde 70. adım yoksa eski "Bekleme" bölümü */
  if(d.operasyonlar) koy("Operasyonlar", operasyonIc(d));
  if(iy) koy("İlerleme", iy);
  koy("Mazot", d.mazot == null ? "" : tl(d.mazot, 0) + " lt");
  koy("Kuyu durumu", KUYU_DURUM[d.kuyu_durumu] || "");
  koy("Arıza", ar);
  if(!d.operasyonlar) koy("Bekleme", bk);
  koy("Malzeme", ml);
  koy("O günün ölçümleri", ol);
  koy("O günün giderleri", gd);
  koy("Vardiya öncesi kontrol", kn);
  koy("Not", notMetni ? esc(notMetni) : "");
  koy("Düzeltme izi", dz ? dz + izNot : "");
  var govde = kontrolSerit + ozet + '<div class="vk-iki"><div class="vk-sol">' + sol.join("") +
              '</div><div class="vk-sag">' + sag.join("") + '</div></div>';

  var alt = '<div class="vk-alt">Girildi ' + anYerel(d.girildi) +
    ((d.duzeltmeler || []).length
      ? ' · ' + d.duzeltmeler.length + ' düzeltme' : ' · düzeltilmedi') + '</div>';

  return '<div class="vk-kart">' + ust + govde + alt + '</div>';
}

/* ============================================================
   DÜZELTME EKRANININ YAN KAYITLARI (A2 · 68. dosya)
   ============================================================
   Tayfun: "Düzeltme ekranında arıza · bekleme · malzeme · gider
   görünsün."

   Bunların hiçbiri düzeltme ekranından DEĞİŞTİRİLEMİYOR ve bu veri
   yapısından geliyor, tercih değil:
     · arıza ve bekleme ayrı tablolarda, kendi kayıtları var
     · gider `expenses`te ve vardiyaya değil PROJE + TARİHe bağlı
     · ölçüm `well_surveys`te ve KUYU + TARİHe bağlı
     · malzeme vardiyaya bağlı ama düzeltme ekranı onu okumuyor;
       okumadığı için yazarsa üstüne EKLER, değiştirmez

   O yüzden kart burada açıkça "görüntüdür" diyor. Şef düzeltmeye
   girince bu verilerin hâlâ orada olduğunu görüyor; silindi sanıp
   yeniden girmiyor.
   ============================================================ */
function yan(d){
  if(!d) return "";
  var ar = arizaIc(d), bk = beklemeIc(d), ml = malzemeIc(d),
      ol = olcumIc(d), gd = giderIc(d), dz = izIc(d);
  /* Operasyon listesi düzeltme ekranında zaten düzenleniyor; burada
     yalnız program hesabı (arıza saati) kalıyor. Merkezde 70. adım
     yoksa eski "Bekleme" bölümü. */
  if(d.operasyonlar){
    bk = operasyonIc({operasyonlar: d.operasyonlar.filter(function(o){ return o.otomatik; })});
  }
  var govde = satirlar([
    bolum("Arıza", ar),
    bolum(d.operasyonlar ? "Program hesabı" : "Bekleme", bk),
    bolum("Malzeme", ml),
    bolum("O günün ölçümleri", ol),
    bolum("O günün giderleri", gd),
    bolum("Düzeltme izi", dz ? dz + izNotu(d) : "")
  ]);
  if(!govde) return "";
  stil();
  return '<div class="vk-kart vk-yan">' +
    '<div class="vk-ust"><div><b>Bu vardiyaya girilmiş diğer kayıtlar</b></div></div>' +
    '<div class="vk-kucuk">Bunlar burada DEĞİŞTİRİLEMİYOR — görünmeleri, ' +
    'silindi sanıp yeniden girilmesin diye. Değiştirmek için ilgili ' +
    'bölümden yeni kayıt girilmesi gerekiyor.</div>' +
    govde + '</div>';
}

/* Sayfanın kendi <style>'ına dokunmadan, kart ilk çizildiğinde bir
   kere ekleniyor. İki ekran da aynı görünümü alıyor. */
var STIL_EKLI = false;
function stil(){
  if(STIL_EKLI) return; STIL_EKLI = true;
  var s = document.createElement("style");
  s.textContent =
    ".vk-kart{font-size:14px;line-height:1.45}" +
    ".vk-ust{display:flex;justify-content:space-between;align-items:baseline;" +
      "gap:10px;flex-wrap:wrap;padding-bottom:9px;margin-bottom:4px;" +
      "border-bottom:2px solid currentColor}" +
    ".vk-metraj{font-weight:700;white-space:nowrap}" +
    /* Sürüm 82 · 195: başlık şeridi */
    ".vk-ust.vk-serit{align-items:center;border:0;border-left:5px solid #d9a93a;border-radius:10px;" +
      "background:rgba(232,194,110,.20);padding:12px 16px;margin:0 0 6px}" +
    ".vk-ust.vk-serit.vk-c{border-left-color:#1d2b40;background:rgba(29,43,64,.09)}" +
    ".vk-kim{display:flex;align-items:center;gap:14px;min-width:0}" +
    ".vk-vr{display:inline-block;padding:5px 12px;border-radius:999px;font-weight:700;font-size:13px;" +
      "letter-spacing:.04em;text-transform:uppercase;background:#e8c26e;color:#3a2c08;white-space:nowrap}" +
    ".vk-c .vk-vr{background:#1d2b40;color:#fff}" +
    ".vk-ad{display:flex;flex-direction:column;line-height:1.25;min-width:0}" +
    ".vk-ad b{font-size:17px}.vk-ad small{font-size:13px;opacity:.7}" +
    ".vk-serit .vk-metraj{font-size:19px}" +
    "@media (max-width:640px){.vk-kim{flex-direction:column;align-items:flex-start;gap:7px}}" +
    "@media (prefers-color-scheme:dark){:root:not([data-tema=acik]) .vk-ust.vk-serit.vk-c{background:rgba(160,185,215,.12);border-left-color:#9db4d6}" +
      ":root:not([data-tema=acik]) .vk-c .vk-vr{background:#9db4d6;color:#0f1a29}}" +
    ":root[data-tema=koyu] .vk-ust.vk-serit.vk-c{background:rgba(160,185,215,.12);border-left-color:#9db4d6}" +
    ":root[data-tema=koyu] .vk-c .vk-vr{background:#9db4d6;color:#0f1a29}" +
    /* Sürüm 82 · 194: ön kontrol uygunsuzluğu */
    ".vk-kontrol{margin:8px 0 4px;padding:10px 14px;border-radius:10px;border-left:5px solid #c9701a;" +
      "background:rgba(233,138,30,.14);line-height:1.4}" +
    ".vk-kontrol b{display:block;font-size:15px}" +
    ".vk-kontrol ul{margin:4px 0 0;padding-left:20px}.vk-kontrol li{font-weight:600}" +
    ".vk-kontrol .vk-kn{margin-top:4px;font-size:13px;opacity:.85}" +
    ".vk-kontrol.vurgu{animation:vkVurgu 1.6s ease-out 1}" +
    "@keyframes vkVurgu{0%{box-shadow:0 0 0 0 rgba(201,112,26,.75)}100%{box-shadow:0 0 0 14px rgba(201,112,26,0)}}" +
    ".vk-uyg{list-style:none;margin:3px 0 2px;padding:0}" +
    ".vk-uyg li{color:var(--bad,#b3261e);font-weight:600}.vk-uyg li::before{content:'✗ ';font-weight:700}" +
    ".vk-bol{padding:9px 0;border-bottom:1px solid rgba(128,128,128,.22)}" +
    ".vk-bol:last-of-type{border-bottom:0}" +
    ".vk-bas{font-size:11px;letter-spacing:.12em;text-transform:uppercase;" +
      "opacity:.6;margin-bottom:4px}" +
    ".vk-sat{display:flex;justify-content:space-between;gap:10px;padding:1px 0}" +
    ".vk-sat>span:last-child{text-align:right;white-space:nowrap}" +
    ".vk-kucuk{font-size:12px;opacity:.65;margin:1px 0 3px}" +
    ".vk-uy{padding:7px 9px;border-radius:8px;" +
      "background:rgba(200,140,0,.12);border-inline-start:3px solid rgba(200,140,0,.8)}" +
    ".vk-tbl{width:100%;border-collapse:collapse;font-size:13px}" +
    ".vk-tbl th{text-align:left;font-weight:600;opacity:.6;font-size:11px;" +
      "text-transform:uppercase;letter-spacing:.06em;padding:2px 6px 4px 0}" +
    ".vk-tbl td{padding:2px 6px 2px 0;text-align:left}" +
    ".vk-tbl td.s,.vk-tbl th.s{text-align:right}" +
    ".vk-tbl td.s{font-variant-numeric:tabular-nums}" +
    ".vk-alt{margin-top:9px;font-size:12px;opacity:.6}" +
    ".vk-bos{opacity:.6;padding:10px 0}" +
    ".vk-yan{padding:10px 12px;border-radius:10px;" +
      "border:1px solid rgba(128,128,128,.3)}" +
    ".vk-yan .vk-ust{border-bottom-width:1px;padding-bottom:5px}" +
    /* Sürüm 68 · iki sütun: kart 720 pikselden genişse. Dar yerde
       sütunlar çözülür, bölümler eski sırasıyla alt alta dizilir. */
    ".vk-kart{container-type:inline-size}" +
    ".vk-iki{display:flex;flex-direction:column}" +
    ".vk-sol,.vk-sag{display:contents}" +
    ".vk-iki .vk-bol:last-of-type{border-bottom:1px solid rgba(128,128,128,.22)}" +
    "@container (min-width:720px){" +
      ".vk-iki{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:0 34px;align-items:start}" +
      ".vk-sol,.vk-sag{display:block;min-width:0}" +
      ".vk-iki .vk-bol:last-of-type{border-bottom:0}}" +
    ".vk-ozet{padding:10px 0 11px;border-bottom:1px solid rgba(128,128,128,.22);font-size:13px}" +
    ".vk-sb{display:flex;height:10px;border-radius:5px;overflow:hidden;background:rgba(128,128,128,.2);margin-bottom:7px}" +
    ".vk-sb i{background:var(--cubuk,#5f7f9b)}.vk-sb b{background:var(--bad,#b3261e)}.vk-sb u{background:var(--cubuk-soluk,#a9bccb)}" +
    ".vk-ozet span{margin-right:16px;white-space:nowrap;opacity:.85}" +
    ".vk-ozet span::before{content:'';display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}" +
    ".vk-ozet .d::before{background:var(--cubuk,#5f7f9b)}.vk-ozet .r::before{background:var(--bad,#b3261e)}" +
    ".vk-ozet .g::before{background:var(--cubuk-soluk,#a9bccb)}" +
    /* ---- 106.8 · yeni görünüm (şef panelindeki kartla aynı dil; vardiya-karti.js) ---- */
    ".vk-yeni .vk-kart{font-size:14.5px;line-height:1.5}" +
    ".vk-yeni .vk-ust.vk-serit,.vk-yeni .vk-ust.vk-serit.vk-c{border:0;border-radius:12px;background:#e6eef4;padding:12px 16px;margin:0 0 10px}" +
    ".vk-yeni .vk-vr{background:#f6d58a;color:#4a3108;font-size:13px;letter-spacing:.05em;padding:7px 13px}" +
    ".vk-yeni .vk-c .vk-vr{background:#1b3550;color:#e6f0f8}" +
    ".vk-yeni .vk-ad b{font-size:20px;line-height:1.2}.vk-yeni .vk-ad small{font-size:13.5px;opacity:1;color:var(--ink-2,#48606f)}" +
    ".vk-yeni .vk-serit .vk-metraj{font-family:'Barlow Condensed',sans-serif;font-size:25px;line-height:1.1;font-variant-numeric:tabular-nums}" +
    /* baş satır tek satırda kalsın: yer daralınca kimlik bölümü kısalır (alt yazı … ile kesilir), ⋯ alta düşmez; 260 px'in altında (telefon) yine sarar */
    "@container (min-width:560px){.vk-yeni .vk-serit .vk-kim{flex:1 1 150px;min-width:0}.vk-yeni .vk-serit .vk-ad{min-width:0}" +
    ".vk-yeni .vk-serit .vk-ad small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}" +
    ".vk-yeni .vk-ozet{border-bottom:0;padding:2px 2px 10px}" +
    ".vk-yeni .vk-bol,.vk-yeni .vk-bol:last-of-type,.vk-yeni .vk-iki .vk-bol:last-of-type{padding:0;border:1px solid var(--line,#d6e1ea);border-radius:11px;overflow:hidden;background:var(--card,#fff);margin:0 0 10px}" +
    ".vk-yeni .vk-bas{opacity:1;margin:0;padding:7px 12px;min-height:34px;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;letter-spacing:.08em;" +
      "background:#e9eef2;color:#3d5868;border-bottom:1px solid #d6e1ea}" +
    ".vk-yeni .vk-bas small{letter-spacing:0;text-transform:none;font-weight:500;font-size:12.5px}" +
    ".vk-yeni .vk-bol[data-ton=is] .vk-bas{background:#e1ecf6;border-color:#cfdeec;color:#2d5270}" +
    ".vk-yeni .vk-bol[data-ton=kay] .vk-bas{background:#f6ebd6;border-color:#eadcc0;color:#6b4e1c}" +
    ".vk-yeni .vk-bol[data-ton=kisi] .vk-bas{background:#dff0e5;border-color:#cbe4d4;color:#2a5a3c}" +
    ".vk-yeni .vk-bol[data-ton=hedef] .vk-bas{background:#ebe6f6;border-color:#dbd3ee;color:#4d3f78}" +
    ".vk-yeni .vk-ic{padding:9px 12px 10px}" +
    ".vk-yeni .vk-tbl th{opacity:1;color:var(--ink-3,#6b7f8c);font-weight:500;font-size:12.5px;text-transform:none;letter-spacing:0}" +
    ".vk-yeni .vk-tbl td{padding:5px 6px 5px 0;border-top:1px solid var(--line,#e3ebf1)}" +
    ".vk-yeni .vk-alt{opacity:1;color:var(--ink-3,#6b7f8c);font-size:13px;margin-top:2px}" +
    "@container (min-width:720px){.vk-yeni .vk-iki{gap:0 12px}}";
  /* koyu eski saha ekranı (index.html) dışındaki her sayfada yeni görünüm */
  if(!document.getElementById("scr-app")) document.documentElement.classList.add("vk-yeni");
  document.head.appendChild(s);
}

/* Kartı bir kaba çizer. sb: supabase istemcisi, hedef: DOM elemanı. */
function ac(sb, shiftId, hedef, bitti){
  stil();
  hedef.innerHTML = '<div class="vk-bos">Yükleniyor…</div>';
  return Promise.resolve(sb.rpc("vardiya_karti", {p_shift: shiftId}))
    .then(function(r){
      if(r.error){
        hedef.innerHTML = '<div class="vk-bos">Kart okunamadı: ' +
          esc(r.error.message) + '</div>';
        return null;
      }
      hedef.innerHTML = ciz(r.data);
      kontrolDurumu(sb, shiftId, hedef);
      sahaDurumu(sb, shiftId, hedef);
      /* sürüm 95 · 271: Genel bakış ve saha uygulamasında kartın sol altında "Kuyu ve hedef" */
      if(window.VKART_HEDEF) hedefDurumu(sb, shiftId, hedef);
      if(typeof bitti === "function") bitti(r.data);
      return r.data;
    })
    .catch(function(e){
      hedef.innerHTML = '<div class="vk-bos">Kart okunamadı: ' +
        esc(e && e.message || e) + '</div>';
      return null;
    });
}

/* ============================================================
   Sürüm 90 · 226: ön kontrol uygunsuzluğunu ŞEF kapatır —
   "Giderildi" + kısa not. Kapanınca rozetten ve Dikkat şeridinden
   düşer; kartta yeşil "giderildi · not · tarih" kalır. Yöneticide
   "Gördüm" düğmesi yok (Tayfun: "Şefin giderildi yazması olsun").
   ============================================================ */
function kdStil(){
  if(document.getElementById("vk-gid-stil")) return;
  var st = document.createElement("style"); st.id = "vk-gid-stil";
  st.textContent = ".vk-gid{margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13.5px}" +
    ".vk-gid.ok{color:#1f7a4d;font-weight:600}.vk-gid.bek{color:inherit;opacity:.8}" +
    ".vk-gid input{flex:1;min-width:200px;padding:7px 10px;border:1px solid rgba(0,0,0,.2);border-radius:8px;font:inherit}" +
    ".vk-gbtn{border:0;border-radius:8px;padding:8px 14px;background:#1f7a4d;color:#fff;font-weight:700;cursor:pointer;font:inherit;font-weight:700}" +
    ".vk-gbtn[disabled]{opacity:.6}.vk-glnk{border:0;background:none;color:inherit;text-decoration:underline;cursor:pointer;font:inherit;padding:0}" +
    ".vk-gmsg{flex-basis:100%;color:#b3261e;font-size:13px}.vk-gmsg:empty{display:none}" +
    ".vk-kontrol.giderildi{border-left-color:#1f7a4d}";
  document.head.appendChild(st);
}
function zm(t){ return (window.SP && SP.zamanYaz) ? SP.zamanYaz(t, {yilsiz:1, bos:""}) : ""; }
/* Sürüm 91 · 236: vardiyayı kim girdi, şef kontrolü nerede, kim onayladı. */
var SAHA_D = {yaziliyor:"Tablette yazılıyor (gönderilmedi)", bekliyor:"Şef kontrolü bekliyor", geri:"Sondöre geri gönderildi", onaylandi:"Şef onayladı"};
function sahaDurumu(sb, id, hedef){
  Promise.resolve(sb.rpc("vardiya_saha_durumu", {p_shift:id})).then(function(r){
    var d = r && !r.error && r.data; if(!d) return;
    if(!d.sondor && !d.onay_kim) return;              /* eski düzen: şefin girdiği vardiya, ek bilgi yok */
    var ust = hedef.querySelector(".vk-ust.vk-serit"); if(!ust || hedef.querySelector(".vk-saha")) return;
    if(!document.getElementById("vk-saha-stil")){
      var st = document.createElement("style"); st.id = "vk-saha-stil";
      st.textContent = ".vk-saha{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 2px;font-size:13.5px}" +
        ".vk-saha span{padding:3px 9px;border-radius:99px;background:rgba(0,0,0,.06)}.vk-saha .bek{background:#dbe9f5;color:#0f3557}" +
        ".vk-saha .geri{background:#fde7c7;color:#5a3207}.vk-saha .ok{background:#dcefe4;color:#1d5e3c}.vk-saha i{font-style:normal;opacity:.8}";
      document.head.appendChild(st);
    }
    var sinif = d.durum === "onaylandi" ? "ok" : (d.durum === "geri" ? "geri" : "bek");
    var h = (d.sondor ? '<span>Giren: <b>' + esc(d.sondor) + '</b> · kule tableti</span>' : '') +
      (d.sondor || d.durum !== "onaylandi" ? '<span class="' + sinif + '">' + esc(SAHA_D[d.durum] || d.durum) +
        (d.durum === "onaylandi" && d.sef ? ' · ' + esc(d.sef) : '') + (d.sef_at && d.durum !== "bekliyor" ? ' · ' + esc(zm(d.sef_at)) : '') + '</span>' : '') +
      (d.onay_kim ? '<span class="ok">İşverene açan: ' + (d.onay_kim === "sef" ? 'şantiye şefi' : 'yönetici') + (d.onaylayan ? ' · ' + esc(d.onaylayan) : '') + '</span>' : '') +
      (d.sef_not && d.durum !== "onaylandi" ? '<i>Şefin notu: “' + esc(d.sef_not) + '”</i>' : '');
    ust.insertAdjacentHTML("afterend", '<div class="vk-saha">' + h + '</div>');
  }, function(){});
}
function kontrolDurumu(sb, id, hedef){
  var ks = hedef.querySelector(".vk-kontrol"); if(!ks) return;
  Promise.resolve(sb.rpc("on_kontrol_durumu", {p_shift:id})).then(function(r){
    if(!r || r.error || !r.data) return;
    kdStil(); kdCiz(sb, id, ks, r.data, false);
  }, function(){});
}
function kdCiz(sb, id, ks, d, duzelt){
  var eski = ks.querySelector(".vk-gid"); if(eski) eski.remove();
  var g = d.giderildi, h = "";
  ks.classList.toggle("giderildi", !!g);
  if(g && !duzelt) h = '<div class="vk-gid ok">✓ Giderildi · ' + esc(g.kim || "şef") + (g.zaman ? ' · ' + esc(zm(g.zaman)) : '') + ' — “' + esc(g.not) + '”' +
    (d.sef ? ' <button type="button" class="vk-glnk" data-vkg="duz">notu düzelt</button>' : '') + '</div>';
  else if(d.sef) h = '<div class="vk-gid"><input class="vk-gnot" maxlength="500" value="' + esc(g ? g.not : "") + '" placeholder="Ne yapıldı? (ör. yağ ve su tamamlandı)" aria-label="Giderildi notu">' +
    '<button type="button" class="vk-gbtn" data-vkg="kaydet">Giderildi</button><span class="vk-gmsg" role="alert"></span></div>';
  else if(!d.goruldu) h = '<div class="vk-gid bek">Şantiye şefinin “Giderildi” demesi bekleniyor.</div>';
  if(h) ks.insertAdjacentHTML("beforeend", h);
  var b = ks.querySelector("[data-vkg]");
  if(b) b.addEventListener("click", function(e){
    e.stopPropagation();
    if(b.dataset.vkg === "duz"){ kdCiz(sb, id, ks, d, true); var i = ks.querySelector(".vk-gnot"); if(i) i.focus(); return; }
    var not = (ks.querySelector(".vk-gnot").value || "").trim(), m = ks.querySelector(".vk-gmsg");
    if(!not){ m.textContent = "Ne yapıldığını kısaca yazın."; return; }
    b.disabled = true;
    Promise.resolve(sb.rpc("on_kontrol_giderildi", {p_shift:id, p_not:not})).then(function(r){
      b.disabled = false;
      if(r.error){ m.textContent = r.error.message; return; }
      kdCiz(sb, id, ks, r.data, false);
      try{ document.dispatchEvent(new CustomEvent("vk-giderildi", {detail:{id:id}})); }catch(x){}
    });
  });
}

/* ============================================================
   Sürüm 95 · 271 · KUYU VE HEDEF
   ============================================================
   Tayfun: "Ayrı hedef diye bir başlık istemiyorum. Kuyu kartlarında,
   grafiklerde, analizlerde, hatta vardiya kartlarında…" · "Hedeflenen
   tarihte bitmesi için günlük yapılması gereken min delgi de yazsın
   sürekli." · "Hız artırılması gerekiyor gibi bir yorum da çıkabilir
   üstüne gelince." · Vardiya kartında sol altta (3D). İşveren görmez
   (sunucu işverene boş döner).
   Veri: vardiya_kuyu_hedef(p_shift), kuyu_hedef_durum(p_project).
   ============================================================ */
var HK = {};                       /* well_id → hedef durumu (ipucu için) */
function t1(n){ return Number(n || 0).toLocaleString("tr-TR", {maximumFractionDigits:1}); }
function gg(s){ return s ? String(s).slice(8, 10) + "." + String(s).slice(5, 7) : "—"; }
function hedefSinif(h){ return h.durum === "yetisir" || h.durum === "tamam" ? "ok" : (h.durum === "geride" || h.durum === "gecti") ? "risk" : "not"; }
function kalanGunYazi(h){
  var n = Number(h.kalan_gun);
  if(n <= 0) return "tarih geçti";
  if(n === 1) return "bugün son gün";
  return n + " gün kaldı";
}
/* 106.12: "günde en az" uçuksa (son hızın, en az 10 m'nin, üç katından fazla) rakam yazılmaz: "bu hızla yetişmez".
   Aynı eşik 106.10'da Analizler ve Dikkat şeridine konmuştu (sunucuda gunluk_dikkat). */
function hedefUcuk(h){ return !!h && h.enaz != null && (h.durum === "geride" || h.durum === "hizsiz") && Number(h.enaz) > 3 * Math.max(Number(h.hiz) || 0, 10); }
/* üstüne gelince çıkan yorum */
function hedefIpucu(h, o){
  o = o || {};
  var ilk = gg(h.hedef), hizY = h.hiz_kaynak === "ortalama" ? "Kuyunun ortalaması" : "Son 7 gün";
  if(h.durum === "tamam") return '<span class="t ok">✓ Planlanan derinliğe ulaşıldı</span>Hedef ' + ilk + '; kuyu planlanan ' + t1(h.planlanan) + ' m\'ye indi.';
  if(h.durum === "plansiz") return '<span class="t">Hedef ' + ilk + '</span>Planlanan derinlik girilmemiş; günde en az kaç metre gerektiği hesaplanamıyor.';
  if(h.durum === "gecti") return '<span class="t risk">⚠ Hedef tarihi geçti</span>' + ilk + ' geçti; kalan <b>' + t1(h.kalan) + ' m</b>. Yeni hedef tarihini yönetici girer (Analizler › Kuyular).';
  var bas = (Number(h.kalan_gun) === 1 ? 'Hedef bugün (' + ilk + ')' : ilk + '\'e <b>' + h.kalan_gun + ' gün</b> ' + (h.durum === "geride" ? 'kaldı' : 'var')) +
            '; kalan <b>' + t1(h.kalan) + ' m</b> için günde <b>en az ' + t1(h.enaz) + ' m</b> ';
  if(hedefUcuk(h)) return '<span class="t risk">⚠ Hedef bu hızla yetişmez</span>' + (Number(h.kalan_gun) === 1 ? 'Hedef bugün (' + ilk + ')' : ilk + '\'e <b>' + h.kalan_gun + ' gün</b> kaldı') +
    '; kalan <b>' + t1(h.kalan) + ' m</b>.' + (h.hiz != null ? ' ' + hizY + ' <b>' + t1(h.hiz) + ' m/gün</b>.' : '') + ' Hedef tarihi gözden geçirilmeli (Analizler › Kuyular).' +
    (h.ariza_gun ? '<br>Kule <b>' + h.ariza_gun + ' gündür arızada</b>.' : '');
  if(h.durum === "hizsiz") return '<span class="t">Hedef ' + ilk + '</span>' + bas + 'gerekiyor. Hız henüz hesaplanamıyor (en az iki gün delgi gerekir).';
  if(h.durum === "yetisir") return '<span class="t ok">✓ Hedef tarihe yetişiyor</span>' + bas + 'yeter. ' + hizY + ' <b>' + t1(h.hiz) + ' m/gün</b>' +
    (o.tahminYok || !h.tahmin ? '.' : ' → bu hızla ~' + gg(h.tahmin) + '\'de biter.');
  var art = Number(h.hiz) > 0 ? Math.round((Number(h.enaz) / Number(h.hiz) - 1) * 100) : null;
  return '<span class="t risk">⚠ Hız artırılmalı</span>' + bas + 'gerekiyor. ' + hizY + ' <b>' + t1(h.hiz) + ' m/gün</b>' +
    (art != null ? ' — hız <b>%' + art + '</b> artmalı.' : ' — son günlerde delgi yok.') +
    (h.ariza_gun ? '<br>Kule <b>' + h.ariza_gun + ' gündür arızada</b>' + (h.ariza_oncesi ? '; arızadan önce günde en az <b>' + t1(h.ariza_oncesi) + ' m</b> yetiyordu.' : '.') : '');
}
/* tek satır: "hedef 27.12 · günde en az 13,9 m ⚠" (Genel bakış kuyu satırı, Analizler) */
function hedefKisa(h, o){
  if(!h || !h.hedef) return "";
  HK[h.well_id] = h; hipStil();
  var c = hedefSinif(h), yz;
  if(h.durum === "tamam") yz = "✓ planlanan derinlik";
  else if(h.durum === "gecti") yz = "geçti · kalan " + t1(h.kalan) + " m ⚠";
  else if(h.durum === "plansiz") yz = "plan yok";
  else if(hedefUcuk(h)) yz = "bu hızla yetişmez · " + t1(h.kalan) + " m kaldı ⚠";
  else yz = "günde en az " + t1(h.enaz) + " m" + (c === "risk" ? " ⚠" : "");
  /* o.tarihsiz: tarih yanında ayrıca yazılıyor (Analizler) */
  if(!(o && o.tarihsiz)) yz = "hedef " + gg(h.hedef) + (h.durum === "gecti" ? " " : " · ") + yz;
  return '<small class="kh-s ' + c + '" data-hw="' + esc(h.well_id) + '"' + (o && o.tahminYok ? ' data-ht="1"' : '') + '>' + esc(yz) + '</small>';
}
/* vardiya kartı bölümü (sol altta) */
function hedefBolum(h){
  var der = Number(h.derinlik || 0), pl = Number(h.planlanan || 0), oran = pl > 0 ? Math.min(100, der / pl * 100) : null;
  var ust = '<div class="kh-sat"><span>' + esc(h.kod) + ' derinliği</span><b>' + t1(der) + (pl ? ' / ' + t1(pl) + ' m' + (oran != null ? ' · %' + Math.round(oran) : '') : ' m') + '</b></div>' +
    (oran != null ? '<div class="kh-bar"><i style="width:' + oran + '%"></i></div>' : '');
  if(!h.hedef){
    return ust + '<div class="kh-yok">Hedef bitiş tarihi girilmemiş. ' +
      '<a href="analiz.html?sekme=kuyular&amp;proje=' + esc(h.project_id || "") + '">Analizler › Kuyular\'da gir →</a></div>';
  }
  HK[h.well_id] = h;
  var c = hedefSinif(h), sonuc = {yetisir:'<span class="ok">✓ hedef tarihe yetişir</span>', geride:'<span class="risk">⚠ hız artırılmalı</span>',
    gecti:'<span class="risk">⚠ hedef tarihi geçti</span>', tamam:'<span class="ok">✓ planlanan derinliğe ulaşıldı</span>',
    hizsiz:'hız henüz hesaplanamıyor', plansiz:'planlanan derinlik yok'}[h.durum] || '';
  var ucuk = hedefUcuk(h); if(ucuk) sonuc = '<span class="risk">⚠ hedef bu hızla yetişmez</span>';
  var enaz = ucuk ? 'yetişmez' : h.enaz != null ? t1(h.enaz) + ' m' : (h.durum === "tamam" ? '—' : h.durum === "gecti" ? t1(h.kalan) + ' m kaldı' : '—');
  return ust +
    '<div class="kh-uc">' +
      '<div><span>Hedef bitiş</span><b>' + trd(h.hedef) + '</b><small>' + kalanGunYazi(h) + '</small></div>' +
      '<div class="kh-enaz ' + (ucuk ? 'risk' : c) + '" data-hw="' + esc(h.well_id) + '" tabindex="0"><span>Günde en az</span><b>' + enaz + '</b></div>' +
      '<div><span>' + (h.hiz_kaynak === "ortalama" ? 'Kuyu ortalaması' : 'Son 7 gün') + '</span><b>' + (h.hiz != null ? t1(h.hiz) + ' m/gün' : '—') + '</b>' +
        '<small>' + (h.tahmin && h.durum !== "tamam" ? 'bu hızla ~' + gg(h.tahmin) : '&nbsp;') + '</small></div>' +
    '</div>' +
    '<div class="kh-alt">bu vardiya <b>' + t1(h.vardiya_m) + ' m</b>' + (sonuc ? ' · ' + sonuc : '') + '</div>';
}
function hedefDurumu(sb, id, hedef){
  Promise.resolve(sb.rpc("vardiya_kuyu_hedef", {p_shift:id})).then(function(r){
    var h = r && !r.error && r.data; if(!h || h.bitti) return;
    var sol = hedef.querySelector(".vk-sol"); if(!sol) return;
    hipStil();
    var eski = sol.querySelector(".kh-bol"); if(eski) eski.remove();
    sol.insertAdjacentHTML("beforeend", '<div class="vk-bol kh-bol" data-ton="hedef" style="order:99"><div class="vk-bas">Kuyu ve hedef <small>· bugün itibarıyla</small></div>' +
      '<div class="vk-ic">' + hedefBolum(h) + '</div></div>');
  }, function(){});
}
var HIP_EKLI = false;
function hipStil(){
  if(HIP_EKLI) return; HIP_EKLI = true;
  var s = document.createElement("style");
  s.textContent =
    ".kh-s{display:block;margin-top:4px;font-size:11.5px;font-weight:600;line-height:1.35;color:#14708f;width:max-content;max-width:100%;white-space:normal;cursor:help}" +
    ".kh-s.risk{color:#c2412d}.kh-s.not{color:inherit;opacity:.75}" +
    ".kh-bol{background:rgba(20,112,143,.07);border-radius:10px;padding:10px 12px !important;margin-top:8px;border-bottom:0 !important}" +
    ".kh-bol .vk-bas small{font-weight:500;text-transform:none;letter-spacing:0;opacity:.7}" +
    /* 106.8: yeni görünümde hedef kutusu öbür kutularla aynı çerçevede */
    ".vk-yeni .kh-bol{background:var(--card,#fff);border-radius:11px;padding:0 !important;margin:0 0 10px;border:1px solid var(--line,#d6e1ea) !important}" +
    ".kh-sat{display:flex;justify-content:space-between;gap:8px;font-size:13px}" +
    ".kh-bar{height:7px;border-radius:4px;background:rgba(128,128,128,.22);overflow:hidden;margin:5px 0 10px}.kh-bar i{display:block;height:100%;background:#5a7a96;border-radius:4px}" +
    ".kh-uc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;font-size:12.5px}" +
    ".kh-uc>div{display:flex;flex-direction:column;gap:1px;min-width:0}.kh-uc span{opacity:.75}.kh-uc b{font-size:15px}.kh-uc small{opacity:.75}" +
    ".kh-enaz{border-radius:8px;padding:6px 8px;cursor:help;background:rgba(128,128,128,.12)}.kh-enaz b{font-size:18px}" +
    ".kh-enaz.ok{background:rgba(47,143,91,.13)}.kh-enaz.ok b{color:#2f8f5b}.kh-enaz.risk{background:rgba(194,65,45,.12)}.kh-enaz.risk b{color:#c2412d}" +
    ".kh-alt{margin-top:8px;font-size:12.5px}.kh-alt .ok{color:#2f8f5b;font-weight:600}.kh-alt .risk{color:#c2412d;font-weight:600}" +
    ".kh-yok{font-size:12.5px;opacity:.85}" +
    ".h-ip{position:absolute;z-index:90;max-width:340px;background:#16263a;color:#e9eef3;font-size:13px;line-height:1.5;padding:10px 12px;border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.3);pointer-events:none}" +
    ".h-ip b{color:#fff}.h-ip .t{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:5px;color:#c9d6e2}" +
    ".h-ip .t.ok{color:#7fd4a2}.h-ip .t.risk{color:#ffb199}";
  document.head.appendChild(s);
  var goster = function(e){
    var el = e.target && e.target.closest && e.target.closest("[data-hw]"); if(!el) return;
    var h = HK[el.getAttribute("data-hw")]; if(!h) return;
    var p = document.getElementById("h-ip");
    if(!p){ p = document.createElement("div"); p.id = "h-ip"; p.className = "h-ip"; p.setAttribute("role", "tooltip"); document.body.appendChild(p); }
    p.innerHTML = hedefIpucu(h, {tahminYok: el.getAttribute("data-ht") === "1"}); p.hidden = false;
    var r = el.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
    p.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - w - 8)) + "px";
    p.style.top = (r.bottom + scrollY + 8) + "px";
  };
  var gizle = function(e){
    var el = e.target && e.target.closest && e.target.closest("[data-hw]"); if(!el) return;
    var p = document.getElementById("h-ip"); if(p) p.hidden = true;
  };
  document.addEventListener("mouseover", goster); document.addEventListener("focusin", goster);
  document.addEventListener("mouseout", gizle); document.addEventListener("focusout", gizle);
}

/* sürüm 95.1: Analizler'deki hedef grafiklerinde satıra gelince aynı yorum */
function hedefKaydet(l){ hipStil(); (l || []).forEach(function(h){ if(h && h.well_id) HK[h.well_id] = h; }); }
return { ciz: ciz, yan: yan, ac: ac, stil: stil, hedefKisa: hedefKisa, hedefIpucu: hedefIpucu, hedefKaydet: hedefKaydet };
})();
