/* ============================================================
   kuyu3d.js — Sürüm 105 · 297
   Kuyu ağzı koordinatı ve 3D kuyu görünümü. İki sayfa kullanır:
   Analizler › Kuyular (yüklenici) ve İşveren Paneli › Kuyular.
     Kuyu3D.sahne(el, veri, ayar)   3D sahne (SVG; dış kitaplık yok)
     Kuyu3D.sistem*                 koordinat sistemi seçimi (şantiye formu)
     Kuyu3D.sayi / tabloAyir        sayı ve liste okuma (toplu yükleme)
   Koordinatlar metre; aynı şantiyenin kuyuları aynı sistemde olduğu için
   3D çizimde dönüşüm gerekmez. Yalnız "coğrafi" sistemde enlem / boylam
   yerel metreye çevrilir.
   ============================================================ */
window.Kuyu3D = (function(){
"use strict";
var RAD = Math.PI / 180;
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function sy(n, k){ return (Number(n) || 0).toLocaleString("tr-TR", {minimumFractionDigits:0, maximumFractionDigits:k == null ? 1 : k}); }

/* ---------------- koordinat sistemi ---------------- */
var TM_DOM = [27, 30, 33, 36, 39, 42, 45];
function sistemAd(s){
  if(!s || !s.tur) return "";
  if(s.tur === "utm") return "UTM " + s.dilim + (s.yarim === "G" ? "G" : "K") + " · " + (s.datum || "WGS84");
  if(s.tur === "tm3") return (s.datum || "ITRF96") + " / TM" + s.dom;
  if(s.tur === "cografi") return "Coğrafi (enlem / boylam) · WGS84";
  if(s.tur === "yerel") return "Yerel ocak koordinatı";
  return "";
}
/* alan adları sisteme göre: coğrafide boylam / enlem */
function alanAd(s){
  /* "X / Y" yazılmaz: Türkiye'de Y sağa (doğu), X yukarı (kuzey); başka yerde tersi. "Sağa / yukarı" iki gelenekte de aynı. */
  return (s && s.tur === "cografi") ? {dogu:"Boylam", kuzey:"Enlem", kot:"Kot (m)"} : {dogu:"Doğu (sağa)", kuzey:"Kuzey (yukarı)", kot:"Kot (m)"};
}
function sistemFormHtml(o, s){
  s = s || {};
  var sec = function(id, ad, l, v){ return '<div class="field"><label for="' + id + '">' + ad + '</label><select id="' + id + '">' +
    l.map(function(x){ return '<option value="' + x[0] + '"' + (String(x[0]) === String(v == null ? "" : v) ? " selected" : "") + '>' + x[1] + '</option>'; }).join("") + '</select></div>'; };
  var dilimler = []; for(var i = 1; i <= 60; i++) dilimler.push([i, String(i)]);
  return '<div class="k3-sis" id="' + o + '-ks">' +
    sec(o + "-ks-tur", "Tür", [["", "— seçilmedi —"], ["tm3", "Türkiye 3° dilimleri (TM)"], ["utm", "UTM (6° dilimler)"],
      ["cografi", "Coğrafi (enlem / boylam)"], ["yerel", "Yerel ocak koordinatı (metre)"]], s.tur || "") +
    '<span data-ks="tm3">' + sec(o + "-ks-dom", "Dilim orta meridyeni", TM_DOM.map(function(d){ return [d, d + "°"]; }), s.dom || 36) +
      sec(o + "-ks-tdatum", "Datum", [["ITRF96", "ITRF96 (TUREF)"], ["ED50", "ED50"]], s.tur === "tm3" ? s.datum : "ITRF96") + '</span>' +
    '<span data-ks="utm">' + sec(o + "-ks-dilim", "Dilim", dilimler, s.dilim || 36) +
      sec(o + "-ks-yarim", "Yarım küre", [["K", "Kuzey"], ["G", "Güney"]], s.yarim || "K") +
      sec(o + "-ks-udatum", "Datum", [["WGS84", "WGS84"], ["ED50", "ED50"]], s.tur === "utm" ? s.datum : "WGS84") + '</span>' +
    '</div>';
}
function sistemFormBagla(o, degisince){
  var kok = document.getElementById(o + "-ks"); if(!kok) return;
  var tur = document.getElementById(o + "-ks-tur");
  var goster = function(){ kok.querySelectorAll("[data-ks]").forEach(function(e){ e.hidden = e.getAttribute("data-ks") !== tur.value; }); };
  kok.addEventListener("change", function(){ goster(); if(degisince) degisince(sistemFormOku(o)); });
  goster();
}
function sistemFormOku(o){
  var g = function(id){ var e = document.getElementById(o + "-ks-" + id); return e ? e.value : ""; };
  var t = g("tur");
  if(t === "tm3") return {tur:"tm3", dom:Number(g("dom")), datum:g("tdatum")};
  if(t === "utm") return {tur:"utm", dilim:Number(g("dilim")), yarim:g("yarim"), datum:g("udatum")};
  if(t === "cografi") return {tur:"cografi", datum:"WGS84"};
  if(t === "yerel") return {tur:"yerel"};
  return null;
}

/* ---------------- sayı ve liste okuma ---------------- */
/* "512.420,50" · "512420.5" · "4 497 190" · "36,1234". Metre alanlarında yalnız noktalı ve üçlü gruplu yazım
   (512.420) binlik ayırıcı sayılır; derece alanlarında (coğrafi, eğim, azimut) ondalık sayılır. */
function sayi(v, derece){
  if(v == null) return null;
  if(typeof v === "number") return isFinite(v) ? v : null;
  var s = String(v).replace(/[\s\u00a0]/g, "").replace(/°|m$/gi, "");
  if(s === "") return null;
  var nokta = s.indexOf(".") >= 0, virgul = s.indexOf(",") >= 0;
  if(nokta && virgul){ if(s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", "."); else s = s.replace(/,/g, ""); }
  else if(virgul){ s = (s.match(/,/g).length > 1) ? s.replace(/,/g, "") : s.replace(",", "."); }
  else if(nokta && !derece && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if(!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}
var BASLIK = {
  kod:/^(kuyu|kuyu ?(adı|adi|no|kodu)|kod|hole|hole[ _-]?id|bhid|id|ad|adı|name|well)$/i,
  dogu:/(doğu|dogu|easting|east|sağa|saga|boylam|^lon)/i,
  kuzey:/(kuzey|northing|north|yukarı|yukari|enlem|^lat)/i,
  x:/^x\b/i, y:/^y\b/i,
  kot:/^(kot|z|elevation|elev|rl|yükseklik|yukseklik)/i,
  egim:/^(eğim|egim|dip|inclination|incl)/i,
  azimut:/^(azimut|azimuth|azi|az|semt)/i,
  planlanan:/^(planlanan|plan|derinlik|depth|planned|hedef derinlik|max ?depth|eoh)/i
};
/* Yapıştırılan ya da dosyadan okunan metin → [{kod,dogu,kuzey,kot,egim,azimut,planlanan}] (metin olarak) */
function tabloAyir(metin, sistem){
  var satirlar = String(metin || "").replace(/\r/g, "").split("\n").filter(function(l){ return l.trim() !== ""; });
  if(!satirlar.length) return {satirlar:[], baslik:false};
  var ayrac = satirlar[0].indexOf("\t") >= 0 ? "\t" : satirlar[0].indexOf(";") >= 0 ? ";" : (satirlar[0].split(",").length >= 3 && !/\d,\d/.test(satirlar[0]) ? "," : /\s{2,}|\t/.test(satirlar[0]) ? /\s{2,}/ : /\s+/);
  var hucre = satirlar.map(function(l){ return l.split(ayrac).map(function(h){ return h.trim().replace(/^"|"$/g, ""); }); });
  var sira = ["kod", "dogu", "kuzey", "kot", "egim", "azimut", "planlanan"], esle = null, baslik = false;
  /* 106.49: dosyada tablonun üstünde firma adı, proje gibi satırlar olabilir; başlık satırı ilk 15 satırda aranır */
  for(var bi = 1; bi < Math.min(hucre.length, 15); bi++){ var bs = hucre[bi];
    if(!hucre[0].some(function(h){ return BASLIK.kod.test(h); }) && bs.some(function(h){ return BASLIK.kod.test(h); }) && bs.some(function(h){ return BASLIK.dogu.test(h) || BASLIK.kot.test(h) || BASLIK.egim.test(h) || BASLIK.x.test(h); })){ hucre = hucre.slice(bi); break; } }
  /* "4,497,190" yazan dosyada virgül binlik ayırıcıdır; aynı dosyadaki "1,184" de bin yüz seksen dörttür */
  if(hucre.some(function(r){ return r.some(function(h){ return /^-?\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(h); }); }))
    hucre = hucre.map(function(r){ return r.map(function(h){ return /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(h) ? h.replace(/,/g, "") : h; }); });
  var ilk = hucre[0], bulunan = {};
  ilk.forEach(function(h, i){ ["kod", "dogu", "kuzey", "kot", "egim", "azimut", "planlanan"].some(function(k){
    if(bulunan[k] == null && BASLIK[k].test(h)){ bulunan[k] = i; return true; } return false; }); });
  /* yalnız "X" / "Y" yazan başlık: önce X = doğu sayılır; değerlere bakılıp gerekirse aşağıda yer değiştirilir */
  ilk.forEach(function(h, i){ if(bulunan.dogu == null && BASLIK.x.test(h) && bulunan.kuzey !== i) bulunan.dogu = i; });
  ilk.forEach(function(h, i){ if(bulunan.kuzey == null && BASLIK.y.test(h) && bulunan.dogu !== i) bulunan.kuzey = i; });
  if(bulunan.kod != null && (bulunan.dogu != null || bulunan.kot != null || bulunan.egim != null)){ esle = bulunan; baslik = true; hucre.shift(); }
  else { esle = {}; sira.forEach(function(k, i){ esle[k] = i; }); }
  var derece = !!(sistem && sistem.tur === "cografi");
  var cikti = hucre.map(function(h){
    var o = {}; sira.forEach(function(k){ o[k] = esle[k] != null && h[esle[k]] != null ? h[esle[k]] : ""; });
    var yaz = function(k, dr){ if(o[k] === "") return; var n = sayi(o[k], dr); o[k] = (n == null) ? "" : (isNaN(n) ? o[k] : String(n)); };
    yaz("dogu", derece); yaz("kuzey", derece); yaz("kot", false); yaz("egim", true); yaz("azimut", true); yaz("planlanan", false);
    /* işveren listelerinde aşağı doğru eğim çoğu kez eksi yazılır (−60): yön aşağı, değer 60 */
    if(o.egim !== "" && !isNaN(Number(o.egim)) && Number(o.egim) < 0 && Number(o.egim) >= -90) o.egim = String(-Number(o.egim));
    return o;
  }).filter(function(o){ return o.kod !== ""; });
  /* metre sistemlerinde doğu 6, kuzey 7 hanelidir: bütün satırlarda ters geldiyse sütunlar yer değiştirir
     (Türkiye'de listeler çoğu kez "Y, X" sırasıyla ya da X = yukarı anlamıyla gelir) */
  var ters = false, dolu = cikti.filter(function(o){ return o.dogu !== "" && o.kuzey !== "" && !isNaN(Number(o.dogu)) && !isNaN(Number(o.kuzey)); });
  if(sistem && (sistem.tur === "tm3" || sistem.tur === "utm") && dolu.length &&
     dolu.every(function(o){ return Number(o.dogu) > 1000000 && Number(o.kuzey) < 1000000; })){
    cikti.forEach(function(o){ var g = o.dogu; o.dogu = o.kuzey; o.kuzey = g; }); ters = true;
  }
  return {satirlar:cikti, baslik:baslik, sutun:esle, ters:ters};
}

/* ---------------- kuyu yolu ---------------- */
/* Eğim yataydan ölçülür (0 yatay, 90 dik); yön: asagi / yukari / yatay. Azimut kuzeyden saat yönünde.
   Dönen: [{md, x, y, z}] — x doğu, y kuzey, z yukarı (kuyu ağzına göre metre). */
function yol(k, olcumle, son){
  var isaret = k.egim_yon === "yukari" ? 1 : -1;
  var egim0 = k.egim_yon === "yatay" ? 0 : (k.egim == null ? 90 : Number(k.egim));
  var az0 = k.azimut == null ? null : Number(k.azimut);
  var ist = [{md:0, egim:egim0, az:az0}];
  if(olcumle) (k.olcumler || []).forEach(function(o){
    var md = Number(o.derinlik); if(!(md > 0)) return;
    var onceki = ist[ist.length - 1];
    ist.push({md:md, egim:o.egim == null ? onceki.egim : Math.abs(Number(o.egim)), az:o.azimut == null ? onceki.az : Number(o.azimut)});
  });
  ist.sort(function(a, b){ return a.md - b.md; });
  var azBilinmiyor = ist.every(function(s){ return s.az == null; });
  ist.forEach(function(s, i){ if(s.az == null) s.az = i ? ist[i - 1].az : (ist.filter(function(x){ return x.az != null; })[0] || {az:0}).az; });
  son = Math.max(Number(son) || 0, ist[ist.length - 1].md, 1);
  if(ist[ist.length - 1].md < son){ var l = ist[ist.length - 1]; ist.push({md:son, egim:l.egim, az:l.az}); }
  /* eğik kuyuda azimut hiç yoksa yön bilinmez: dik çizilir (uyarıyla) */
  if(azBilinmiyor && egim0 < 89.5) ist.forEach(function(s){ s.egim = 90; });
  var p = [{md:0, x:0, y:0, z:0}], adim = 20;
  for(var i = 1; i < ist.length; i++){
    var a = ist[i - 1], b = ist[i], n = Math.max(1, Math.ceil((b.md - a.md) / adim));
    var daz = ((b.az - a.az + 540) % 360) - 180;
    for(var j = 1; j <= n; j++){
      var t0 = (j - 1) / n, t1 = j / n, dl = (b.md - a.md) / n;
      var i1 = (90 - (a.egim + (b.egim - a.egim) * t0)) * RAD, i2 = (90 - (a.egim + (b.egim - a.egim) * t1)) * RAD;
      var a1 = (a.az + daz * t0) * RAD, a2 = (a.az + daz * t1) * RAD;
      var cb = Math.cos(i2 - i1) - Math.sin(i1) * Math.sin(i2) * (1 - Math.cos(a2 - a1));
      var be = Math.acos(Math.max(-1, Math.min(1, cb))), rf = be < 1e-6 ? 1 : 2 / be * Math.tan(be / 2);
      var q = p[p.length - 1];
      p.push({md:a.md + (b.md - a.md) * t1,
        x:q.x + dl / 2 * (Math.sin(i1) * Math.sin(a1) + Math.sin(i2) * Math.sin(a2)) * rf,
        y:q.y + dl / 2 * (Math.sin(i1) * Math.cos(a1) + Math.sin(i2) * Math.cos(a2)) * rf,
        z:q.z + isaret * dl / 2 * (Math.cos(i1) + Math.cos(i2)) * rf});
    }
  }
  p.azYok = azBilinmiyor && egim0 < 89.5;
  return p;
}
function nokta(p, md){
  if(md <= 0) return p[0];
  for(var i = 1; i < p.length; i++) if(md <= p[i].md + 1e-9){
    var a = p[i - 1], b = p[i], t = (md - a.md) / ((b.md - a.md) || 1);
    return {md:md, x:a.x + (b.x - a.x) * t, y:a.y + (b.y - a.y) * t, z:a.z + (b.z - a.z) * t};
  }
  return p[p.length - 1];
}
function parca(p, bas, son){
  var l = [nokta(p, bas)];
  p.forEach(function(q){ if(q.md > bas + 1e-9 && q.md < son - 1e-9) l.push(q); });
  l.push(nokta(p, son));
  return l;
}
/* plandan sapma: kuyunun bugünkü derinliğinde, düz (planlanan) yol ile ölçülen yol arasındaki uzaklık */
function sapma(k){
  var der = Number(k.derinlik) || 0;
  if(!(k.olcumler || []).length || der <= 0) return null;
  var a = nokta(yol(k, false, der), der), b = nokta(yol(k, true, der), der);
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2) + Math.pow(a.z - b.z, 2));
}

/* ---------------- sahne ---------------- */
var RENK = {PQ:"#4f8ff7", HQ:"#f08a3c", NQ:"#35c08c", PW:"#b592f5", BQ:"#e6c84f", diger:"#9fb2c4", duz:"#dbe6ef"};
var YAZI = {
  tr:{delinen:"DELİNEN · ÇAP", planlanan:"PLANLANAN", kalan:"kalan", hedef:"hedefin altında", dondur:"Döndür", sPlan:"Planlanan", sCap:"Çap renkleri", sOlcum:"Sapma ölçümü", sYuzey:"Yüzey",
      egim:"eğim", azimut:"azimut", olcum:"sapma ölçümü", bas:"Basınca kuyu kartı açılır.", azYok:"azimut yazılmamış: dik çizildi", kotYok:"kot yazılmamış", capYok:"çap yazılmamış",
      dusey:"düşey ölçek", bos:"Koordinatı yazılmış kuyu yok.", planli:"planlandı", sapma:"plandan sapma", sifirla:"Görünümü sıfırla", yakin:"Yakınlaş", uzak:"Uzaklaş", K:"K"},
  en:{delinen:"DRILLED · SIZE", planlanan:"PLANNED", kalan:"remaining", hedef:"behind target", dondur:"Rotate", sPlan:"Planned", sCap:"Size colours", sOlcum:"Surveys", sYuzey:"Surface",
      egim:"dip", azimut:"azimuth", olcum:"surveys", bas:"Click to open the hole.", azYok:"no azimuth: drawn vertical", kotYok:"no elevation", capYok:"size not entered",
      dusey:"vertical scale", bos:"No holes with coordinates.", planli:"planned", sapma:"deviation from plan", sifirla:"Reset view", yakin:"Zoom in", uzak:"Zoom out", K:"N"}
};
var STIL_YAZILDI = false;
function stil(){
  if(STIL_YAZILDI) return; STIL_YAZILDI = true;
  var s = document.createElement("style");
  s.textContent =
    ".k3{position:relative;background:#0f1f2c;border-radius:14px;overflow:hidden;color:#dbe6ef;user-select:none;-webkit-user-select:none;touch-action:none}" +
    ".k3 svg{display:block;width:100%;height:100%;cursor:grab}.k3.surukle svg{cursor:grabbing}" +
    ".k3 text{font-family:inherit;fill:#dbe6ef;paint-order:stroke;stroke:#0f1f2c;stroke-width:3px;stroke-linejoin:round}" +
    ".k3-lej{position:absolute;inset-inline-start:12px;top:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 110px);padding:7px 12px;border-radius:10px;background:rgba(15,31,44,.78);border:1px solid rgba(255,255,255,.1);font-size:11.5px;letter-spacing:.04em}" +
    ".k3-lej b{font-weight:600;color:#8ea3b5;letter-spacing:.08em}.k3-lej i{display:inline-block;width:20px;height:4px;border-radius:2px;margin-inline-end:5px;vertical-align:middle}" +
    ".k3-lej i.ks{background:none;border-top:2px dashed #9fb2c4;height:0}.k3-lej i.hd{width:10px;height:10px;border-radius:50%;border:2px solid #f2777a;background:none}" +
    ".k3-dug{position:absolute;inset-inline-end:12px;top:12px;display:flex;gap:4px}" +
    ".k3-dug button{appearance:none;width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(15,31,44,.78);color:#dbe6ef;font:inherit;font-size:16px;line-height:1;cursor:pointer}" +
    ".k3-dug button:hover{background:#1d3446}" +
    ".k3-alt{position:absolute;inset-inline:12px;bottom:10px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:13px}" +
    ".k3-alt label{display:flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap;text-transform:none;letter-spacing:0;font-size:13px;font-weight:500;color:#dbe6ef;margin:0}.k3-alt input[type=range]{flex:1;min-width:120px;accent-color:#4bb3d6}" +
    ".k3-alt input[type=checkbox]{accent-color:#4bb3d6;width:15px;height:15px}" +
    ".k3-ip{position:absolute;z-index:3;max-width:290px;padding:10px 13px;border-radius:10px;background:#fff;color:#14212b;box-shadow:0 8px 26px rgba(0,0,0,.35);font-size:13px;line-height:1.45;pointer-events:none}" +
    ".k3-ip b{font-size:14px}.k3-ip .kt{color:#c0392b;font-weight:600}.k3-ip small{display:block;color:#6b7d8c;margin-top:3px;font-size:11.5px}" +
    ".k3-not{position:absolute;inset-inline-start:12px;bottom:44px;font-size:11.5px;color:#8ea3b5}" +
    ".k3-bos{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#8ea3b5;font-size:14px;text-align:center;padding:20px}" +
    /* sayfaların ortak parçaları: "Kesit | 3D" seçimi ve üst satır */
    ".k3-ust{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:0 0 12px}" +
    ".k3-sec{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--card)}" +
    ".k3-sec button{appearance:none;border:0;background:none;padding:7px 18px;font:inherit;font-weight:600;color:var(--ink-2);cursor:pointer}" +
    ".k3-sec button.on{background:var(--accent);color:#fff}" +
    ".k3-ust select{min-width:200px;width:auto;flex:0 0 auto}.k3-ust .k3-bilgi{margin-inline-start:auto;color:var(--ink-2);font-size:13px}" +
    /* Sürüm 105.1 · 308: 3D penceresi (yönetici ve işveren sayfalarında ortak) */
    ".k3-dg{appearance:none;display:inline-flex;align-items:center;gap:6px;margin-inline-start:10px;padding:5px 12px;border-radius:9px;border:1px solid var(--accent);background:var(--card);color:var(--accent);font:inherit;font-size:13px;font-weight:600;letter-spacing:0;text-transform:none;line-height:1.2;cursor:pointer;white-space:nowrap}" +
    ".k3-dg:hover{background:var(--accent);color:#fff}.k3-dg svg{width:15px;height:15px;flex:0 0 auto}" +
    "html.k3-acik{overflow:hidden}" +
    ".k3-ort{position:fixed;inset:0;z-index:300;background:rgba(10,22,34,.58);display:flex;align-items:center;justify-content:center}" +
    ".k3-pen{width:min(1360px,95vw);height:min(880px,92vh);background:var(--bg,#e9eff4);border-radius:16px;box-shadow:0 24px 70px rgba(0,0,0,.4);display:flex;flex-direction:column;overflow:hidden}" +
    ".k3-bas{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;background:var(--card);border-bottom:1px solid var(--line)}" +
    ".k3-bas .k3-ad{font-size:17px}.k3-bas .k3-san{font-weight:600;color:var(--ink-2)}.k3-bas select{width:auto;min-width:0;max-width:240px;flex:0 1 auto;margin:0;padding-block:6px}" +
    ".k3-bas .k3-cip{padding:3px 10px;border-radius:999px;background:rgba(18,113,145,.12);color:var(--accent);font-size:12.5px;font-weight:600;white-space:nowrap}" +
    ".k3-bas .k3-bilgi{margin-inline-start:auto;color:var(--ink-2);font-size:13px}" +
    ".k3-x{appearance:none;border:1px solid var(--line);background:var(--card);border-radius:9px;width:34px;height:34px;font-size:16px;line-height:1;cursor:pointer;color:var(--ink);flex:0 0 auto}.k3-x:hover{background:var(--line)}" +
    ".k3-gov{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:14px}" +
    /* 105.2 · 308: pencere yalnız sahne; koordinat çekmecesi (yönetici) açılınca sağda ikinci sütun */
    ".k3-gov.k3-cek{grid-template-columns:minmax(0,1fr) 430px}.k3-gov .k3-yan[hidden]{display:none}" +
    ".k3-sar{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}.k3-sar .k3{flex:1;min-height:0}" +
    ".k3-bos{height:100%;min-height:220px;display:flex;align-items:center;justify-content:center;text-align:center;color:#c9d6e2;background:#0f2233;border-radius:14px;padding:20px;line-height:1.6}" +
    ".k3-kart{position:absolute;left:14px;bottom:60px;z-index:5;width:min(330px,calc(100% - 28px));background:var(--card,#fff);color:var(--ink,#0d1f2b);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:12px 14px}" +
    ".k3-kart[hidden]{display:none}.k3-kb{display:flex;align-items:center;gap:8px;margin-bottom:8px}.k3-kb b{font-size:17px}.k3-kb .k3-kx{margin-inline-start:auto;appearance:none;border:0;background:none;font-size:15px;cursor:pointer;color:var(--ink-2);padding:2px 6px}" +
    ".k3-ki{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;margin-bottom:8px}.k3-ki small{display:block;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3,#7e9aa8);font-weight:600}.k3-ki b{font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums}" +
    ".k3-kd{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}" +
    ".k3-tgs{display:inline-flex;gap:6px}.k3-tg{appearance:none;border:1px solid var(--line);background:var(--card);border-radius:10px;padding:7px 14px;font:inherit;font-weight:600;color:var(--ink-2);cursor:pointer;white-space:nowrap}" +
    ".k3-tg[aria-pressed=\"true\"]{background:var(--accent);border-color:var(--accent);color:#fff}" +
    ".k3-bas{position:relative;padding-inline-end:62px}.k3-bas .k3-x{position:absolute;inset-inline-end:14px;top:11px}" +
    ".k3-bas select{min-width:0;width:auto;max-width:230px}.k3-bas select#k3-kuyu-sec,.k3-bas select#ky3-kuyu-sec{min-width:130px;font-weight:600}" +
    ".k3-bas .k3-bilgi{flex-basis:100%;order:9;margin:0;font-size:12.5px}.k3-bas #k3-koor-ac{margin-inline-start:auto}" +
    ".k3-sol{display:flex;flex-direction:column;gap:6px;min-height:0;min-width:0}.k3-sol .k3{flex:1;min-height:0}.k3-sol .hint{flex:0 0 auto}" +
    ".k3-gov .k3-yan{overflow:auto;min-height:0;align-content:start}" +
    "@media (max-width:900px){.k3-pen{width:100vw;height:100vh;height:100dvh;border-radius:0}.k3-gov{grid-template-columns:minmax(0,1fr);grid-auto-rows:min-content;overflow:auto}.k3-sol .k3{flex:0 0 auto;height:56vh}.k3-gov .k3-yan{overflow:visible}.k3-bas .k3-bilgi{margin-inline-start:0;flex-basis:100%;order:9}.k3-bas .k3-x{margin-inline-start:auto}}" +
    ".k3-onay{display:flex;gap:7px;align-items:center;font-size:13px;font-weight:500;text-transform:none;letter-spacing:0;color:var(--ink);margin:0;cursor:pointer}.k3-onay input[type=checkbox]{width:16px;height:16px;flex:0 0 auto;margin:0;padding:0}" +
    ".k3-sis{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}.k3-sis>span{display:contents}.k3-sis>span[hidden]{display:none}.k3-sis .field{margin:0;min-width:150px}";
  document.head.appendChild(s);
}
function guzelAdim(aralik){ var h = aralik / 5, us = Math.pow(10, Math.floor(Math.log10(h || 1))), n = h / us; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * us; }

function sahne(el, veri, ayar){
  stil(); ayar = ayar || {};
  var T = YAZI[ayar.dil === "en" ? "en" : "tr"];
  var D = {yaw:-32, pitch:24, zoom:1, plan:true, cap:true, olcum:true, yuzey:true, sec:ayar.sec || null, ustunde:null};
  var W = 900, H = 560, kuyular = [], kutu = null, abarti = 1, coklu = false, sade = false, sadeSaat = null;
  el.classList.add("k3");
  el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="3D"></svg>' +
    '<div class="k3-lej"></div><div class="k3-dug"><button type="button" data-k3="yakin" title="' + T.yakin + '">+</button><button type="button" data-k3="uzak" title="' + T.uzak + '">−</button><button type="button" data-k3="sifir" title="' + T.sifirla + '">⟲</button></div>' +
    '<div class="k3-not"></div><div class="k3-alt"><span>' + T.dondur + '</span><input type="range" min="-180" max="180" step="1" value="' + D.yaw + '" data-k3="yaw" aria-label="' + T.dondur + '">' +
    [["plan", T.sPlan], ["cap", T.sCap], ["olcum", T.sOlcum], ["yuzey", T.sYuzey]].map(function(x){
      return '<label><input type="checkbox" data-k3s="' + x[0] + '" checked> ' + x[1] + '</label>'; }).join("") + '</div><div class="k3-ip" hidden></div>';
  var svg = el.querySelector("svg"), ip = el.querySelector(".k3-ip");

  function hazirla(){
    var s = veri.sistem || {}, ham = (veri.kuyular || []).filter(function(k){ return k.dogu != null && k.kuzey != null; });
    var kotlu = ham.filter(function(k){ return k.kot != null; }).map(function(k){ return Number(k.kot); }).sort(function(a, b){ return a - b; });
    var ortaKot = kotlu.length ? kotlu[Math.floor(kotlu.length / 2)] : 0;
    var x0 = 0, y0 = 0; ham.forEach(function(k){ x0 += Number(k.dogu); y0 += Number(k.kuzey); }); x0 /= ham.length || 1; y0 /= ham.length || 1;
    var cx = 1, cy = 1;
    if(s.tur === "cografi"){ cx = 111320 * Math.cos(y0 * RAD); cy = 110574; }
    kuyular = ham.map(function(k){
      var der = Number(k.derinlik) || 0, plan = Number(k.planlanan) || 0, son = Math.max(der, plan, 1);
      var o = {k:k, ax:(Number(k.dogu) - x0) * cx, ay:(Number(k.kuzey) - y0) * cy, az:(k.kot == null ? ortaKot : Number(k.kot)), kotYok:k.kot == null, der:der, plan:plan, son:son};
      o.duz = yol(k, false, son); o.egri = yol(k, true, son);
      return o;
    });
    coklu = kuyular.length > 40;
    kutuHesapla();
  }
  function yolu(o){ return (D.olcum && (o.k.olcumler || []).length) ? o.egri : o.duz; }
  function kutuHesapla(){
    if(!kuyular.length){ kutu = null; return; }
    var b = {x1:Infinity, x2:-Infinity, y1:Infinity, y2:-Infinity, z1:Infinity, z2:-Infinity};
    kuyular.forEach(function(o){ [o.duz, o.egri].forEach(function(p){ p.forEach(function(q){
      b.x1 = Math.min(b.x1, o.ax + q.x); b.x2 = Math.max(b.x2, o.ax + q.x); b.y1 = Math.min(b.y1, o.ay + q.y); b.y2 = Math.max(b.y2, o.ay + q.y);
      b.z1 = Math.min(b.z1, o.az + q.z); b.z2 = Math.max(b.z2, o.az + q.z); }); }); });
    var yatay = Math.max(b.x2 - b.x1, b.y2 - b.y1, 1), dusey = Math.max(b.z2 - b.z1, 1);
    /* tek ya da çok yakın kuyularda kutu en az derinliğin yarısı kadar geniş olsun */
    var enAz = Math.max(dusey * 0.5, 40), pay;
    if(b.x2 - b.x1 < enAz){ pay = (enAz - (b.x2 - b.x1)) / 2; b.x1 -= pay; b.x2 += pay; }
    if(b.y2 - b.y1 < enAz){ pay = (enAz - (b.y2 - b.y1)) / 2; b.y1 -= pay; b.y2 += pay; }
    pay = Math.max(b.x2 - b.x1, b.y2 - b.y1) * 0.08; b.x1 -= pay; b.x2 += pay; b.y1 -= pay; b.y2 += pay;
    yatay = Math.max(b.x2 - b.x1, b.y2 - b.y1);
    /* geniş sahada kuyular görünmez kalmasın: düşey ölçek büyütülür (sahnede yazar) */
    abarti = yatay / dusey > 3 ? Math.min(Math.round(yatay / dusey / 2.2), 20) : 1; if(abarti < 1) abarti = 1;
    var adim = guzelAdim(dusey);
    b.ust = Math.ceil(b.z2 / adim) * adim; if(b.ust - b.z2 > adim * 0.6) b.ust = b.z2;
    b.ust = b.z2; b.alt = b.ust - Math.ceil((b.ust - b.z1) / adim) * adim; b.adim = adim;
    b.mx = (b.x1 + b.x2) / 2; b.my = (b.y1 + b.y2) / 2; b.mz = (b.ust + b.alt) / 2;
    b.kose = Math.sqrt(Math.pow(b.x2 - b.x1, 2) + Math.pow(b.y2 - b.y1, 2)); b.dz = (b.ust - b.alt) * abarti;
    b.r = Math.sqrt(b.kose * b.kose + b.dz * b.dz) / 2;
    kutu = b;
  }
  /* dünya → ekran. Dönen: [sx, sy, derinlik] */
  function iz(x, y, z){
    var b = kutu, dx = x - b.mx, dy = y - b.my, dz = (z - b.mz) * abarti;
    var c = Math.cos(D.yaw * RAD), s = Math.sin(D.yaw * RAD), x1 = dx * c - dy * s, y1 = dx * s + dy * c;
    var cp = Math.cos(D.pitch * RAD), sp = Math.sin(D.pitch * RAD);
    var ys = dz * cp + y1 * sp, dr = y1 * cp - dz * sp;
    /* sığdırma: kutunun yatay köşegeni her açıda ekrana sığar; düşeyde bakış açısına göre */
    var ol = Math.min((W - 170) / b.kose, (H - 150) / (b.dz * cp + b.kose * sp)) * D.zoom, f = 3.2 * b.r, pp = f / (f + dr);
    return [W / 2 + 14 + x1 * ol * pp, H / 2 + 16 - ys * ol * pp, dr];
  }
  function cizgi(pts, stl){ return '<polyline fill="none" points="' + pts.map(function(p){ return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") + '" ' + stl + '/>'; }
  function yuzeyZ(x, y){
    var kl = kuyular.filter(function(o){ return !o.kotYok; });
    if(kl.length < 3) return kl.length ? kl.reduce(function(t, o){ return t + o.az; }, 0) / kl.length : (kutu ? kutu.ust : 0);
    var p = 0, t = 0;
    for(var i = 0; i < kl.length; i++){ var d2 = Math.pow(kl[i].ax - x, 2) + Math.pow(kl[i].ay - y, 2); if(d2 < 1e-6) return kl[i].az; var w = 1 / d2; p += w * kl[i].az; t += w; }
    return p / t;
  }
  /* çizim alanı kabın biçimine uyar: uzun kapta sahne de uzar, boş şerit kalmaz */
  function olcu(){ var r = el.clientWidth ? el.clientHeight / el.clientWidth : 0; if(!(r > 0)) return;
    var h = Math.round(W * Math.max(0.42, Math.min(1.5, r))); if(h !== H){ H = h; svg.setAttribute("viewBox", "0 0 " + W + " " + H); } }
  function ciz(){
    olcu();
    if(!kutu){ svg.innerHTML = ""; el.querySelector(".k3-lej").hidden = true; el.querySelector(".k3-alt").hidden = true; el.querySelector(".k3-dug").hidden = true;
      if(!el.querySelector(".k3-bos")) el.insertAdjacentHTML("beforeend", '<div class="k3-bos">' + esc(ayar.bosYazi || T.bos) + '</div>'); return; }
    var eb = el.querySelector(".k3-bos"); if(eb) eb.remove();
    el.querySelector(".k3-lej").hidden = false; el.querySelector(".k3-alt").hidden = false; el.querySelector(".k3-dug").hidden = false;
    var b = kutu, h = "", i, j, a;
    var kose = [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]];
    /* kutu: alt taban, dikmeler, derinlik halkaları */
    var soluk = 'stroke="#31475a" stroke-width="1"';
    h += cizgi(kose.concat([kose[0]]).map(function(k){ return iz(k[0], k[1], b.alt); }), soluk);
    kose.forEach(function(k){ h += cizgi([iz(k[0], k[1], b.ust), iz(k[0], k[1], b.alt)], soluk); });
    /* derinlik ölçeği: ekranda en soldaki dikme */
    var sol = kose.map(function(k){ return {k:k, s:iz(k[0], k[1], b.mz)}; }).sort(function(p, q){ return p.s[0] - q.s[0]; })[0].k;
    for(var z = b.ust, n = 0; z >= b.alt - 1e-6; z -= b.adim, n++){
      if(n) h += cizgi(kose.concat([kose[0]]).map(function(k){ return iz(k[0], k[1], z); }), 'stroke="#24384a" stroke-width="1"');
      a = iz(sol[0], sol[1], z);
      h += '<line x1="' + (a[0] - 7).toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + a[0].toFixed(1) + '" y2="' + a[1].toFixed(1) + '" stroke="#5d7488"/>' +
        '<text x="' + (a[0] - 11).toFixed(1) + '" y="' + (a[1] + 4).toFixed(1) + '" text-anchor="end" font-size="11" style="fill:#8ea3b5">' + sy(n * b.adim, 0) + ' m</text>';
    }
    /* yüzey ızgarası */
    if(D.yuzey){
      var N = (sade && kuyular.length > 60) ? 6 : 12, gx, gy, pts;
      for(i = 0; i <= N; i++){
        gx = b.x1 + (b.x2 - b.x1) * i / N; pts = [];
        for(j = 0; j <= N; j++){ gy = b.y1 + (b.y2 - b.y1) * j / N; pts.push(iz(gx, gy, yuzeyZ(gx, gy))); }
        h += cizgi(pts, 'stroke="#3f596d" stroke-width="1" opacity=".8"');
        gy = b.y1 + (b.y2 - b.y1) * i / N; pts = [];
        for(j = 0; j <= N; j++){ gx = b.x1 + (b.x2 - b.x1) * j / N; pts.push(iz(gx, gy, yuzeyZ(gx, gy))); }
        h += cizgi(pts, 'stroke="#3f596d" stroke-width="1" opacity=".8"');
      }
    }
    /* kuyular: uzaktaki önce */
    var sirali = kuyular.map(function(o){ var p = yolu(o), m = nokta(p, o.son / 2); return {o:o, p:p, d:iz(o.ax + m.x, o.ay + m.y, o.az + m.z)[2]}; }).sort(function(p, q){ return q.d - p.d; });
    var etiket = "", yerler = [], az = sade && kuyular.length > 60;   /* çok kuyuda döndürürken sade çizim */
    /* vurgulu kuyu en son çizilsin (üstte kalsın), adı da ilk yerleşsin */
    if(ayar.vurgu) sirali.sort(function(p, q){ return (p.o.k.id === ayar.vurgu) - (q.o.k.id === ayar.vurgu); });
    /* adlar üst üste gelmesin: kuyu ağzının sağı, solu, sonra yukarı ve yana doğru ilk boş yer; uzağa düşen ad ince çizgiyle bağlanır */
    var etiketYer = function(ax, ay, yazi){ var w = yazi.length * 7.4 + 6, aday = [], d, s, i, x, y, bulundu = false;
      for(d = 0; d < 9; d++) for(s = 0; s < 3; s++){ aday.push([ax + 9 + s * 64, ay - 9 - d * 15, d + s * 1.6]); aday.push([ax - 9 - w - s * 64, ay - 9 - d * 15, d + s * 1.6 + 0.5]); }
      aday.sort(function(p, q){ return p[2] - q[2]; });
      for(i = 0; i < aday.length; i++){ x = aday[i][0]; y = aday[i][1];
        if(x < 6 || x + w > W - 6 || y < 52 || y > H - 8) continue;
        if(!yerler.some(function(r){ return x < r[0] + r[2] && x + w > r[0] && Math.abs(y - r[1]) < 15; })){ bulundu = true; break; } }
      if(!bulundu){ x = Math.min(Math.max(ax + 9, 6), W - w - 6); y = Math.min(Math.max(ay - 9, 52), H - 8); }
      yerler.push([x, y, w]);
      return {x:x, y:y, cizgi:(Math.abs(y - (ay - 9)) > 16 || Math.abs((x > ax ? x - 9 : x + w + 9) - ax) > 16) ? [x > ax ? x - 2 : x + w + 2, y - 4] : null}; };
    sirali.forEach(function(e){
      var o = e.o, p = e.p, k = o.k, secili = D.sec === k.id || D.ustunde === k.id;
      /* vurgu: pencere bir kuyu için açıldıysa o kuyu öne çıkar, öbürleri soluk (üstüne gelinen yine parlar) */
      var vurgulu = ayar.vurgu && k.id === ayar.vurgu, soluk = ayar.vurgu && !vurgulu && !secili;
      var E = function(q){ return iz(o.ax + q.x, o.ay + q.y, o.az + q.z); };
      var g = '<g data-kuyu="' + esc(k.id) + '" style="cursor:pointer"' + (soluk ? ' opacity=".4"' : '') + '>';
      /* geniş görünmez şerit: üstüne gelmek ve basmak kolay olsun (döndürürken gerekmez) */
      if(!az) g += cizgi(parca(p, 0, o.son).map(E), 'stroke="transparent" stroke-width="16" stroke-linecap="round"');
      if(D.plan && o.son > o.der + 0.01) g += cizgi(parca(p, o.der, o.son).map(E), 'stroke="#9fb2c4" stroke-width="' + (secili ? 2 : 1.4) + '" stroke-dasharray="5 5" opacity=".85"');
      if(o.der > 0){
        var kalin = (secili || vurgulu) ? 5.5 : 4, cl = (k.caplar || []).filter(function(c){ return c.son > c.bas; });
        if(!D.cap || !cl.length) g += cizgi(parca(p, 0, o.der).map(E), 'stroke="' + RENK.duz + '" stroke-width="' + kalin + '" stroke-linecap="round"');
        else {
          g += cizgi(parca(p, 0, o.der).map(E), 'stroke="' + RENK.diger + '" stroke-width="' + kalin + '" stroke-linecap="round" opacity=".55"');
          cl.forEach(function(c){ var bs = Math.max(0, Number(c.bas)), sn = Math.min(o.der, Number(c.son)); if(sn <= bs) return;
            g += cizgi(parca(p, bs, sn).map(E), 'stroke="' + (RENK[String(c.cap || "").toUpperCase()] || RENK.diger) + '" stroke-width="' + kalin + '" stroke-linecap="round"'); });
        }
        if(!az){ a = E(nokta(p, o.der)); g += '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="3.2" fill="#fff"/>'; }
      }
      if(D.olcum && !az) (k.olcumler || []).forEach(function(ol){ var md = Number(ol.derinlik); if(!(md > 0) || md > o.son) return; a = E(nokta(p, md));
        g += '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="3.4" fill="#0f1f2c" stroke="#fff" stroke-width="1.4"/>'; });
      a = E(p[0]);
      if(ayar.hedefAlti && ayar.hedefAlti[k.id]) g += '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="10" fill="none" stroke="#f2777a" stroke-width="2"/>';
      g += '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="' + (secili ? 5 : 3.8) + '" fill="#fff" stroke="#0f1f2c" stroke-width="1"/></g>';
      h += g;
      if((!coklu && !az) || secili || vurgulu){ var ey = etiketYer(a[0], a[1], String(k.kod));
        if(ey.cizgi) etiket += '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + ey.cizgi[0].toFixed(1) + '" y2="' + ey.cizgi[1].toFixed(1) + '" stroke="#7d93a6" stroke-width="1" opacity=".8" style="pointer-events:none"/>';
        etiket += '<text x="' + ey.x.toFixed(1) + '" y="' + ey.y.toFixed(1) + '" font-size="' + (vurgulu ? 14.5 : 12.5) + '" font-weight="' + (secili || vurgulu ? 700 : 600) + '"' + (soluk ? ' opacity=".55"' : '') + ' style="pointer-events:none">' + esc(k.kod) + '</text>'; }
    });
    h += etiket;
    /* kuzey oku */
    var c0 = Math.cos(D.yaw * RAD), s0 = Math.sin(D.yaw * RAD), sp0 = Math.sin(D.pitch * RAD), ox = W - 62, oy = H - 78, L = 26;
    var nx = -s0 * L, ny = -c0 * sp0 * L;
    h += '<g opacity=".95"><circle cx="' + ox + '" cy="' + oy + '" r="3" fill="#dbe6ef"/><line x1="' + ox + '" y1="' + oy + '" x2="' + (ox + nx).toFixed(1) + '" y2="' + (oy + ny).toFixed(1) + '" stroke="#dbe6ef" stroke-width="2" stroke-linecap="round"/>' +
      '<text x="' + (ox + nx * 1.45).toFixed(1) + '" y="' + (oy + ny * 1.45 + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700">' + T.K + '</text></g>';
    svg.innerHTML = h;
    /* açıklama: yalnız sahnede geçen çaplar */
    var gecen = {}, capsiz = false; kuyular.forEach(function(o){ (o.k.caplar || []).forEach(function(c){ gecen[String(c.cap || "").toUpperCase()] = 1; });
      if(o.der > 0 && !(o.k.caplar || []).some(function(c){ return c.son > c.bas; })) capsiz = true; });
    var lej = '<b>' + T.delinen + '</b>' + (D.cap ? ["PQ", "HQ", "NQ", "PW", "BQ"].filter(function(c){ return gecen[c]; }).map(function(c){ return '<span><i style="background:' + RENK[c] + '"></i>' + c + '</span>'; }).join("") + (capsiz ? '<span><i style="background:' + RENK.duz + '"></i>' + T.capYok + '</span>' : '') : '<span><i style="background:' + RENK.duz + '"></i></span>') +
      '<b>' + T.planlanan + '</b><span><i class="ks"></i>' + T.kalan + '</span>' + (ayar.hedefAlti && Object.keys(ayar.hedefAlti).length ? '<span><i class="hd"></i>' + T.hedef + '</span>' : '');
    el.querySelector(".k3-lej").innerHTML = lej;
    el.querySelector(".k3-not").textContent = abarti > 1 ? T.dusey + " ×" + abarti : "";
  }
  function ipucu(id, ev){
    var o = kuyular.filter(function(x){ return x.k.id === id; })[0];
    if(!o){ ip.hidden = true; return; }
    var k = o.k, cl = (k.caplar || []).map(function(c){ return c.cap; }).join(" → "), n = (k.olcumler || []).length, sp = sapma(k);
    var yon = k.egim_yon === "yukari" ? "+" : k.egim_yon === "yatay" ? "" : "−";
    ip.innerHTML = '<b>' + esc(k.kod) + '</b>' + (k.kule ? ' · ' + esc(k.kule) : '') + '<br>' +
      (o.der > 0 ? sy(o.der, 2) : (k.durum === "planned" ? T.planli : "0")) + (o.plan ? ' / ' + sy(o.plan, 0) + ' m' : (o.der > 0 ? ' m' : '')) +
      ' · ' + T.egim + ' ' + yon + sy(k.egim_yon === "yatay" ? 0 : (k.egim == null ? 90 : k.egim), 1) + '°' + (k.azimut != null ? ' · ' + T.azimut + ' ' + sy(k.azimut, 1) + '°' : '') +
      ((cl || n) ? '<br>' + [cl, n ? n + ' ' + T.olcum + (sp != null ? ' · ' + T.sapma + ' ' + sy(sp, 1) + ' m' : '') : ''].filter(Boolean).join(' · ') : '') +
      (ayar.ekSatir && ayar.ekSatir(k) ? '<br>' + ayar.ekSatir(k) : '') +
      (yolu(o).azYok ? '<small>⚠ ' + T.azYok + '</small>' : '') + (o.kotYok ? '<small>⚠ ' + T.kotYok + '</small>' : '') +
      (ayar.tikla ? '<small>' + esc(ayar.basYazi || T.bas) + '</small>' : '');
    ip.hidden = false;
    var r = el.getBoundingClientRect(), x = ev.clientX - r.left + 16, y = ev.clientY - r.top + 12;
    if(x + ip.offsetWidth > r.width - 8) x = ev.clientX - r.left - ip.offsetWidth - 16;
    if(y + ip.offsetHeight > r.height - 8) y = r.height - ip.offsetHeight - 8;
    ip.style.left = Math.max(8, x) + "px"; ip.style.top = Math.max(8, y) + "px";
  }
  /* ---- etkileşim ---- */
  var sur = null, parmak = {}, kistir = null, oynadi = false;
  svg.addEventListener("pointerdown", function(ev){
    parmak[ev.pointerId] = [ev.clientX, ev.clientY]; oynadi = false;
    var l = Object.keys(parmak);
    if(l.length === 2){ var p = parmak[l[0]], q = parmak[l[1]]; kistir = {d:Math.hypot(p[0] - q[0], p[1] - q[1]), z:D.zoom}; sur = null; }
    else sur = {x:ev.clientX, y:ev.clientY, yaw:D.yaw, pitch:D.pitch};
    try{ svg.setPointerCapture(ev.pointerId); }catch(e){}
  });
  svg.addEventListener("pointermove", function(ev){
    if(parmak[ev.pointerId]) parmak[ev.pointerId] = [ev.clientX, ev.clientY];
    var l = Object.keys(parmak);
    if(kistir && l.length === 2){ var p = parmak[l[0]], q = parmak[l[1]];
      D.zoom = Math.max(0.4, Math.min(8, kistir.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / (kistir.d || 1))); oynadi = true; sade = true; ciz(); return; }
    if(sur){
      var dx = ev.clientX - sur.x, dy = ev.clientY - sur.y;
      if(Math.abs(dx) + Math.abs(dy) > 4){ oynadi = true; el.classList.add("surukle"); ip.hidden = true; }
      if(oynadi){ D.yaw = ((sur.yaw + dx * 0.45 + 540) % 360) - 180; D.pitch = Math.max(4, Math.min(86, sur.pitch + dy * 0.3));
        el.querySelector('[data-k3="yaw"]').value = D.yaw; sade = true; ciz(); }
      return;
    }
    var g = ev.target.closest && ev.target.closest("[data-kuyu]"), id = g ? g.getAttribute("data-kuyu") : null;
    if(id !== D.ustunde){ D.ustunde = id; ciz(); }
    if(id) ipucu(id, ev); else ip.hidden = true;
  });
  var birak = function(ev){
    delete parmak[ev.pointerId]; if(Object.keys(parmak).length < 2) kistir = null;
    var tik = sur && !oynadi; sur = null; el.classList.remove("surukle");
    if(sade){ sade = false; ciz(); }
    if(tik){
      var hedef = document.elementFromPoint(ev.clientX, ev.clientY), g = hedef && hedef.closest ? hedef.closest("[data-kuyu]") : null;
      if(g){ D.sec = g.getAttribute("data-kuyu"); ciz(); if(ayar.tikla) ayar.tikla(D.sec); }
    }
  };
  svg.addEventListener("pointerup", birak); svg.addEventListener("pointercancel", birak);
  svg.addEventListener("pointerleave", function(){ if(!sur){ ip.hidden = true; if(D.ustunde){ D.ustunde = null; ciz(); } } });
  svg.addEventListener("wheel", function(ev){ ev.preventDefault(); D.zoom = Math.max(0.4, Math.min(8, D.zoom * (ev.deltaY < 0 ? 1.12 : 1 / 1.12))); sade = true; ciz();
    clearTimeout(sadeSaat); sadeSaat = setTimeout(function(){ sade = false; ciz(); }, 180); }, {passive:false});
  el.addEventListener("input", function(ev){ var t = ev.target;
    if(t.getAttribute("data-k3") === "yaw"){ D.yaw = Number(t.value); sade = true; ciz(); } });
  el.addEventListener("change", function(ev){ var s = ev.target.getAttribute && ev.target.getAttribute("data-k3s");
    if(ev.target.getAttribute && ev.target.getAttribute("data-k3") === "yaw"){ sade = false; ciz(); return; }
    if(s){ D[s] = ev.target.checked; if(s === "olcum") kutuHesapla(); ciz(); } });
  el.addEventListener("click", function(ev){ var b = ev.target.closest && ev.target.closest("button[data-k3]"); if(!b) return;
    var n = b.getAttribute("data-k3");
    if(n === "yakin") D.zoom = Math.min(8, D.zoom * 1.25); else if(n === "uzak") D.zoom = Math.max(0.4, D.zoom / 1.25);
    else { D.yaw = -32; D.pitch = 24; D.zoom = 1; el.querySelector('[data-k3="yaw"]').value = D.yaw; }
    ciz(); });

  hazirla(); ciz();
  if(window.ResizeObserver){ var son = el.clientWidth + "x" + el.clientHeight;
    new ResizeObserver(function(){ var y = el.clientWidth + "x" + el.clientHeight; if(y !== son && el.clientWidth){ son = y; ciz(); } }).observe(el); }
  return {
    guncelle:function(v, a){ veri = v; if(a) Object.keys(a).forEach(function(k){ ayar[k] = a[k]; }); hazirla(); ciz(); },
    sec:function(id){ D.sec = id; ciz(); },
    durum:function(){ return {cizilen:kuyular.length, toplam:(veri.kuyular || []).length, abarti:abarti, yaw:D.yaw, pitch:D.pitch, zoom:D.zoom, sade:sade,
      azYok:kuyular.filter(function(o){ return o.duz.azYok; }).length, kotYok:kuyular.filter(function(o){ return o.kotYok; }).length}; },
    bak:function(yaw, pitch, zoom){ if(yaw != null) D.yaw = yaw; if(pitch != null) D.pitch = pitch; if(zoom != null) D.zoom = zoom; el.querySelector('[data-k3="yaw"]').value = D.yaw; ciz(); }
  };
}

try{ stil(); }catch(e){}
return {sahne:sahne, yol:yol, nokta:nokta, sapma:sapma, sayi:sayi, tabloAyir:tabloAyir, sistemAd:sistemAd, alanAd:alanAd,
        sistemFormHtml:sistemFormHtml, sistemFormBagla:sistemFormBagla, sistemFormOku:sistemFormOku, RENK:RENK};
})();
