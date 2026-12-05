/* Výpravna: kompletace, evidence a odesílání odchozích zásilek. Přehled zásilek + panel s detailem vypravení. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);

  /* filtry, vybraná zásilka a režim vypravení přežijí překreslení stránky po akci */
  let flt = { q: "", zpusob: "all", stav: "all" };
  let curId = null;
  let mode = "ihned";

  const STAV_CLS = { pripraveno: "b-info", odeslano: "b-open", doruceno: "b-ok", vraceno: "b-danger" };
  const stavBadge = (d) => h("span", { class: "badge " + STAV_CLS[d.vypraveni.stav] }, D.VYP_STAVY[d.vypraveni.stav]);
  const adresat = (d) => D.osoba(d.adresatId);
  const adresatNazev = (d) => { const o = adresat(d); return o ? D.osobaNazev(o) : "–"; };
  const zpusobPopis = (z) => (D.VYP_ZPUSOBY.find((x) => x.v === z) || {}).popis || z;
  const kontaktText = (d) => { const o = adresat(d); return o ? D.vypAdresatKontakt(o, d.vypraveni.zpusob) : ""; };

  /* ---------- tisk: podací arch ---------- */
  function podaciArchDialog(items) {
    const dnes = U.fmtDate(st.today());
    const th = (t) => h("th", { style: { textAlign: "left", padding: "4px 6px", border: "1px solid #999" } }, t);
    const td = (t) => h("td", { style: { padding: "4px 6px", border: "1px solid #999" } }, String(t));
    const area = h("div", { class: "print-area" },
      h("h2", { style: { margin: "0 0 4px" } }, "Podací arch odchozích zásilek"),
      h("div", { style: { marginBottom: "10px", fontSize: "13px" } }, "Městský úřad Horní Lhota · datum: " + dnes + " · počet zásilek: " + items.length),
      h("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "12px" } }, h("tr", null, ["Poř.", "Číslo jednací", "Adresát", "Adresa / ID DS / e-mail", "Způsob doručení", "Přílohy"].map(th)),
        items.map((d, i) => h("tr", null, [i + 1, d.cj, adresatNazev(d), kontaktText(d) || "–", d.vypraveni.zpusob, d.pocetPriloh || 0].map(td)))),
      h("div", { style: { marginTop: "36px", display: "flex", justifyContent: "space-between", fontSize: "12px" } }, h("span", null, "Odeslal(a): " + st.user().jmeno), h("span", null, "Razítko a podpis podatelny: ____________________")));
    UI.modal({ title: "Podací arch – tisk", size: "wide", body: [area], buttons: [{ label: "Zavřít", value: null }, { label: "Tisknout", kind: "primary", icon: "printer", onClick: () => { window.print(); return false; } }] });
    st.log("Přístup", "Výpravna", "Vygenerován podací arch k tisku (zásilek: " + items.length + ").");
    st.commit();
  }

  /* ---------- tisk: obálka a průvodka ---------- */
  function nahledDialog(d) {
    const o = adresat(d);
    const z = d.vypraveni.zpusob;
    const znacka = /rukou/.test(z) ? "DORUČIT DO VLASTNÍCH RUKOU" : /dodejk/.test(z) ? "DOPORUČENĚ – S DODEJKOU" : /Doporučeně/.test(z) ? "DOPORUČENĚ" : /Obyčejná/.test(z) ? "" : null;
    const adrLines = (d.vypraveni.textAdresy || []).length ? d.vypraveni.textAdresy : o ? [D.osobaNazev(o)].concat((o.adresa || "").split(/,\s*/)) : ["–"];
    const box = { border: "1px solid #666", padding: "14px", marginBottom: "14px" };
    const area = h("div", { class: "print-area" },
      h("h3", { style: { margin: "0 0 6px" } }, "Obálka"),
      h("div", { style: Object.assign({ minHeight: "150px", position: "relative" }, box) },
        h("div", { style: { fontSize: "11px", lineHeight: "1.5" } }, "Městský úřad Horní Lhota", h("br"), "Náměstí 1", h("br"), "512 34 Horní Lhota"),
        znacka ? h("div", { style: { position: "absolute", top: "14px", right: "14px", border: "2px solid #000", padding: "4px 8px", fontWeight: "700", fontSize: "12px" } }, znacka) : null,
        D.vypSkupina(z) === "Pošta" ? h("div", { style: { margin: "26px 0 0 90px", fontSize: "14px", lineHeight: "1.6", fontWeight: "600" } }, adrLines.map((l, i) => h("div", { key: i }, l))) : h("div", { style: { margin: "26px 0 0 90px", fontSize: "13px" } }, h("div", { style: { fontWeight: "600" } }, adrLines[0]), h("div", { class: "muted" }, "Doručení: " + zpusobPopis(z) + (kontaktText(d) ? " – " + kontaktText(d) : "")))),
      h("h3", { style: { margin: "6px 0" } }, "Průvodka"),
      h("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "13px" } }, [[d.bezDokumentu ? "ID zásilky" : "Číslo jednací", d.cj], ["Adresát", adresatNazev(d)], ["Způsob doručení", zpusobPopis(z)], ["Věc", d.vec], ["Počet příloh", String(d.pocetPriloh || 0)], ["Komponenty", d.komponenty.length ? d.komponenty.map((k) => k.nazev).join(", ") : "listinná podoba"], ["ID zásilky", d.vypraveni.idZasilky], ["Druh zásilky", D.vypLabel(D.VYP_DRUHY_ZASILKY, d.vypraveni.druhZasilky) || "–"], ["Poštovní služby", (d.vypraveni.postovniSluzby || []).map((x) => D.vypLabel(D.VYP_POSTOVNI_SLUZBY, x)).join(", ") || "–"], ["Podací číslo", d.vypraveni.podaciCislo || "–"], ["Zpracovatel", st.userName(d.zpracovatelId)], ["Datum přípravy", U.fmtDate(d.vypraveni.pripraveno)]].map((r) => h("tr", null, h("th", { style: { textAlign: "left", padding: "4px 8px", border: "1px solid #999", width: "28%" } }, r[0]), h("td", { style: { padding: "4px 8px", border: "1px solid #999" } }, r[1])))));
    UI.modal({ title: "Náhled obálky a průvodky – " + d.cj, size: "wide", body: [area], buttons: [{ label: "Zavřít", value: null }, { label: "Tisknout", kind: "primary", icon: "printer", onClick: () => { window.print(); return false; } }] });
    st.log("Přístup", d.cj, "Zobrazen náhled obálky a průvodky.");
    st.commit();
  }

  /* ---------- nové vypravení ---------- */
  function noveDialog(onDone) {
    const up = C.uploader({ id: "f-files-vyp", demoName: "Odchozi_dokument_" });
    let adr = null;
    const adrErr = UI.errBox();
    const adrInfo = h("div");
    const zpSel = UI.select(D.VYP_ZPUSOBY.map((z) => ({ v: z.v, l: z.popis })), D.VYP_ZPUSOBY[0].v);
    const sDok = UI.check("S dokumentem", { checked: true, id: "f-vyp-sdokumentem" });
    const ta = C.osobaTypeahead({ id: "f-vyp-adresat", onPick: (it) => { adr = it ? it.osoba : null; adrErr.textContent = ""; drawAdr(); } });
    function drawAdr() {
      U.clear(adrInfo);
      if (!adr) return;
      const ch = D.vypAdresatChyba(adr, zpSel.value);
      adrInfo.appendChild(ch ? h("div", { class: "note" }, ic("alertTriangle"), h("div", null, ch)) : h("div", { class: "note" }, ic("info"), h("div", null, "Doručí se na: " + (D.vypAdresatKontakt(adr, zpSel.value) || "osobní převzetí na úřadě") + ".")));
    }
    zpSel.addEventListener("change", drawAdr);
    const vec = h("textarea", { class: "textarea", rows: 3, placeholder: "Stručný popis obsahu odesílaného dokumentu…", maxlength: 500 });
    const vecErr = UI.errBox();
    const priloh = UI.input({ type: "number", min: 0, value: "0" });
    const opts = C.userOptions(["zpracovatel"]);
    const me = st.user();
    const zprac = UI.select(opts, opts.some((o) => o.v === me.id) ? me.id : (opts[0] || {}).v);
    const leaves = D.vsLeaves().sort((a, b) => U.collator.compare(a.znak, b.znak));
    const vsSel = UI.select([{ v: "", l: "Vyberte věcnou skupinu…" }].concat(leaves.map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev + (v.typove ? " (typová)" : " – " + D.rezimLabel(D.rezim(v.rezimId))) }))), "");
    const vsErr = UI.errBox();
    let spisPick = null;
    const spisTa = UI.typeahead({ placeholder: "Volitelně: vložit rovnou do spisu…", search: (qq) => { const f = U.fold(qq); return st.state.spisy.filter((s) => s.stav === "otevrena" && !R.hidden(s) && (!vsSel.value || s.vsId === vsSel.value) && (!f || U.fold(s.znacka + " " + s.nazev).indexOf(f) >= 0)).map((s) => ({ id: s.id, label: s.znacka + " – " + s.nazev, sub: D.vsLabel(s.vsId), spis: s })); }, onPick: (it) => { spisPick = it ? it.spis : null; if (it && it.spis.vsId !== vsSel.value) vsSel.value = it.spis.vsId; vsErr.textContent = ""; } });
    vsSel.addEventListener("change", () => { vsErr.textContent = ""; vsSel.removeAttribute("aria-invalid"); });
    vec.addEventListener("input", () => { vecErr.textContent = ""; vec.removeAttribute("aria-invalid"); });
    const sec = (t, ...body) => h("section", { class: "stack", style: { gap: "var(--sp-sm)" } }, h("h3", { class: "h-md" }, t), ...body);
    const NOTE_S = "Vznikne odchozí dokument s číslem jednacím, připravený k odeslání. Odeslat jej lze ihned, nebo zařadit do hromadné dávky.";
    const NOTE_BEZ = "Vznikne pouze zásilka (vypravení) bez vazby na dokument: bez čísla jednacího, spisu, věcné skupiny a komponent. Zásilka se označí ID zásilky.";
    const noteDok = h("div", { class: "note" }, ic("info"), h("div", null, NOTE_S));
    const vecField = UI.field("Věc / popis dokumentu", vec, { req: true, err: vecErr });
    const vecLbl = vecField.querySelector("label") || vecField;
    const secObsah = sec("Dokument", vecField, h("div", { class: "form-grid" }, UI.field("Počet příloh", priloh), UI.field("Zpracovatel", zprac)));
    const secZatrideni = sec("Zatřídění", UI.field("Spisový a skartační znak", vsSel, { req: true, err: vsErr }), UI.field("Vložit do spisu", spisTa.el));
    const secKomp = sec("Komponenta / příloha", ...up.nodes);
    const body = [
      sDok,
      noteDok,
      sec("Adresát a způsob doručení", UI.field("Adresát (jmenný rejstřík)", ta.el, { req: true, err: adrErr }), h("div", { class: "row" }, UI.btn("Nový subjekt", { icon: "plus", sm: true, onClick: () => C.osobaDialog({ onSaved: (o) => { adr = o; ta.set(C.osobaItem(o)); drawAdr(); } }) })), UI.field("Způsob doručení", zpSel, { req: true }), adrInfo),
      secObsah,
      secZatrideni,
      secKomp
    ];
    sDok.querySelector("input").addEventListener("change", () => {
      const s = sDok.querySelector("input").checked;
      secZatrideni.hidden = !s; secKomp.hidden = !s;
      noteDok.querySelector("div").textContent = s ? NOTE_S : NOTE_BEZ;
      vecLbl.firstChild.nodeValue = s ? "Věc / popis dokumentu" : "Předmět zásilky";
      secObsah.querySelector("h3").textContent = s ? "Dokument" : "Zásilka";
      vec.placeholder = s ? "Stručný popis obsahu odesílaného dokumentu…" : "Stručný popis obsahu zásilky…";
    });
    UI.modal({ title: "Nové vypravení", size: "wide", body, buttons: [{ label: "Zrušit", value: null }, { label: "Založit vypravení", kind: "primary", icon: "plus", onClick: () => {
      [adrErr, vecErr, vsErr].forEach((e) => { e.textContent = ""; });
      let first = null;
      const bad = (ctl, err, msg) => { UI.setErr(ctl, err, msg); first = first || ctl; };
      if (!adr) { adrErr.textContent = "Vyberte adresáta z jmenného rejstříku."; first = first || ta.input; }
      const sd = sDok.querySelector("input").checked;
      if (!vec.value.trim()) bad(vec, vecErr, sd ? "Vyplňte věc / popis dokumentu." : "Vyplňte předmět zásilky.");
      if (sd && !vsSel.value && !spisPick) bad(vsSel, vsErr, "Vyberte věcnou skupinu.");
      if (sd && up.check(false)) first = first || up.dz;
      if (first) { first.focus(); return false; }
      const r = D.noveVypraveni({ bezDokumentu: !sd, adresatId: adr.id, zpusob: zpSel.value, vec: vec.value, pocetPriloh: priloh.value, zpracovatelId: zprac.value, vsId: spisPick ? null : vsSel.value, spisId: spisPick ? spisPick.id : null,
        komponenty: !sd ? [] : up.files.map((f) => ({ nazev: f.nazev, format: f.format, velikost: f.velikost, hash: f.hash })) });
      if (!UI.result(r, r.ok ? "Vypravení založeno: " + r.doc.cj + (r.doc.bezDokumentu ? " (bez dokumentu)." : ".") : "")) return false;
      if (r.varovani) UI.toast(r.varovani, "warn");
      onDone(r.doc.id);
    } }] });
  }

  /* ---------- úprava údajů zásilky (metadata vypravení) ---------- */
  function upravDialog(d, onDone) {
    const v = d.vypraveni, sk = D.vypSkupina(v.zpusob), posta = sk === "Pošta", pre = v.stav === "pripraveno";
    const lst = (list, cur, empty) => UI.select((empty ? [{ v: "", l: empty }] : []).concat(list.map((x) => ({ v: x.v, l: x.l }))), cur || "");
    const dis = (el, off) => { el.disabled = !!off; return el; };
    const manip = dis(lst(D.VYP_MANIPULACE, v.zpusobManipulace), !pre);
    const druh = dis(lst(D.VYP_DRUHY_ZASILKY, v.druhZasilky, "(neuvedeno)"), !pre);
    const sluzby = D.VYP_POSTOVNI_SLUZBY.map((s) => { const ch = UI.check(s.l, { checked: (v.postovniSluzby || []).indexOf(s.v) >= 0 }); ch.querySelector("input").disabled = !pre; return { s, ch }; });
    const idz = dis(UI.input({ value: v.idZasilky || "", maxlength: 50 }), !pre);
    const pc = UI.input({ value: v.podaciCislo || "", maxlength: 30 });
    const adr = dis(h("textarea", { class: "textarea", rows: 5, maxlength: 800 }), !pre); adr.value = (v.textAdresy || []).join("\n");
    const pozn = h("textarea", { class: "textarea", rows: 2, maxlength: 500 }); pozn.value = v.poznamka || "";
    const fik = UI.check("Povolit doručení fikcí", { checked: !!v.povolenaFikce }); fik.querySelector("input").disabled = !pre;
    const poplatek = dis(UI.input({ type: "number", min: 0, step: "0.01", value: v.poplatek == null ? "" : v.poplatek }), !pre);
    const vaha = dis(UI.input({ type: "number", min: 1, step: 1, value: v.vaha == null ? "" : v.vaha }), !pre);
    const konv = dis(UI.select([{ v: "ne", l: "Ne" }, { v: "ano", l: "Ano (tisk a obálkování provede pošta)" }], v.konverze || "ne"), !pre);
    const tisk = dis(UI.select([{ v: "", l: "(neuvedeno)" }, { v: "jednostranne", l: "Jednostranný" }, { v: "oboustranne", l: "Oboustranný" }], v.typTisku || ""), !pre);
    const komp = d.komponenty.map((k) => { const ch = UI.check(k.nazev, { checked: !v.komponentyIds || v.komponentyIds.indexOf(k.id) >= 0 }); ch.querySelector("input").disabled = !pre; return { k, ch }; });
    const sec = (t, ...b) => h("section", { class: "stack", style: { gap: "var(--sp-sm)" } }, h("h3", { class: "h-md" }, t), ...b);
    const body = [
      pre ? null : h("div", { class: "note" }, ic("info"), h("div", null, "Zásilka už byla odeslána, lze doplnit jen podací číslo a poznámku.")),
      sec("Zásilka", h("div", { class: "form-grid" }, UI.field("ID zásilky (čárový kód)", idz, { req: true }), UI.field("Způsob manipulace", manip)), UI.field("Obálková adresa (řádek = řádek adresy, nejvýše 8)", adr, { help: "Údaje ve strukturované adrese adresáta mají přednost před tímto textem." }), UI.field("Poznámka", pozn)),
      posta ? sec("Česká pošta", h("div", { class: "form-grid" }, UI.field("Druh zásilky", druh), UI.field("Podací číslo", pc)),
        h("div", { class: "label-md muted" }, "Poštovní služby"), h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: "2px 12px" } }, sluzby.map((x) => x.ch)),
        h("div", { class: "form-grid" }, UI.field("Poplatek (Kč)", poplatek), UI.field("Váha (g)", vaha)), h("div", { class: "form-grid" }, UI.field("Konverze dokumentu", konv), UI.field("Typ tisku", tisk))) : null,
      sk === "ISDS" || posta ? sec("Doručení", fik) : null,
      d.komponenty.length ? sec("Komponenty zásilky", ...komp.map((x) => x.ch)) : null
    ].filter(Boolean);
    UI.modal({ title: "Údaje zásilky – " + d.cj, size: "wide", body, buttons: [{ label: "Zrušit", value: null }, { label: "Uložit", kind: "primary", icon: "save", onClick: () => {
      const patch = { podaciCislo: pc.value.trim() || null, poznamka: pozn.value.trim() };
      if (pre) {
        patch.idZasilky = idz.value.trim(); patch.zpusobManipulace = manip.value;
        patch.textAdresy = adr.value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        if (posta) Object.assign(patch, { druhZasilky: druh.value || null, postovniSluzby: sluzby.filter((x) => x.ch.querySelector("input").checked).map((x) => x.s.v), poplatek: poplatek.value === "" ? null : Number(poplatek.value), vaha: vaha.value === "" ? null : parseInt(vaha.value, 10), konverze: konv.value, typTisku: konv.value === "ano" ? (tisk.value || null) : null });
        if (sk === "ISDS" || posta) patch.povolenaFikce = fik.querySelector("input").checked;
        if (komp.length) { const ids = komp.filter((x) => x.ch.querySelector("input").checked).map((x) => x.k.id); patch.komponentyIds = ids.length === komp.length ? null : ids; }
      } else if (!posta) delete patch.podaciCislo;
      const r = D.upravVypraveni(d.id, patch);
      if (!UI.result(r, r.beze ? "Beze změny." : "Údaje zásilky byly uloženy.")) return false;
      onDone(d.id);
    } }] });
  }

  /* ---------- záznam doručení a vrácení ---------- */
  function dorucDialog(d, onDone) {
    const v = d.vypraveni;
    const dat = UI.dateIn({ value: st.today(), max: st.today(), min: v.odeslano || "" });
    const cas = UI.input({ type: "time", step: 1, value: "" });
    const fik = UI.check("Doručeno fikcí", { checked: false }); fik.querySelector("input").disabled = !v.povolenaFikce;
    UI.modal({ title: "Doručení zásilky " + d.cj, size: "narrow", body: [
      h("p", null, "Adresát: ", h("strong", null, adresatNazev(d)), ". Způsob doručení: " + zpusobPopis(v.zpusob) + "."),
      h("div", { class: "form-grid" }, UI.field("Datum doručení", dat, { req: true }), UI.field("Čas doručení", cas, { help: "Prázdné pole = aktuální čas (jen při dnešním datu)." })),
      fik, v.povolenaFikce ? null : h("div", { class: "help" }, "Fikci doručení lze zvolit jen u zásilky, u které byla povolena (Údaje zásilky).")],
    buttons: [{ label: "Zrušit", value: null }, { label: "Zaznamenat doručení", kind: "primary", icon: "checkCircle", onClick: () => { if (!UI.result(D.zaznamenejDoruceni(d.id, dat.value, { cas: cas.value, fikce: fik.querySelector("input").checked }), "Doručení bylo zaznamenáno.")) return false; onDone(d.id); } }] });
  }
  function vraceniDialog(d, onDone) {
    const kod = UI.select(D.VYP_VRACENI.map((x) => ({ v: x.v, l: x.l })), "vraceno-nevyzadano");
    const txt = h("textarea", { class: "textarea", rows: 2, maxlength: 300, placeholder: "Např. adresát si zásilku nevyzvedl (uložena na poště)" });
    UI.modal({ title: "Zásilka byla vrácena – " + d.cj, size: "narrow", body: [UI.field("Důvod vrácení", kod, { req: true }), UI.field("Upřesnění", txt, { help: "Nepovinné, pokud stačí zvolený důvod." })],
    buttons: [{ label: "Zrušit", value: null }, { label: "Zaznamenat vrácení", kind: "danger-solid", icon: "rotate", onClick: () => { if (!UI.result(D.zaznamenejVraceni(d.id, txt.value, kod.value), "Vrácení bylo zaznamenáno.")) return false; onDone(d.id); } }] });
  }

  /* ---------- řešení vrácené zásilky ---------- */
  function resDialog(d, onDone) {
    const o = adresat(d);
    const sel = UI.select(D.VYP_ZPUSOBY.map((z) => ({ v: z.v, l: z.popis + (D.vypAdresatChyba(o, z.v) ? " (nelze – chybí údaj adresáta)" : "") })), d.vypraveni.zpusob);
    UI.modal({ title: "Řešení nedoručené zásilky " + d.cj, size: "narrow", body: [
      UI.banner("danger", "Zásilka byla vrácena", (d.vypraveni.duvodVraceni || "bez udání důvodu") + " (" + U.fmtDate(d.vypraveni.vraceno) + ")."),
      h("p", null, "Adresát: ", h("strong", null, adresatNazev(d)), ". Původní způsob doručení: " + zpusobPopis(d.vypraveni.zpusob) + "."),
      UI.field("Nový způsob doručení", sel, { req: true, help: "Zásilka se vrátí do stavu „Připraveno k odeslání“ a můžete ji znovu odeslat." })],
    buttons: [{ label: "Zrušit", value: null }, { label: "Připravit k novému vypravení", kind: "primary", icon: "rotate", onClick: () => { if (!UI.result(D.resVraceni(d.id, sel.value), "Zásilka byla připravena k novému vypravení.")) return false; onDone(d.id); } }] });
  }

  function render(ctx) {
    const can = R.can("vypravna.manage");
    const why = can ? "" : R.denyReason("vypravna.manage");
    const all = D.vypraveniList().sort((a, b) => (b.vypraveni.pripraveno || "").localeCompare(a.vypraveni.pripraveno || "") || b.poradi - a.poradi);
    if (ctx.param && D.vypPolozka(ctx.param) && D.vypPolozka(ctx.param).vypraveni) curId = ctx.param;
    if (!curId || !all.some((d) => d.id === curId)) curId = (all.find((d) => d.vypraveni.stav === "pripraveno") || all[0] || {}).id || null;
    const stat = D.vypraveniStat();

    /* --- ukazatele --- */
    const kpi = (lbl, val, hint, ico, cls, danger) => h("div", { class: "card kpi", style: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" } },
      h("div", null, h("div", { class: "lbl", style: { textTransform: "none", letterSpacing: 0, fontSize: "13px" } }, lbl), h("div", { class: "val" + (danger ? " danger-text" : "") }, String(val)), h("div", { class: "hint " + (danger ? "danger-text" : "muted") }, hint)),
      h("span", { class: cls || "link", style: { fontSize: "22px" } }, ic(ico)));
    const kpis = h("div", { class: "grid g-4" },
      kpi("K odeslání", stat.kOdeslani, "čeká na vypravení", "send"),
      kpi("Odesláno dnes", stat.odeslanoDnes, "ISDS, e-mail i listinné", "checkCircle", "ok-text"),
      kpi("Čeká na dodejku", stat.cekaNaDodejku, "doporučené zásilky", "mail", "warn-text"),
      kpi("Nedoručeno / Vráceno", stat.vraceno, stat.vraceno ? "vyžaduje řešení" : "bez problémů", "alertCircle", "danger-text", stat.vraceno > 0));

    /* --- filtry --- */
    const q = h("div", { class: "input-icon" }, ic("search"), h("input", { class: "input", type: "search", id: "vp-q", value: flt.q, "aria-label": "Vyhledávání zásilek", placeholder: "Hledat podle ČJ, adresáta nebo ID datové schránky…", oninput: (e) => { flt.q = e.target.value; apply(); } }));
    const zpSel = UI.select([{ v: "all", l: "Vše" }].concat(D.VYP_SKUPINY.map((s) => ({ v: s.v, l: s.l }))), flt.zpusob, { "aria-label": "Způsob doručení", onchange: (e) => { flt.zpusob = e.target.value; apply(); } });
    const stSel = UI.select([{ v: "all", l: "Vše" }].concat(Object.keys(D.VYP_STAVY).map((k) => ({ v: k, l: D.VYP_STAVY[k] }))), flt.stav, { "aria-label": "Stav", onchange: (e) => { flt.stav = e.target.value; apply(); } });

    /* --- hromadné akce --- */
    const bulk = h("section", { class: "card card-pad row between", "aria-label": "Hromadné akce", hidden: true, style: { borderColor: "var(--primary)" } });
    const selIds = () => Array.from(tbl.selected);
    function drawBulk() {
      const n = selIds().length;
      bulk.hidden = n === 0;
      U.clear(bulk);
      if (!n) return;
      bulk.append(
        h("div", { class: "row" }, h("span", { class: "badge b-primary" }, "Vybráno: " + n + " " + U.plural(n, "zásilka", "zásilky", "zásilek")), UI.btn("Zrušit výběr", { sm: true, onClick: () => { tbl.selected.clear(); tbl.redraw(); drawBulk(); } })),
        h("div", { class: "row" },
          UI.btn("Tisk podacího archu (" + n + ")", { icon: "printer", sm: true, onClick: () => podaciArchDialog(selIds().map((id) => D.vypPolozka(id))) }),
          UI.btn("Zařadit do hromadné dávky", { sm: true, disabled: !can, title: why, onClick: () => { const r = D.zaradDoDavky(selIds()); if (UI.result(r, r.ok ? "Zásilky (" + r.pocet + ") byly zařazeny do hromadné dávky " + r.davka + "." : "")) C.reload(); } }),
          UI.btn("Odeslat vybrané hromadně (" + n + ")", { icon: "send", kind: "primary", sm: true, disabled: !can, title: why, onClick: () => odeslat(selIds()) })));
    }
    function odeslat(ids) {
      const r = D.odesliVypraveni(ids);
      if (!UI.result(r, r.ok ? (r.odeslano.length === 1 ? "Zásilka " + r.odeslano[0].cj + " byla odeslána." : "Odesláno zásilek: " + r.odeslano.length + ".") : "")) return;
      if (r.preskoceno.length) UI.modal({ title: "Některé zásilky nebyly odeslány (" + r.preskoceno.length + ")", body: [h("ul", null, r.preskoceno.map((p) => h("li", null, p.cj + ": " + p.duvod)))], buttons: [{ label: "Zavřít", kind: "primary" }] });
      C.reload();
    }

    /* --- tabulka --- */
    const akce = (d) => {
      const s = d.vypraveni.stav;
      if (s === "pripraveno") return UI.btn("Odeslat", { kind: "primary", sm: true, disabled: !can, title: why, onClick: () => { curId = d.id; odeslat([d.id]); } });
      if (s === "vraceno") return UI.btn("Řešit", { kind: "danger-solid", sm: true, disabled: !can, title: why, onClick: () => { curId = d.id; resDialog(d, () => C.reload()); } });
      return UI.btn("Detail", { sm: true, onClick: () => showDetail(d.id) });
    };
    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Odchozí zásilky", rowKey: (d) => d.id, rowLabel: (d) => d.cj, selectable: true, isSelectable: (d) => d.vypraveni.stav === "pripraveno",
      onSelect: () => drawBulk(), onRow: (d) => showDetail(d.id), rowClass: (d) => (d.id === curId ? "sel" : ""), sortKey: null,
      empty: { text: "Žádné zásilky neodpovídají filtru.", icon: "send" },
      columns: [
        { key: "cj", label: "Číslo jednací", val: (d) => d.cj, cls: "nowrap", render: (d) => h("div", null, h("strong", { class: "link" }, d.cj), d.bezDokumentu ? h("div", { class: "muted body-sm" }, "bez dokumentu") : null) },
        { key: "adr", label: "Adresát", val: (d) => adresatNazev(d), render: (d) => h("div", null, h("div", { style: { fontWeight: 500 } }, adresatNazev(d)), kontaktText(d) ? h("div", { class: "muted body-sm" }, kontaktText(d)) : null) },
        { key: "zp", label: "Způsob doručení", val: (d) => d.vypraveni.zpusob, render: (d) => h("div", null, d.vypraveni.zpusob, d.vypraveni.davka ? h("div", { class: "muted body-sm" }, "Dávka " + d.vypraveni.davka) : null) },
        { key: "stav", label: "Stav", val: (d) => d.vypraveni.stav, render: stavBadge },
        { key: "akce", label: "Akce", sort: false, cls: "right", thCls: "right", render: akce }
      ] });
    const count = h("span", { class: "chip" }, "");
    function filtered() {
      const f = U.fold(flt.q);
      return all.filter((d) => (flt.zpusob === "all" || D.vypSkupina(d.vypraveni.zpusob) === flt.zpusob) && (flt.stav === "all" || d.vypraveni.stav === flt.stav)
        && (!f || U.fold(d.cj + " " + adresatNazev(d) + " " + kontaktText(d) + " " + (adresat(d) ? adresat(d).idDs || "" : "") + " " + d.vec).indexOf(f) >= 0));
    }
    function apply() { const r = filtered(); tbl.setRows(r); count.textContent = r.length + " " + U.plural(r.length, "zásilka", "zásilky", "zásilek"); }

    /* --- panel s detailem vypravení --- */
    const panel = h("aside", { class: "card card-pad stack", "aria-label": "Detail vypravení", style: { gap: "var(--sp-md)" } });
    function showDetail(id) { curId = id; history.replaceState(null, "", "#/vypravna/" + id); drawDetail(); tbl.redraw(); }
    function drawDetail() {
      U.clear(panel);
      const d = curId ? D.vypPolozka(curId) : null;
      if (!d || !d.vypraveni) { panel.appendChild(h("div", { class: "empty" }, "Vyberte zásilku v přehledu.")); return; }
      const v = d.vypraveni, s = v.stav, o = adresat(d);
      const row = (k, val) => h("div", null, h("dt", { class: "label-md muted" }, k), h("dd", { style: { margin: "2px 0 0", fontWeight: 500 } }, val == null || val === "" ? "–" : val));
      const kompoz = d.komponenty.length ? d.komponenty.length + " " + U.plural(d.komponenty.length, "komponenta", "komponenty", "komponent") + " (" + Array.from(new Set(d.komponenty.map((k) => k.format.replace(/-.*$/, "")))).join(", ") + ")" + (d.komponenty.some((k) => (k.zajistovaciPrvky || []).length) ? " s elektronickým podpisem" : "") : "listinný dokument";
      panel.appendChild(h("div", { class: "row between", style: { alignItems: "flex-start", paddingBottom: "var(--sp-sm)", borderBottom: "1px solid var(--border)" } },
        h("div", null, h("h2", { class: "h-md" }, "Detail vypravení"), h("div", { class: "link mono", style: { marginTop: "2px" } }, d.cj)), stavBadge(d)));
      panel.appendChild(h("dl", { class: "stack", style: { gap: "var(--sp-sm)", margin: 0 } },
        row("Adresát", adresatNazev(d)),
        row("Způsob doručení", zpusobPopis(v.zpusob) + (kontaktText(d) ? " – " + kontaktText(d) : "")),
        row("Věc", d.vec),
        row("Počet příloh", h("span", { class: "row", style: { gap: "6px" } }, ic("paperclip"), (d.pocetPriloh || 0) + " · " + kompoz)),
        v.davka ? row("Hromadná dávka", v.davka) : null,
        row("Identifikátor vypravení", h("span", { class: "mono" }, v.jid)),
        row("ID zásilky (čárový kód)", h("span", { class: "mono" }, v.idZasilky)),
        row("Výpravna", v.vypravna),
        row("Způsob manipulace", D.vypLabel(D.VYP_MANIPULACE, v.zpusobManipulace)),
        D.vypSkupina(v.zpusob) === "Pošta" ? row("Druh zásilky", D.vypLabel(D.VYP_DRUHY_ZASILKY, v.druhZasilky)) : null,
        D.vypSkupina(v.zpusob) === "Pošta" ? row("Poštovní služby", (v.postovniSluzby || []).map((x) => D.vypLabel(D.VYP_POSTOVNI_SLUZBY, x)).join(", ") || "žádné") : null,
        D.vypSkupina(v.zpusob) === "Pošta" ? row("Podací číslo", v.podaciCislo) : null,
        D.vypSkupina(v.zpusob) === "Pošta" ? row("Poplatek a váha", [v.poplatek != null ? U.num(v.poplatek) + " Kč" : "poplatek neuveden", v.vaha ? v.vaha + " g" : "váha neuvedena"].join(", ")) : null,
        D.vypSkupina(v.zpusob) === "Pošta" ? row("Konverze dokumentu", v.konverze === "ano" ? "Ano" + (v.typTisku ? ", " + (v.typTisku === "oboustranne" ? "oboustranný" : "jednostranný") + " tisk" : "") : "Ne") : null,
        D.vypSkupina(v.zpusob) === "ISDS" ? row("ID datové zprávy", v.dmId ? h("span", { class: "mono" }, v.dmId) : "přidělí se při odeslání") : null,
        D.vypSkupina(v.zpusob) === "ISDS" || D.vypSkupina(v.zpusob) === "Pošta" ? row("Fikce doručení", v.povolenaFikce ? "Povolena" + (v.dorucenoFikci ? " – doručeno fikcí" : "") : "Nepovolena") : null,
        row("Obálková adresa", (v.textAdresy || []).join(" / ")),
        v.poznamka ? row("Poznámka", v.poznamka) : null,
        d.komponenty.length ? row("Komponenty zásilky", d.komponenty.filter((k) => !v.komponentyIds || v.komponentyIds.indexOf(k.id) >= 0).map((k) => k.nazev).join(", ")) : null,
        row("Stav v rozhraní eSSL", v.stav === "pripraveno" ? "nevypraveno" : v.stav === "odeslano" ? "vypraveno" : v.stav === "doruceno" ? (v.dorucenoFikci ? "doručeno fikcí" : "doruceno") : (v.duvodVraceniKod || "vraceno")),
        row("Předáno výpravně", v.predanoVypravne ? U.fmtDateTime(v.predanoVypravne, true) : "–"),
        row("Připraveno", U.fmtDate(v.pripraveno) + (v.pripravenoCas ? " " + v.pripravenoCas : "")),
        v.odeslano ? row("Odesláno", U.fmtDate(v.odeslano) + (v.odeslanoCas ? " " + v.odeslanoCas : "")) : null,
        v.doruceno ? row("Doručeno", U.fmtDate(v.doruceno) + (v.dorucenoCas ? " " + v.dorucenoCas : "") + (v.dorucenoFikci ? " (fikcí)" : "")) : null,
        s === "vraceno" ? row("Vráceno", U.fmtDate(v.vraceno) + (v.vracenoCas ? " " + v.vracenoCas : "") + " – " + D.vypLabel(D.VYP_VRACENI, v.duvodVraceniKod) + (v.duvodVraceni ? ": " + v.duvodVraceni : "")) : null,
        row("Dokument", d.bezDokumentu ? "Bez vazby na dokument (zásilka založena samostatně)" : UI.docLink(d))));
      if (s === "pripraveno") {
        const radio = (val, t, chk) => h("label", { class: "radio-card" }, h("div", null, h("div", { class: "t" }, t)), h("input", { type: "radio", name: "vyp-mode", value: val, checked: chk, disabled: !can, onchange: () => { mode = val; drawDetail(); } }));
        panel.appendChild(h("div", { class: "stack", style: { gap: "var(--sp-sm)", paddingTop: "var(--sp-sm)", borderTop: "1px solid var(--border)" } }, h("span", { class: "label-md muted" }, "Způsob vypravení"),
          h("div", { class: "radio-cards" }, radio("ihned", o && D.vypSkupina(v.zpusob) === "ISDS" ? "Odeslat do datové schránky ihned" : "Odeslat ihned", mode === "ihned"), radio("davka", v.davka ? "Již je v dávce " + v.davka : "Zařadit do hromadné dávky", mode === "davka"))));
      }
      const btns = h("div", { class: "stack", style: { gap: "var(--sp-sm)", paddingTop: "var(--sp-sm)", borderTop: "1px solid var(--border)" } });
      if (s === "pripraveno") {
        if (mode === "davka" && !v.davka) btns.appendChild(UI.btn("Zařadit do hromadné dávky", { icon: "package", kind: "primary", lg: true, block: true, disabled: !can, title: why, onClick: () => { const r = D.zaradDoDavky([d.id]); if (UI.result(r, r.ok ? "Zásilka byla zařazena do dávky " + r.davka + "." : "")) C.reload(); } }));
        else btns.appendChild(UI.btn("Odeslat zásilku", { icon: "send", kind: "primary", lg: true, block: true, disabled: !can, title: why, onClick: () => odeslat([d.id]) }));
        if (v.davka) btns.appendChild(UI.btn("Vyjmout z dávky", { block: true, disabled: !can, title: why, onClick: () => { if (UI.result(D.vyjmiZDavky(d.id), "Zásilka byla vyjmuta z dávky.")) C.reload(); } }));
      }
      if (s === "odeslano") {
        btns.appendChild(UI.btn("Zaznamenat doručení" + (D.vypDodejka(v.zpusob) ? " (dodejka)" : ""), { icon: "checkCircle", kind: "primary", lg: true, block: true, disabled: !can, title: why, onClick: () => dorucDialog(d, () => C.reload()) }));
        btns.appendChild(UI.btn("Zaznamenat vrácení zásilky", { icon: "rotate", block: true, disabled: !can, title: why, onClick: () => vraceniDialog(d, () => C.reload()) }));
      }
      if (s === "vraceno") btns.appendChild(UI.btn("Řešit nedoručenou zásilku", { icon: "rotate", kind: "danger-solid", lg: true, block: true, disabled: !can, title: why, onClick: () => resDialog(d, () => C.reload()) }));
      btns.appendChild(UI.btn("Údaje zásilky", { icon: "pencil", block: true, disabled: !can || s === "vraceno", title: !can ? why : s === "vraceno" ? "Nejdříve vyřešte nedoručenou zásilku." : "", onClick: () => upravDialog(d, () => C.reload()) }));
      btns.appendChild(UI.btn("Náhled obálky / průvodky", { icon: "eye", block: true, onClick: () => nahledDialog(d) }));
      panel.appendChild(btns);
    }

    const archBtn = UI.btn("Tisk podacího archu", { icon: "printer", onClick: () => { const sel = selIds().map((id) => D.vypPolozka(id)); const items = sel.length ? sel : all.filter((d) => d.vypraveni.stav === "pripraveno"); if (!items.length) { UI.toast("Není co tisknout – žádná zásilka není připravena k odeslání.", "warn"); return; } podaciArchDialog(items); } });
    const newBtn = UI.btn("Nové vypravení", { icon: "plus", kind: "primary", disabled: !can, title: why || "Založit odchozí zásilku", onClick: () => noveDialog((id) => { curId = id; flt = { q: "", zpusob: "all", stav: "all" }; history.replaceState(null, "", "#/vypravna/" + id); C.reload(); }) });

    apply(); drawDetail();
    return {
      crumbs: [{ label: "Výpravna" }],
      node: h("div", { class: "page" },
        UI.pageHead({ eyebrow: "VÝPRAVNA", icon: "send", title: "Výpravna", sub: "Kompletace, evidence a odesílání odchozích zásilek dle standardu NSESSS", tools: [archBtn, newBtn] }),
        !can ? UI.banner("info", "Zobrazení pouze pro čtení", why) : null,
        kpis,
        h("section", { class: "card card-pad", "aria-label": "Filtry a vyhledávání" }, h("div", { class: "filters", style: { alignItems: "flex-end" } }, h("div", { style: { flex: "1 1 280px" } }, UI.field("Vyhledávání zásilek", q)), h("div", { style: { flex: "0 1 260px" } }, UI.field("Způsob doručení", zpSel)), h("div", { style: { flex: "0 1 220px" } }, UI.field("Stav", stSel)))),
        bulk,
        h("div", { class: "split wide-left", style: { alignItems: "start" } },
          h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("send"), "Odchozí zásilky", count), h("span", { class: "muted body-sm" }, "Kliknutím na řádek zobrazíte detail vypravení")), tbl.el),
          panel))
    };
  }
  E.pages.vypravna = { render };
})(window.ESSL);
