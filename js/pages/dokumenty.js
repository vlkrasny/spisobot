/* Dokumenty: seznam, detail, akce nad dokumentem. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);

  function kdoSubjekt(d) {
    if (d.smer === "vlastni") return "Vlastní úřad";
    const o = D.osoba(d.smer === "odchozi" ? d.adresatId : d.odesilatelId);
    return o ? D.osobaNazev(o) : "–";
  }

  function whyNot(d, action) {
    const sp = d.spisId ? D.spis(d.spisId) : null;
    if (!R.can("doc.edit")) return R.denyReason("doc.edit");
    if (!R.isOwner(d) && !R.hasRole("podatelna")) return "Dokument může zpracovávat jeho zpracovatel (" + st.userName(d.zpracovatelId) + ") nebo správce.";
    if (d.znepristupneno) return "Entita je znepřístupněna.";
    if (d.stav === "znicena" || d.stav === "prenesena") return "Dokument byl vyřazen (zůstala pouze hlavička metadat).";
    if (action === "edit" && d.stav === "uzavrena") return "Uzavřený dokument nelze upravovat.";
    if (action === "vyridit" && d.stav !== "otevrena") return "Dokument není otevřený.";
    if (action === "zrusit" && d.stav !== "vyrizena") return "Dokument není vyřízený.";
    if ((action === "vyridit" || action === "zrusit") && sp && sp.stav !== "otevrena") return "Spis dokumentu není otevřený.";
    if (action === "vypravit") return D.vypraveniDokumentuChyba(d);
    if (action === "vlozit") { if (d.stav === "uzavrena") return "Uzavřený dokument nelze vložit do spisu."; }
    if (action === "vyjmout") { if (sp && D.spisUzavren(sp)) return "Z uzavřeného spisu nelze dokumenty vyjímat (3.4.6)."; if (d.stav !== "otevrena") return "Vyřízený dokument nelze ze spisu vyjmout."; if (sp && sp.stav !== "otevrena") return "Spis je vyřízen."; }
    return "";
  }

  /* ---------- založení vypravení k existujícímu dokumentu ---------- */
  function vypraveniDialog(d) {
    let adr = null;
    const adrErr = UI.errBox();
    const adrInfo = h("div");
    const zpSel = UI.select(D.VYP_ZPUSOBY.map((z) => ({ v: z.v, l: z.popis })), D.VYP_ZPUSOBY[0].v);
    const priloh = UI.input({ type: "number", min: 0, value: String(d.pocetPriloh || 0) });
    function drawAdr() {
      U.clear(adrInfo);
      if (!adr) return;
      const ch = D.vypAdresatChyba(adr, zpSel.value);
      adrInfo.appendChild(ch ? h("div", { class: "note" }, ic("alertTriangle"), h("div", null, ch)) : h("div", { class: "note" }, ic("info"), h("div", null, "Doručí se na: " + (D.vypAdresatKontakt(adr, zpSel.value) || "osobní převzetí na úřadě") + ".")));
    }
    const ta = C.osobaTypeahead({ id: "f-vyp-doc-adresat", onPick: (it) => { adr = it ? it.osoba : null; adrErr.textContent = ""; drawAdr(); } });
    zpSel.addEventListener("change", drawAdr);
    const sec = (t, ...b) => h("section", { class: "stack", style: { gap: "var(--sp-sm)" } }, h("h3", { class: "h-md" }, t), ...b);
    UI.modal({ title: "Založit vypravení – " + d.cj, size: "wide", body: [
      h("div", { class: "note" }, ic("info"), h("div", null, "Dokument " + d.cj + " (" + d.vec + ") se stane odchozím a objeví se ve Výpravně ve stavu „Připraveno k odeslání“. Odeslat jej lze ihned, nebo zařadit do hromadné dávky. Stav dokumentu a jeho zařazení do spisu se nemění.")),
      sec("Adresát a způsob doručení", UI.field("Adresát (jmenný rejstřík)", ta.el, { req: true, err: adrErr }), h("div", { class: "row" }, UI.btn("Nový subjekt", { icon: "plus", sm: true, onClick: () => C.osobaDialog({ onSaved: (o) => { adr = o; ta.set(C.osobaItem(o)); drawAdr(); } }) })), UI.field("Způsob doručení", zpSel, { req: true }), adrInfo),
      sec("Zásilka", UI.field("Počet příloh", priloh), h("div", { class: "muted body-sm" }, "Komponenty dokumentu (" + d.komponenty.length + ") se odešlou; výběr komponent lze změnit v údajích zásilky ve Výpravně."))
    ], buttons: [{ label: "Zrušit", value: null }, { label: "Založit vypravení", kind: "primary", icon: "send", onClick: () => {
      adrErr.textContent = "";
      if (!adr) { adrErr.textContent = "Vyberte adresáta z jmenného rejstříku."; ta.input.focus(); return false; }
      const r = D.zalozVypraveniDokumentu(d.id, { adresatId: adr.id, zpusob: zpSel.value, pocetPriloh: priloh.value });
      if (!UI.result(r, r.ok ? "Vypravení založeno. Zásilku najdete ve Výpravně." : "")) return false;
      C.reload();
    } }] });
  }

  /* ---------- záložka Metadata: řádky „název – hodnota“, úpravy přímo v řádcích ---------- */
  let metaEdit = null; /* id dokumentu, jehož metadata se právě upravují */

  function metaRows(d, spis, rv) {
    const analog = d.podoba === "analogova";
    const prichozi = d.smer === "prichozi";
    const opt = (list, cur, empty) => (empty ? [{ v: "", l: empty }] : []).concat(list.map((x) => ({ v: x, l: x }))).concat(cur && list.indexOf(cur) < 0 ? [{ v: cur, l: cur }] : []);
    const rows = [];
    const row = (label, view, o) => { rows.push(Object.assign({ label, view }, o || {})); };
    const ro = (hint) => ({ ro: hint });
    const dateKey = prichozi ? "datumDoruceni" : "datumVytvoreni";
    const vsOpts = (() => { const cur = d.vsId && D.vs(d.vsId); const leaves = D.vsLeaves().sort((a, b) => U.collator.compare(a.znak, b.znak)); if (cur && leaves.indexOf(cur) < 0) leaves.unshift(cur); return [{ v: "", l: "(bez věcné skupiny)" }].concat(leaves.map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev }))); })();
    const usr = C.userOptions(["zpracovatel"]); if (!usr.some((x) => x.v === d.zpracovatelId)) usr.unshift({ v: d.zpracovatelId, l: st.userName(d.zpracovatelId) });
    const druhy = [{ v: "", l: "(bez druhu)" }].concat(st.state.druhy.map((x) => ({ v: x.id, l: x.nazev + " – " + D.rezimLabel(D.rezim(x.rezimId)) })));

    row("Číslo jednací (ČJ)", d.cj, ro("Nelze měnit"));
    row("Identifikátor (JID)", d.jid, ro("Nelze měnit"));
    if (d.poradi) row("Pořadové číslo dokumentu", String(d.poradi), ro("Přiděleno automaticky při evidenci"));
    if (spis && d.poradiVeSpisu) row("Pořadové číslo ve spisu", String(d.poradiVeSpisu), ro("Určeno pořadím vložení do spisu"));
    row("Věc / popis dokumentu", d.vec, { key: "vec", req: true, ctl: () => { const t = h("textarea", { class: "textarea", rows: 2, maxlength: 500 }); t.value = d.vec || ""; return { el: t, get: () => t.value.trim(), check: (v) => (v ? "" : "Věc (popis dokumentu) nesmí být prázdná.") }; } });
    row("Směr", D.smerLabel[d.smer] || "Příchozí", ro("Určeno způsobem vzniku dokumentu"));
    if (prichozi) row("Odesílatel", d.odesilatelId ? UI.osobaLink(d.odesilatelId) : "–", ro("Vazba na jmenný rejstřík (záložka 3)"));
    if (d.smer === "odchozi") row("Adresát", d.adresatId ? UI.osobaLink(d.adresatId) : "–", ro("Vazba na jmenný rejstřík (záložka 3)"));
    if (spis) row("Věcná skupina", D.vsLabel(spis.vsId), ro("Dokument je ve spisu, věcná skupina se řídí spisem"));
    else row("Věcná skupina", d.vsId ? D.vsLabel(d.vsId) : "–", { key: "vsId", ctl: () => { const s = UI.select(vsOpts, d.vsId || ""); return { el: s, get: () => s.value }; } });
    row("Skartační znak a lhůta", h("span", null, rv.label, rv.rok ? " (rok vyřazení " + rv.rok + ")" : "", rv.konflikt ? h("span", { class: "badge b-warn plain", style: { marginLeft: "6px" } }, "Konflikt") : null), ro("Odvozeno z věcné skupiny (spisu) a druhu dokumentu"));
    row(prichozi ? "Datum doručení" : "Datum vyhotovení", U.fmtDate(d[dateKey] || d.datumDoruceni || d.datumVytvoreni), { key: dateKey, req: true, ctl: () => { const i = UI.dateIn({ value: d[dateKey] || "", max: st.today() }); return { el: i, get: () => i.value, check: (v) => (v ? "" : "Zadejte datum.") }; } });
    if (d.smer === "vlastni") row("Způsob vzniku", "Vlastní tvorba v úřadu", ro("Dokument vznikl v úřadu"));
    else if (prichozi) {
      if (analog) row("Způsob doručení", d.zpusobDoruceni, ro("Listinnou zásilku nelze změnit na elektronické doručení"));
      else row("Způsob doručení", d.zpusobDoruceni, { key: "zpusobDoruceni", ctl: () => { const s = UI.select(opt(["ISDS", "E-mail"], d.zpusobDoruceni), d.zpusobDoruceni); return { el: s, get: () => s.value }; } });
    } else if (d.vypraveni) row("Způsob odeslání", d.zpusobOdeslani || d.vypraveni.zpusob, ro("Řídí se vypravením zásilky ve Výpravně"));
    else row("Způsob odeslání", d.zpusobOdeslani, { key: "zpusobOdeslani", ctl: () => { const s = UI.select(opt(D.VYP_ZPUSOBY.map((z) => z.v), d.zpusobOdeslani, "(neodesláno)"), d.zpusobOdeslani || ""); return { el: s, get: () => s.value }; } });
    if (prichozi && !analog) row("Čas doručení", d.casDoruceni || "–", { key: "casDoruceni", help: "Hodina, minuta a sekunda doručení digitálního dokumentu.", ctl: () => { const i = UI.input({ type: "time", step: 1, value: d.casDoruceni || "" }); return { el: i, get: () => (i.value.length === 5 ? i.value + ":00" : i.value) || null }; } });
    if (prichozi && d.zpusobDoruceni === "ISDS") row("Datum a čas dodání do datové schránky", d.dodaniDS ? U.fmtDateTime(d.dodaniDS, true) : "–", ro("Údaj z obálky datové zprávy"));
    if (prichozi) row("Datum a čas odeslání odesílatelem", d.odeslaniOdesilatelem ? U.fmtDateTime(d.odeslaniOdesilatelem, true) : "–", { key: "odeslaniOdesilatelem", ctl: () => { const i = UI.input({ type: "datetime-local", step: 1, value: d.odeslaniOdesilatelem || "", max: st.today() + "T23:59:59" }); return { el: i, get: () => (i.value.length === 16 ? i.value + ":00" : i.value) || null }; } });
    if (prichozi) row("Identifikace dokumentu odesílatele", d.cjOdesilatele, { key: "cjOdesilatele", help: "Číslo jednací nebo jiná identifikace z evidence odesílatele.", ctl: () => { const i = UI.input({ value: d.cjOdesilatele || "", maxlength: 100 }); return { el: i, get: () => i.value.trim() }; } });
    if (d.smer === "odchozi") {
      row("Datum odeslání", d.datumOdeslani ? U.fmtDate(d.datumOdeslani) + (d.vypraveni && d.vypraveni.odeslanoCas ? " " + d.vypraveni.odeslanoCas : "") : "–", ro("Zapisuje Výpravna"));
      if (d.vypraveni) row("Datum doručení adresátovi", d.vypraveni.doruceno ? U.fmtDate(d.vypraveni.doruceno) + (d.vypraveni.dorucenoCas ? " " + d.vypraveni.dorucenoCas : "") + (d.vypraveni.dorucenoFikci ? " (doručeno fikcí)" : "") : "–", ro("Zapisuje Výpravna"));
    }
    if (prichozi && analog) row("Druh zásilky", d.druhZasilky, { key: "druhZasilky", ctl: () => { const s = UI.select(opt(D.DRUHY_ZASILKY, d.druhZasilky), d.druhZasilky || D.DRUHY_ZASILKY[0]); return { el: s, get: () => s.value }; } });
    if (d.vypraveni) row("Vypravení", h("span", null, D.VYP_STAVY[d.vypraveni.stav] + " · " + d.vypraveni.zpusob + " ", h("a", { href: "#/vypravna/" + d.id }, "Výpravna")), ro("Spravuje se ve Výpravně"));
    row("Zpracovatel", st.userName(d.zpracovatelId), { key: "zpracovatelId", ctl: () => { const s = UI.select(usr, d.zpracovatelId); return { el: s, get: () => s.value }; } });
    row("Organizační součást zpracovatele", (st.userById(d.zpracovatelId) || {}).uzel || "–", ro("Odvozeno od zpracovatele"));
    row("Spis", spis ? UI.spisLink(spis) : "Mimo spis", ro("Mění se akcemi „Vložit do spisu“ a „Vyjmout ze spisu“"));
    row("Lhůta k vyřízení", d.lhutaVyrizeni ? U.fmtDate(d.lhutaVyrizeni) : "–", { key: "lhutaVyrizeni", ctl: () => { const i = UI.dateIn({ value: d.lhutaVyrizeni || "" }); return { el: i, get: () => i.value || null }; } });
    row("Datum vyřízení", d.datumVyrizeni ? U.fmtDate(d.datumVyrizeni) : "–", ro("Nastavuje se akcí „Vyřídit“"));
    row("Druh dokumentu", d.druhId ? st.idx.druhy[d.druhId].nazev : "–", { key: "druhId", ctl: () => { const s = UI.select(druhy, d.druhId || ""); return { el: s, get: () => s.value || null }; }, help: "Druh může mít vlastní skartační režim, který se uplatní u dokumentu." });
    row("Podoba", analog ? "Analogová" : "Digitální", ro("Určeno způsobem příjmu, nelze změnit"));
    if (analog) {
      row("Počet listů", String(d.pocetListu), { key: "pocetListu", ctl: () => { const i = UI.input({ type: "number", min: 1, max: 9999, value: d.pocetListu }); return { el: i, get: () => (i.value === "" ? NaN : Number(i.value)), check: (v) => (Number.isInteger(v) && v >= 1 ? "" : "Zadejte celé číslo od 1.") }; } });
      row("Fyzické umístění", d.fyzickeUmisteni, { key: "fyzickeUmisteni", ctl: () => { const i = UI.input({ value: d.fyzickeUmisteni || "", maxlength: 200 }); return { el: i, get: () => i.value.trim() }; } });
    }
    row("Počet příloh", String(d.pocetPriloh || 0), { key: "pocetPriloh", ctl: () => { const i = UI.input({ type: "number", min: 0, max: 999, value: d.pocetPriloh || 0 }); return { el: i, get: () => (i.value === "" ? NaN : Number(i.value)), check: (v) => (Number.isInteger(v) && v >= 0 ? "" : "Zadejte celé číslo od 0.") }; } });
    row("Počet komponent", String(d.komponenty.length), ro("Počítá systém"));
    row("Volné křížové odkazy", (() => {
      const why = whyNot(d, "edit"), box = h("div", { class: "stack", style: { gap: "4px" } });
      (d.kriz || []).filter((k) => k.typ === "volny").forEach((k) => {
        const e = D.byKey(k.cil);
        box.appendChild(h("div", { class: "row" }, e ? (k.cil.charAt(0) === "d" ? UI.docLink(e) : UI.spisLink(e)) : k.cil, e ? h("span", { class: "muted body-sm" }, " – " + (e.vec || e.nazev || "")) : null, k.popis ? h("span", { class: "muted body-sm" }, " (" + k.popis + ")") : null,
          UI.btn("Odebrat", { sm: true, kind: "ghost", icon: "minusCircle", disabled: !!why, title: why, onClick: () => { if (UI.result(D.odeberKrizDoc(d.id, k.cil), "Odkaz byl odebrán.")) C.reload(); } })));
      });
      if (!box.children.length) box.appendChild(h("span", { class: "muted" }, "žádné"));
      box.appendChild(h("div", null, UI.btn("Přidat odkaz", { sm: true, icon: "plus", disabled: !!why, title: why, onClick: () => krizDialog(d) })));
      return box;
    })(), ro("Přidává a odebírá se tlačítky v řádku"));
    if (d.prijalId) row("Příjemce", st.userName(d.prijalId), ro("Zapsáno při příjmu dokumentu"));
    if (d.znepristupneno) row("Znepřístupněno", U.fmtDate(d.znepristupneno.datum) + " – " + (d.znepristupneno.duvod || ""), ro("Mění se akcí Znepřístupnit / Zpřístupnit"));
    if (d.vyber) row("Skartační řízení", C.vyberText(d.vyber), ro("Vyplývá ze skartačního řízení"));
    C.vyrazeniPolozky(d).forEach((p) => row(p[0], p[1], ro("Zapsáno při vyřazení")));
    row("Pokyn zpracovateli", d.instrukce, { key: "instrukce", ctl: () => { const t = h("textarea", { class: "textarea", rows: 2, maxlength: 500 }); t.value = d.instrukce || ""; return { el: t, get: () => t.value.trim() }; } });
    if ((d.puvodniCj || []).length) row("Dřívější čísla jednací", d.puvodniCj.join(", "), ro("Historie přečíslování"));
    return rows;
  }

  const FMT_ID = { zpracovatelId: (v) => st.userName(v), vsId: (v) => D.vsLabel(v), druhId: (v) => (st.idx.druhy[v] || {}).nazev || v, datumDoruceni: (v) => U.fmtDate(v), datumVytvoreni: (v) => U.fmtDate(v), lhutaVyrizeni: (v) => U.fmtDate(v) };
  const POPISKY = { vec: ["Věc"], vsId: ["Věcná skupina", FMT_ID.vsId], datumDoruceni: ["Datum doručení", FMT_ID.datumDoruceni], datumVytvoreni: ["Datum vyhotovení", FMT_ID.datumVytvoreni], zpusobDoruceni: ["Způsob doručení"], zpusobOdeslani: ["Způsob odeslání"], druhZasilky: ["Druh zásilky"], zpracovatelId: ["Zpracovatel", FMT_ID.zpracovatelId], lhutaVyrizeni: ["Lhůta k vyřízení", FMT_ID.lhutaVyrizeni], druhId: ["Druh dokumentu", FMT_ID.druhId], pocetListu: ["Počet listů"], pocetPriloh: ["Počet příloh"], fyzickeUmisteni: ["Fyzické umístění"], instrukce: ["Pokyn zpracovateli"], casDoruceni: ["Čas doručení"], odeslaniOdesilatelem: ["Odeslání odesílatelem", (v) => U.fmtDateTime(v, true)], cjOdesilatele: ["Identifikace dokumentu odesílatele"] };

  function metaTab(d, spis, rv, why, rerender) {
    const editing = metaEdit === d.id && !why;
    const rows = metaRows(d, spis, rv);
    const list = h("div", { class: "meta-list" + (editing ? " editing" : "") });
    const ctls = [];
    rows.forEach((r) => {
      const k = h("div", { class: "k" }, r.label, editing && r.req ? h("span", { class: "req", "aria-hidden": "true" }, " *") : null);
      const v = h("div", { class: "v" });
      if (editing && r.ctl) {
        const c = r.ctl(); const err = UI.errBox();
        c.el.setAttribute("aria-label", r.label); if (r.req) c.el.setAttribute("aria-required", "true");
        const clear = () => UI.setErr(c.el, err, "");
        c.el.addEventListener("input", clear); c.el.addEventListener("change", clear);
        v.appendChild(c.el); if (r.help) v.appendChild(h("div", { class: "help" }, r.help)); v.appendChild(err);
        ctls.push({ r, c, err });
      } else {
        v.appendChild(typeof r.view === "string" || r.view == null || r.view === "" ? document.createTextNode(r.view == null || r.view === "" ? "–" : r.view) : r.view);
        if (editing && r.ro) v.appendChild(h("div", { class: "meta-ro" }, ic("lock"), r.ro));
      }
      list.appendChild(h("div", { class: "meta-row" + (editing && !r.ctl ? " ro" : "") }, k, v));
    });
    const wrap = h("div", { class: "stack" });
    if (!editing) {
      wrap.appendChild(h("div", { class: "meta-head" }, h("span", { class: "muted body-sm" }, why ? "Metadata nelze upravit: " + why : "Číslo jednací a identifikátor se měnit nedají, ostatní položky lze upravit."), UI.btn("Upravit metadata", { icon: "pencil", kind: "primary", sm: true, disabled: !!why, title: why, onClick: () => { metaEdit = d.id; rerender(); } })));
      wrap.appendChild(list);
      return wrap;
    }
    const msg = h("div", { class: "err", role: "alert" });
    const cancel = () => { metaEdit = null; rerender(); };
    wrap.append(UI.banner("info", "Úprava metadat", "Upravte položky přímo v řádcích a potvrďte tlačítkem Uložit. Zamčené položky se měnit nedají."), list, msg,
      h("div", { class: "attach-bar" }, h("span", { class: "muted body-sm" }, "Změny se zapíší do transakčního protokolu."), h("div", { class: "row" }, UI.btn("Zrušit", { onClick: cancel }), UI.btn("Uložit změny", { icon: "save", kind: "primary", onClick: () => {
        msg.textContent = ""; let bad = null; const patch = {};
        ctls.forEach(({ r, c, err }) => {
          const val = c.get(); const m = c.check ? c.check(val) : "";
          UI.setErr(c.el, err, m);
          if (m && !bad) bad = c.el;
          patch[r.key] = val;
        });
        if (bad) { bad.focus(); return; }
        const res = D.upravDoc(d.id, patch, POPISKY);
        if (!res.ok) { msg.textContent = res.error; const f = ctls.find((x) => x.r.key === res.pole); if (f) { UI.setErr(f.c.el, f.err, res.error); f.c.el.focus(); } return; }
        metaEdit = null;
        UI.toast(res.beze ? "Beze změny." : "Metadata byla uložena.", "ok");
        C.reload();
      } }))));
    return wrap;
  }
  function krizDialog(d) {
    let pick = null;
    const ta = UI.typeahead({ placeholder: "Číslo jednací, spisová značka nebo věc…", search: (q) => { const f = U.fold(q);
      return st.state.docs.filter((x) => x.id !== d.id && !R.hidden(x) && x.stav !== "znicena" && x.stav !== "prenesena" && (!f || U.fold(x.cj + " " + x.vec).indexOf(f) >= 0)).slice(0, 8).map((x) => ({ id: "d:" + x.id, label: x.cj + " – " + x.vec, sub: "Dokument" }))
        .concat(st.state.spisy.filter((s) => !R.hidden(s) && s.stav !== "znicena" && s.stav !== "prenesena" && (!f || U.fold(s.znacka + " " + s.nazev).indexOf(f) >= 0)).slice(0, 8).map((s) => ({ id: "s:" + s.id, label: s.znacka + " – " + s.nazev, sub: "Spis" }))); },
      onPick: (it) => { pick = it; } });
    const popis = UI.input({ maxlength: 200 });
    UI.modal({ title: "Volný křížový odkaz – " + d.cj, size: "narrow", body: [UI.field("Odkazovaný dokument nebo spis", ta.el, { req: true }), UI.field("Popis odkazu", popis, { help: "Nepovinné, nejvýše 200 znaků." })],
      buttons: [{ label: "Zrušit", value: null }, { label: "Přidat", kind: "primary", icon: "plus", onClick: () => { if (!UI.result(D.pridejKrizDoc(d.id, pick && pick.id, popis.value), "Odkaz byl přidán.")) return false; C.reload(); } }] });
  }
  function predejDialog(d) {
    const sel = UI.select(C.userOptions(["zpracovatel"]), d.zpracovatelId);
    UI.modal({ title: "Předat dokument zpracovateli", size: "narrow", body: [h("p", null, h("strong", null, d.cj), " – ", d.vec), UI.field("Nový zpracovatel", sel)], buttons: [{ label: "Zrušit", value: null }, { label: "Předat", kind: "primary", icon: "send", onClick: () => { if (!UI.result(D.predejDokument(d.id, sel.value), "Dokument byl předán.")) return false; C.reload(); } }] });
  }

  /* Box „Komponenta / příloha“ na detailu dokumentu: připojení dalších souborů. */
  function pridatBox(d) {
    const why = whyNot(d, "edit");
    const box = h("section", { class: "card card-pad stack" }, h("h3", { class: "h-md row" }, ic("paperclip"), "Komponenta / příloha"));
    if (why) { box.appendChild(h("div", { class: "note" }, ic("info"), h("div", null, "Komponenty nelze přidat. " + why))); return box; }
    const up = C.uploader({ id: "f-files-detail", demoName: "Priloha_" + U.fold(d.cj).replace(/[^a-z0-9]+/g, "_") + "_" });
    const btn = UI.btn("Připojit k dokumentu", { icon: "upload", kind: "primary", lg: true, onClick: () => {
      if (up.check(true)) { up.dz.focus(); return; }
      const r = D.pridejKomponenty(d.id, up.files.map((f) => ({ nazev: f.nazev, format: f.format, velikost: f.velikost, hash: f.hash })));
      if (UI.result(r, "Připojeno komponent: " + (r.pridano || 0) + ".")) C.reload();
    } });
    up.nodes.forEach((n) => box.appendChild(n));
    box.appendChild(h("div", { class: "attach-bar" }, h("span", { class: "muted body-sm" }, "Soubory se k dokumentu připojí až po stisku tlačítka."), btn));
    return box;
  }

  let docTab = { id: null, tab: "meta" };

  function detail(d) {
    if (docTab.id !== d.id) metaEdit = null;
    const hidden = R.hidden(d);
    const spis = d.spisId ? D.spis(d.spisId) : null;
    const rv = D.rezimView(d);
    const wrap = h("div");
    const header = h("div", { style: { padding: "var(--sp-lg)" } },
      h("div", { class: "row" }, h("span", { class: "link mono" }, d.cj), UI.stavBadge(d), hidden ? null : UI.druhBadge(d), hidden ? null : UI.podobaBadge(d), UI.extraBadges(d)),
      h("h2", { class: "h-md", style: { margin: "4px 0 12px" } }, hidden ? "Entita byla zničena" : d.vec));
    wrap.appendChild(header);
    if (hidden) {
      wrap.appendChild(h("div", { style: { padding: "0 var(--sp-lg) var(--sp-lg)" } }, UI.banner("info", "Zůstala pouze hlavička metadat", "Obsah entity již není běžným uživatelům dostupný (7.2.14)."), h("div", { style: { marginTop: "var(--sp-md)" } }, UI.kv([["Číslo jednací", d.cj], ["Identifikátor (JID)", d.jid], ["Stav", "Zničený"]]))));
      return wrap;
    }
    const acc = R.access(d);
    const acts = h("div", { class: "row", style: { marginTop: "-4px" } });
    const add = (label, icon, action, fn, kind) => { const why = action ? whyNot(d, action) : ""; acts.appendChild(UI.btn(label, { icon, kind: kind || "ghost", sm: true, disabled: !!why, title: why, onClick: fn })); };
    add("Upravit", "pencil", "edit", () => { metaEdit = d.id; tabs.show("meta"); }, "primary");
    if (d.stav === "vyrizena" && !d.spisId) { add("Zrušit vyřízení", "rotate", "zrusit", () => act(D.zrusVyrizeniDoc(d.id), "Vyřízení bylo zrušeno.")); }
    else if (d.stav === "vyrizena" && d.spisId) add("Zrušit vyřízení", "rotate", "zrusit", () => act(D.zrusVyrizeniDoc(d.id), "Vyřízení bylo zrušeno."));
    else add("Vyřídit", "checkCircle", "vyridit", () => act(D.vyridDoc(d.id), "Dokument byl vyřízen."));
    if (spis) add("Vyjmout ze spisu", "minusCircle", "vyjmout", async () => { if (await UI.confirm({ title: "Vyjmout dokument ze spisu", text: "Dokument bude vyjmut ze spisu " + spis.znacka + "." , okLabel: "Vyjmout" })) act(D.vyjmiZeSpisu(d.id), "Dokument byl vyjmut ze spisu."); });
    else add("Vložit do spisu", "folderPlus", "vlozit", () => C.vlozDoSpisuDialog(d, () => C.reload()));
    if (!spis) add("Vložit do nového spisu", "folderPlus", "vlozit", () => C.zalozSpisDialog({ docId: d.id, vsId: d.vsId && D.vs(d.vsId) && D.vsLeaf(D.vs(d.vsId)) ? d.vsId : "", onDone: () => C.reload() }));
    if (!d.vypraveni) add("Založit vypravení", "mail", "vypravit", () => vypraveniDialog(d));
    add("Předat", "send", "edit", () => predejDialog(d));
    add("Znepřístupnit", "shieldX", "edit", () => C.znepristupniDialog("d:" + d.id, () => C.reload()));
    function act(r, msg) { if (UI.result(r, msg)) C.reload(); }
    wrap.appendChild(h("div", { style: { padding: "0 var(--sp-lg) var(--sp-md)" } }, acts));
    wrap.appendChild(h("div", { style: { padding: "0 var(--sp-lg) var(--sp-md)" } }, C.klicovaSlova("d:" + d.id, whyNot(d, "edit"))));

    const banners = h("div", { class: "stack", style: { padding: "0 var(--sp-lg) var(--sp-md)", gap: "var(--sp-sm)" } });
    if (d.znepristupneno) banners.appendChild(UI.banner("danger", "Dokument je znepřístupněn", (d.znepristupneno.duvod || "") + " (" + U.fmtDate(d.znepristupneno.datum) + "). Běžným uživatelům se jeví jako zničený.", R.can("znepristupnit.zpristupnit") ? UI.btn("Zpřístupnit", { sm: true, icon: "unlock", onClick: () => act(D.zpristupni("d:" + d.id), "Dokument byl zpřístupněn.") }) : null));
    if (d.podoba === "digitalni" && d.stav !== "uzavrena" && !(d.komponenty || []).some((k) => k.typ === "hlavni")) banners.appendChild(UI.banner("warn", "Dokument nemá hlavní komponentu", "Digitální dokument bez hlavní komponenty nelze uzavřít, spis s ním tedy nelze uzavřít. Připojte soubor na záložce Komponenty; první připojená komponenta se stane hlavní."));
    if (d.pozastaveni) banners.appendChild(UI.banner("warn", "Skartační operace je pozastavena", d.pozastaveni.duvod + " (od " + U.fmtDate(d.pozastaveni.od) + "). Dokument nelze znepřístupnit ani zařadit do návrhu k vyřazení."));
    if (d.stav === "vyrizena" && !spis) banners.appendChild(UI.banner("info", "Dokument mimo spis nelze uzavřít", "Dokument se samostatně neuzavírá. Vložte ho do spisu; uzavře se uzavřením spisu."));
    if (d.stav === "vyrizena" && spis && spis.stav !== "uzavrena") banners.appendChild(UI.banner("info", "Dokument se uzavře uzavřením spisu " + spis.znacka, "Samostatně uzavřít nelze."));
    if (spis && D.spisUzavren(spis) && d.stav === "uzavrena") banners.appendChild(UI.banner("info", "Dokument je v uzavřeném spisu " + spis.znacka, "Do uzavřené entity nelze vkládat ani z ní vyjímat dokumenty (3.4.6)."));
    if (d.stav === "znicena" || d.stav === "prenesena") banners.appendChild(UI.banner("info", d.stav === "znicena" ? "Dokument byl zničen" : "Dokument byl předán archivu", (d.vyrazeni ? d.vyrazeni.duvod + " (" + U.fmtDate(d.vyrazeni.datum) + (d.vyrazeni.idDA ? ", ID v archivu " + d.vyrazeni.idDA : "") + ")" : "") + " V systému zůstala pouze hlavička metadat (7.2.9)."));
    if (acc === "identifikace") banners.appendChild(UI.banner("warn", "Omezený přístup (5.1.2)", "K obsahu a metadatům dokumentu nemáte oprávnění. Zobrazena je pouze identifikace."));
    if (banners.children.length) wrap.appendChild(banners);

    if (acc === "identifikace") { wrap.appendChild(h("div", { style: { padding: "0 var(--sp-lg) var(--sp-lg)" } }, UI.kv([["Číslo jednací", d.cj], ["Identifikátor (JID)", d.jid]]))); return wrap; }

    const metaWhy = whyNot(d, "edit");
    const tabs = UI.tabs([
      { id: "meta", label: "1. Metadata", render: () => metaTab(d, spis, rv, metaWhy, () => tabs.show("meta")) },
      { id: "komp", label: "2. Komponenty", render: () => {
        const seznam = !d.komponenty.length ? h("div", { class: "empty" }, d.podoba === "analogova" ? "Analogový dokument nemá digitální komponenty." : "Komponenty nejsou k dispozici.")
          : h("div", { class: "stack", style: { gap: "var(--sp-sm)" } }, d.komponenty.map((k) => h("div", { class: "file-row" }, ic("fileText"),
            h("div", { class: "grow" }, h("div", null, k.nazev), h("div", { class: "muted body-sm" }, [k.format, "verze " + k.verze, U.bytes(k.velikost), k.typ === "puvodni" ? "původní komponenta" : k.typ === "vedlejsi" ? "vedlejší" : "hlavní"].join(" · ")), h("div", { class: "hash", title: k.hashAlgo || "SHA-256" }, (k.hashAlgo || "SHA-256") + ": " + k.hash),
              k.datumZniceni ? h("div", { class: "body-sm danger-text" }, ic("alertCircle"), " Komponenta byla zničena dne " + U.fmtDate(k.datumZniceni) + ", zůstala jen hlavička metadat.") : null,
              (k.zajistovaciPrvky || []).map((p) => h("div", { class: "body-sm" }, ic("shieldCheck"), " " + p.typ + " – " + p.poskytovatel + ", ověřeno " + U.fmtDateTime(p.overeno) + " – ", h("span", { class: p.vysledek === "platný" ? "ok-text" : "danger-text" }, p.vysledek))),
              C.komponentaMeta(d, k)),
            k.datumZniceni ? null : UI.btn("Stáhnout", { icon: "download", sm: true, onClick: () => C.stahni(d, k) }))));
        return h("div", { class: "stack" }, seznam, pridatBox(d));
      } },
      { id: "rej", label: "3. Jmenný rejstřík", render: () => {
        const o = D.osoba(d.smer === "odchozi" ? d.adresatId : d.odesilatelId);
        return h("div", { class: "stack", style: { gap: "var(--sp-sm)" } },
          h("div", { class: "label-md muted" }, d.smer === "odchozi" ? "Adresát" : "Odesílatel"), o ? C.osobaCard(o) : h("div", { class: "empty" }, "Bez vazby"),
          (d.jineOsoby || []).length ? [h("div", { class: "label-md muted" }, "Další subjekty"), d.jineOsoby.map((id) => C.osobaCard(D.osoba(id)))] : null);
      } },
      { id: "hist", label: "4. Historie", render: () => C.historie([d.cj].concat(d.puvodniCj || [])) }
    ], docTab.id === d.id ? docTab.tab : "meta", (t) => { docTab = { id: d.id, tab: t }; });
    wrap.appendChild(tabs.el);
    return wrap;
  }

  function render(ctx) {
    let sel = ctx.param || null;
    const visibleDocs = () => st.state.docs.slice().sort((a, b) => (b.datumDoruceni || b.datumVytvoreni || "").localeCompare(a.datumDoruceni || a.datumVytvoreni || "") || b.poradi - a.poradi);
    const state = { q: "", stav: "", vs: "", druh: "" };
    const q = h("div", { class: "input-icon", style: { flex: "1 1 220px" } }, ic("search"), h("input", { class: "input", type: "search", "aria-label": "Hledat dokumenty", placeholder: "Hledat ČJ, věc, subjekt…", oninput: (e) => { state.q = e.target.value; apply(); } }));
    const stavSel = UI.select([{ v: "", l: "Všechny stavy" }, { v: "otevrena", l: "Otevřené" }, { v: "vyrizena", l: "Vyřízené" }, { v: "uzavrena", l: "Uzavřené" }, { v: "znicena", l: "Zničené" }], "", { "aria-label": "Stav", onchange: (e) => { state.stav = e.target.value; apply(); } });
    const druhSel = UI.select([{ v: "", l: "Všechny druhy" }, { v: "dorucene", l: "Doručené" }, { v: "vlastni", l: "Vlastní" }], "", { "aria-label": "Druh dokumentu", onchange: (e) => { state.druh = e.target.value; apply(); } });
    const vsSel = UI.select([{ v: "", l: "Všechny věcné skupiny" }].concat(st.state.vs.filter((v) => v.parent).sort((a, b) => U.collator.compare(a.znak, b.znak)).map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev + (v.datumUzavreni ? " (uzavřená)" : "") }))), "", { "aria-label": "Věcná skupina", onchange: (e) => { state.vs = e.target.value; apply(); } });
    const count = h("span", { class: "chip" }, "");
    const tbl = UI.table({
      rows: [], pageSize: 12, caption: "Seznam dokumentů", rowKey: (d) => d.id, sortKey: null,
      rowClass: (d) => (d.id === sel ? "sel" : ""),
      onRow: (d) => select(d.id),
      empty: { text: "Žádné dokumenty neodpovídají filtru.", icon: "file" },
      columns: [
        { key: "cj", label: "Číslo jednací", val: (d) => d.cj, render: (d) => h("a", { class: "id", href: "#/dokumenty/" + d.id, onclick: (e) => { e.preventDefault(); select(d.id); } }, d.cj) },
        { key: "vec", label: "Věc", val: (d) => (R.hidden(d) ? "" : d.vec), render: (d) => h("span", { class: "trunc", style: { display: "block", maxWidth: "30ch" }, title: R.hidden(d) ? "" : d.vec }, R.hidden(d) ? "–" : d.vec) },
        { key: "druh", label: "Druh", val: (d) => (R.hidden(d) ? "" : UI.druhDokumentu(d)), render: (d) => UI.druhBadge(d) },
        { key: "kdo", label: "Odesílatel / adresát", val: (d) => (R.hidden(d) ? "" : kdoSubjekt(d)), render: (d) => h("span", { class: "trunc", style: { display: "block", maxWidth: "22ch" } }, R.hidden(d) ? "–" : kdoSubjekt(d)) },
        { key: "stav", label: "Stav", val: (d) => d.stav, render: (d) => UI.stavBadge(d) }
      ]
    });
    function apply() {
      const f = U.fold(state.q);
      const rows = visibleDocs().filter((d) => {
        const hid = R.hidden(d);
        if (state.stav && (hid ? "znicena" : d.stav) !== state.stav) return false;
        if (state.vs && d.vsId !== state.vs) return false;
        if (state.druh && (hid || UI.druhDokumentu(d) !== state.druh)) return false;
        if (f && U.fold(d.cj + " " + d.jid + " " + (hid ? "" : d.vec + " " + kdoSubjekt(d) + " " + (d.klicovaSlova || []).join(" "))).indexOf(f) < 0) return false;
        return true;
      });
      tbl.setRows(rows); count.textContent = rows.length + " " + U.plural(rows.length, "záznam", "záznamy", "záznamů");
      return rows;
    }
    /* Detail se otevírá v dialogu nad seznamem; adresa se přepíše bez opětovného vykreslení stránky. */
    function select(id) {
      sel = id;
      history.replaceState(null, "", "#/dokumenty/" + id);
      tbl.redraw();
      openDetail();
    }
    function openDetail() {
      const d = sel && D.doc(sel);
      if (!d) { sel = null; history.replaceState(null, "", "#/dokumenty"); return; }
      const id = d.id;
      UI.detail.show("d:" + id, () => detail(D.doc(id)), { title: "Detail dokumentu", onClose: () => { sel = null; history.replaceState(null, "", "#/dokumenty"); tbl.redraw(); } });
    }
    /* Nový vlastní dokument (vzniká v úřadu, bez způsobu doručení a odesílatele); detail se otevře v dialogu. */
    function novyDialog() {
      const up = C.uploader({ id: "f-files-novy", demoName: "Vlastni_dokument_" });
      const vec = h("textarea", { class: "textarea", rows: 3, placeholder: "Stručný popis obsahu dokumentu…", maxlength: 500 });
      const vecErr = UI.errBox();
      const datum = UI.dateIn({ value: st.today() });
      const datumErr = UI.errBox();
      const podobaSel = UI.select([{ v: "digitalni", l: "Digitální (soubory – komponenty)" }, { v: "analogova", l: "Analogový (listinný dokument)" }], "digitalni", { "aria-label": "Podoba dokumentu" });
      const listu = UI.input({ type: "number", min: 1, step: 1, value: "1" });
      const listuErr = UI.errBox();
      const prilohA = UI.input({ type: "number", min: 0, step: 1, value: "0" });
      const umisteni = UI.input({ maxlength: 200, placeholder: "Např. šanon č. 4, kancelář 2.15" });
      const lhuta = UI.dateIn({ value: "" });
      const opts = C.userOptions(["zpracovatel"]);
      const me = st.user();
      const zprac = UI.select(opts, opts.some((o) => o.v === me.id) ? me.id : (opts[0] || {}).v);
      const leaves = D.vsLeaves().sort((a, b) => U.collator.compare(a.znak, b.znak));
      const vsSel = UI.select([{ v: "", l: "Vyberte věcnou skupinu…" }].concat(leaves.map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev + (v.typove ? " (typová)" : " – " + D.rezimLabel(D.rezim(v.rezimId))) }))), "");
      const vsErr = UI.errBox();
      let spisPick = null;
      const spisInfo = h("div");
      const spisTa = UI.typeahead({ placeholder: "Volitelně: vložit rovnou do spisu…", search: (qq) => { const f = U.fold(qq); return st.state.spisy.filter((s) => s.stav === "otevrena" && !R.hidden(s) && (!vsSel.value || s.vsId === vsSel.value) && (!f || U.fold(s.znacka + " " + s.nazev).indexOf(f) >= 0)).map((s) => ({ id: s.id, label: s.znacka + " – " + s.nazev, sub: D.vsLabel(s.vsId), spis: s })); }, onPick: (it) => { spisPick = it ? it.spis : null; if (it && it.spis.vsId !== vsSel.value) vsSel.value = it.spis.vsId; drawInfo(); } });
      function drawInfo() {
        U.clear(spisInfo);
        const v = D.vs(vsSel.value);
        if (v && v.typove && !spisPick) spisInfo.appendChild(h("div", { class: "note" }, ic("alertTriangle"), h("div", null, "Typová věcná skupina – dokument je nutné zařadit do existujícího typového spisu (výše).")));
        else if (v && !v.typove) spisInfo.appendChild(h("div", { class: "note" }, ic("info"), h("div", null, "Skartační režim: ", h("strong", null, D.rezimLabel(D.rezim(v.rezimId))))));
      }
      vsSel.addEventListener("change", () => { drawInfo(); vsErr.textContent = ""; vsSel.removeAttribute("aria-invalid"); });
      vec.addEventListener("input", () => { vecErr.textContent = ""; vec.removeAttribute("aria-invalid"); });
      datum.addEventListener("input", () => { datumErr.textContent = ""; datum.removeAttribute("aria-invalid"); });
      const sec = (t, ...body) => h("section", { class: "stack", style: { gap: "var(--sp-sm)" } }, h("h3", { class: "h-md" }, t), ...body);
      const secKomp = sec("Komponenta / příloha", ...up.nodes);
      const secAnalog = sec("Analogový dokument", h("div", { class: "form-grid" }, UI.field("Počet listů", listu, { req: true, err: listuErr }), UI.field("Počet příloh", prilohA)), UI.field("Fyzické umístění", umisteni, { help: "Kde je listinný dokument uložen (lze doplnit později při uzavření spisu)." }));
      secAnalog.hidden = true;
      const body = [
        h("div", { class: "note" }, ic("info"), h("div", null, "Vlastní dokument vzniká v úřadu. Nemá způsob doručení ani odesílatele; číslo jednací se přidělí po uložení.")),
        sec("Základní údaje", UI.field("Věc / popis dokumentu", vec, { req: true, err: vecErr }), UI.field("Podoba dokumentu", podobaSel, { req: true, help: "Analogový dokument je listinný, nemá komponenty (soubory). Digitální dokument musí mít před uzavřením spisu hlavní komponentu." }), h("div", { class: "form-grid" }, UI.field("Datum vyhotovení", datum, { req: true, err: datumErr }), UI.field("Lhůta k vyřízení", lhuta), UI.field("Zpracovatel", zprac, { req: true }))),
        sec("Zatřídění", UI.field("Spisový a skartační znak", vsSel, { req: true, err: vsErr }), spisInfo, UI.field("Vložit do spisu", spisTa.el)),
        secKomp, secAnalog
      ];
      podobaSel.addEventListener("change", () => { const a = podobaSel.value === "analogova"; secKomp.hidden = a; secAnalog.hidden = !a; });
      UI.modal({ title: "Nový vlastní dokument", size: "wide", body, buttons: [{ label: "Zrušit", value: null }, { label: "Vytvořit dokument", kind: "primary", icon: "plus", onClick: () => {
        [vecErr, datumErr, vsErr].forEach((e) => { e.textContent = ""; });
        let first = null;
        const bad = (ctl, err, msg) => { UI.setErr(ctl, err, msg); first = first || ctl; };
        if (!vec.value.trim()) bad(vec, vecErr, "Vyplňte věc / popis dokumentu.");
        if (!datum.value) bad(datum, datumErr, "Zadejte datum vyhotovení."); else if (datum.value > st.today()) bad(datum, datumErr, "Datum vyhotovení nesmí být v budoucnosti.");
        if (!vsSel.value && !spisPick) bad(vsSel, vsErr, "Vyberte věcnou skupinu.");
        const analog = podobaSel.value === "analogova";
        listuErr.textContent = "";
        if (analog && !(Number(listu.value) >= 1 && Number.isInteger(Number(listu.value)))) bad(listu, listuErr, "Zadejte počet listů (celé číslo od 1).");
        if (!analog && up.check(false)) first = first || up.dz;
        if (first) { first.focus(); return false; }
        const r = D.vytvorVlastniDokument({ podoba: podobaSel.value, pocetListu: listu.value, pocetPriloh: prilohA.value, fyzickeUmisteni: umisteni.value, vec: vec.value, datum: datum.value, lhuta: lhuta.value || null, zpracovatelId: zprac.value, vsId: spisPick ? null : vsSel.value, spisId: spisPick ? spisPick.id : null,
          komponenty: analog ? [] : up.files.map((f) => ({ nazev: f.nazev, format: f.format, velikost: f.velikost, hash: f.hash })) });
        if (!UI.result(r, r.ok ? "Vytvořen dokument " + r.doc.cj + "." : "")) return false;
        if (r.varovani) UI.toast(r.varovani, "warn");
        apply(); select(r.doc.id);
      } }] });
    }
    apply();
    tbl.redraw();
    if (sel) openDetail();

    const exp = UI.btn("Exportovat", { icon: "download", onClick: () => {
      const rows = [["Číslo jednací", "JID", "Věc", "Odesílatel/adresát", "Stav", "Věcná skupina", "Skartační režim", "Datum"]].concat(tbl.all().filter((d) => !R.hidden(d)).map((d) => [d.cj, d.jid, d.vec, kdoSubjekt(d), D.docStavLabel[d.stav], d.vsId ? D.vsLabel(d.vsId) : "", D.rezimView(d).label, U.fmtDate(d.datumDoruceni || d.datumVytvoreni)]));
      C.csv("dokumenty_export.csv", rows); UI.toast("Exportováno " + (rows.length - 1) + " dokumentů do CSV.", "ok");
    } });
    const nov = UI.btn("Nový dokument", { icon: "plus", kind: "primary", disabled: !R.can("doc.create"), title: R.can("doc.create") ? "Vytvořit vlastní dokument (bez způsobu doručení)" : R.denyReason("doc.create"), onClick: novyDialog });
    return {
      crumbs: [{ label: "Dokumenty" }],
      node: h("div", { class: "page" },
        h("h1", { class: "sr-only" }, "Dokumenty"),
        h("div", { class: "card" }, h("div", { class: "filters", style: { alignItems: "center" } }, q, h("div", { style: { flex: "0 1 190px" } }, stavSel), h("div", { style: { flex: "0 1 170px" } }, druhSel), h("div", { style: { flex: "0 1 260px" } }, vsSel), h("div", { class: "spacer" }), exp, nov)),
        h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("file"), "Seznam dokumentů", count), h("span", { class: "muted body-sm" }, "Kliknutím na řádek zobrazíte detail")), tbl.el))
    };
  }
  /* Otevření detailu dokumentu v dialogu z jiné stránky (např. z Přehledu), bez přechodu na seznam. */
  function openDialog(id, onClose) {
    if (!D.doc(id)) return;
    UI.detail.show("d:" + id, () => detail(D.doc(id)), { title: "Detail dokumentu", sticky: true, onClose });
  }
  function openStacked(id) {
    if (!D.doc(id)) return;
    UI.detail.push("d:" + id, () => detail(D.doc(id)), { title: "Detail dokumentu" });
  }
  E.pages.dokumenty = { render, openDialog, openStacked };
})(window.ESSL);






