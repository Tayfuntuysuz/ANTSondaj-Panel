/* ============================================================
   İŞVEREN NE GÖRÜR — işveren kartındaki ayar bölümü (sürüm 89 · not 231 B)
   ------------------------------------------------------------
   Tayfun (6 Aralık): "İşverene ait ayarlar Tanımlamalar bölümünde olmalı.
   Her işveren tanımlaması yapıldığında onun neleri görebileceğini o
   ekrandan yapacağız. Merkez ofiste olması doğru değil."
   Kayıtlar › Projeler › işveren kartında tek bölüm: açık başlıklar,
   panel dili, işveren kullanıcıları, "İşveren gözüyle gör".
   Sunucu işlevleri değişmedi (employer_paylasimlar / _ayarla,
   employer_dilleri / _dil_ayarla, employer_users, link / unlink).
   ============================================================ */
window.IVAYAR = (function(){
  var BASLIK = [
    ["kuyular",  "Kuyu listesi, durumu, derinliği", "Kapalıyken Kuyular sekmesi hiç görünmez."],
    ["gunluk",   "Günlük rapor: kule, kuyu, vardiya metresi", "Kapalıyken Günlük rapor sekmesi hiç görünmez."],
    ["manevra",  "Günlük rapor: manevra dökümü", "Vardiya kartında çap ve metre aralığı, manevra manevra."],
    ["motor",    "Motor çalışma saatleri", "Vardiya kartında motor saati ve sayaç aralığı."],
    ["durus",    "Duruş ve arıza: süre ve sebep", ""],
    ["ortalama", "Delgi süresi ve ortalamalar", "Vardiya kartında delgi süresi ve m/sa; vardiya, hafta ve ay ortalamaları."],
    ["tahmin",   "Öngörülen bitiş tarihi", ""],
    ["grafik",   "Derinlik grafiği ve kuyu kesiti", ""],
    ["olcum",    "Azimut / eğim ölçümleri", ""]
  ];
  /* Yeni işverende işaretli gelenler (sunucudaki varsayılan + manevra dökümü; 118. SQL'deki tetikleyiciyle aynı) */
  var YENI = {kuyular:true, gunluk:true, manevra:true, motor:false, durus:true, ortalama:true, tahmin:false, grafik:true, olcum:true};
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function basliklar(){
    var L = BASLIK.slice(), eb = (window.SP && SP.erisim) || {};
    if(eb.calisma_bicimi && eb.calisma_bicimi !== "yuklenici")
      L.push(["ekipman", "Ekipman: bakım, arıza, matkap", "Kurumsal · kendi filosu. Kulelerin bakım durumu, arızalar ve matkap kullanımı; tutar yok."]);
    return L;
  }
  function satirlar(p, kilit){
    return '<label class="pay-sat sabit"><input type="checkbox" checked disabled><span><b>Delinen ve teslim edilen metre</b><small>Her zaman açık.</small></span></label>' +
      basliklar().map(function(b){
        return '<label class="pay-sat"><input type="checkbox" data-pay="' + b[0] + '"' + (p[b[0]] ? ' checked' : '') + (kilit ? ' disabled' : '') + '>' +
          '<span><b>' + esc(b[1]) + '</b>' + (b[2] ? '<small>' + esc(b[2]) + '</small>' : '') + '</span></label>'; }).join("");
  }
  /* Yeni işveren formu için: işaretli kutular (kaydetmeden görülür) */
  function formHtml(){
    return '<div class="iva-yeni"><div class="iva-bt">İşveren ne görür</div>' +
      '<div class="not">İşveren yalnız burada açık bıraktığınız başlıkları görür; kapalı başlığın verisi ekranına hiç gönderilmez. Sonradan işveren kartından değiştirilir.</div>' +
      '<div class="pay-kutu" id="iva-yeni">' + satirlar(YENI, false) + '</div></div>';
  }
  /* Kaydedilen yeni işverene formdaki seçimleri yaz (yalnız tetikleyicinin varsayılanından farklı olanlar) */
  function formUygula(sb, eid){
    var kutu = document.getElementById("iva-yeni"); if(!kutu || !eid) return Promise.resolve();
    var is = [];
    Array.prototype.forEach.call(kutu.querySelectorAll("input[data-pay]"), function(c){
      if(!!YENI[c.dataset.pay] !== c.checked)
        is.push(Promise.resolve(sb.rpc("employer_paylasim_ayarla", {p_employer:eid, p_baslik:c.dataset.pay, p_acik:c.checked})));
    });
    return Promise.all(is);
  }
  /* İşveren kartındaki bölüm. el: boş kap, e: {id, ad, vardiya_onayi}, yazar: yönetici mi, projeler: [{id, ad}] */
  function ciz(sb, el, e, yazar, projeler){
    el.innerHTML = '<div class="hint">Yükleniyor…</div>';
    Promise.all([Promise.resolve(sb.rpc("employer_paylasimlar")), sb.rpc("employer_dilleri"), sb.rpc("employer_users")]).then(function(c){
      var pay = ((c[0].data || []).filter(function(x){ return x.id === e.id; })[0] || {}).paylasim || {};
      var dil = ((c[1].data || []).filter(function(x){ return x.id === e.id; })[0] || {}).dil || "tr";
      var ku = (c[2].data || []).filter(function(u){ return u.isveren_id === e.id; });
      var hata = [c[0], c[1], c[2]].filter(function(r){ return r && r.error; }).map(function(r){ return esc(r.error.message); });
      var acik = basliklar().filter(function(b){ return pay[b[0]]; }).length + 1;
      var on = (projeler || [])[0];
      /* işveren kullanıcısını yalnız firma yöneticisi tanımlar / kapatır (link_employer_user kuralı) */
      var rol = ((window.SP && SP.erisim) || {}).rol, fy = yazar && (rol === "tenant_admin" || rol === "platform_admin");
      el.innerHTML =
        (hata.length ? '<div class="msg err">' + hata.join(" · ") + '</div>' : '') +
        '<div class="iva-ust"><span class="hint">' + acik + ' / ' + (basliklar().length + 1) + ' başlık açık · vardiya onayı ' +
          (e.vardiya_onayi ? '<b>açık</b>' : '<b>kapalı</b>') + ' (Düzenle’den)</span><span class="bos"></span>' +
          (on ? '<a class="btn gh sm" href="isveren.html?proje=' + encodeURIComponent(on.id) + '" target="_blank" rel="noopener" data-iva-gor>İşveren gözüyle gör →</a>' : '') + '</div>' +
        '<div class="iva-gr">' +
          '<div><div class="iva-bt">Açık başlıklar</div><div class="not">Değişiklik basar basmaz geçerli olur. İşveren her durumda yalnız <b>yöneticinin onayladığı vardiyaları</b> görür.</div>' +
            '<div class="pay-kutu" data-iva-pay>' + satirlar(pay, !yazar) + '</div><div data-iva-msg></div>' +
            '<div class="not" style="margin-top:8px"><b>İşverene hiçbir zaman gitmeyenler</b> (ayarı yok): fiyat, tutar, maliyet, maaş, puantaj, gider, mazot, malzeme, sondör ve ekip isimleri, vardiya öncesi kontrol listesi, operasyon notu.</div></div>' +
          '<div><div class="iva-bt">Panel dili</div>' +
            '<select data-iva-dil' + (yazar ? '' : ' disabled') + '><option value="tr"' + (dil === "tr" ? ' selected' : '') + '>Türkçe</option><option value="en"' + (dil === "en" ? ' selected' : '') + '>English</option></select>' +
            '<div class="not">Şefin sahadan yazdığı notlar çevrilmez.</div>' +
            '<div class="iva-bt" style="margin-top:14px">İşveren kullanıcıları</div>' +
            (ku.length ? '<table class="iva-t"><tbody>' + ku.map(function(u){
              return '<tr><td><b>' + esc(u.ad) + '</b><div class="hint">' + esc(String(u.user_id).slice(0, 8)) + '…</div></td><td>' +
                (u.aktif ? '<span class="pill">aktif</span>' : '<span class="hint">kapalı</span>') + '</td><td>' +
                (u.aktif && fy ? '<button class="btn gh sm" type="button" data-iva-off="' + esc(u.user_id) + '">kapat</button>' : '') + '</td></tr>'; }).join("") + '</tbody></table>'
              : '<div class="hint">Tanımlı kullanıcı yok.</div>') +
            (fy ? '<div class="iva-ekle"><input data-iva-uid placeholder="Kullanıcı UUID"><input data-iva-ad placeholder="Ad soyad / görev">' +
              '<button class="btn sm" type="button" data-iva-ekle>Tanımla</button></div>' +
              '<div class="not">Kullanıcıyı önce Supabase › Authentication › Users içinde e-posta ve parolayla açın, sonra UUID’sini buraya yapıştırın. Giriş adresi: isveren.html</div>'
              : (yazar ? '<div class="not">İşveren kullanıcısını firma yöneticisi tanımlar.</div>' : '')) +
            '<div data-iva-umsg></div></div>' +
        '</div>';
      bagla(sb, el, e, yazar, projeler);
    });
  }
  function msg(el, t, k){ if(el) el.innerHTML = t ? '<div class="msg ' + (k || "") + '">' + t + '</div>' : ""; }
  function bagla(sb, el, e, yazar, projeler){
    if(el._iva) return; el._iva = true;
    el.addEventListener("change", function(ev){
      var c = ev.target.closest("input[data-pay]");
      if(c){
        var etiket = (basliklar().filter(function(b){ return b[0] === c.dataset.pay; })[0] || [])[1] || c.dataset.pay;
        c.disabled = true;
        Promise.resolve(sb.rpc("employer_paylasim_ayarla", {p_employer:e.id, p_baslik:c.dataset.pay, p_acik:c.checked})).then(function(r){
          c.disabled = false;
          if(r.error){ c.checked = !c.checked; msg(el.querySelector("[data-iva-msg]"), esc(r.error.message), "err"); return; }
          var p = r.data || {}, n = basliklar().filter(function(b){ return p[b[0]]; }).length + 1;
          var ust = el.querySelector(".iva-ust .hint"); if(ust) ust.innerHTML = ust.innerHTML.replace(/^\d+ \/ \d+/, n + " / " + (basliklar().length + 1));
          msg(el.querySelector("[data-iva-msg]"), '"' + esc(etiket) + '" ' + (c.checked ? "işverene açıldı." : "işverene kapatıldı."), "ok");
        });
        return;
      }
      var s = ev.target.closest("[data-iva-dil]");
      if(s) sb.rpc("employer_dil_ayarla", {p_employer:e.id, p_dil:s.value}).then(function(r){
        msg(el.querySelector("[data-iva-umsg]"), r.error ? esc(r.error.message) : "Panel dili kaydedildi.", r.error ? "err" : "ok"); });
    });
    el.addEventListener("click", function(ev){
      var off = ev.target.closest("[data-iva-off]");
      if(off) sb.rpc("unlink_employer_user", {p_user:off.dataset.ivaOff}).then(function(r){
        if(r.error){ msg(el.querySelector("[data-iva-umsg]"), esc(r.error.message), "err"); return; }
        el._iva = true; ciz(sb, el, e, yazar, projeler); });
      var ek = ev.target.closest("[data-iva-ekle]");
      if(ek){
        var u = el.querySelector("[data-iva-uid]").value.trim(), n = el.querySelector("[data-iva-ad]").value.trim();
        if(!/^[0-9a-f-]{36}$/i.test(u)){ msg(el.querySelector("[data-iva-umsg]"), "Geçerli bir kullanıcı UUID'si girin.", "err"); return; }
        if(!n){ msg(el.querySelector("[data-iva-umsg]"), "Ad zorunlu.", "err"); return; }
        sb.rpc("link_employer_user", {p_user:u, p_employer:e.id, p_name:n}).then(function(r){
          if(r.error){ msg(el.querySelector("[data-iva-umsg]"), esc(r.error.message), "err"); return; }
          ciz(sb, el, e, yazar, projeler); });
      }
    });
  }
  return {BASLIK:BASLIK, YENI:YENI, ciz:ciz, formHtml:formHtml, formUygula:formUygula};
})();
