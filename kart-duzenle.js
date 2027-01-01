/* ============================================================
   VARDİYA KARTINDA YÖNETİCİ DÜZELTMESİ (sürüm 82 · 153. dosya)
   ============================================================
   Tayfun: "Bu sayfada düzenleme yapabilmemiz lazım; yöneticinin şef
   paneline dönmesi çok saçma oluyor."

   Kart tek büyük forma dönmez: her bölümün başında ✎ var, basılan bölüm
   yerinde düzenlenir, kartın geri kalanı okunur kalır.

     ✎ ile      Manevra · Operasyonlar · Ekip · Mazot / motor sayacı ·
                Malzeme · Kuyu durumu
     işaret     Ön kontrol "Gördüm / giderildi" · Yönetici notu
     ⋯ menüsü   Form no · Taşı (tarih / vardiya / kule / kuyu) · Kaldır ·
                Saha formunda aç (ölçümler için eski yol)

   Kurallar sunucuda (vardiya_yonetici_duzelt, 107): sebep zorunlu, iz
   bırakır; yönetici onayı kalır, işveren onayı düşer; kapalı ayda önce
   ay açılır, kesin ayda düzeltme yok; manevra bitişi değişince sonraki
   vardiyalar için "kaydır?" sorusu.

   Kullanım (kart çizildikten sonra):
     VKDUZ.bagla(sb, hedef, vardiyaKimligi, {yenile: function(mesaj){…}});
   ============================================================ */
window.VKDUZ = (function(){
"use strict";

function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){
  return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]; }); }
function tl(n, d){ d = d === undefined ? 2 : d;
  return Number(n || 0).toLocaleString("tr-TR", {minimumFractionDigits:d, maximumFractionDigits:d}); }
function trd(s){ return s ? String(s).slice(8, 10) + "." + String(s).slice(5, 7) + "." + String(s).slice(0, 4) : "—"; }
function zmn(t){ return (window.SP && SP.zamanYaz) ? SP.zamanYaz(t, {yilsiz:1, bos:""}) : ""; }
function sayi(x){ var t = String(x == null ? "" : x).trim().replace(",", "."); return t === "" || isNaN(Number(t)) ? null : Number(t); }

var CAPLAR = ["PQ","HQ","NQ","BQ","PQ3","HQ3","NQ3"];
var OP_TUR = [["bekleme","Bekleme"],["takim","Takım çekme / indirme"],["temizlik","Temizlik"],["nakliye","Nakliye"],
              ["muhafaza","Muhafaza borusu"],["ariza","Arıza"],["kuyu_bitimi","Kuyu bitimi"],["delgi","Delgi"]];
/* 106.5: bekleme sebepleri — işveren / saha, yüklenici kaynaklı dört sebep, diğer; eski iki seçenek düzeltme için duruyor */
var OP_SEBEP = {bekleme:[["musteri","Yer teslimi / talimat"],["su","Su temini"],["malzeme","İşverenin malzemesi"],
                          ["hava","Hava koşulları"],["yol","Yol / erişim"],
                          ["yuk_ekip","Yüklenici · ekip / personel eksik"],["yuk_yakit","Yüklenici · yakıt bitti"],
                          ["yuk_malzeme","Yüklenici · malzeme / takım bekleniyor"],["yuk_arac","Yüklenici · araç / servis bekleniyor"],
                          ["diger","Diğer sebep"],["operasyonel","Yüklenici kaynaklı (sebepsiz, eski kayıt)"],["operasyonel_degil","Operasyonel değil (sebep yok, eski kayıt)"]],
                kuyu_bitimi:[["kuyu_sonu","Kuyu sonu"],["kuyu_iptali","Kuyu iptali"]]};
var GOREV = [["sondor","Sondör"],["sondor_yardimcisi","Sondör yardımcısı"],["yardimci","Yardımcı personel"],["formen","Formen"],["sofor","Şoför"]];
var BOLUM = {"Manevra":"manevra", "Operasyonlar":"operasyon", "Ekip":"ekip", "Mazot":"mazot", "Motor":"mazot",
             "Malzeme":"malzeme", "Kuyu durumu":"kuyu"};
var BOLUM_AD = {manevra:"Manevra", operasyon:"Operasyonlar", ekip:"Ekip", mazot:"Mazot ve motor sayacı", malzeme:"Malzeme",
                kuyu:"Kuyu durumu", form:"Form no", tasi:"Vardiyayı taşı", sil:"Vardiyayı kaldır"};

function secenek(liste, deger, bos){
  return (bos != null ? '<option value="">' + esc(bos) + '</option>' : '') + liste.map(function(x){
    return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(deger == null ? "" : deger) ? " selected" : "") + '>' + esc(x[1]) + '</option>'; }).join("");
}

/* ---------------- editörler ---------------- */
function manevraSatir(r, V){
  var caplar = CAPLAR.slice(); if(r.diameter && caplar.indexOf(r.diameter) < 0) caplar.push(r.diameter);
  return '<tr data-kisi="' + esc(r.personnel_id || "") + '">' +
    '<td><input type="time" class="m-bas" value="' + esc(r.bas_saat || "") + '" aria-label="Başlangıç saati"></td>' +
    '<td><input type="time" class="m-bit" value="' + esc(r.bit_saat || "") + '" aria-label="Bitiş saati"></td>' +
    '<td><select class="m-cap" aria-label="Çap">' + secenek(caplar.map(function(c){ return [c, c]; }), r.diameter, "—") + '</select></td>' +
    '<td><input type="number" step="0.01" inputmode="decimal" class="m-from" value="' + esc(r.from_m == null ? "" : r.from_m) + '" aria-label="Başlangıç metresi"></td>' +
    '<td><input type="number" step="0.01" inputmode="decimal" class="m-to" value="' + esc(r.to_m == null ? "" : r.to_m) + '" aria-label="Bitiş metresi"></td>' +
    '<td class="m-metre num"></td>' +
    '<td><button type="button" class="vkd-x" data-sil-satir title="Satırı sil" aria-label="Satırı sil">×</button></td></tr>';
}
function opSatir(o){
  var seb = OP_SEBEP[o.tur];
  return '<div class="vkd-op" data-ham="' + esc(JSON.stringify({from_m:o.from_m, to_m:o.to_m, cap:o.cap})) + '">' +
    '<select class="o-tur" aria-label="Operasyon türü">' + secenek(OP_TUR, o.tur) + '</select>' +
    '<input type="time" class="o-bas" value="' + esc(o.bas || "") + '" aria-label="Başlangıç saati"' + (o.tur === "delgi" ? " disabled" : "") + '>' +
    '<input type="time" class="o-bit" value="' + esc(o.bit || "") + '" aria-label="Bitiş saati"' + (o.tur === "delgi" ? " disabled" : "") + '>' +
    '<select class="o-sebep" aria-label="Sebep"' + (seb ? "" : " hidden") + '>' + (seb ? secenek(seb, o.sebep, "sebep") : "") + '</select>' +
    '<input class="o-not" value="' + esc(o.note || "") + '" placeholder="' + (o.tur === "delgi" ? "manevralar yukarıda" : "Not (ör. su tankeri bekleniyor)") + '" aria-label="Not"' + (o.tur === "delgi" ? " disabled" : "") + '>' +
    '<button type="button" class="vkd-x" data-sil-satir title="Satırı sil" aria-label="Satırı sil">×</button></div>';
}
function ekipSatir(e, V){
  var kisiler = (V.kisiler || []).map(function(k){ return [k.id, k.ad]; });
  if(e.personnel_id && !kisiler.some(function(k){ return k[0] === e.personnel_id; })) kisiler.unshift([e.personnel_id, e.ad || "(pasif kişi)"]);
  return '<div class="vkd-sat2"><select class="e-kisi" aria-label="Kişi">' + secenek(kisiler, e.personnel_id, "— kişi seçin —") + '</select>' +
    '<select class="e-gorev" aria-label="Görev">' + secenek(GOREV, e.crew_role || "yardimci") + '</select>' +
    '<button type="button" class="vkd-x" data-sil-satir title="Kişiyi çıkar" aria-label="Kişiyi çıkar">×</button></div>';
}
function malzemeSatir(m, V){
  var l = (V.malzemeler || []).map(function(x){ return [x.id, x.ad + (x.birim ? " (" + x.birim + ")" : "")]; });
  if(m.material_id && !l.some(function(x){ return x[0] === m.material_id; })) l.unshift([m.material_id, m.ad || "(pasif malzeme)"]);
  return '<div class="vkd-sat2"><select class="z-mlz" aria-label="Malzeme">' + secenek(l, m.material_id, "— malzeme seçin —") + '</select>' +
    '<input type="number" step="0.01" inputmode="decimal" class="z-qty" value="' + esc(m.qty == null ? "" : m.qty) + '" placeholder="miktar" aria-label="Miktar">' +
    '<button type="button" class="vkd-x" data-sil-satir title="Satırı sil" aria-label="Satırı sil">×</button></div>';
}
function editor(b, V){
  var bs = V.baslik || {}, h = "";
  if(b === "manevra"){
    h = '<div class="vkd-scroll"><table class="vkd-tbl"><thead><tr><th>Başlangıç</th><th>Bitiş</th><th>Çap</th><th>Baş. (m)</th><th>Bitiş (m)</th><th>Metre</th><th></th></tr></thead>' +
      '<tbody>' + (V.runs || []).map(function(r){ return manevraSatir(r, V); }).join("") + '</tbody></table></div>' +
      '<div class="vkd-alt"><button type="button" class="vkd-ekle" data-ekle="manevra">+ Manevra</button><span class="vkd-top"></span></div>';
  } else if(b === "operasyon"){
    h = '<div class="vkd-ops">' + (V.ops || []).map(opSatir).join("") + '</div>' +
      '<div class="vkd-alt"><button type="button" class="vkd-ekle" data-ekle="operasyon">+ Operasyon</button>' +
      '<span class="vkd-ip">Bekleme ve arıza süresi hakedişe girer; saatleri kâğıt formla karşılaştırın.</span></div>';
  } else if(b === "ekip"){
    h = '<div class="vkd-liste">' + (V.ekip || []).map(function(e){ return ekipSatir(e, V); }).join("") + '</div>' +
      '<div class="vkd-alt"><button type="button" class="vkd-ekle" data-ekle="ekip">+ Kişi</button>' +
      '<span class="vkd-ip">Puantaj ve maaş vardiya ekibinden hesaplanır.</span></div>';
  } else if(b === "mazot"){
    h = '<div class="vkd-iki"><label>Mazot (lt)<input type="number" step="1" inputmode="decimal" class="d-mazot" value="' + esc(bs.fuel_liters == null ? "" : bs.fuel_liters) + '"></label>' +
      '<label>Motor sayacı (saat)<input type="number" step="0.1" inputmode="decimal" class="d-sayac" value="' + esc(bs.motor_sayac == null ? "" : bs.motor_sayac) + '"></label></div>';
  } else if(b === "malzeme"){
    h = '<div class="vkd-liste">' + (V.malzeme || []).map(function(m){ return malzemeSatir(m, V); }).join("") + '</div>' +
      '<div class="vkd-alt"><button type="button" class="vkd-ekle" data-ekle="malzeme">+ Malzeme</button>' +
      '<span class="vkd-ip">Kuyuda kalan malzeme burada değişmez.</span></div>';
  } else if(b === "kuyu"){
    h = '<div class="vkd-iki"><label>Vardiya sonunda kuyu<select class="d-kuyu">' +
      secenek([["","Devam ediyor"],["kuyu_sonu","Kuyu sonu (bitti)"],["kuyu_iptali","Kuyu iptali"]], bs.end_state || "") + '</select></label></div>' +
      '<div class="vkd-ip">Kuyunun kendi durumu (deliniyor / bitti) Kayıtlar › Projeler › Kuyular\'dan değişir.</div>';
  } else if(b === "form"){
    h = '<div class="vkd-iki"><label>Kâğıt form no<input class="d-form" value="' + esc(bs.paper_no || "") + '"></label></div>';
  } else if(b === "tasi"){
    h = '<div class="vkd-iki"><label>Tarih<input type="date" class="t-gun" value="' + esc(bs.work_date || "") + '"></label>' +
      '<label>Vardiya<select class="t-slot">' + secenek((V.slotlar || []).map(function(s){ return [s.slot, s.ad]; }), bs.shift_slot) + '</select></label>' +
      '<label>Kule<select class="t-kule">' + secenek((V.kuleler || []).map(function(k){ return [k.id, k.kod]; }), bs.machine_id) + '</select></label>' +
      '<label>Kuyu<select class="t-kuyu">' + secenek((V.kuyular || []).map(function(k){ return [k.id, k.kod]; }), bs.well_id) + '</select></label></div>' +
      '<div class="vkd-ip">Kayıt seçilen güne, vardiyaya, kuleye ve kuyuya taşınır. O yuvada başka kayıt varsa taşınmaz.</div>';
  } else if(b === "sil"){
    h = '<div class="vkd-uy">Vardiya listelerden, metrajdan ve puantajdan çıkar. Silinmez; kayıt olarak durur ve geri alınabilir.</div>';
  }
  return h;
}
function yeniSatir(b, kutu, V){
  if(b === "manevra"){
    var s = kutu.querySelectorAll(".vkd-tbl tbody tr"), son = s[s.length - 1];
    var r = {diameter: son ? son.querySelector(".m-cap").value : "", from_m: son ? sayi(son.querySelector(".m-to").value) : (V.son_bitis || ""),
             to_m: "", bas_saat: son ? son.querySelector(".m-bit").value : "", bit_saat: "", personnel_id: son ? son.dataset.kisi : ""};
    kutu.querySelector(".vkd-tbl tbody").insertAdjacentHTML("beforeend", manevraSatir(r, V));
    var y = kutu.querySelectorAll(".vkd-tbl tbody tr"); y[y.length - 1].querySelector(".m-to").focus();
  } else if(b === "operasyon"){
    kutu.querySelector(".vkd-ops").insertAdjacentHTML("beforeend", opSatir({tur:"bekleme", sebep:"operasyonel_degil"}));
  } else if(b === "ekip"){
    kutu.querySelector(".vkd-liste").insertAdjacentHTML("beforeend", ekipSatir({crew_role:"yardimci"}, V));
  } else if(b === "malzeme"){
    kutu.querySelector(".vkd-liste").insertAdjacentHTML("beforeend", malzemeSatir({}, V));
  }
  metreYaz(kutu);
}
function metreYaz(kutu){
  var top = 0;
  Array.prototype.forEach.call(kutu.querySelectorAll(".vkd-tbl tbody tr"), function(tr){
    var a = sayi(tr.querySelector(".m-from").value), z = sayi(tr.querySelector(".m-to").value), m = a != null && z != null ? z - a : null;
    tr.querySelector(".m-metre").textContent = m == null ? "" : tl(m);
    tr.classList.toggle("vkd-kotu", m != null && m <= 0);
    if(m != null && m > 0) top += m; });
  var t = kutu.querySelector(".vkd-top"); if(t) t.textContent = "Toplam " + tl(top) + " m";
}
/* 106.16: yasak olmayan ama şüpheli olanlar; kaydetmeden önce bir kez sorulur */
function dkk(t){ var p = String(t || "").split(":"); return p.length < 2 ? null : Number(p[0]) * 60 + Number(p[1]); }
function suphe(b, veri, V){
  if(b !== "manevra" && b !== "operasyon") return [];
  var u = [], bs = V.baslik || {}, sl = (V.slotlar || []).filter(function(s){ return String(s.slot) === String(bs.shift_slot); })[0] || {}, v0 = dkk(sl.bas), v1 = dkk(sl.bit), l = [];
  var sure = v0 != null && v1 != null ? ((v1 - v0 + 1440) % 1440 || 1440) : null;
  var ekle = function(ad, bas, bit){ var x = dkk(bas), y = dkk(bit); if(x == null || y == null) return;
    var a = v0 == null ? x : (x - v0 + 1440) % 1440, z = v0 == null ? y : (y - v0 + 1440) % 1440; if(z <= a) z += 1440; l.push({ad:ad, yz:bas + "–" + bit, a:a, z:z, yeni:true}); return l[l.length - 1]; };
  if(b === "manevra"){
    var son = null;
    veri.runs.forEach(function(r, i){
      if(son != null && r.from_m > son + 0.005) u.push("Arada boşluk var: " + tl(son) + " m'den " + tl(r.from_m) + " m'ye " + tl(r.from_m - son) + " m hiçbir manevrada yok; hakedişe girmez.");
      son = r.to_m; ekle((i + 1) + ". manevra", r.bas_saat, r.bit_saat); });
    (V.ops || []).forEach(function(o){ if(o.tur !== "delgi"){ var x = ekle(opAd(o.tur), o.bas, o.bit); if(x) x.yeni = false; } });
  } else {
    veri.ops.forEach(function(o, i){ if(o.tur !== "delgi") ekle((i + 1) + ". satır (" + opAd(o.tur) + ")", o.bas, o.bit); });
    (V.runs || []).forEach(function(r, i){ var x = ekle((i + 1) + ". manevra", r.bas_saat, r.bit_saat); if(x) x.yeni = false; });
  }
  l.forEach(function(x, i){
    if(x.yeni && sure != null && x.z > sure) u.push(x.ad + " " + x.yz + ", vardiya saatinin (" + sl.bas + "–" + sl.bit + ") dışında.");
    l.slice(i + 1).forEach(function(y){ if((x.yeni || y.yeni) && x.a < y.z && y.a < x.z) u.push("Saatler üst üste: " + x.ad + " " + x.yz + " ile " + y.ad + " " + y.yz + "."); }); });
  return u;
}
function opAd(t){ return (OP_TUR.filter(function(x){ return x[0] === t; })[0] || [0, t])[1]; }
/* Editördeki değerleri sunucunun beklediği biçime çevirir; eksik varsa Error atar. */
function oku(b, kutu){
  var q = function(s){ return kutu.querySelector(s); }, hepsi = function(s){ return Array.prototype.slice.call(kutu.querySelectorAll(s)); };
  if(b === "manevra") return {runs: hepsi(".vkd-tbl tbody tr").map(function(tr, i){
    var a = sayi(tr.querySelector(".m-from").value), z = sayi(tr.querySelector(".m-to").value);
    if(a == null || z == null) throw new Error((i + 1) + ". manevra: başlangıç ve bitiş metresini yazın.");
    return {diameter: tr.querySelector(".m-cap").value, from_m: a, to_m: z, bas_saat: tr.querySelector(".m-bas").value || null,
            bit_saat: tr.querySelector(".m-bit").value || null, personnel_id: tr.dataset.kisi || null}; })};
  if(b === "operasyon") return {ops: hepsi(".vkd-op").map(function(o, i){
    var ham = {}; try{ ham = JSON.parse(o.dataset.ham || "{}"); }catch(e){}
    var tur = o.querySelector(".o-tur").value, bas = o.querySelector(".o-bas").value, bit = o.querySelector(".o-bit").value;
    if(tur !== "delgi" && ((bas && !bit) || (!bas && bit))) throw new Error((i + 1) + ". operasyon: başlangıç ve bitiş saatinin ikisini de yazın.");
    return {tur: tur, bas: tur === "delgi" ? null : (bas || null), bit: tur === "delgi" ? null : (bit || null),
            sebep: o.querySelector(".o-sebep").hidden ? null : (o.querySelector(".o-sebep").value || null),
            note: tur === "delgi" ? null : (o.querySelector(".o-not").value.trim() || null),
            from_m: ham.from_m == null ? null : ham.from_m, to_m: ham.to_m == null ? null : ham.to_m, cap: ham.cap || null}; })};
  if(b === "ekip") return {ekip: hepsi(".vkd-liste .vkd-sat2").map(function(r, i){
    var k = r.querySelector(".e-kisi").value; if(!k) throw new Error((i + 1) + ". satır: kişi seçin ya da satırı silin.");
    return {personnel_id: k, crew_role: r.querySelector(".e-gorev").value}; })};
  if(b === "mazot") return {fuel_liters: sayi(q(".d-mazot").value), motor_sayac: sayi(q(".d-sayac").value)};
  if(b === "malzeme") return {rows: hepsi(".vkd-liste .vkd-sat2").map(function(r, i){
    var m = r.querySelector(".z-mlz").value, n = sayi(r.querySelector(".z-qty").value);
    if(!m) throw new Error((i + 1) + ". satır: malzeme seçin ya da satırı silin.");
    if(!(n > 0)) throw new Error((i + 1) + ". satır: miktarı yazın.");
    return {material_id: m, qty: n}; })};
  if(b === "kuyu") return {end_state: q(".d-kuyu").value || null};
  if(b === "form") return {paper_no: q(".d-form").value.trim()};
  if(b === "tasi") return {work_date: q(".t-gun").value, shift_slot: Number(q(".t-slot").value) || null, machine_id: q(".t-kule").value, well_id: q(".t-kuyu").value};
  return {};
}

/* ============================================================
   YAZIŞMA (sürüm 82 · 196, 197)
   ============================================================
   İki kanal, asla karışmaz:
     ic       yönetici ↔ şantiye şefi (işveren görmez)
     isveren  işveren ↔ yönetici (şirket ayarı açıksa şef de yazar)
   yazisma(sb, kutu, {kanal, shift, proje, gun, konu, dil, bitince})
   kutunun içine konuyu ve yazma alanını çizer; okununca okundu sayılır. */
var YZ_AD = {
  tr:{ic_y:"Şef ile yazışma", ic_s:"Yönetici ile yazışma", is_y:"İşverenle yazışma", is_i:"Yükleniciyle yazışma",
      gizli:"İşveren görmez", acik:"İşveren görür", bos:"Henüz mesaj yok.", yaz:"Mesajınızı yazın…", gonder:"Gönder",
      coz:"Çözüldü işaretle", cozuldu:"✓ Çözüldü", ac:"yeniden aç", okur:"Bu yazışmayı yalnız okuyabilirsiniz.",
      sefYazamaz:"İşverene yanıtı yönetici yazar.", yonetici:"Yönetici", sef:"Şantiye şefi", isveren:"İşveren", sistem:"Program",
      eski:"O günün önceki yazışması (gün bazında, sürüm 87 öncesi)"},
  en:{ic_y:"Messages with site chief", ic_s:"Messages with manager", is_y:"Messages with client", is_i:"Messages with contractor",
      gizli:"Not visible to client", acik:"Visible to client", bos:"No messages yet.", yaz:"Write your message…", gonder:"Send",
      coz:"Mark as resolved", cozuldu:"✓ Resolved", ac:"reopen", okur:"You can only read this thread.",
      sefYazamaz:"Replies to the client are written by the manager.", yonetici:"Manager", sef:"Site chief", isveren:"Client", sistem:"System",
      eski:"Earlier messages for that day (by day, before version 87)"}};
function yazisma(sb, kutu, a){
  stil(); a = a || {}; var T = YZ_AD[a.dil === "en" ? "en" : "tr"];
  kutu.classList.add("yz", "yz-" + a.kanal); kutu._yz = a; a.sb = sb;
  var p = {p_kanal:a.kanal, p_shift:a.shift || null, p_proje:a.proje || null, p_gun:a.gun || null, p_konu:a.konu || null};
  return Promise.resolve(sb.rpc("yazisma_oku", p)).then(function(r){
    if(r.error){ kutu.innerHTML = '<div class="vkd-m kotu">' + esc(r.error.message) + '</div>'; return null; }
    var d = r.data || {}, k = d.konu, ms = d.mesajlar || [];
    a.konu = k ? k.id : a.konu; a.taraf = d.taraf;
    var bas = a.kanal === "ic" ? (d.taraf === "sef" ? T.ic_s : T.ic_y) : (d.taraf === "isveren" ? T.is_i : T.is_y);
    kutu.innerHTML = '<div class="yz-bas"><b>' + esc(a.baslik || bas) + '</b>' +
        (d.taraf === "isveren" ? '' : '<span class="yz-et ' + (a.kanal === "ic" ? 'gizli">' + T.gizli : 'acik">' + T.acik) + '</span>') +
        (k && k.cozuldu ? '<span class="yz-coz">' + T.cozuldu + '</span>' : '') +
        (k && d.yazabilir ? '<button type="button" class="vkd-lnk" data-yz="coz" data-c="' + (k.cozuldu ? 0 : 1) + '">' + (k.cozuldu ? T.ac : T.coz) + '</button>' : '') + '</div>' +
      /* sürüm 87: işverenle yazışma vardiyaya bağlandı; o günün eski (gün bazında) yazışması okunur kalır */
      ((d.eski || []).length ? '<details class="yz-eski"><summary>' + T.eski + ' · ' + d.eski.length + '</summary>' + d.eski.map(function(m){
          return '<div class="yz-m karsi t-' + esc(m.taraf) + '"><div class="yz-kim"><b>' + esc(m.yazan || T[m.taraf] || "") + '</b><span>' + esc(T[m.taraf] || m.taraf) + ' · ' + esc(zmn(m.zaman)) + '</span></div><div class="yz-metin">' + esc(m.metin) + '</div></div>'; }).join("") + '</details>' : '') +
      '<div class="yz-liste' + (k && k.cozuldu ? ' kapali' : '') + '">' + (ms.length ? ms.map(function(m){
        return '<div class="yz-m ' + (m.benim ? 'benim' : 'karsi') + ' t-' + esc(m.taraf) + '"><div class="yz-kim"><b>' + esc(m.yazan || T[m.taraf] || "") + '</b>' +
          '<span>' + esc(T[m.taraf] || m.taraf) + ' · ' + esc(zmn(m.zaman)) + '</span></div><div class="yz-metin">' + esc(m.metin) + '</div></div>'; }).join("")
        : '<div class="yz-bos">' + T.bos + '</div>') + '</div>' +
      (d.yazabilir ? '<div class="yz-yaz"><textarea rows="2" maxlength="2000" placeholder="' + T.yaz + '" aria-label="' + T.yaz + '"></textarea>' +
          '<button type="button" class="btn sm" data-yz="gonder">' + T.gonder + '</button></div><div class="yz-msg" role="alert"></div>'
        : '<div class="yz-okur">' + (d.taraf === "sef" && a.kanal === "isveren" ? T.sefYazamaz : T.okur) + '</div>');
    var l = kutu.querySelector(".yz-liste"); l.scrollTop = l.scrollHeight;
    if(typeof a.cizildi === "function") a.cizildi(d);
    return d;
  });
}
document.addEventListener("click", function(e){
  var el = e.target.closest && e.target.closest("[data-yz]"); if(!el) return;
  var kutu = el.closest(".yz"), a = kutu && kutu._yz; if(!a) return;
  var sb = a.sb, hata = function(m){ var x = kutu.querySelector(".yz-msg"); if(x) x.innerHTML = '<div class="vkd-m kotu">' + esc(m) + '</div>'; };
  if(el.dataset.yz === "gonder"){
    var ta = kutu.querySelector("textarea"), metin = ta.value.trim(); if(!metin){ ta.focus(); return; }
    el.disabled = true;
    Promise.resolve(sb.rpc("yazisma_yaz", {p_kanal:a.kanal, p_metin:metin, p_shift:a.shift || null, p_proje:a.proje || null,
        p_gun:a.gun || null, p_konu:a.konu || null, p_baslik:a.baslik || null})).then(function(r){
      el.disabled = false;
      if(r.error){ hata(r.error.message); return; }
      a.konu = (r.data || {}).konu || a.konu;
      return yazisma(sb, kutu, a).then(function(){ if(typeof a.bitince === "function") a.bitince("yazildi"); });
    });
  } else if(el.dataset.yz === "coz"){
    el.disabled = true;
    Promise.resolve(sb.rpc("yazisma_coz", {p_konu:a.konu, p_coz:el.dataset.c === "1"})).then(function(r){
      if(r.error){ el.disabled = false; hata(r.error.message); return; }
      return yazisma(sb, kutu, a).then(function(){ if(typeof a.bitince === "function") a.bitince("cozuldu"); });
    });
  }
});

/* ---------------- kart üstü ---------------- */
function bagla(sb, hedef, id, ayar){
  stil(); ayar = ayar || {};
  var kart = hedef.querySelector(".vk-kart"); if(!kart || !id) return Promise.resolve(null);
  return Promise.resolve(sb.rpc("vardiya_duzenleme", {p_shift:id})).then(function(r){
    if(r.error || !r.data) return null;
    var V = r.data, D = {sb:sb, hedef:hedef, id:id, V:V, ayar:ayar, acik:null};
    hedef._vkd = D;
    isaretler(D);
    if(V.yetki) dugmeler(D);
    if(ayar.yazisma !== false) yazismalar(D);
    return V;
  });
}
/* Kartın altında yazışma: iç (şef ile) ve — işveren onayı açıksa ya da konu varsa — işverenle. */
function yazismalar(D){
  var kart = D.hedef.querySelector(".vk-kart"), V = D.V, eski = kart.querySelector(".vkd-yz"); if(eski) eski.remove();
  var alt = kart.querySelector(".vk-alt"), h = '<div class="vkd-yz"><div class="yz-kutu" data-k="ic"></div>' +
    (V.isveren_onayi ? '<div class="yz-kutu" data-k="isveren"></div>' : '') + '</div>';
  if(alt) alt.insertAdjacentHTML("beforebegin", h); else kart.insertAdjacentHTML("beforeend", h);
  var say = function(){
    var n = kart.querySelectorAll(".vkd-yz .yz-m").length, ust = kart.querySelector(".vk-ust"), b = ust && ust.querySelector(".vkd-msj");
    if(ust && !b){ var m = ust.querySelector(".vkd-menu");
      var dg = '<button type="button" class="vkd-msj" data-vkd-yz title="Yazışma" aria-label="Yazışma">💬<i></i></button>';
      if(m) m.insertAdjacentHTML("beforebegin", dg); else ust.insertAdjacentHTML("beforeend", dg); b = ust.querySelector(".vkd-msj"); }
    if(b) b.querySelector("i").textContent = n ? n : "";
  };
  Array.prototype.forEach.call(kart.querySelectorAll(".vkd-yz .yz-kutu"), function(k){
    yazisma(D.sb, k, {sb:D.sb, kanal:k.dataset.k, shift:D.id,
      cizildi:function(d){ if(k.dataset.k === "ic"){ D.icMesaj = (d && d.mesajlar) || []; soruDurumu(D); } },
      bitince:function(){ say(); if(typeof D.ayar.yazildi === "function") D.ayar.yazildi(k.dataset.k); }}).then(say);
  });
}
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest("[data-vkd-yz]"); if(!b) return;
  var y = b.closest(".vk-kart").querySelector(".vkd-yz"); if(!y) return;
  y.scrollIntoView({block:"center", behavior:"smooth"}); var t = y.querySelector("textarea"); if(t) t.focus({preventScroll:true});
});
/* Ön kontrol şeridinin altında: şefe soruldu mu, yanıt geldi mi (iç yazışmadan okunur).
   Soru, "Ön kontrol · …:" diye başlayan yönetici mesajıdır. */
var ONK_ON = "Ön kontrol";
function soruDurumu(D){
  var e = D.hedef.querySelector(".vk-kontrol .vkd-soruldu"); if(!e) return;
  var ms = D.icMesaj || [], si = -1;
  ms.forEach(function(m, i){ if(m.taraf !== "sef" && String(m.metin || "").indexOf(ONK_ON + " ·") === 0) si = i; });
  if(si < 0){ e.hidden = true; e.innerHTML = ""; return; }
  var yanit = null; ms.slice(si + 1).forEach(function(m){ if(m.taraf === "sef") yanit = m; });
  e.hidden = false; e.className = "vkd-soruldu" + (yanit ? " yanit" : "");
  e.innerHTML = yanit
    ? '<b>Şef yanıtladı</b> · ' + esc(yanit.yazan || "") + ' · ' + esc(zmn(yanit.zaman)) + ': “' + esc(yanit.metin) + '” <button type="button" class="vkd-lnk" data-vkd-yz>yazışmayı aç</button>'
    : '<b>Şefe soruldu</b> · ' + esc(zmn(ms[si].zaman)) + ' · yanıt bekleniyor <button type="button" class="vkd-lnk" data-vkd-yz>yazışmayı aç</button>';
}
function sefeSor(D, el){
  var kutu = D.hedef.querySelector(".vkd-gornot"), metin = kutu ? kutu.value.trim() : "", gor = D.hedef.querySelector(".vkd-gor");
  var eskiM = gor && gor.querySelector(".vkd-m"); if(eskiM) eskiM.remove();
  if(!metin){ if(gor) gor.insertAdjacentHTML("beforeend", '<div class="vkd-m kotu">Şefe soracağınız şeyi yazın.</div>'); if(kutu) kutu.focus(); return; }
  var madde = Array.prototype.map.call(D.hedef.querySelectorAll(".vk-kontrol > ul li"), function(x){ return x.textContent.trim(); }).join(", ");
  el.disabled = true;
  Promise.resolve(D.sb.rpc("yazisma_yaz", {p_kanal:"ic", p_metin:ONK_ON + " · " + (madde || "uygunsuzluk") + ": " + metin, p_shift:D.id,
                                           p_proje:null, p_gun:null, p_konu:null, p_baslik:null})).then(function(r){
    el.disabled = false;
    if(r.error){ if(gor) gor.insertAdjacentHTML("beforeend", '<div class="vkd-m kotu">' + esc(r.error.message) + '</div>'); return; }
    if(kutu) kutu.value = "";
    yazismalar(D);                                   /* yazışma kutusu ve şerit yenilenir */
    if(typeof D.ayar.yazildi === "function") D.ayar.yazildi("ic");
  });
}
/* Yönetici notu ve ön kontrol "görüldü": herkes okur; yönetici yazar. */
function isaretler(D){
  var V = D.V, kart = D.hedef.querySelector(".vk-kart"), g = V.kontrol_goruldu, ks = kart.querySelector(".vk-kontrol");
  if(ks){
    ks.classList.toggle("goruldu", !!g);
    var eski = ks.querySelector(".vkd-gor"); if(eski) eski.remove();
    var eskiS = ks.querySelector(".vkd-soruldu"); if(eskiS) eskiS.remove();
    ks.insertAdjacentHTML("beforeend", '<div class="vkd-gor">' + (g
      ? '<span>✓ Görüldü · ' + esc(g.kim || "yönetici") + ' · ' + esc(zmn(g.zaman)) + (g.not ? ' · ' + esc(g.not) : '') + '</span>' +
        (V.yetki ? '<button type="button" class="vkd-lnk" data-vkd="goruldu_geri">geri al</button>' : '')
      /* Sürüm 83 · 202: kutu sorunun tam üstünde; yönetici oraya şefe soru yazıyordu ve
         gönderecek düğme bulamıyordu. "Şefe sor" metni o vardiyanın iç yazışmasına
         gönderir; "Gördüm / giderildi" eskisi gibi kapatma notudur. */
      /* Sürüm 90 · 226: uygunsuzluğu yalnız şef "Giderildi" ile kapatır; yöneticide "Gördüm" yok, "Şefe sor" kalır */
      : (V.yetki && D.ayar.yazisma !== false ? '<input class="vkd-gornot" placeholder="Şefe sorunuzu yazın" aria-label="Şefe soru" maxlength="1000">' +
                   '<button type="button" class="btn sm" data-vkd="sefe-sor">Şefe sor</button>' : '')) + '</div>' +
      '<div class="vkd-soruldu" hidden></div>');
    soruDurumu(D);
  }
  var eskiN = kart.querySelector(".vkd-ynot"); if(eskiN) eskiN.remove();
  var n = V.yonetici_notu;
  if(n || V.yetki){
    var alt = kart.querySelector(".vk-alt");
    var h = '<div class="vkd-ynot' + (n ? '' : ' bos') + '"><div class="vkd-ynb"><span>Yönetici notu</span>' +
      (V.yetki ? '<button type="button" class="vkd-kalem" data-vkd="not-ac" title="Yönetici notunu ' + (n ? 'düzenle' : 'ekle') + '">' + (n ? '✎' : '+ Not ekle') + '</button>' : '') + '</div>' +
      (n ? '<div class="vkd-ynm">' + esc(n.metin) + '<small>' + esc(n.kim || "") + (n.zaman ? ' · ' + esc(zmn(n.zaman)) : '') + '</small></div>' : '') + '</div>';
    if(alt) alt.insertAdjacentHTML("beforebegin", h); else kart.insertAdjacentHTML("beforeend", h);
  }
}
function dugmeler(D){
  var V = D.V, kart = D.hedef.querySelector(".vk-kart");
  /* 94.6 · 270: hakedişi kesilmiş ayda, kesilmiş hakedişe GİRMEMİŞ vardiya düzeltilebilir (sunucu: kesin_duzeltilebilir) */
  if(V.kilit === "kesin" && !V.kesin_duzeltilebilir){
    var u = kart.querySelector(".vk-ust");
    if(u && !kart.querySelector(".vkd-kesin")) u.insertAdjacentHTML("afterend", '<div class="vkd-kesin">🔒 Ay kesin kapandı (hakediş kesildi) — düzeltme yapılamaz.</div>');
    return;
  }
  var var_ = {};
  Array.prototype.forEach.call(kart.querySelectorAll(".vk-bol"), function(bol){
    var bas = bol.querySelector(".vk-bas"), b = bas && BOLUM[bas.textContent.trim()];
    if(!b || bas.querySelector(".vkd-kalem")) return;
    var_[b] = 1; bol.dataset.vkd = b;
    bas.insertAdjacentHTML("beforeend", ' <button type="button" class="vkd-kalem" data-vkd="ac" data-b="' + b + '" title="' + esc(BOLUM_AD[b]) + ' · düzelt" aria-label="' + esc(BOLUM_AD[b]) + ' · düzelt">✎</button>');
  });
  /* kartta hiç çıkmayan (boş) bölümler için ekleme satırı */
  var eksik = ["manevra", "operasyon", "ekip", "mazot", "malzeme", "kuyu"].filter(function(b){ return !var_[b]; });
  var eskiE = kart.querySelector(".vkd-ekler"); if(eskiE) eskiE.remove();
  var iki = kart.querySelector(".vk-iki");
  if(iki) iki.insertAdjacentHTML("afterend", '<div class="vkd-ekler">' +
    eksik.map(function(b){ return '<button type="button" class="vkd-lnk" data-vkd="ac" data-b="' + b + '">+ ' + esc(BOLUM_AD[b]) + '</button>'; }).join("") + '</div>');
  /* ⋯ menüsü: kartın baş şeridinde */
  var ust = kart.querySelector(".vk-ust");
  if(ust && !ust.querySelector(".vkd-menu")){
    ust.insertAdjacentHTML("beforeend", '<span class="vkd-menu"><button type="button" class="vkd-uc" data-vkd="menu" aria-haspopup="true" aria-expanded="false" aria-label="Diğer işlemler" title="Diğer işlemler">⋯</button>' +
      '<span class="vkd-ml" hidden>' +
        '<button type="button" data-vkd="ac" data-b="form">Form no</button>' +
        (V.kilit === "kesin" ? '' :
        '<button type="button" data-vkd="ac" data-b="tasi">Taşı (tarih, vardiya, kule, kuyu)</button>' +
        '<button type="button" data-vkd="ac" data-b="sil" class="kotu">Vardiyayı kaldır</button>') +
        '<a href="index.html?duzenle=' + esc(D.id) + '">Saha formunda aç (ölçümler)</a>' +
      '</span></span>');
  }
}
function kapat(D){
  var k = D.hedef.querySelector(".vkd-ed"); if(!k){ D.acik = null; return; }
  var bol = k.closest(".vk-bol");
  if(bol && bol.classList.contains("vkd-yeni")) bol.remove();
  else if(bol){ var ic = bol.querySelector(".vk-ic"); ic.innerHTML = D.eskiIc || ""; ic.classList.remove("vkd-duz"); }
  D.acik = null; D.bekleyen = null; D.ustune = false; D.supheOk = null;
}
function ac(D, b){
  if(D.acik) kapat(D);
  var V = D.V, kart = D.hedef.querySelector(".vk-kart");
  var govde = '<div class="vkd-ed" data-b="' + b + '">' +
    (V.kilit === "kesin" && V.kesin_duzeltilebilir ? '<div class="vkd-uy">Bu ayın hakedişi <b>kesildi</b>, ama bu vardiya o hakedişe girmedi (işveren onayı yok ya da itirazlı). Düzeltme kaydedilir ve vardiya düzeltilmiş rakamla sonraki hakedişe girer; işverene yazışmadan haber gider.</div>' : '') +
    (V.kilit === "kapali" ? '<div class="vkd-uy">Bu ay <b>kapalı</b>. Kaydederken önce ay açılır (şef de bu aya yeniden kayıt girebilir); işiniz bitince Ay kapanışı\'ndan yeniden kapatın.</div>' : '') +
    (V.isveren_onay === "onay" && b !== "not" ? '<div class="vkd-uy">İşveren bu vardiyayı <b>onayladı</b>. Düzeltirseniz işverenin onayı düşer; yeniden onaylaması gerekir.</div>' : '') +
    editor(b, V) +
    '<div class="vkd-kay"><input class="vkd-sebep" placeholder="Düzeltmenin sebebi (zorunlu) — ör. kâğıt formla karşılaştırıldı" aria-label="Düzeltmenin sebebi" maxlength="300">' +
    '<button type="button" class="btn sm" data-vkd="kaydet">' + (b === "sil" ? "Vardiyayı kaldır" : b === "tasi" ? "Taşı" : "Kaydet") + '</button>' +
    '<button type="button" class="btn ghost sm" data-vkd="vazgec">Vazgeç</button></div>' +
    '<div class="vkd-msg" role="alert"></div></div>';
  var bol = kart.querySelector('.vk-bol[data-vkd="' + b + '"]');
  if(bol){
    var ic = bol.querySelector(".vk-ic"); D.eskiIc = ic.innerHTML; ic.innerHTML = govde; ic.classList.add("vkd-duz");
  } else {
    var yer = kart.querySelector(".vkd-ekler") || kart.querySelector(".vk-iki") || kart.querySelector(".vk-ust");
    yer.insertAdjacentHTML("afterend", '<div class="vk-bol vkd-yeni"><div class="vk-bas">' + esc(BOLUM_AD[b]) + '</div><div class="vk-ic vkd-duz">' + govde + '</div></div>');
  }
  D.acik = b;
  var ed = D.hedef.querySelector(".vkd-ed"); metreYaz(ed);
  var ilk = ed.querySelector("input:not([disabled]),select"); if(ilk && b !== "sil") ilk.focus(); else ed.querySelector(".vkd-sebep").focus();
  if(ed.scrollIntoView) ed.scrollIntoView({block:"nearest"});
}
function mesaj(D, t, k){ var m = D.hedef.querySelector(".vkd-ed .vkd-msg"); if(m) m.innerHTML = t ? '<div class="vkd-m ' + (k || "") + '">' + t + '</div>' : ""; }
function gonder(D, b, veri, sebep, kaydir, dugme){
  var V = D.V;
  /* 106.16: kart açıldığındaki hâlin özeti; bölüm bu arada değiştiyse sunucu yazmaz, haber verir */
  if(!D.ustune && V.imzalar && V.imzalar[b]) veri._imza = V.imzalar[b]; else delete veri._imza;
  var cagir = function(){
    return Promise.resolve(D.sb.rpc("vardiya_yonetici_duzelt", {p_shift:D.id, p_bolum:b, p_veri:veri, p_sebep:sebep, p_kaydir:kaydir}));
  };
  /* kapalı ay: önce ay açılır (153 · kural 3) */
  var once = (V.kilit === "kapali" && ["not", "goruldu", "goruldu_geri"].indexOf(b) < 0)
    ? Promise.resolve(D.sb.rpc("ay_ac", {p_project:V.baslik.project_id, p_period:String(V.baslik.work_date).slice(0, 7) + "-01",
        p_reason:"Yönetici düzeltmesi: " + sebep})).then(function(r){ if(r.error) throw r.error; V.kilit = null; })
    : Promise.resolve();
  if(dugme) dugme.disabled = true;
  return once.then(cagir).then(function(r){
    if(dugme) dugme.disabled = false;
    if(r.error){ mesaj(D, esc(String(r.error.message || r.error).replace(/^AY_KAPALI:\s*/, "")), "kotu"); return; }
    var s = r.data || {};
    if(s.durum === "degismis"){
      mesaj(D, 'Siz bu kartı açtıktan sonra bu bölüm değişti' + (s.kim ? ': <b>' + esc(s.kim) + '</b>' + (s.zaman ? ' · ' + esc(zmn(s.zaman)) : '') : '') + '. Sizinki henüz kaydedilmedi.' +
        '<div class="vkd-zb"><button type="button" class="btn sm" data-vkd="guncel">Yeni hâlini göster</button>' +
        '<button type="button" class="btn ghost sm" data-vkd="ustune">Yine de benimkini kaydet</button></div>', "soru");
      D.bekleyen = {b:b, veri:veri, sebep:sebep, kaydir:kaydir};
      return;
    }
    if(s.durum === "zincir"){
      var d = s.yeni_bitis - s.eski_bitis;
      mesaj(D, 'Aynı kuyudaki sonraki vardiya (' + esc(trd(s.sonraki.gun)) + ' · ' + (/gece/i.test(s.sonraki.vardiya) ? 'gece' : 'gündüz') + ') <b>' + tl(s.sonraki.bas) +
        ' m</b>\'den başlıyor; bu vardiyanın bitişi <b>' + tl(s.yeni_bitis) + ' m</b> oldu. Sonraki ' + s.vardiya_sayisi + ' vardiyanın metreleri de ' +
        (d > 0 ? '+' : '') + tl(d) + ' m kaydırılsın mı?' +
        '<div class="vkd-zb"><button type="button" class="btn sm" data-vkd="zincir" data-k="1">Kaydır ve kaydet</button>' +
        '<button type="button" class="btn ghost sm" data-vkd="zincir" data-k="0">Kaydırmadan kaydet</button></div>', "soru");
      D.bekleyen = {b:b, veri:veri, sebep:sebep};
      return;
    }
    D.acik = null;
    var m = (BOLUM_AD[b] || (b === "not" ? "Yönetici notu" : "Ön kontrol")) + (b === "sil" ? ": vardiya kaldırıldı." : b === "tasi" ? ": vardiya taşındı." : " kaydedildi.") +
      (s.isveren_onayi_dustu ? " İşverenin onayı düştü; yeniden onaylaması gerekiyor." : "");
    if(typeof D.ayar.yenile === "function" && !yarimVar(D)){ GEC = null; yenilenirkenBeklet(D); D.ayar.yenile(m, b); return; }
    /* 106.45: başka kartta yarım düzeltme var; sayfa yenilenirse yazılan silinir. Yalnız bu kart tazelenir, sayfa o iş bitince yenilenir. */
    if(typeof D.ayar.yenile === "function") GEC = D.ayar;
    if(b === "sil" || b === "tasi") D.hedef.innerHTML = '<div class="vkd-m iyi">' + esc(m) + '</div>';
    else { yenilenirkenBeklet(D); yenidenCiz(D, m); }
  }).catch(function(e){ if(dugme) dugme.disabled = false; mesaj(D, esc(e && e.message || e), "kotu"); });
}
/* 106.44: kaydedilen kart sunucudan yeniden okunurken basılmaz; eskiden bu arada açılan ikinci düzeltme ve yazılanlar yenilemeyle siliniyordu.
   Kart yerine yenisi gelince ya da yenileme 20 saniyede gelmezse bırakılır. */
var GEC = null;   /* yarım düzeltme bitince çalışacak sayfa yenilemesi */
function yarimVar(D){
  return Array.prototype.some.call(document.querySelectorAll(".vk-kart"), function(k){
    return !(D && D.hedef.contains(k)) && (k.querySelector(".vkd-ed, .vkd-ynt") || Array.prototype.some.call(k.querySelectorAll("textarea"), function(x){ return x.value.trim(); })); });
}
function gecikeniYenile(){ if(!GEC || yarimVar(null)) return; var a = GEC; GEC = null; a.yenile(""); }
function yenilenirkenBeklet(D){
  var kart = D.hedef.querySelector(".vk-kart"), hepsi = document.querySelectorAll(".vk-kart"), bas = Date.now(); if(!kart) return;
  var kur = function(d){ Array.prototype.forEach.call(hepsi, function(k){ k.inert = d; k.style.opacity = d ? ".55" : ""; }); };
  /* başka bir kartta açık düzeltme varsa ona dokunulmaz */
  hepsi = Array.prototype.filter.call(hepsi, function(k){ return k === kart || !k.querySelector(".vkd-ed"); });
  kur(true);
  var z = setInterval(function(){ if(kart.isConnected && Date.now() - bas < 20000) return; clearInterval(z); kur(false); }, 200);
}
/* Sayfa kendi yenilemesini vermediyse: kart yeniden okunur, düzenleme katmanı yeniden bağlanır. */
function yenidenCiz(D, m){
  return window.VKART.ac(D.sb, D.id, D.hedef).then(function(){
    return bagla(D.sb, D.hedef, D.id, D.ayar).then(function(){
      if(m){ var k = D.hedef.querySelector(".vk-kart"); if(k) k.insertAdjacentHTML("afterbegin", '<div class="vkd-m iyi vkd-ust-m">' + esc(m) + '</div>'); }
    });
  });
}

document.addEventListener("click", function(e){
  if(!e.target.closest) return;
  var el = e.target.closest("[data-vkd],[data-ekle],[data-sil-satir]");
  /* açık ⋯ menüsü dışarı basınca kapanır */
  if(!el || el.dataset.vkd !== "menu") Array.prototype.forEach.call(document.querySelectorAll(".vkd-ml:not([hidden])"), function(m){
    if(!el || !m.contains(el)){ m.hidden = true; m.previousElementSibling.setAttribute("aria-expanded", "false"); } });
  if(!el) return;
  var kok = (el.closest(".vk-kart") || {}).parentElement, D = kok && kok._vkd;
  if(!D) return;
  var ed = D.hedef.querySelector(".vkd-ed");
  if(el.hasAttribute("data-sil-satir")){ var st = el.closest("tr, .vkd-op, .vkd-sat2"); if(st) st.remove(); if(ed) metreYaz(ed); return; }
  if(el.dataset.ekle){ yeniSatir(el.dataset.ekle, ed, D.V); return; }
  var ne = el.dataset.vkd;
  if(ne === "menu"){ var ml = el.nextElementSibling; ml.hidden = !ml.hidden; el.setAttribute("aria-expanded", ml.hidden ? "false" : "true"); return; }
  if(ne === "ac"){ var m2 = el.closest(".vkd-ml"); if(m2) m2.hidden = true; ac(D, el.dataset.b); return; }
  if(ne === "vazgec"){ kapat(D); gecikeniYenile(); return; }
  if(ne === "kaydet"){
    var b = ed.dataset.b, veri, sebep = ed.querySelector(".vkd-sebep").value.trim();
    try{ veri = oku(b, ed); }catch(h){ mesaj(D, esc(h.message), "kotu"); return; }
    if(!sebep){ mesaj(D, "Düzeltmenin sebebini yazın (iz kaydına geçer).", "kotu"); ed.querySelector(".vkd-sebep").focus(); return; }
    var sp = suphe(b, veri, D.V), sm = sp.join("|");
    if(sp.length && D.supheOk !== sm){ D.supheOk = sm;
      mesaj(D, sp.slice(0, 6).map(esc).join("<br>") + '<br><b>Doğruysa yeniden “Kaydet”e basın.</b>', "soru"); el.disabled = true; setTimeout(function(){ el.disabled = false; }, 700); return; }
    mesaj(D, "Kaydediliyor…"); gonder(D, b, veri, sebep, null, el); return;
  }
  if(ne === "guncel"){ yenidenCiz(D, ""); return; }
  if(ne === "ustune"){ var g = D.bekleyen; if(!g) return; D.ustune = true; mesaj(D, "Kaydediliyor…"); gonder(D, g.b, g.veri, g.sebep, g.kaydir, el); return; }
  if(ne === "zincir"){ var p = D.bekleyen; if(!p) return; mesaj(D, "Kaydediliyor…"); gonder(D, p.b, p.veri, p.sebep, el.dataset.k === "1", el); return; }
  if(ne === "sefe-sor"){ sefeSor(D, el); return; }
  if(ne === "goruldu"){ var gn = D.hedef.querySelector(".vkd-gornot"); gonderKisa(D, "goruldu", {not: gn ? gn.value.trim() : ""}, el); return; }
  if(ne === "goruldu_geri"){ gonderKisa(D, "goruldu_geri", {}, el); return; }
  if(ne === "not-ac"){
    var kutu = D.hedef.querySelector(".vkd-ynot"), n = D.V.yonetici_notu;
    kutu.innerHTML = '<div class="vkd-ynb"><span>Yönetici notu</span></div><textarea class="vkd-ynt" rows="2" maxlength="1000" aria-label="Yönetici notu" placeholder="Bu vardiyayla ilgili not (şef ve işveren görmez)">' +
      esc(n ? n.metin : "") + '</textarea><div class="vkd-kay"><button type="button" class="btn sm" data-vkd="not-kaydet">Kaydet</button>' +
      '<button type="button" class="btn ghost sm" data-vkd="not-vazgec">Vazgeç</button></div>';
    kutu.querySelector("textarea").focus(); return;
  }
  if(ne === "not-vazgec"){ isaretler(D); gecikeniYenile(); return; }
  if(ne === "not-kaydet"){ gonderKisa(D, "not", {metin: D.hedef.querySelector(".vkd-ynt").value.trim()}, el); return; }
});
/* Sebep istemeyen işaretler: kart yeniden okunmaz, yalnız işaretler tazelenir. */
function gonderKisa(D, b, veri, dugme){
  if(dugme) dugme.disabled = true;
  Promise.resolve(D.sb.rpc("vardiya_yonetici_duzelt", {p_shift:D.id, p_bolum:b, p_veri:veri, p_sebep:null, p_kaydir:null})).then(function(r){
    if(dugme) dugme.disabled = false;
    if(r.error){ var k = D.hedef.querySelector(".vkd-ynot, .vkd-gor"); if(k) k.insertAdjacentHTML("beforeend", '<div class="vkd-m kotu">' + esc(r.error.message) + '</div>'); return; }
    return Promise.resolve(D.sb.rpc("vardiya_duzenleme", {p_shift:D.id})).then(function(x){ if(!x.error && x.data){ D.V = x.data; isaretler(D); } gecikeniYenile(); });
  });
}
document.addEventListener("input", function(e){
  var ed = e.target.closest && e.target.closest(".vkd-ed"); if(!ed) return;
  if(e.target.classList.contains("m-from") || e.target.classList.contains("m-to")) metreYaz(ed);
});
document.addEventListener("change", function(e){
  if(!e.target.classList || !e.target.classList.contains("o-tur")) return;
  var o = e.target.closest(".vkd-op"), tur = e.target.value, seb = OP_SEBEP[tur], s = o.querySelector(".o-sebep"), delgi = tur === "delgi";
  s.hidden = !seb; s.innerHTML = seb ? secenek(seb, "", "sebep") : "";
  ["o-bas", "o-bit", "o-not"].forEach(function(c){ o.querySelector("." + c).disabled = delgi; });
});

var STIL = false;
function stil(){
  if(STIL) return; STIL = true;
  var s = document.createElement("style");
  s.textContent =
    ".vkd-kalem{all:unset;cursor:pointer;margin-left:6px;padding:1px 7px;border-radius:7px;color:var(--accent,#156f8f);font-size:13px;letter-spacing:0;text-transform:none;opacity:1}" +
    ".vkd-kalem:hover{background:rgba(21,111,143,.12)}.vkd-kalem:focus-visible,.vkd-lnk:focus-visible,.vkd-uc:focus-visible,.vkd-x:focus-visible{outline:2px solid var(--accent,#156f8f);outline-offset:2px}" +
    ".vk-bas:has(.vkd-kalem){opacity:1;color:color-mix(in srgb, currentColor 60%, transparent)}" +
    ".vkd-lnk{all:unset;cursor:pointer;color:var(--accent,#156f8f);font-weight:600;font-size:13px}.vkd-lnk:hover{text-decoration:underline}" +
    ".vkd-ekler{display:flex;flex-wrap:wrap;gap:6px 18px;padding:8px 0 2px}.vkd-ekler:empty{display:none}" +
    ".vkd-menu{position:relative;margin-left:10px}" +
    ".vkd-uc{all:unset;cursor:pointer;width:30px;height:30px;line-height:26px;text-align:center;border-radius:8px;font-size:20px;font-weight:700}" +
    ".vkd-uc:hover{background:rgba(128,128,128,.18)}" +
    ".vkd-ml{position:absolute;right:0;top:calc(100% + 4px);z-index:30;display:flex;flex-direction:column;min-width:250px;padding:4px;border-radius:10px;" +
      "background:var(--card,#fff);border:1px solid var(--line,#d5dde5);box-shadow:0 8px 24px rgba(15,23,42,.16);font-size:14px;font-weight:400}" +
    ".vkd-ml[hidden]{display:none}" +
    ".vkd-ml button,.vkd-ml a{all:unset;cursor:pointer;padding:8px 12px;border-radius:7px;color:var(--ink,#16202c)}" +
    ".vkd-ml button:hover,.vkd-ml a:hover{background:var(--card-2,#eef2f6)}.vkd-ml .kotu{color:var(--bad,#b3261e)}" +
    ".vkd-ml a{font-size:13px;color:var(--ink-3,#6b7a8a);border-top:1px solid var(--line-soft,#e6ebf0);border-radius:0 0 7px 7px}" +
    ".vkd-duz{background:var(--card,#fff);border:1px solid var(--accent,#156f8f);border-radius:10px;padding:10px 12px;margin-top:4px}" +
    ".vkd-scroll{overflow-x:auto}" +
    ".vkd-tbl{border-collapse:collapse;width:100%}.vkd-tbl th{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.6;text-align:left;padding:2px 4px;font-weight:600}" +
    ".vkd-tbl td{padding:3px 4px}.vkd-tbl input[type=number]{width:88px;text-align:right}.vkd-tbl input[type=time]{width:104px}.vkd-tbl select{width:78px}" +
    ".vkd-tbl .m-metre{font-weight:700;white-space:nowrap;text-align:right;min-width:56px}.vkd-tbl tr.vkd-kotu input.m-to{border-color:var(--bad,#b3261e);background:#fdecea}" +
    ".vkd-ed input,.vkd-ed select,.vkd-ed textarea,.vkd-ynt{font:inherit;padding:6px 8px;border:1px solid var(--line,#d5dde5);border-radius:8px;background:var(--card,#fff);color:inherit;box-sizing:border-box}" +
    ".vkd-ed input:disabled{opacity:.45}" +
    ".vkd-x{all:unset;cursor:pointer;width:26px;height:26px;line-height:24px;text-align:center;border-radius:7px;font-size:17px;color:var(--ink-3,#6b7a8a)}" +
    ".vkd-x:hover{background:#fdecea;color:var(--bad,#b3261e)}" +
    ".vkd-op{display:grid;grid-template-columns:minmax(140px,1.3fr) 104px 104px minmax(110px,1fr) 26px;gap:6px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line-soft,#e6ebf0)}" +
    ".vkd-op:last-child{border-bottom:0}.vkd-op .o-not{grid-column:1 / 5;grid-row:2}.vkd-op .vkd-x{grid-column:5;grid-row:1}" +
    ".vkd-op .o-sebep[hidden]{display:block;visibility:hidden}" +
    ".vkd-sat2{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1.1fr) 26px;gap:6px;align-items:center;padding:3px 0}" +
    ".vkd-iki{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 14px}" +
    ".vkd-iki label{display:flex;flex-direction:column;gap:3px;font-size:12px;letter-spacing:.04em;color:var(--ink-3,#6b7a8a)}.vkd-iki label input,.vkd-iki label select{font-size:14px;letter-spacing:0;color:var(--ink,#16202c)}" +
    ".vkd-alt{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:6px}" +
    ".vkd-ekle{all:unset;cursor:pointer;color:var(--accent,#156f8f);font-weight:600;font-size:13px;padding:4px 0}.vkd-ekle:hover{text-decoration:underline}" +
    ".vkd-top{font-weight:700;margin-left:auto}.vkd-ip{font-size:12px;color:var(--ink-3,#6b7a8a)}" +
    ".vkd-kay{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px;padding-top:10px;border-top:1px dashed var(--line,#d5dde5)}" +
    ".vkd-sebep{flex:1;min-width:220px}" +
    ".vkd-uy{margin:0 0 8px;padding:8px 11px;border-radius:8px;background:rgba(233,138,30,.14);border-left:4px solid #c9701a;font-size:13px;line-height:1.4}" +
    ".vkd-m{margin-top:8px;padding:8px 11px;border-radius:8px;font-size:13px;line-height:1.45;background:var(--card-2,#eef2f6)}" +
    ".vkd-m.kotu{background:#fdecea;color:#8a2414;border-left:4px solid var(--bad,#b3261e)}" +
    ".vkd-m.iyi{background:var(--good-soft,#e4f3ea);color:var(--good,#1f7a45);border-left:4px solid var(--good,#1f7a45)}" +
    ".vkd-m.soru{background:rgba(233,138,30,.14);border-left:4px solid #c9701a}.vkd-zb{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}" +
    ".vkd-ust-m{margin:0 0 8px}" +
    ".vkd-kesin{margin:6px 0;padding:7px 11px;border-radius:8px;background:var(--card-2,#eef2f6);font-size:13px}" +
    ".vkd-soruldu{margin-top:8px;font-size:13px;padding:6px 10px;border-radius:8px;background:rgba(21,111,143,.10)}.vkd-soruldu.yanit{background:rgba(31,122,69,.12)}.vk-kontrol .vkd-soruldu b{display:inline;font-size:inherit}.vkd-soruldu[hidden]{display:none}" +
    ".vkd-gor{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:13px}.vkd-gornot{flex:1;min-width:200px;font:inherit;padding:5px 8px;border:1px solid rgba(201,112,26,.5);border-radius:8px;background:var(--card,#fff);color:inherit}" +
    ".vk-kontrol.goruldu{background:var(--card-2,#eef2f6);border-left-color:var(--good,#1f7a45)}.vk-kontrol.goruldu .vkd-gor span{color:var(--good,#1f7a45);font-weight:600}" +
    ".vkd-ynot{margin:10px 0 2px;padding:9px 12px;border-radius:10px;background:rgba(21,111,143,.08);border-left:4px solid var(--accent,#156f8f)}" +
    ".vkd-ynot.bos{background:none;border-left:0;padding:4px 0}" +
    ".vkd-ynb{display:flex;align-items:center;gap:6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3,#6b7a8a)}" +
    ".vkd-ynot.bos .vkd-ynb span{display:none}.vkd-ynot.bos .vkd-kalem{margin-left:0;padding-left:0;font-weight:600}" +
    ".vkd-ynm{margin-top:3px;line-height:1.45;white-space:pre-wrap}.vkd-ynm small{display:block;font-size:12px;color:var(--ink-3,#6b7a8a);margin-top:2px}" +
    ".vkd-ynt{width:100%;margin-top:5px}" +
    /* yazışma */
    ".vkd-yz{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin:12px 0 4px;align-items:start}" +
    ".yz{border:1px solid var(--line,#d5dde5);border-radius:11px;padding:10px 12px;background:var(--card,#fff)}" +
    ".yz.yz-isveren{border-color:#d9a93a;background:rgba(232,194,110,.10)}" +
    ".yz-bas{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.yz-bas b{font-size:14px}" +
    ".yz-et{font-size:11px;padding:1px 8px;border-radius:99px;background:var(--card-2,#eef2f6);color:var(--ink-3,#6b7a8a)}" +
    ".yz-et.acik{background:#e8c26e;color:#3a2c08;font-weight:700}" +
    ".yz-coz{font-size:12px;font-weight:700;color:var(--good,#1f7a45)}.yz-bas .vkd-lnk{margin-left:auto;font-size:12px}" +
    ".yz-eski{margin:0 0 6px;font-size:12.5px}.yz-eski summary{cursor:pointer;color:var(--ink-3,#6b7a8a)}.yz-eski .yz-m{margin-top:5px;opacity:.85}" +
    ".yz-liste{max-height:280px;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:2px 0}.yz-liste.kapali{opacity:.6}" +
    ".yz-bos,.yz-okur{font-size:13px;color:var(--ink-3,#6b7a8a);padding:4px 0}" +
    ".yz-m{max-width:88%;padding:7px 10px;border-radius:10px;background:var(--card-2,#eef2f6);align-self:flex-start}" +
    ".yz-m.benim{align-self:flex-end;background:rgba(21,111,143,.14)}.yz-m.t-isveren{background:rgba(232,194,110,.30)}.yz-m.benim.t-isveren{background:rgba(21,111,143,.14)}" +
    ".yz-kim{display:flex;gap:8px;align-items:baseline;font-size:12px;flex-wrap:wrap}.yz-kim span{color:var(--ink-2,#4a5868);opacity:.85}" +
    ".yz-metin{white-space:pre-wrap;line-height:1.4;margin-top:2px;overflow-wrap:anywhere}" +
    ".yz-yaz{display:flex;gap:8px;align-items:flex-end;margin-top:8px}" +
    ".yz-yaz textarea{flex:1;font:inherit;padding:7px 9px;border:1px solid var(--line,#d5dde5);border-radius:9px;background:var(--card,#fff);color:inherit;resize:vertical;min-height:38px}" +
    ".vkd-msj{all:unset;cursor:pointer;margin-left:10px;padding:2px 8px;border-radius:8px;font-size:15px;white-space:nowrap}.vkd-msj:hover{background:rgba(128,128,128,.18)}" +
    ".vkd-msj i{font-style:normal;font-size:12px;font-weight:700;margin-left:3px}.vkd-msj+.vkd-menu{margin-left:2px}" +
    "@media (max-width:700px){.vkd-op{grid-template-columns:1fr 1fr 26px}.vkd-op .o-tur{grid-column:1 / 3;grid-row:1}.vkd-op .vkd-x{grid-column:3;grid-row:1}" +
      ".vkd-op .o-bas{grid-row:2}.vkd-op .o-bit{grid-row:2}.vkd-op .o-sebep{grid-column:1 / 3;grid-row:3}.vkd-op .o-not{grid-column:1 / 3;grid-row:4}.vkd-op .o-sebep[hidden]{display:none}" +
      ".vkd-tbl input[type=number]{width:70px}.vkd-tbl input[type=time]{width:92px}.vkd-ml{right:auto;left:0}}";
  document.head.appendChild(s);
}

return { bagla: bagla, yenidenCiz: yenidenCiz, yazisma: yazisma };
})();
