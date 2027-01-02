/* ============================================================
   dosya.js — Sürüm 106.49 · Paket 11
   Excel, .csv ve .txt dosyası okuma; CSV ve Excel yazma; sapma dosyası ve fatura tanıma.
     Dosya.oku(file)              → söz: [{ad, satirlar:[[hücre metni]]}]  (csv'de tek sayfa)
     Dosya.metin(satirlar)        → sekmeyle ayrılmış metin (Kuyu3D.tabloAyir'e verilir)
     Dosya.sapma(satirlar)        → {baslik, ilk, sutunlar, sutun:{kod,derinlik,egim,azimut,tarih}}
     Dosya.sapmaSatirlari(s, secim)
     Dosya.fatura(sayfalar)       → {satirlar:[{kod,cap,metre}], atlanan, oncekiAy, sayfa} ya da null
     Dosya.karsilastir(fatura, ozet)
     Dosya.csv(tablo) · Dosya.indir(ad, metin) · Dosya.excel(ad, [[sayfa, tablo]])
   Sayılar: Excel'de hücrenin gerçek değeri okunur (ekrandaki biçimi değil), ondalık virgülle metne çevrilir.
   ============================================================ */
(function(kok){
"use strict";
var XL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js", XLS = null;
function xl(){
  if(window.XLSX && window.XLSX.read) return Promise.resolve(window.XLSX);
  return XLS || (XLS = new Promise(function(ol, ret){
    var s = document.createElement("script"); s.src = XL;
    s.onload = function(){ window.XLSX && window.XLSX.read ? ol(window.XLSX) : (XLS = null, ret(new Error("XL"))); };
    s.onerror = function(){ XLS = null; ret(new Error("XL")); };
    document.head.appendChild(s); }));
}
/* ---------------- okuma ---------------- */
/* Türkçe Excel'in "CSV" seçeneği UTF-8 değil Windows-1254 yazar; "Doğu" bozuk okunmasın */
function coz(buf){
  var b = new Uint8Array(buf);
  if(b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder("utf-16le").decode(buf);
  if(b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder("utf-16be").decode(buf);
  try{ return new TextDecoder("utf-8", {fatal:true}).decode(buf).replace(/^\uFEFF/, ""); }
  catch(e){ return new TextDecoder("windows-1254").decode(buf); }
}
function ayracBul(l){
  var say = function(a){ return l.filter(function(x){ return x.replace(/"[^"]*"/g, "").indexOf(a) >= 0; }).length; };
  if(say("\t") * 2 >= l.length) return "\t";
  if(say(";") * 2 >= l.length) return ";";
  /* "30,5 60,2 120,4": virgül ondalık, ayırıcı boşluk */
  var bosluklu = l.filter(function(x){ return /^\s*-?\d+(,\d+)?(\s+-?\d+(,\d+)?)+\s*$/.test(x); }).length;
  if(bosluklu * 2 >= l.length) return " ";
  return say(",") * 2 >= l.length ? "," : say(";") ? ";" : say("\t") ? "\t" : " ";
}
function csvAyir(metin){
  var l = String(metin).split(/\r\n|\n|\r/).filter(function(x){ return x.trim() !== ""; }); if(!l.length) return [];
  /* "sep=;" satırı Excel'e ayırıcıyı bildirir */
  var m = /^sep=(.)$/i.exec(l[0].trim()), a = m ? m[1] : ayracBul(l.slice(0, 60)); if(m) l.shift();
  if(a === " ") return l.map(function(x){ return x.trim().split(/\s+/); });
  return l.map(function(x){
    var h = [], c = "", t = false;
    for(var i = 0; i < x.length; i++){ var k = x[i];
      if(t){ if(k === '"'){ if(x[i + 1] === '"'){ c += '"'; i++; } else t = false; } else c += k; }
      else if(k === '"' && c.trim() === "") { t = true; c = ""; }
      else if(k === a){ h.push(c.trim()); c = ""; } else c += k; }
    h.push(c.trim()); return h; });
}
function hucre(X, c){
  if(!c || c.v == null || c.t === "e") return "";
  if(c.t === "n"){
    if(c.z && X.SSF.is_date(c.z)){ var d = X.SSF.parse_date_code(c.v); if(d && d.y > 1900) return d.y + "-" + ("0" + d.m).slice(-2) + "-" + ("0" + d.d).slice(-2); }
    return String(Number(Number(c.v).toFixed(6))).replace(".", ",");
  }
  return String(c.v).replace(/[\t\r\n]+/g, " ").trim();
}
function sayfaOku(X, sh){
  var l = [];
  Object.keys(sh).forEach(function(a){ if(a[0] === "!") return; var y = X.utils.decode_cell(a); if(y.r > 20000 || y.c > 80) return;
    (l[y.r] = l[y.r] || [])[y.c] = hucre(X, sh[a]); });
  var en = l.reduce(function(m, r){ return Math.max(m, r ? r.length : 0); }, 0), c = [];
  l.forEach(function(r){ var s = []; for(var i = 0; i < en; i++) s.push(r[i] || ""); if(s.some(function(x){ return x !== ""; })) c.push(s); });
  return c;
}
function oku(f){
  if(f.size > 15e6) return Promise.reject(new Error("BUYUK"));
  return f.arrayBuffer().then(function(buf){
    var b = new Uint8Array(buf.slice(0, 4)), zip = b[0] === 0x50 && b[1] === 0x4B, eski = b[0] === 0xD0 && b[1] === 0xCF;
    if(zip || eski) return xl().then(function(X){
      var wb = X.read(buf, {type:"array", cellNF:true});
      return wb.SheetNames.filter(function(n, i){ var w = wb.Workbook && wb.Workbook.Sheets && wb.Workbook.Sheets[i]; return !(w && w.Hidden); })
        .map(function(n){ return {ad:n, satirlar:sayfaOku(X, wb.Sheets[n])}; }); });
    if(/\.(pdf|docx?|png|jpe?g)$/i.test(f.name) || b[0] === 0x25 && b[1] === 0x50) throw new Error("TUR");
    return [{ad:"", satirlar:csvAyir(coz(buf))}]; });
}
function metin(l){ return l.map(function(r){ return r.join("\t"); }).join("\n"); }
function sayi(v){ var n = window.Kuyu3D ? window.Kuyu3D.sayi(v, true) : Number(String(v).replace(",", ".")); return n == null || isNaN(n) ? null : n; }
/* gg.aa.yyyy · gg/aa/yyyy · yyyy-aa-gg (saat eki atılır) → yyyy-aa-gg; okunamazsa "" */
function tarih(s){
  var m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s), y, a, g;
  if(m){ y = +m[1]; a = +m[2]; g = +m[3]; }
  else { m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/.exec(s); if(!m) return ""; y = +m[3]; a = +m[2]; g = +m[1]; if(a > 12 && g <= 12){ var x = a; a = g; g = x; } }
  var d = new Date(Date.UTC(y, a - 1, g)); if(d.getUTCMonth() !== a - 1 || d.getUTCDate() !== g) return "";
  return d.toISOString().slice(0, 10);
}
/* ---------------- sapma dosyası ---------------- */
var KOD = /^(kuyu|kuyu ?(adı|adi|no|kodu)|kod|(drill)?hole[ _-]*(id|name|no|number)?|bh ?id|borehole.*|well.*)$/i;
var SAPMA = {
  derinlik:/^(ölçüm )?(derinlik|derinliği)|^(survey |hole |measured |station )?(depth|md|station)\b|^distance/i,
  egim:/^(ölçülen )?(eğim|egim)|^(survey |hole )?(dip|incl|inclination|pitch)/i,
  azimut:/azimut|^azi?\b|^semt|^bearing|^heading/i,
  tarih:/tarih|^(survey |measured )?date/i, kod:KOD };
function sapma(l){
  for(var i = 0; i < Math.min(l.length, 60); i++){
    var s = {}, r = l[i].map(function(h){ return h.replace(/_/g, " ").trim(); });
    Object.keys(SAPMA).forEach(function(k){ r.forEach(function(h, j){ if(!h || !SAPMA[k].test(h)) return;
      /* birden çok azimut varsa manyetik olmayan (gerçek kuzey / grid / düzeltilmiş) alınır */
      if(s[k] == null || (k === "azimut" && /true|grid|gerçek|düzelt|correct/i.test(h) && !/true|grid|gerçek|düzelt|correct/i.test(r[s[k]])) ||
         (k === "azimut" && /mag|man/i.test(r[s[k]]) && !/mag|man/i.test(h))) s[k] = j; }); });
    if(s.derinlik != null && (s.egim != null || s.azimut != null)) return {baslik:true, ilk:i + 1, sutunlar:l[i].map(function(h, j){ return h || (j + 1) + "."; }), sutun:s};
  }
  var en = l.reduce(function(m, r){ return Math.max(m, r.length); }, 0), c = []; for(var j = 0; j < en; j++) c.push((j + 1) + ". (" + ((l[0] || [])[j] || "") + ")");
  return {baslik:false, ilk:0, sutunlar:c, sutun:{}};
}
function sapmaSatirlari(l, ilk, s, kuyu){
  var al = function(r, k){ var i = s[k]; return i == null || i === "" || r[i] == null ? "" : r[i]; }, sy = function(v){ var n = sayi(v); return n == null ? v : String(n); };
  var c = {satirlar:[], tarihsiz:0};
  l.slice(ilk).forEach(function(r){
    var d = al(r, "derinlik"), e = al(r, "egim"), a = al(r, "azimut"), t = al(r, "tarih"); if(d === "" && e === "") return;
    /* sayı taşımayan satır (birim satırı "m · deg · deg", dipnot) atlanır */
    if(sayi(d) == null && sayi(e) == null) return;
    var g = t ? tarih(t) : ""; if(t && !g) c.tarihsiz++;
    c.satirlar.push({kuyu:kuyu || "", kod:kuyu ? "" : al(r, "kod"), derinlik:sy(d), egim:sy(e), azimut:sy(a), tarih:g}); });
  return c;
}
/* ---------------- fatura ---------------- */
var CAP = /(^|[^A-Z0-9])(PQ|HQ|NQ|BQ|AQ|SQ)(?=$|[^A-Z]|3)/, TOPLAM = /toplam|total|genel|^kdv|^vat|sum\b/i, METRE = /^(miktar|metre|metraj|metreler|metres|meters|quantity|qty|uzunluk|delgi metrajı|delinen)\b|^m\.?$/i;
function kodAnahtar(s){ return String(s || "").toLocaleUpperCase("tr").replace(/İ/g, "I").replace(/[\s_\-–—./]+/g, ""); }
function faturaSayfa(l){
  for(var i = 0; i < Math.min(l.length, 40); i++){
    var r = l[i].map(function(h){ return h.replace(/_/g, " ").trim(); }), kod = -1, cap = -1, kalem = -1, birim = -1, m = -1, genis = {};
    r.forEach(function(h, j){ if(!h) return; var u = h.toLocaleUpperCase("tr");
      if(kod < 0 && KOD.test(h)) kod = j;
      else if(/^(çap|cap|hole size|diameter|size|karot çapı)/i.test(h)) cap = j;
      else if(/^(kalem|iş kalemi|açıklama|tanım|cinsi|item|description)/i.test(h) && kalem < 0) kalem = j;
      else if(/^(birim|unit|uom)$/i.test(h)) birim = j;
      else if(/^(PQ|HQ|NQ|BQ|AQ|SQ)3?( ?\(?(M|METRE|METRAJ|METRES)\)?)?$/.test(u)) genis[u.slice(0, 2)] = j;
      else if(m < 0 && METRE.test(h) && !/fiyat|price|tutar|amount/i.test(h)) m = j; });
    if(kod < 0 || (m < 0 && !Object.keys(genis).length)) continue;
    var c = {satirlar:[], atlanan:0, oncekiAy:0}, son = "";
    l.slice(i + 1).forEach(function(x){
      var ham = x[kod] || "", k = ham || son; if(ham && TOPLAM.test(ham)){ son = ""; return; }
      if(ham) son = ham; if(!k) return;
      if(!ham && x.some(function(h){ return TOPLAM.test(h); })) return;
      var onceki = /\((önceki ay|previous month)\)/i.test(k), ekle = function(cp, me){ if(me == null || me === 0) return; if(onceki){ c.oncekiAy++; return; } c.satirlar.push({kod:k.trim(), cap:cp, metre:me}); };
      if(Object.keys(genis).length){ Object.keys(genis).forEach(function(g){ ekle(g, sayi(x[genis[g]])); }); return; }
      var me = sayi(x[m]); if(me == null) return;
      var yazi = ((cap >= 0 ? x[cap] : "") + " " + (kalem >= 0 ? x[kalem] : "")).toLocaleUpperCase("tr"), q = CAP.exec(yazi), b = birim >= 0 ? (x[birim] || "").toLowerCase() : "m";
      /* metresi olmayan (saat, adet) ya da delgi olmayan kalem (muhafaza borusu gibi) karşılaştırılmaz */
      if(!/^(m|mt|metre|meter|metres|meters)\.?$/.test(b) || (!q && kalem >= 0 && !/DELG|SONDAJ|DRILL|İPTAL|KAROT/.test(yazi))){ c.atlanan++; return; }
      ekle(q ? q[2] : "", me); });
    if(c.satirlar.length || c.oncekiAy) return c;
  }
  return null;
}
function fatura(sayfalar){
  var en = null; sayfalar.forEach(function(s){ var f = faturaSayfa(s.satirlar); if(f && (!en || f.satirlar.length > en.satirlar.length)){ f.sayfa = s.ad; en = f; } }); return en;
}
/* ozet: [{kod, cap, metre, durum}] onaylı vardiyalardan. Faturada çapı yazmayan satırı olan kuyu bütün çaplarıyla karşılaştırılır. */
function karsilastir(f, ozet){
  var k = {}, al = function(kod){ var a = kodAnahtar(kod); return k[a] || (k[a] = {kod:kod, durum:"", f:{}, o:{}, capsiz:false}); };
  ozet.forEach(function(x){ var w = al(x.kod); w.kod = x.kod; w.durum = x.durum; w.var = true; w.o[x.cap] = (w.o[x.cap] || 0) + Number(x.metre); });
  f.satirlar.forEach(function(x){ var w = al(x.kod); if(!x.cap) w.capsiz = true; w.f[x.cap] = (w.f[x.cap] || 0) + x.metre; });
  var c = [], top = function(o){ return Object.keys(o).reduce(function(a, x){ return a + o[x]; }, 0); }, yv = function(n){ return Math.round(n * 100) / 100; };
  Object.keys(k).forEach(function(a){ var w = k[a], ekle = function(cap, fm, om){ var d = yv((fm || 0) - (om || 0));
      c.push({kod:w.kod, cap:cap, fatura:fm == null ? null : yv(fm), onayli:om == null ? null : yv(om), fark:d, iptal:w.durum === "cancelled",
        sonuc:fm == null ? "faturadaYok" : om == null ? "onayliYok" : Math.abs(d) < 0.005 ? "tutuyor" : d > 0 ? "fazla" : "eksik"}); };
    if(w.capsiz) ekle("", top(w.f), w.var ? top(w.o) : null);
    else Object.keys(Object.assign({}, w.o, w.f)).forEach(function(cp){ ekle(cp, w.f[cp], w.o[cp]); }); });
  var sira = {PQ:1, HQ:2, NQ:3, BQ:4};
  return c.sort(function(a, b){ return String(a.kod).localeCompare(String(b.kod), "tr", {numeric:true}) || (sira[a.cap] || 9) - (sira[b.cap] || 9); });
}
/* ---------------- yazma ---------------- */
/* virgülle ayrılır, ondalık nokta; başlığın önüne işaret (BOM) konmaz: başka programlar ilk sütunu tanıyamaz */
function csv(t){ return t.map(function(r){ return r.map(function(v){ v = v == null ? "" : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n") + "\r\n"; }
function temizAd(s){ return String(s).replace(/[\\/:*?"<>|]+/g, "-").trim(); }
function indir(ad, m){
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([m], {type:"text/csv;charset=utf-8"})); a.download = temizAd(ad);
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
}
function excel(ad, sayfalar){ return xl().then(function(X){
  var wb = X.utils.book_new(); sayfalar.forEach(function(s){ X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(s[1]), s[0].slice(0, 31)); }); X.writeFile(wb, temizAd(ad)); }); }
function hata(e, en){ var m = e && e.message;
  return m === "XL" ? (en ? "The Excel reader could not be loaded (internet needed). Save the file as CSV and try again." : "Excel okuyucu yüklenemedi (bağlantı gerekir). Dosyayı CSV olarak kaydedip yeniden deneyin.") :
    m === "TUR" ? (en ? "Choose an Excel, .csv or .txt file." : "Excel, .csv ya da .txt dosyası seçin.") : m === "BUYUK" ? (en ? "The file is too large (limit 15 MB)." : "Dosya çok büyük (en çok 15 MB).") :
    (en ? "The file could not be read." : "Dosya okunamadı.") ; }
kok.Dosya = {oku:oku, csvAyir:csvAyir, coz:coz, metin:metin, tarih:tarih, sayi:sayi, sapma:sapma, sapmaSatirlari:sapmaSatirlari, fatura:fatura, karsilastir:karsilastir, kodAnahtar:kodAnahtar, csv:csv, indir:indir, excel:excel, hata:hata};
})(window);
