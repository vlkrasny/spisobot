/* Příjem příchozího dokumentu (podatelna). */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n, c) => E.icon(n, c);

  const ZPUSOBY = [
    { v: "ISDS", t: "Datová schránka", d: "ISDS zpráva", icon: "mail" },
    { v: "E-mail", t: "E-mail", d: "Elektronická pošta", icon: "at" },
    { v: "Listinná zásilka", t: "Listinná zásilka", d: "Pošta / osobně", icon: "mail" }
  ];
  const PRIORITY = [{ v: "30", l: "Běžná (lhůta 30 dnů)" }, { v: "5", l: "Urgentní (lhůta 5 dnů)" }, { v: "60", l: "Rozšířená (lhůta 60 dnů)" }, { v: "", l: "Bez lhůty" }];

  function render() {
    const draft = st.state.koncept || {};
    const F = { zpusob: draft.zpusob || "ISDS", datum: /^\d{4}-\d{2}-\d{2}$/.test(draft.datum || "") ? draft.datum : (U.parseCz(draft.datum || "") || st.today()), druhZas: draft.druhZas || "Obyčejná zásilka", listu: draft.listu || "1", priloh: draft.priloh || "0", vec: draft.vec || "", vsId: draft.vsId || "", zprac: draft.zprac || "u1", priorita: draft.priorita || "30", spisId: draft.spisId || "", novySpis: !!draft.novySpis, novySpisNazev: draft.novySpisNazev || "", umisteni: draft.umisteni || "Podatelna – příjmový box", odes: draft.odes ? D.osoba(draft.odes) : null };
        const errs = {};

    /* --- 1 Základní údaje --- */
    const radios = h("div", { class: "radio-cards", role: "radiogroup", "aria-label": "Způsob doručení" }, ZPUSOBY.map((z) => h("label", { class: "radio-card" }, ic(z.icon), h("div", null, h("div", { class: "t" }, z.t), h("div", { class: "d" }, z.d)), h("input", { type: "radio", name: "zpusob", value: z.v, checked: F.zpusob === z.v, onchange: () => { F.zpusob = z.v; refreshMode(); } }))));
    const datum = UI.dateIn({ value: F.datum, max: st.today(), id: "f-datum", "aria-label": "Datum doručení" });
    const datumErr = UI.errBox();
    const datumWrap = datum;
    const listu = UI.input({ type: "number", min: 0, value: F.listu });
    const listuErr = UI.errBox();
    const priloh = UI.input({ type: "number", min: 0, value: F.priloh });
    const vec = h("textarea", { class: "textarea", rows: 3, placeholder: "Stručný popis obsahu písemnosti…", maxlength: 500 }); vec.value = F.vec;
    const vecErr = UI.errBox();
    const druhSel = UI.select(D.DRUHY_ZASILKY.map((x) => ({ v: x, l: x })), D.DRUHY_ZASILKY.indexOf(F.druhZas) >= 0 ? F.druhZas : D.DRUHY_ZASILKY[0], { id: "f-druh", "aria-label": "Druh zásilky" });
    const druhField = UI.field("Druh zásilky (např. obyčejná, doporučená)", druhSel, { req: true });
    const listuField = UI.field("Počet listů", listu, { err: listuErr });
    const umisteni = UI.input({ value: F.umisteni });
    const umisteniField = UI.field("Fyzické umístění", umisteni);
    const cas = UI.input({ type: "time", step: 1, value: "", "aria-label": "Čas doručení" });
    const casField = UI.field("Čas doručení", cas, { help: "Prázdné pole = aktuální čas." });
    const odesl = UI.input({ type: "datetime-local", step: 1, value: "", max: st.today() + "T23:59:59", "aria-label": "Datum a čas odeslání odesílatelem" });
    const odeslField = UI.field("Datum a čas odeslání odesílatelem", odesl, { help: "Nepovinné. U datové schránky se doplní z obálky zprávy." });
    const cjOdes = UI.input({ maxlength: 100, placeholder: "Např. číslo jednací odesílatele", "aria-label": "Identifikace dokumentu odesílatele" });
    const cjOdesField = UI.field("Identifikace dokumentu odesílatele", cjOdes, { help: "Nepovinné. Číslo jednací nebo jiná identifikace z evidence odesílatele." });

    /* --- 2 Odesílatel --- */
    const odesErr = UI.errBox();
    const odesBox = h("div");
    const ta = C.osobaTypeahead({ id: "f-odes", onPick: (it) => { F.odes = it ? it.osoba : null; drawOdes(); } });
    if (F.odes) ta.set(C.osobaItem(F.odes));
    function drawOdes() {
      U.clear(odesBox);
      if (F.odes) {
        const o = F.odes;
        odesBox.appendChild(C.osobaCard(o, o.stav !== "ztotozneno" ? UI.btn("Ztotožnit", { icon: "shieldCheck", sm: true, onClick: () => { const r = D.ztotozni(o.id); if (UI.result(r, "Subjekt byl ztotožněn v registru " + (r.zdroj || "") + ".")) { F.odes = D.osoba(o.id); ta.set(C.osobaItem(F.odes)); drawOdes(); } } }) : null));
      }
    }
    drawOdes();
    const newOsoba = UI.btn("Nový subjekt", { icon: "plus", onClick: () => C.osobaDialog({ onSaved: (o) => { F.odes = o; ta.set(C.osobaItem(o)); drawOdes(); } }) });
    const delOsoba = UI.btn("Odebrat vazbu", { onClick: () => { F.odes = null; ta.set(null); drawOdes(); ta.focus(); } });

    /* --- 3 Komponenty --- */
    const uploader = C.uploader();
    const files = uploader.files, dz = uploader.dz, filesErr = uploader.err;

    /* --- 4 Zatřídění --- */
    const leaves = D.vsLeaves().sort((a, b) => U.collator.compare(a.znak, b.znak));
    const vsSel = UI.select([{ v: "", l: "Vyberte věcnou skupinu…" }].concat(leaves.map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev + (v.typove ? " (typová)" : " – " + D.rezimLabel(D.rezim(v.rezimId))) }))), F.vsId);
    const vsErr = UI.errBox();
    const zprac = UI.select(C.userOptions(["zpracovatel"]), F.zprac);
    const prio = UI.select(PRIORITY, F.priorita);
    const spisInfo = h("div");
    let spisPick = F.spisId ? D.spis(F.spisId) : null;
    const spisTa = UI.typeahead({ placeholder: "Volitelně: vložit rovnou do spisu…", search: (q) => { const f = U.fold(q); return st.state.spisy.filter((s) => s.stav === "otevrena" && !R.hidden(s) && (!vsSel.value || s.vsId === vsSel.value) && (!f || U.fold(s.znacka + " " + s.nazev).indexOf(f) >= 0)).map((s) => ({ id: s.id, label: s.znacka + " – " + s.nazev, sub: D.vsLabel(s.vsId), spis: s })); }, onPick: (it) => { spisPick = it ? it.spis : null; if (it && it.spis.vsId !== vsSel.value) { vsSel.value = it.spis.vsId; } drawSpisInfo(); } });
    if (spisPick) spisTa.set({ id: spisPick.id, label: spisPick.znacka + " – " + spisPick.nazev });
    const novySpisChk = UI.check("Založit nový spis", { checked: F.novySpis, onchange: () => drawSpisInfo() });
    const novySpisNazev = UI.input({ placeholder: "Název nového spisu", value: F.novySpisNazev });
    function drawSpisInfo() {
      U.clear(spisInfo);
      const v = D.vs(vsSel.value);
      const nov = novySpisChk.querySelector("input").checked;
      novySpisNazev.parentNode && (novySpisNazev.hidden = !nov);
      if (v && v.typove && !spisPick) spisInfo.appendChild(h("div", { class: "note" }, ic("alertTriangle"), h("div", null, "Typová věcná skupina – dokument je nutné zařadit do existujícího typového spisu (výše), nebo spis nejdříve založte v agendě Spisy.")));
      else if (v && !v.typove) spisInfo.appendChild(h("div", { class: "note" }, ic("info"), h("div", null, "Skartační režim: ", h("strong", null, D.rezimLabel(D.rezim(v.rezimId))), " (" + (D.rezim(v.rezimId) || {}).udalost + ")")));
    }
    vsSel.addEventListener("change", () => { drawSpisInfo(); });

    function refreshMode() {
      const analog = F.zpusob === "Listinná zásilka";
      listuField.hidden = !analog; umisteniField.hidden = !analog; druhField.hidden = !analog; casField.hidden = analog;
      filesErr.textContent = "";
    }

    /* --- odeslání --- */
    function collect() {
      return { zpusob: F.zpusob = (U.$("input[name=zpusob]:checked", radios) || {}).value || F.zpusob, datum: datum.value, druhZas: druhSel.value, listu: listu.value, priloh: priloh.value, vec: vec.value, vsId: vsSel.value, zprac: zprac.value, priorita: prio.value, spisId: spisPick ? spisPick.id : "", novySpis: novySpisChk.querySelector("input").checked, novySpisNazev: novySpisNazev.value, umisteni: umisteni.value, odes: F.odes ? F.odes.id : null, cas: cas.value, odesl: odesl.value, cjOdes: cjOdes.value };
    }
    const saveBtn = UI.btn("Uložit koncept", { icon: "save", block: true, lg: true, onClick: () => { st.state.koncept = Object.assign(collect(), { files: files.map((f) => f.nazev) }); st.commit(); UI.toast("Koncept byl uložen. Soubory je po obnovení stránky nutné připojit znovu.", "ok"); } });
    const submitBtn = UI.btn("Zaevidovat a předat", { icon: "send", kind: "primary", block: true, lg: true, onClick: submit });
    function clearErrs() { [datumErr, listuErr, vecErr, odesErr, vsErr, filesErr].forEach((e) => { e.textContent = ""; }); [datum, listu, vec, vsSel].forEach((c) => c.removeAttribute("aria-invalid")); }
    function submit() {
      clearErrs();
      const c = collect();
      let first = null;
      const bad = (ctl, err, msg) => { UI.setErr(ctl, err, msg); first = first || ctl; };
      const dIso = c.datum;
      if (!dIso) bad(datum, datumErr, "Vyberte datum doručení."); else if (dIso > st.today()) bad(datum, datumErr, "Datum doručení nesmí být v budoucnosti.");
      if (!c.vec.trim()) bad(vec, vecErr, "Vyplňte věc / popis dokumentu.");
      if (!F.odes) { odesErr.textContent = "Dokument musí mít vazbu na odesílatele ve jmenném rejstříku (2.8.1)."; first = first || ta.input; }
      if (!c.vsId && !c.spisId) bad(vsSel, vsErr, "Vyberte věcnou skupinu.");
      const analog = c.zpusob === "Listinná zásilka";
      if (analog && !(parseInt(c.listu, 10) >= 1)) bad(listu, listuErr, "Zadejte počet listů (nejméně 1).");
      if (!analog && !files.length) { filesErr.textContent = "Připojte alespoň jednu komponentu."; first = first || dz; }
      if (files.some((f) => f.stav === "cte")) { filesErr.textContent = "Počkejte na dokončení načtení souborů."; first = first || dz; }
      if (files.some((f) => f.stav === "chyba")) { filesErr.textContent = "Odeberte nepřijaté soubory."; first = first || dz; }
      if (first) { first.focus(); UI.toast("Formulář obsahuje chyby – opravte označená pole.", "err"); return; }
      const dnu = parseInt(c.priorita, 10);
      const form = { zpusob: c.zpusob, odesilatelId: F.odes.id, vec: c.vec, datumDoruceni: dIso, druhZasilky: c.druhZas, pocetListu: parseInt(c.listu, 10), pocetPriloh: parseInt(c.priloh, 10) || 0, vsId: c.spisId ? null : c.vsId, spisId: c.spisId || null, zpracovatelId: c.zprac, lhuta: dnu ? U.addDays(st.today(), dnu) : null, fyzickeUmisteni: c.umisteni, casDoruceni: analog ? "" : c.cas, odeslaniOdesilatelem: c.odesl, cjOdesilatele: c.cjOdes,
        komponenty: files.map((f, i) => ({ nazev: f.nazev, format: f.format, velikost: f.velikost, hash: f.hash, hlavni: i === 0 })) };
      if (c.novySpis && !c.spisId) form.noveSpis = { nazev: c.novySpisNazev.trim() || c.vec.trim().slice(0, 80), zpracovatelId: c.zprac, tsId: null };
      const v = D.vs(form.vsId);
      if (form.noveSpis && v && v.typove) { UI.toast("Pro typovou věcnou skupinu založte spis v agendě Spisy a poté jej vyberte zde.", "warn"); return; }
      const r = D.prijmiDokument(form);
      if (!r.ok) { UI.toast(r.error, "err"); return; }
      st.state.koncept = null; st.commit();
      done(r);
    }
    function done(r) {
      const d = r.doc;
      UI.modal({ title: "Dokument byl zaevidován", size: "narrow", body: [h("div", { class: "row" }, ic("checkCircle", "ok-text"), h("strong", null, "Přiděleno číslo jednací " + d.cj)), UI.kv([["Identifikátor (JID)", d.jid], ["Odesílatel", UI.fmtOsoba(d.odesilatelId)], ["Věcná skupina", d.vsId ? D.vsLabel(d.vsId) : "–"], ["Spis", r.spis ? r.spis.znacka : "Mimo spis"], ["Předáno", st.userName(d.zpracovatelId)], ["Komponent", String(d.komponenty.length)]]), r.varovani ? UI.banner("warn", "Upozornění", r.varovani) : null],
        buttons: [{ label: "Přijmout další", value: "dalsi" }, { label: "Otevřít dokument", kind: "primary", icon: "arrowRight", onClick: () => { E.router.go("#/dokumenty/" + d.id); } }], onClose: (v) => { if (v === "dalsi" || v === null) E.router.refresh(); } });
    }

    refreshMode(); uploader.redraw(); drawSpisInfo();
    novySpisNazev.hidden = !F.novySpis;

    const today = st.state.docs.filter((d) => d.datumDoruceni === st.today());
    const isdsShare = today.length ? Math.round((today.filter((d) => d.zpusobDoruceni === "ISDS").length / today.length) * 100) : 0;
    const sec = (n, title, body, extra) => h("section", { class: "card card-pad stack" }, h("div", { class: "row between" }, h("h2", { class: "h-md row" }, h("span", { class: "badge b-primary", style: { padding: "2px 8px" } }, String(n)), title), extra || null), body);

    return {
      crumbs: [{ label: "Podatelna" }],
      node: h("div", { class: "page" },
        h("div", { class: "split wide-left", style: { alignItems: "start" } },
          h("div", { class: "stack" },
            h("section", { class: "card card-pad" }, h("div", { class: "row" }, h("span", { class: "badge b-primary" }, "PODATELNA"), h("span", { class: "muted body-sm" }, "Č. j. bude přiděleno po zaevidování")), h("h1", { class: "h-lg", style: { margin: "8px 0 6px" } }, "Příjem příchozího dokumentu"), h("p", { class: "muted" }, "Kompletní evidence doručeného dokumentu dle zákona č. 499/2004 Sb. Vyplňte povinná pole označená hvězdičkou a ztotožněte odesílatele ve jmenném rejstříku.")),
            sec(1, "Základní údaje", [h("div", { class: "field" }, h("div", { class: "lbl" }, "Způsob doručení ", h("span", { class: "req" }, "*")), radios), druhField, h("div", { class: "form-grid" }, UI.field("Datum doručení", datumWrap, { req: true, err: datumErr }), listuField, UI.field("Počet příloh", priloh)), umisteniField, h("div", { class: "form-grid" }, casField, odeslField), cjOdesField, UI.field("Věc / popis dokumentu", vec, { req: true, err: vecErr })]),
            sec(2, "Povinná vazba na odesílatele", [UI.field("Vyhledat subjekt ve jmenném rejstříku", ta.el, { req: true, err: odesErr }), h("div", { class: "row" }, newOsoba, delOsoba), odesBox], h("span", { class: "badge b-primary plain" }, "Jmenný rejstřík")),
            sec(3, "Komponenta / příloha", uploader.nodes)),
          h("div", { class: "stack" },
            h("section", { class: "card card-pad stack", style: { gap: "var(--sp-sm)" } }, h("div", { class: "row between" }, h("span", { class: "label-sm upper muted" }, "Dnešní příjem"), ic("inbox")), h("div", { class: "row" }, h("span", { class: "h-lg" }, String(today.length)), h("span", { class: "link" }, "dokumentů dnes")), h("div", { class: "row between body-sm" }, h("span", null, "Datové schránky (ISDS)"), h("span", null, isdsShare + " %")), h("div", { class: "prog", role: "progressbar", "aria-valuenow": isdsShare, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Podíl datových schránek" }, h("span", { style: { width: isdsShare + "%" } }))),
            sec(4, "Zatřídění a předání", [UI.field("Spisový a skartační znak", vsSel, { req: true, err: vsErr }), spisInfo, UI.field("Vložit do spisu", spisTa.el), novySpisChk, novySpisNazev, UI.field("Předat zpracovateli / odboru", zprac, { req: true }), UI.field("Priorita vyřízení", prio)]),
            h("div", { class: "stack", style: { gap: "var(--sp-sm)" } }, submitBtn, saveBtn))))
    };
  }
  E.pages.prijem = { render };
})(window.ESSL);

