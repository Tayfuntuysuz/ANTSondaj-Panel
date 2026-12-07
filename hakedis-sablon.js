/* ============================================================
   HAKEDİŞ ŞABLONU — müşteriye özel Excel (sürüm 91 · 154)
   ============================================================
   Tayfun: "Her şirketin kendi hakediş formatı başka oluyor … her
   müşterinin hatta formatı farklı olabiliyor."
   Firma işverenin istediği Excel'i boş hâliyle yükler, hücrelere alan
   kodlarını yazar: {{hakedis_no}}, {{donem}}, {{net}} … Tekrarlanan
   satır için satırın bir hücresine {{s.kalem}} gibi bir kod yazılır;
   o satır her kalem için çoğaltılır. Biçim (yazı tipi, kenarlık, sayı
   biçimi, logo, imza alanı) şablondan gelir; hesap programdan.
   Kütüphane: ExcelJS 4.4.0 (biçimi koruyarak okur ve yazar).
   ============================================================ */
window.HSablon = (function(){
"use strict";
var KUTUPHANE = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js";

/* Kullanılabilir alan kodları — Ayarlar'daki listede de bu gösterilir. */
var ALANLAR = [
  ["Başlık", [
    ["firma", "Yüklenici firma (bizim unvan)"], ["isveren", "İşveren"], ["proje", "Proje (iş) adı"], ["santiye", "Şantiye"],
    ["fiyat_grubu", "Fiyat grubu (ör. Ocak içi)"], ["sozlesme_no", "Sözleşme no"], ["sozlesme_tarihi", "Sözleşme tarihi"],
    ["hakedis_no", "Hakediş no"], ["donem", "Dönem (Kasım 2026)"], ["ay", "Ay (11)"], ["yil", "Yıl (2026)"],
    ["donem_bas", "Dönem başı (01.11.2026)"], ["donem_bit", "Dönem sonu (30.11.2026)"], ["duzenleme_tarihi", "Düzenleme tarihi"],
    ["bugun", "Bugünün tarihi"], ["durum", "Kesildi / TASLAK"]]],
  ["Tutarlar", [
    ["toplam_metre", "Delinen metre"], ["ara_toplam", "Hakediş tutarı (KDV hariç)"], ["kdv_orani", "KDV oranı (20)"], ["kdv", "KDV"],
    ["tevkifat_orani", "Tevkifat oranı (2/10)"], ["tevkifat", "Tevkifat tutarı"], ["kesinti", "Kesintiler toplamı"],
    ["toplam", "KDV dahil toplam"], ["net", "Net ödenecek"], ["onceki_ara", "Önceki hakedişler (KDV hariç)"],
    ["onceki_net", "Önceki hakedişler (net)"], ["kumulatif_ara", "Bugüne kadar (KDV hariç)"], ["kumulatif_net", "Bugüne kadar (net)"],
    ["kumulatif_metre", "Bugüne kadar metre"]]],
  ["Kalem özeti — satır çoğalır (s.)", [
    ["s.sira", "Sıra no"], ["s.kalem", "Kalem (Delgi HQ 0–300 m)"], ["s.kuyu_sayisi", "Kuyu sayısı"], ["s.miktar", "Miktar"],
    ["s.birim", "Birim"], ["s.birim_fiyat", "Birim fiyat"], ["s.tutar", "Tutar"]]],
  ["Kuyu bazında döküm — satır çoğalır (d.)", [
    ["d.sira", "Sıra no"], ["d.kuyu", "Kuyu"], ["d.kalem", "Kalem"], ["d.bas", "M'den"], ["d.bit", "M'ye"], ["d.miktar", "Miktar"],
    ["d.birim", "Birim"], ["d.birim_fiyat", "Birim fiyat"], ["d.tutar", "Tutar"], ["d.not", "Not"]]],
  ["Kuyu toplamları — satır çoğalır (k.)", [
    ["k.sira", "Sıra no"], ["k.kuyu", "Kuyu"], ["k.metre", "Delinen metre"], ["k.tutar", "Tutar"]]],
  ["Kesintiler — satır çoğalır (x.)", [
    ["x.sira", "Sıra no"], ["x.ad", "Kesinti"], ["x.aciklama", "Açıklama"], ["x.tutar", "Tutar"]]]
];
var BILINEN = {};
ALANLAR.forEach(function(g){ g[1].forEach(function(a){ BILINEN[a[0]] = 1; }); });
var KOD = /\{\{\s*([a-z]\.?[a-z_]*)\s*\}\}/gi;

function yukle(){
  if(window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return new Promise(function(res, rej){
    var sc = document.createElement("script"); sc.src = KUTUPHANE;
    sc.onload = function(){ window.ExcelJS ? res(window.ExcelJS) : rej(new Error("Excel kütüphanesi yüklenemedi.")); };
    sc.onerror = function(){ rej(new Error("Excel kütüphanesi yüklenemedi (bağlantı).")); };
    document.head.appendChild(sc);
  });
}
function b64(buf){
  var b = new Uint8Array(buf), s = "", i, n = 0x8000;
  for(i = 0; i < b.length; i += n) s += String.fromCharCode.apply(null, b.subarray(i, i + n));
  return btoa(s);
}
function b64Buf(s){ var bin = atob(s), u = new Uint8Array(bin.length); for(var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
function hucreMetni(v){
  if(v == null) return "";
  if(typeof v === "string") return v;
  if(v.richText) return v.richText.map(function(r){ return r.text; }).join("");
  if(v.formula || v.sharedFormula) return "";
  return typeof v === "object" ? "" : String(v);
}
/* Dosyadaki kodları bulur: {kodlar:[...], bilinmeyen:[...], bolgeler:{s:n, d:n, ...}} */
function tara(buf){
  return yukle().then(function(EJ){
    var wb = new EJ.Workbook();
    return wb.xlsx.load(buf).then(function(){
      var kod = {}, bolge = {};
      wb.eachSheet(function(ws){
        ws.eachRow({includeEmpty:false}, function(row){
          row.eachCell({includeEmpty:false}, function(c){
            var t = hucreMetni(c.value), m; KOD.lastIndex = 0;
            while((m = KOD.exec(t))){ var k = m[1].toLowerCase(); kod[k] = 1; if(k.indexOf(".") === 1) bolge[k[0]] = (bolge[k[0]] || 0) + 1; }
          });
        });
      });
      var l = Object.keys(kod).sort();
      return {kodlar:l, bilinmeyen:l.filter(function(k){ return !BILINEN[k]; }), bolgeler:bolge};
    });
  });
}
/* Doldurur. veri = {alan:{...}, s:[{...}], d:[...], k:[...], x:[...]}. Dönüş: {buf, bilinmeyen} */
function doldur(buf, veri){
  return yukle().then(function(EJ){
    var wb = new EJ.Workbook(), bilinmeyen = {};
    return wb.xlsx.load(buf).then(function(){
      function deger(k, sat){
        k = k.toLowerCase();
        if(k.indexOf(".") === 1){ return sat && Object.prototype.hasOwnProperty.call(sat, k.slice(2)) ? sat[k.slice(2)] : undefined; }
        return Object.prototype.hasOwnProperty.call(veri.alan || {}, k) ? veri.alan[k] : undefined;
      }
      function yaz(c, sat){
        var t = hucreMetni(c.value); if(t.indexOf("{{") < 0) return;
        KOD.lastIndex = 0;
        var tek = t.trim().match(/^\{\{\s*([a-z]\.?[a-z_]*)\s*\}\}$/i);
        if(tek){
          var v = deger(tek[1], sat);
          if(v === undefined){ bilinmeyen[tek[1].toLowerCase()] = 1; c.value = ""; return; }
          c.value = (v === null || v === "") ? "" : v;               /* sayı sayı olarak kalır, hücre biçimi korunur */
          return;
        }
        c.value = t.replace(KOD, function(_, k){
          var v = deger(k, sat);
          if(v === undefined){ bilinmeyen[k.toLowerCase()] = 1; return ""; }
          return v == null ? "" : (typeof v === "number" ? v.toLocaleString("tr-TR", {maximumFractionDigits:2}) : String(v));
        });
      }
      wb.eachSheet(function(ws){
        /* çoğalan satırlar: alttan yukarı (satır numaraları kaymasın) */
        var bolgeler = [];
        ws.eachRow({includeEmpty:false}, function(row, rn){
          var tur = null;
          row.eachCell({includeEmpty:false}, function(c){ var m = hucreMetni(c.value).match(/\{\{\s*([a-z])\.[a-z_]+\s*\}\}/i); if(m && !tur) tur = m[1].toLowerCase(); });
          if(tur) bolgeler.push({rn:rn, tur:tur});
        });
        bolgeler.sort(function(a, b){ return b.rn - a.rn; }).forEach(function(b){
          var l = veri[b.tur] || [];
          if(l.length > 1) ws.duplicateRow(b.rn, l.length - 1, true);
          if(!l.length){ ws.getRow(b.rn).eachCell({includeEmpty:false}, function(c){ if(hucreMetni(c.value).indexOf("{{") > -1) c.value = ""; }); return; }
          l.forEach(function(sat, i){ ws.getRow(b.rn + i).eachCell({includeEmpty:false}, function(c){ yaz(c, sat); }); });
        });
        ws.eachRow({includeEmpty:false}, function(row){ row.eachCell({includeEmpty:false}, function(c){ yaz(c, null); }); });
      });
      return wb.xlsx.writeBuffer().then(function(out){ return {buf:out, bilinmeyen:Object.keys(bilinmeyen).sort()}; });
    });
  });
}
function indir(buf, ad){
  var bl = new Blob([buf], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  var a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = ad; document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
/* Ayarlar'daki "örnek veriyle dene" için gerçekçi bir ay */
function ornek(){
  var s = [
    {sira:1, kalem:"Delgi HQ 0–300 m", kuyu_sayisi:3, miktar:612.4, birim:"m", birim_fiyat:3450, tutar:2112780},
    {sira:2, kalem:"Delgi HQ 300–600 m", kuyu_sayisi:2, miktar:418.6, birim:"m", birim_fiyat:3900, tutar:1632540},
    {sira:3, kalem:"Delgi NQ 600 m +", kuyu_sayisi:1, miktar:96.2, birim:"m", birim_fiyat:4650, tutar:447330},
    {sira:4, kalem:"Muhafaza borusu HW", kuyu_sayisi:3, miktar:36, birim:"m", birim_fiyat:900, tutar:32400},
    {sira:5, kalem:"Bekleme (ücretli sebepler)", kuyu_sayisi:1, miktar:14, birim:"saat", birim_fiyat:1500, tutar:21000},
    {sira:6, kalem:"Kuyu ölçümü", kuyu_sayisi:3, miktar:9, birim:"adet", birim_fiyat:2500, tutar:22500}];
  var ara = s.reduce(function(a, x){ return a + x.tutar; }, 0), kdv = Math.round(ara * 0.2 * 100) / 100, tev = Math.round(kdv * 0.2 * 100) / 100;
  return {alan:{firma:"Örnek Sondaj Ltd. Şti.", isveren:"Örnek Madencilik A.Ş.", proje:"Bakır arama sondajları", santiye:"Örnek Şantiyesi",
      fiyat_grubu:"Ocak içi", sozlesme_no:"2026/14", sozlesme_tarihi:"15.03.2026", hakedis_no:"7", donem:"Kasım 2026", ay:11, yil:2026,
      donem_bas:"01.11.2026", donem_bit:"30.11.2026", duzenleme_tarihi:"02.12.2026", bugun:new Date().toLocaleDateString("tr-TR"), durum:"Kesildi",
      toplam_metre:1127.2, ara_toplam:ara, kdv_orani:20, kdv:kdv, tevkifat_orani:"2/10", tevkifat:tev, kesinti:45000, toplam:ara + kdv,
      net:Math.round((ara + kdv - tev - 45000) * 100) / 100, onceki_ara:21480000, onceki_net:24800000, kumulatif_ara:21480000 + ara,
      kumulatif_net:24800000 + ara + kdv - tev - 45000, kumulatif_metre:7340.5},
    s:s,
    d:[{sira:1, kuyu:"HAN-A1-07", kalem:"Delgi HQ 0–300 m", bas:0, bit:300, miktar:300, birim:"m", birim_fiyat:3450, tutar:1035000, not:""},
       {sira:2, kuyu:"HAN-A1-07", kalem:"Delgi HQ 300–600 m", bas:300, bit:512.4, miktar:212.4, birim:"m", birim_fiyat:3900, tutar:828360, not:""},
       {sira:3, kuyu:"HAN-A1-08", kalem:"Delgi HQ 0–300 m", bas:0, bit:212.4, miktar:212.4, birim:"m", birim_fiyat:3450, tutar:732780, not:""},
       {sira:4, kuyu:"HAN-A1-08", kalem:"Bekleme (ücretli sebepler)", bas:"", bit:"", miktar:14, birim:"saat", birim_fiyat:1500, tutar:21000,
        not:"vardiya başı ilk 1 sa ücretsiz: 6 sa düşüldü"}],
    k:[{sira:1, kuyu:"HAN-A1-07", metre:512.4, tutar:1863360}, {sira:2, kuyu:"HAN-A1-08", metre:212.4, tutar:753780}],
    x:[{sira:1, ad:"Teminat kesintisi", aciklama:"%1", tutar:45000}]};
}
return {ALANLAR:ALANLAR, BILINEN:BILINEN, yukle:yukle, tara:tara, doldur:doldur, indir:indir, ornek:ornek, b64:b64, b64Buf:b64Buf};
})();
