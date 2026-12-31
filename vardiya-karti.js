/* ============================================================
   VARDİYA KARTI · yeni görünüm (sürüm 106.6 · 323)
   ============================================================
   Tayfun (22 Aralık): "vardiya kartının arayüzü şekli bütün panellerde
   aynı ya da görsel olarak birbirine çok yakın olması gerekiyor."
   Şimdilik yalnız şef paneli kullanıyor; yönetici ve işveren paneli
   kendi çalışmalarında bu dosyaya geçecek (kart.js o gün kalkar).

   Kutu içleri beyaz, başlık şeridi konunun renginde: iş mavi, kaynak bej,
   ekip yeşil, kuyu ve hedef lila, diğerleri gri. Kutuların sırası her
   rolde aynıdır; role göre yalnız düğmeler ve `gizle` ile verilen
   kutular değişir.

   VKART2.ciz({k, e, h, durum, dugme, sayac, not, ust, alt, geri, saatler, kim, sebepAd, gizle})
     k  vardiya_karti(p_shift)        e  sef_vardiya_ek(p_shift) (yoksa {})
     h  vardiya_kuyu_hedef(p_shift)   durum ["bek","Kontrol bekliyor"]
   Sayfanın renk değişkenlerini kullanır (app.css); kendi biçimi .vn-*.
   ============================================================ */
window.VKART2 = (function(){
"use strict";
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]; }); }
function tl(n, d){ d = d === undefined ? 2 : d; return Number(n || 0).toLocaleString("tr-TR", {minimumFractionDigits:d, maximumFractionDigits:d}); }
function sayi(n){ n = Number(n || 0); return tl(n, n % 1 ? 2 : 0); }
function trd(s){ if(!s) return "—"; var p = String(s).slice(0, 10).split("-"); return p[2] + "." + p[1] + "." + p[0]; }
function sa(h){ h = Math.round(Number(h || 0) * 10) / 10; return tl(h, h % 1 ? 1 : 0) + " sa"; }
var GOREV = {sondor:"sondör", yardimci:"yardımcı", sondor_yardimcisi:"sondör yardımcısı", formen:"formen", sofor:"şoför", santiye_sefi:"şantiye şefi", asci:"aşçı", alt_eleman:"alt eleman"};
var OP_AD = {delgi:"Delgi", muhafaza:"Muhafaza", bekleme:"Bekleme", ariza:"Arıza", nakliye:"Nakliye", tasima:"Taşıma", takim:"Takım çekme / indirme", temizlik:"Kuyu temizliği",
  kuyu_bitimi:"Kuyu bitimi", manevra:"Manevra", kuyu_hazirlik:"Kuyu hazırlığı", bakim:"Bakım", diger:"Diğer"};
var OP_SEBEP = {operasyonel:"Yüklenici kaynaklı", operasyonel_degil:"Operasyonel değil", yuk_ekip:"Ekip / personel eksik", yuk_yakit:"Yakıt bitti", yuk_malzeme:"Malzeme / takım bekleniyor", yuk_arac:"Araç / servis bekleniyor",
  musteri:"Yer teslimi / talimat", su:"Su temini", malzeme:"İşverenin malzemesi", hava:"Hava koşulları", yol:"Yol / erişim", diger:"Diğer sebep", kuyu_sonu:"Kuyu sonu", kuyu_iptali:"Kuyu iptali"};
var KUYU_DURUM = {kuyu_sonu:"Kuyu sonu", kuyu_iptali:"Kuyu iptali"};
var HEDEF = {geride:["yok","Hedefin altında"], yetisir:["ok","Hedefte"], gecti:["yok","Hedef tarihi geçti"], tamam:["ok","Derinliğe ulaşıldı"], hizsiz:["n","Hız henüz belli değil"], plansiz:["n","Planlanan derinlik yok"]};

function dk(s){ var m = /^(\d{1,2}):(\d{2})/.exec(String(s || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
/* 106.8 · d: "N düzeltme" yazmakla kalmaz, neyin değiştiğini de söyler (kart.js · izIc ile aynı kural) */
var DEGISEN = {tarih:"Tarih", vardiya:"Vardiya", mazot:"Mazot", matkap:"Matkap", form_no:"Form no", kuyu:"Kuyu", kuyu_durumu:"Kuyu durumu", metraj:"Metraj", manevra:"Manevra",
  motor_sayac:"Motor sayacı", kule:"Kule", malzeme:"Malzeme", kaldirildi:"Kayıt", not:"Not", sondor:"Sondör", kontrol:"Ön kontrol"};
function degerYaz(x){ return x == null || x === "" ? "—" : Array.isArray(x) ? x.length + " satır" : typeof x === "object" ? "değişti" : String(x); }
function duzeltmeIc(k){
  return (k.duzeltmeler || []).map(function(x){
    var deg = x.degisenler || {};
    var l = Object.keys(deg).map(function(a){ var v = deg[a] || {};
      if(a === "sebep") return "";
      if(a === "manevra" || a === "operasyon") return (a === "manevra" ? "Manevra" : "Operasyonlar") + ": " + (v.eski || []).length + " satır → " + (v.yeni || []).length + " satır";
      if(a === "metraj") return "Metraj: " + tl(v.eski) + " m → " + tl(v.yeni) + " m";
      if(a === "ekip"){ var es = v.eski || [], ye = v.yeni || [], c = es.filter(function(q){ return ye.indexOf(q) < 0; }), g = ye.filter(function(q){ return es.indexOf(q) < 0; });
        return "Ekip: " + [c.length ? "çıkan " + esc(c.join(", ")) : "", g.length ? "giren " + esc(g.join(", ")) : ""].filter(Boolean).join(" · "); }
      if(a === "zincir") return "Önceki vardiyanın düzeltmesiyle metreler " + (Number(v.yeni) > 0 ? "+" : "") + tl(v.yeni) + " m kaydı";
      return esc(DEGISEN[a] || a) + ": " + esc(degerYaz(v.eski)) + " → " + esc(degerYaz(v.yeni)); }).filter(Boolean);
    if(deg.sebep) l.push("Sebep: " + esc(typeof deg.sebep === "object" ? degerYaz(deg.sebep.yeni) : deg.sebep));
    return '<li><small>' + esc(window.SP && SP.zamanYaz ? SP.zamanYaz(x.ne_zaman) : trd(x.ne_zaman)) + (x.kim ? ' · ' + esc(x.kim) : '') + '</small>' + (l.length ? '<span>' + l.join(" · ") + '</span>' : '') + '</li>'; }).join("");
}
/* Delginin kendi saati yok; manevralardan çıkar (kart.js · delgiAraliklari ile aynı kural). Bir delgi satırına, kendinden önceki saatli işin
   bitişi ile sonraki saatli işin başlangıcı arasındaki manevralar yazılır. Gece vardiyasında saatler vardiyanın ilk saatine göre sıralanır. */
function delgiSaatleri(k){
  var ops = k.operasyonlar || [], mv = (k.manevralar || []).filter(function(r){ return r.bas && r.bit; }), sonuc = {};
  if(!mv.length) return sonuc;
  var hepsi = []; ops.forEach(function(o){ if(o.bas) hepsi.push(dk(o.bas)); }); mv.forEach(function(r){ hepsi.push(dk(r.bas)); });
  hepsi = hepsi.filter(function(x){ return x != null; }); if(!hepsi.length) return sonuc;
  var ogle = hepsi.filter(function(x){ return x >= 720; }), sabah = hepsi.filter(function(x){ return x < 720; }), vd = String(k.vardiya || "").toLocaleLowerCase("tr");
  var gece = ogle.length && sabah.length && (vd ? (vd.indexOf("gece") >= 0 || vd === "2") : Math.min.apply(null, ogle) >= 960);
  var taban = gece ? Math.min.apply(null, ogle) : Math.min.apply(null, hepsi), g = function(s){ var x = dk(s); return x == null ? null : (x < taban ? x + 1440 : x); };
  ops.forEach(function(o, i){
    if(o.tur !== "delgi" || (o.bas && o.bit)) return;
    var alt = null, ust = null, j;
    for(j = i - 1; j >= 0; j--) if(ops[j].tur !== "delgi" && ops[j].bit){ alt = g(ops[j].bit); break; }
    for(j = i + 1; j < ops.length; j++) if(ops[j].tur !== "delgi" && ops[j].bas){ ust = g(ops[j].bas); break; }
    var ic = mv.filter(function(r){ return (alt == null || g(r.bas) >= alt) && (ust == null || g(r.bit) <= ust); }); if(!ic.length) return;
    var bas = ic[0], son = ic[0]; ic.forEach(function(r){ if(g(r.bas) < g(bas.bas)) bas = r; if(g(r.bit) > g(son.bit)) son = r; });
    sonuc[i] = {bas:bas.bas, bit:son.bit, saat:(g(son.bit) - g(bas.bas)) / 60};
  });
  return sonuc;
}
/* delgi · duruş · diğer (kart.js ile aynı hesap: delgi manevra aralıklarından; vardiya 12 saat) */
function zaman(k){
  var d = null, r = 0, g = 0;
  (k.manevralar || []).forEach(function(m){ var a = dk(m.bas), z = dk(m.bit); if(a == null || z == null) return; d = (d || 0) + (z - a + (z < a ? 1440 : 0)) / 60; });
  (k.operasyonlar || []).forEach(function(o){ var s = Number(o.saat || 0); if(!s || o.tur === "delgi") return; if(o.tur === "bekleme" || o.tur === "ariza") r += s; else g += s; });
  if(d == null) d = Number(k.metraj || 0) > 0 ? Math.max(12 - r - g, 0) : 0;
  return {delgi:d, durus:r, diger:g, top:Math.max(12, d + r + g)};
}
/* ön kontrol: uygunsuz maddeler ve şefin / sondörün açıklaması (notun sonuna "Kontrol: …" diye gömülü gelir) */
function kontrol(k){
  var not = k["not"] ? String(k["not"]) : "", acik = "", ki = not.lastIndexOf("Kontrol: "), adlar = k.kontrol && typeof k.kontrol === "object" ? Object.keys(k.kontrol) : [];
  var sorun = adlar.filter(function(x){ return !k.kontrol[x]; });
  if(sorun.length && (ki === 0 || (ki > 0 && not.slice(ki - 3, ki) === " | "))){ acik = not.slice(ki + 9).trim(); not = ki === 0 ? "" : not.slice(0, ki - 3).trim(); }
  return {adlar:adlar, sorun:sorun, acik:acik, not:not};
}
function kutu(ad, konu, ic, ek, id){ return '<section class="vn-kutu vn-' + konu + '"' + (id ? ' id="' + id + '"' : '') + '><h4>' + esc(ad) + (ek ? '<em>' + ek + '</em>' : '') + '</h4><div class="vn-ic">' + ic + '</div></section>'; }
function bos(t){ return '<small>' + t + '</small>'; }

function manevraIc(k){
  var l = k.manevralar || []; if(!l.length) return bos("Bu vardiyada manevra yok" + (k.ilerleme_yok ? ": " + esc(k.ilerleme_yok.ad || "") + (k.ilerleme_yok["not"] ? " · " + esc(k.ilerleme_yok["not"]) : "") : "") + ".");
  return '<table class="vn-t"><tr><th>#</th><th>Saat</th><th>Metre aralığı</th><th class="r">m</th><th class="r">Çap</th></tr>' + l.map(function(m){
    return '<tr><td>' + m.seq + '</td><td>' + (m.bas ? esc(m.bas + "–" + (m.bit || "")) : bos("—")) + '</td><td>' + sayi(m.from_m) + ' → ' + sayi(m.to_m) + '</td><td class="r"><b>' + sayi(m.metre) + '</b></td><td class="r">' + esc(m.cap || "") + '</td></tr>'; }).join("") + '</table>';
}
function operasyonIc(k, sebepAd){
  var l = k.operasyonlar || [], D = delgiSaatleri(k), top = 0;
  if(!l.length) return {ic:bos("Operasyon yazılmamış."), top:0};
  var h = '<table class="vn-t vn-op">' + l.map(function(o, i){
    if(D[i]) o = Object.assign({}, o, D[i]);
    top += Number(o.saat || 0);
    var ad = o.sebep ? ((sebepAd && sebepAd(o.sebep)) || o.sebep) : ""; if(ad === o.sebep) ad = OP_SEBEP[o.sebep] || ad;
    var ek = [ad, (o.from_m != null || o.to_m != null) ? sayi(o.from_m) + "–" + sayi(o.to_m) + " m" : "", o.cap || "", o.otomatik ? "arıza kaydından" : (o["not"] || "")].filter(Boolean).join(" · ");
    return '<tr class="t-' + esc(o.tur) + '"><td>' + (o.bas ? esc(o.bas + "–" + (o.bit || "")) : bos("—")) + '</td><td><b>' + esc(OP_AD[o.tur] || o.tur) + '</b>' + (ek ? '<br><small>' + esc(ek) + '</small>' : '') + '</td><td class="r">' + (Number(o.saat) ? sa(o.saat) : "") + '</td></tr>'; }).join("") + '</table>';
  return {ic:h, top:top};
}
function hedefIc(h, k){
  if(h && h.bitti) return {ic:bos("Kuyu tamamlandı."), ek:""};   /* 106.36 */
  if(!h || !h.hedef) return {ic:bos("Bu kuyuya hedef bitiş tarihi girilmemiş."), ek:""};
  var d = HEDEF[h.durum] || ["n", h.durum], kg = Number(h.kalan_gun);
  /* 106.12: uçuk "günde en az" rakamı yazılmaz (kart.js hedefUcuk ile aynı eşik) */
  var ucuk = h.enaz != null && (h.durum === "geride" || h.durum === "hizsiz") && Number(h.enaz) > 3 * Math.max(Number(h.hiz) || 0, 10);
  if(ucuk) d = ["yok", "Bu hızla yetişmez"];
  return {ek:'<span class="vn-p ' + d[0] + '">' + esc(d[1]) + '</span>',
    ic:'<div class="vn-uc"><div><span>Günde en az</span><b' + (ucuk ? ' class="kotu"' : '') + '>' + (ucuk ? "yetişmez" : h.enaz != null ? tl(h.enaz, 1) + " m" : "—") + '</b></div><div><span>Son 7 gün</span><b class="' + (h.durum === "geride" ? "kotu" : h.durum === "yetisir" ? "iyi" : "") + '">' + (h.hiz != null ? tl(h.hiz, 1) + " m" : "—") +
        '</b></div><div><span>Bu vardiya</span><b>' + sayi(h.vardiya_m) + ' m</b></div></div>' +
      '<small class="vn-alt-s">Hedef bitiş ' + trd(h.hedef) + ' · ' + (kg > 0 ? kg + " gün kaldı" : "tarih geçti") + (h.planlanan != null ? ' · kalan ' + sayi(h.kalan) + ' m' : '') + (h.hiz_kaynak === "ortalama" ? ' · hız kuyunun ortalamasından' : '') +
        (h.ariza_gun ? ' · kulede ' + h.ariza_gun + ' gündür açık arıza var' : '') + '</small>'};
}

/* 106.7: değişim yazılmamış olsa da takılı matkap ve yaptığı metre görünür (unutulan değişim fark edilsin) */
function matkapIc(e){
  var l = (e.matkap || []).map(function(m){ return esc([m.cap, m.marka].filter(Boolean).join(" ")) + ' <b>' + (m.ne === "takildi" ? "takıldı" : "çıkarıldı") + '</b> · ' + sayi(m.metre) + ' m' + (m.ne === "cikarildi" && m.yapti != null ? ' <small>' + sayi(m.yapti) + ' m yaptı</small>' : ''); });
  if(!l.length) l.push(bos("Değişim yazılmamış."));
  if(e.takili){ var t = e.takili;
    l.push('<span id="vn-takili">Takılı: <b>' + esc([t.cap, t.marka].filter(Boolean).join(" ") || "matkap") + '</b><br><small>' + (t.kuyu ? esc(t.kuyu) + " kuyusunda " : "") + sayi(t.metre) + ' m\'de takıldı (' + trd(t.gun).slice(0, 5) + ')' + (t.yapti != null ? ' · bu vardiya sonunda ' + sayi(t.yapti) + ' m yaptı' : '') + '</small></span>'); }
  else if(e.takili === null) l.push(bos("Kulede takılı matkap görünmüyor."));
  return l.join("<br>");
}

function ciz(a){
  stil();
  var k = a.k || {}, e = a.e || {}, gizle = a.gizle || {}, d = a.durum, gece = /gece/i.test(String(k.vardiya || "")), z = zaman(k), kn = kontrol(k), man = k.manevralar || [];
  var alt = null, ust = null; man.forEach(function(m){ var f = Number(m.from_m), t = Number(m.to_m); if(alt == null || f < alt) alt = f; if(ust == null || t > ust) ust = t; });
  var h = '<div class="vn-kart">' + (a.geri || "") +
    '<header class="vn-bas ' + (gece ? "gece" : "gunduz") + '"><span class="vn-vr">' + (gece ? "☾ " : "☀ ") + esc(k.vardiya || "Vardiya") + '</span>' +
      '<div class="vn-ad"><h3>' + esc([k.makine, k.kuyu].filter(Boolean).join(" · ")) + (d ? ' <span class="vn-p ' + d[0] + '">' + esc(d[1]) + '</span>' : '') + '</h3><small>' + esc((a.kim || []).filter(Boolean).join(" · ")) + '</small></div>' +
      '<div class="vn-metre"><b>' + sayi(k.metraj) + ' m</b>' + (alt != null ? '<small>' + sayi(alt) + ' → ' + sayi(ust) + '</small>' : '') + '</div></header>' +
    '<div class="vn-govde">' +
      '<div class="vn-zaman" role="img" aria-label="Delgi ' + sa(z.delgi) + ', duruş ' + sa(z.durus) + ', diğer ' + sa(z.diger) + '"><div class="vn-cubuk"><i class="d" style="width:' + (z.delgi / z.top * 100).toFixed(1) + '%"></i><i class="r" style="width:' + (z.durus / z.top * 100).toFixed(1) +
        '%"></i><i class="g" style="width:' + (z.diger / z.top * 100).toFixed(1) + '%"></i></div><div class="vn-lej"><span class="d">Delgi ' + sa(z.delgi) + '</span><span class="r">Duruş ' + sa(z.durus) + '</span><span class="g">Diğer ' + sa(z.diger) + '</span></div></div>' +
      ((a.dugme || []).length ? '<div class="vn-dug" style="--n:' + a.dugme.length + '"><div>' + a.dugme.join("") + '</div>' + (a.sayac ? '<span class="vn-say">' + esc(a.sayac) + '</span>' : '') + '</div>' : '') + (a.dugmeNot ? '<div class="vn-dnot">' + esc(a.dugmeNot) + '</div>' : '') +
      (a.ust || "") +
      (kn.sorun.length ? '<div class="vn-uy" id="vn-kontrol"><b>⚠ Ön kontrolde uygunsuzluk:</b> ' + kn.sorun.map(esc).join(" · ") + (kn.acik ? '<br><small>Açıklama: ' + esc(kn.acik) + '</small>' : '') + '</div>' : '');
  var op = operasyonIc(k, a.sebepAd), hd = hedefIc(a.h, k), sol = [], sag = [];
  sol.push(kutu("Manevralar", "is", manevraIc(k), man.length ? man.length + " manevra · " + sayi(k.metraj) + " m" : ""));
  sol.push(kutu("Operasyonlar", "is", op.ic, op.top ? sa(op.top) : ""));
  if(!gizle.hedef && k.kuyu) sol.push(kutu("Kuyu ve hedef", "hedef", (k.kuyu_durumu ? '<b>' + esc(KUYU_DURUM[k.kuyu_durumu] || k.kuyu_durumu) + ' yazıldı</b><br>' : '') + hd.ic, hd.ek, "sf-k-hedef"));
  if(!gizle.kontrol) sol.push(kutu("Kontrol", "gri", kn.adlar.length ? "Vardiya öncesi kontrol " + (kn.adlar.length - kn.sorun.length) + " / " + kn.adlar.length + " uygun" : bos("Vardiya öncesi kontrol yazılmamış.")));
  if(kn.not) sol.push(kutu("Sondörün notu", "gri", esc(kn.not)));
  if(!gizle.mazot) sag.push(kutu("Mazot ve sayaç", "kay", '<b>' + (k.mazot != null ? sayi(k.mazot) + " lt" : "yazılmamış") + '</b><br>motor sayacı ' + (e.sayac != null ? (e.onceki_sayac != null ? tl(e.onceki_sayac, 1) + " → " : "") + tl(e.sayac, 1) : "yazılmamış") + (Number(k.motor_saat) > 0 ? ' <small>(' + tl(k.motor_saat, 1) + ' sa)</small>' : '')));
  if(!gizle.ekip) sag.push(kutu("Ekip", "kisi", (k.ekip || []).length ? k.ekip.map(function(p){ return esc(p.ad) + ' <small>' + esc(GOREV[p.gorev] || p.gorev || "") + '</small>'; }).join("<br>") : bos("Ekip yazılmamış.")));
  if(!gizle.matkap) sag.push(kutu("Matkap", "kay", matkapIc(e), a.matkapDugme || "", "vn-matkap"));
  if(!gizle.malzeme) sag.push(kutu("Malzeme", "kay", (k.malzeme || []).length ? k.malzeme.map(function(m){ return esc(m.ad) + ' ' + sayi(m.miktar) + ' ' + esc(m.birim || "") + (m.kuyuda_kaldi ? ' <small>kuyuda kaldı</small>' : '') + (m.listede_yok ? ' <small>(listede yok)</small>' : ''); }).join("<br>") : bos("Malzeme yazılmamış.")));
  if(!gizle.olcum) sag.push(kutu("Ölçüm", "gri", (k.gun_olcumleri || []).length ? k.gun_olcumleri.map(function(o){ return sayi(o.derinlik) + ' m · azimut ' + (o.azimut == null ? "—" : tl(o.azimut, 1) + "°") + (o.egim == null ? '' : ' · eğim ' + tl(o.egim, 1) + '°'); }).join("<br>") : bos("O gün ölçüm yok.")));
  h += '<div class="vn-izg"><div>' + sol.join("") + '</div><div>' + sag.join("") + '</div></div>' + (a.alt || "") +
    ((k.duzeltmeler || []).length && !gizle.duzeltme ? '<div class="vn-kutu vn-gri" id="vn-duzeltme"><h4>Düzeltmeler<em>' + k.duzeltmeler.length + ' kez</em></h4><div class="vn-ic"><ul class="vn-dz">' + duzeltmeIc(k) + '</ul></div></div>' : '') + '</div>' +
    '<footer class="vn-son"><span>Girildi ' + esc(window.SP && SP.zamanYaz ? SP.zamanYaz(k.girildi) : trd(k.girildi)) + ' · ' + ((k.duzeltmeler || []).length ? k.duzeltmeler.length + " düzeltme" : (e.durum !== "geri" && (e.geri_gecmis || []).length ? "geri gönderince sondör düzeltti" : "düzeltilmedi")) + '</span>' + (k.fis_no ? '<span>form ' + esc(k.fis_no) + '</span>' : '') + '</footer></div>';
  return h;
}

var STIL = false;
function stil(){
  if(STIL) return; STIL = true;
  var s = document.createElement("style"); s.id = "vn-stil";
  s.textContent =
    ".vn-kart{background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);overflow:hidden;font-size:15px;line-height:1.5;color:var(--ink)}" +
    ".vn-kart small{color:var(--ink-3);font-size:13px}" +
    ".vn-bas{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:14px 18px;background:#e6eef4;border-bottom:1px solid var(--line)}" +
    ".vn-vr{font-weight:700;font-size:13.5px;letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:8px 13px;background:#f6d58a;color:#4a3108;white-space:nowrap}.vn-bas.gece .vn-vr{background:#1b3550;color:#e6f0f8}" +
    ".vn-ad{min-width:0}.vn-ad h3{font-size:23px;line-height:1.2;display:flex;gap:5px 10px;align-items:center;flex-wrap:wrap;margin:0}.vn-ad small{display:block;margin-top:3px;color:var(--ink-2);font-size:13.5px}" +
    ".vn-metre{text-align:end;white-space:nowrap}.vn-metre b{display:block;font-family:'Barlow Condensed',sans-serif;font-size:29px;line-height:1.1}.vn-metre small{font-variant-numeric:tabular-nums}" +
    ".vn-p{font-family:'IBM Plex Sans',sans-serif;font-size:12.5px;font-weight:600;line-height:1.35;padding:3px 10px;border-radius:999px;white-space:nowrap;letter-spacing:0;text-transform:none}" +
    ".vn-p.bek{background:#fbe3bd;color:#5a3a00}.vn-p.ok{background:#d3efe1;color:#0f4d33}.vn-p.son{background:#d6eef7;color:#0b4d64}.vn-p.yok{background:#fae6e3;color:#8f2d23}.vn-p.n{background:#e3ebf1;color:#3d5868}" +
    ".vn-govde{padding:12px 18px 14px;display:flex;flex-direction:column;gap:12px}.vn-govde>div:empty{display:none}" +
    ".vn-cubuk{display:flex;height:9px;border-radius:5px;overflow:hidden;background:#e3ebf1;gap:2px}.vn-cubuk i{display:block}.vn-cubuk i[style='width:0.0%']{display:none}" +
    ".vn-cubuk .d,.vn-lej .d::before{background:#4d7189}.vn-cubuk .r,.vn-lej .r::before{background:#b8453a}.vn-cubuk .g,.vn-lej .g::before{background:#a9bccb}" +
    ".vn-lej{display:flex;gap:18px;flex-wrap:wrap;font-size:13.5px;color:var(--ink-2);margin-top:6px}.vn-lej span::before{content:'';display:inline-block;width:11px;height:11px;border-radius:3px;margin-inline-end:6px;vertical-align:-1px}" +
    ".vn-dug{display:flex;align-items:center;gap:14px}.vn-dug>div{flex:1;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:10px;max-width:calc(var(--n) * 215px)}" +
    ".vn-dug button{font:inherit;font-size:15.5px;font-weight:700;min-height:48px;padding:4px 10px;border-radius:10px;border:1px solid var(--kenar,var(--line));background:var(--card);color:var(--ink);cursor:pointer}" +
    ".vn-dug button.ana{background:var(--accent);border-color:var(--accent);color:#fff}.vn-dug button:hover:not([disabled]){filter:brightness(.96)}.vn-dug button.ana:hover:not([disabled]){filter:brightness(1.1)}.vn-dug button[disabled]{opacity:.5}" +
    ".vn-say{margin-inline-start:auto;font-size:15px;font-weight:600;color:var(--ink-2);white-space:nowrap;font-variant-numeric:tabular-nums}.vn-dnot{font-size:13px;color:var(--ink-3);margin-top:-6px}" +
    ".vn-uy{background:var(--warn-soft);color:#6d4508;border-radius:10px;padding:10px 13px;font-size:14px}.vn-uy small{color:inherit}" +
    ".vn-izg{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:12px}.vn-izg>div{display:flex;flex-direction:column;gap:12px;min-width:0}.vn-izg>div>.vn-kutu:last-child{flex:1}" +
    ".vn-kutu{border:1px solid var(--line);border-radius:11px;overflow:hidden;background:var(--card);min-width:0}" +
    ".vn-kutu>h4{font-family:inherit;font-size:12.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;margin:0;padding:7px 12px;min-height:36px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#e9eef2;color:#3d5868;border-bottom:1px solid #d6e1ea}" +
    ".vn-kutu>h4 em{font-style:normal;font-weight:500;letter-spacing:0;text-transform:none;font-size:13px;white-space:nowrap}.vn-ic{padding:9px 12px 11px;overflow-wrap:anywhere}" +
    ".vn-is>h4{background:#e1ecf6;border-color:#cfdeec;color:#2d5270}.vn-kay>h4{background:#f6ebd6;border-color:#eadcc0;color:#6b4e1c}.vn-kisi>h4{background:#dff0e5;border-color:#cbe4d4;color:#2a5a3c}.vn-hedef>h4{background:#ebe6f6;border-color:#dbd3ee;color:#4d3f78}" +
    ".vn-t{width:100%;border-collapse:collapse;font-size:14px}.vn-t th{font-weight:500;color:var(--ink-3);font-size:13px;text-align:start;padding:0 6px 4px 0;border:0;background:transparent;text-transform:none;letter-spacing:0}" +
    ".vn-t td{text-align:start;white-space:nowrap;border:0;border-top:1px solid var(--line);padding:6px 5px 6px 0;vertical-align:top;font-variant-numeric:tabular-nums}.vn-t td.r,.vn-t th.r{text-align:end;padding-inline-end:0;padding-inline-start:6px;white-space:nowrap}.vn-t tr:hover td{background:transparent}.vn-op tr:first-child td{border-top:0;padding-top:0}.vn-t td:nth-child(3):not(.r),.vn-op td:nth-child(2){white-space:normal}.vn-op td:first-child{white-space:nowrap;width:1%;padding-inline-end:12px}" +
    ".vn-op small{line-height:1.35;display:inline-block}.vn-op .t-ariza b{color:var(--bad)}.vn-op .t-bekleme b{color:var(--warn)}" +
    ".vn-uc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.vn-uc span{display:block;font-size:13px;color:var(--ink-3)}.vn-uc b{font-size:19px;font-variant-numeric:tabular-nums}.vn-uc .kotu{color:var(--bad)}.vn-uc .iyi{color:var(--good)}.vn-alt-s{display:block;margin-top:6px}" +
    ".vn-dz{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}.vn-dz li{display:grid;grid-template-columns:minmax(150px,auto) minmax(0,1fr);gap:2px 14px;align-items:baseline}.vn-dz li span{font-size:14px}" +
    ".vn-son{display:flex;justify-content:space-between;gap:6px 14px;flex-wrap:wrap;padding:10px 18px 12px;border-top:1px solid var(--line);color:var(--ink-3);font-size:13px}" +
    "@media (max-width:640px){.vn-izg{grid-template-columns:minmax(0,1fr)}.vn-bas{grid-template-columns:auto 1fr;padding:12px 14px}.vn-ad{grid-column:1/-1;grid-row:2}.vn-govde{padding:12px 14px}.vn-dug{flex-wrap:wrap}.vn-dug>div{flex-basis:100%;max-width:none}.vn-dug button{font-size:14.5px;padding:4px 6px}}";
  document.head.appendChild(s);
}
return {ciz:ciz, stil:stil, zaman:zaman, delgiSaatleri:delgiSaatleri};
})();
