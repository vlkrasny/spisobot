/* Spisový a skartační plán: strom věcných skupin, detail, správa. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);

  function rezimOptions(withNew) {
    return D.rezimy().map((r) => ({ v: r.id, l: D.rezimLong(r) }));
  }

  function novyRezimDialog(onDone) {
    const znak = UI.select([{ v: "A", l: "A – archivovat (výběr archiválií)" }, { v: "S", l: "S – skartovat" }], "S");
    const lhuta = UI.input({ type: "number", min: 1, max: 100, value: 5 });
    const ud = UI.select(D.UDALOSTI.map((u) => ({ v: u, l: u })), D.UDALOSTI[0]);
    const err = UI.errBox();
    UI.modal({ title: "Nový skartační režim", size: "narrow", body: [UI.field("Skartační znak", znak, { req: true }), UI.field("Skartační lhůta (roky)", lhuta, { req: true, err }), UI.field("Spouštěcí událost", ud, { req: true }), h("div", { class: "note" }, ic("info"), h("div", null, "Znak V (vybírat) je dle NSESSS 2024 ponechán jen u historických záznamů a nově se nezakládá."))],
      buttons: [{ label: "Zrušit", value: null }, { label: "Vytvořit režim", kind: "primary", icon: "plus", onClick: () => { const r = D.vytvorRezim({ znak: znak.value, lhuta: lhuta.value, udalost: ud.value }); if (!r.ok) { UI.setErr(lhuta, err, r.error); return false; } UI.toast("Režim " + D.rezimLong(r.rezim) + " byl vytvořen.", "ok"); if (onDone) onDone(r.rezim); } }] });
  }

  function novaVsDialog(parentId) {
    const containers = st.state.vs.filter((v) => !v.datumUzavreni && !v.typove && !D.vsUsage(v.id).pouzito);
    const parent = UI.select([{ v: "", l: "(kořenová úroveň)" }].concat(containers.sort((a, b) => U.collator.compare(a.znak, b.znak)).map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev }))), parentId || "");
    const znak = UI.input({ placeholder: "Např. 5 nebo 3A", maxlength: 10 });
    const znakErr = UI.errBox();
    const nazev = UI.input({ placeholder: "Název věcné skupiny" });
    const nazevErr = UI.errBox();
    const popis = h("textarea", { class: "textarea", rows: 2 });
    const preview = h("div", { class: "muted body-sm" });
    const typ = h("div", { class: "radio-cards" }, [["bezna", "Běžná", "Spisy mají skartační režim věcné skupiny.", true], ["typova", "Typová", "Typové spisy s součástmi a díly; režim se určuje u součástí.", false]].map(([v, t, d, c]) => h("label", { class: "radio-card" }, h("div", null, h("div", { class: "t" }, t), h("div", { class: "d" }, d)), h("input", { type: "radio", name: "vstyp", value: v, checked: c }))));
    const rez = UI.select(rezimOptions(), "r-s5");
    const cj = UI.select([{ v: "poradi", l: "Pořadové číslo v rámci roku" }, { v: "spis", l: "Spisová značka – pořadí dokumentu ve spisu" }], "poradi");
    const rezBox = h("div", { class: "row", style: { alignItems: "flex-end", flexWrap: "nowrap" } }, h("div", { style: { flex: 1 } }, UI.field("Skartační režim", rez, { req: true })), UI.btn("Nový režim…", { icon: "plus", onClick: () => novyRezimDialog((r) => { U.clear(rez); rezimOptions().forEach((o) => rez.appendChild(h("option", { value: o.v }, o.l))); rez.value = r.id; }) }));
    const soucBox = h("div", { class: "stack", style: { gap: "var(--sp-sm)" } });
    const souc = [{ nazev: "Základní součást", rezimId: "r-s5" }];
    function drawSouc() {
      U.clear(soucBox);
      souc.forEach((s, i) => {
        const nm = UI.input({ value: s.nazev, "aria-label": "Název součásti " + (i + 1), oninput: (e) => { s.nazev = e.target.value; } });
        const rs = UI.select(rezimOptions(), s.rezimId, { "aria-label": "Režim součásti " + (i + 1), onchange: (e) => { s.rezimId = e.target.value; } });
        soucBox.appendChild(h("div", { class: "row", style: { flexWrap: "nowrap" } }, h("div", { style: { flex: 1 } }, nm), h("div", { style: { flex: 1 } }, rs), UI.iconBtn("trash", "Odebrat součást", () => { if (souc.length > 1) { souc.splice(i, 1); drawSouc(); } })));
      });
      soucBox.appendChild(UI.btn("Přidat součást", { icon: "plus", sm: true, onClick: () => { souc.push({ nazev: "", rezimId: "r-s5" }); drawSouc(); } }));
    }
    drawSouc();
    const typChange = () => {
      const t = typ.querySelector("input:checked").value;
      rezBox.hidden = t === "typova" || !parent.value; soucWrap.hidden = t !== "typova";
    };
    const soucWrap = h("div", { class: "field" }, h("div", { class: "lbl" }, "Součásti typového spisu a jejich skartační režimy ", h("span", { class: "req" }, "*")), soucBox);
    soucWrap.hidden = true;
    typ.addEventListener("change", typChange);
    const upd = () => { const p = D.vs(parent.value); preview.textContent = "Plný znak: " + (p ? p.znak + "." : "") + (znak.value.trim() || "…"); };
    parent.addEventListener("change", () => { upd(); typChange(); }); znak.addEventListener("input", upd); upd(); typChange();
    UI.modal({ title: "Nová věcná skupina", size: "wide", body: [UI.field("Nadřazená věcná skupina", parent), h("div", { class: "form-grid" }, UI.field("Znak (bez oddělovačů)", znak, { req: true, err: znakErr, help: "Oddělovač úrovní (tečku) doplní systém." }), UI.field("Název", nazev, { req: true, err: nazevErr })), preview, UI.field("Popis", popis), h("div", { class: "field" }, h("div", { class: "lbl" }, "Druh věcné skupiny"), typ), rezBox, soucWrap, UI.field("Tvorba čísla jednacího", cj)],
      buttons: [{ label: "Zrušit", value: null }, { label: "Vytvořit věcnou skupinu", kind: "primary", icon: "plus", onClick: () => {
        UI.setErr(znak, znakErr, ""); UI.setErr(nazev, nazevErr, "");
        const t = typ.querySelector("input:checked").value;
        const r = D.zalozVs({ parentId: parent.value || null, znak: znak.value, nazev: nazev.value, popis: popis.value, typove: t === "typova", rezimId: rez.value, cjMode: cj.value, soucasti: souc, jeListova: !parent.value && false });
        if (!r.ok) { if (/Znak|značka/.test(r.error)) UI.setErr(znak, znakErr, r.error); else if (/název/i.test(r.error)) UI.setErr(nazev, nazevErr, r.error); else UI.toast(r.error, "err"); return false; }
        UI.toast("Věcná skupina " + r.vs.znak + " byla vytvořena.", "ok"); window.__vsSel = r.vs.id; C.reload();
      } }] });
  }

  function upravPopisDialog(v) {
    const popis = h("textarea", { class: "textarea", rows: 4 }); popis.value = v.popis;
    UI.modal({ title: "Upravit popis věcné skupiny " + v.znak, body: [UI.field("Popis", popis, { help: "Změna popisu nevytváří novou věcnou skupinu. Znak ani režim zde měnit nelze." })], buttons: [{ label: "Zrušit", value: null }, { label: "Uložit", kind: "primary", icon: "save", onClick: () => { if (!UI.result(D.upravVsPopis(v.id, popis.value), "Popis byl uložen.")) return false; C.reload(); } }] });
  }
  function zmenRezimDialog(v) {
    const rez = UI.select(rezimOptions().filter((o) => o.v !== v.rezimId), "");
    UI.modal({ title: "Změnit skartační režim " + v.znak, body: [UI.banner("warn", "Změna režimu vytvoří novou věcnou skupinu", "Původní věcná skupina bude uzavřena, nová převezme znak a popis. Otevřené spisy se přesunou do nové skupiny, uzavřené zůstanou s původním režimem (6.1.1)."), UI.field("Nový skartační režim", rez, { req: true })], buttons: [{ label: "Zrušit", value: null }, { label: "Změnit režim", kind: "primary", icon: "refresh", onClick: () => { const r = D.zmenRezimVs(v.id, rez.value); if (!UI.result(r, "Vytvořena nová věcná skupina; přesunuto spisů: " + (r.presun || 0) + ".")) return false; window.__vsSel = r.vs.id; C.reload(); } }] });
  }
  function uzavritDialog(v) {
    const u = D.vsUsage(v.id);
    const cil = UI.select([{ v: "", l: "Vyberte cílovou věcnou skupinu…" }].concat(D.vsLeaves().filter((x) => x.id !== v.id && !!x.typove === !!v.typove).map((x) => ({ v: x.id, l: x.znak + " – " + x.nazev }))), "");
    const nevyr = st.state.spisy.filter((s) => s.vsId === v.id && s.stav !== "uzavrena" && s.stav !== "znicena").length + st.state.docs.filter((d) => d.vsId === v.id && !d.spisId && (d.stav === "otevrena" || d.stav === "vyrizena")).length;
    UI.modal({ title: "Uzavřít věcnou skupinu " + v.znak, body: [h("p", null, "Věcná skupina přestane být dostupná pro zakládání nových spisů a dokumentů. Již uzavřené spisy zůstanou s původním režimem."), nevyr ? UI.banner("warn", "Obsahuje " + nevyr + " nevyřízených položek", "Vyberte věcnou skupinu, do které se přetřídí.") : null, nevyr ? UI.field("Cílová věcná skupina", cil, { req: true }) : null],
      buttons: [{ label: "Zrušit", value: null }, { label: "Uzavřít", kind: "danger-solid", icon: "ban", onClick: () => { if (!UI.result(D.uzavriVs(v.id, cil.value), "Věcná skupina byla uzavřena.")) return false; C.reload(); } }] });
  }

  function sparkline(vals) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "sparkline"); svg.setAttribute("viewBox", "0 0 110 32"); svg.setAttribute("aria-hidden", "true");
    const mx = Math.max.apply(null, vals) || 1;
    const pts = vals.map((v, i) => (i * (104 / Math.max(1, vals.length - 1)) + 3).toFixed(1) + "," + (28 - (v / mx) * 24).toFixed(1)).join(" ");
    const pl = document.createElementNS(ns, "polyline");
    pl.setAttribute("points", pts); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "currentColor"); pl.setAttribute("stroke-width", "2"); pl.setAttribute("stroke-linejoin", "round"); pl.setAttribute("stroke-linecap", "round");
    svg.appendChild(pl);
    return svg;
  }

  function render(ctx) {
    let sel = window.__vsSel || ctx.param || "vs200_1"; window.__vsSel = null;
    if (!D.vs(sel)) sel = "vs100";
    const state = { q: "", znak: "", closed: false };
    const expanded = new Set(st.state.vs.filter((v) => !v.parent).map((v) => v.id));
    const treeBox = h("div"), detailBox = h("section", { class: "card" });
    const count = h("span", { class: "chip" }, "");
    const matches = (v) => {
      const f = U.fold(state.q);
      const own = (!f || U.fold(v.znak + " " + v.nazev).indexOf(f) >= 0) && (!state.znak || (v.rezimId && D.rezim(v.rezimId).znak === state.znak) || (v.typove && state.znak && (st.state.sablony[v.id] || { soucasti: [] }).soucasti.some((x) => D.rezim(x.rezimId).znak === state.znak)));
      return own;
    };
    const visible = (v) => (state.closed || !v.datumUzavreni) && (matches(v) || D.vsChildren(v.id).some(visible));
    function drawTree() {
      U.clear(treeBox);
      const roots = st.state.vs.filter((v) => !v.parent).sort((a, b) => U.collator.compare(a.znak, b.znak));
      const ul = h("ul", { class: "tree", role: "tree", "aria-label": "Struktura věcných skupin" });
      let n = 0;
      const node = (v) => {
        const kids = D.vsChildren(v.id).filter(visible).sort((a, b) => U.collator.compare(a.znak, b.znak));
        n++;
        const isOpen = expanded.has(v.id) || !!state.q;
        const r = v.rezimId ? D.rezim(v.rezimId) : null;
        const li = h("li", { role: "none" });
        const btn = h("button", { type: "button", class: "tree-item" + (kids.length ? " parent" : "") + (v.datumUzavreni ? " inactive" : ""), role: "treeitem", "aria-selected": v.id === sel ? "true" : "false", "aria-expanded": kids.length ? String(isOpen) : null, onclick: () => { if (kids.length) { if (expanded.has(v.id)) expanded.delete(v.id); else expanded.add(v.id); } sel = v.id; history.replaceState(null, "", "#/plan/" + v.id); drawTree(); drawAll(); } },
          kids.length ? ic("chevronDown", "caret") : h("span", { style: { width: "1em" } }), h("span", { class: "code" }, v.znak), h("span", { class: "grow" }, v.nazev),
          kids.length ? h("span", { class: "chip" }, kids.length + " " + U.plural(kids.length, "skupina", "skupiny", "skupin")) : (r ? UI.rezimChipOf(r) : v.typove ? h("span", { class: "chip" }, "typová") : null));
        li.appendChild(btn);
        if (kids.length && isOpen) { const sub = h("ul", { role: "group" }); kids.forEach((k) => sub.appendChild(node(k))); li.appendChild(sub); }
        return li;
      };
      roots.filter(visible).forEach((v) => ul.appendChild(node(v)));
      if (!ul.children.length) treeBox.appendChild(UI.empty("Žádná věcná skupina neodpovídá filtru."));
      else treeBox.appendChild(h("div", { style: { padding: "var(--sp-sm)" } }, ul));
      count.textContent = n + " " + U.plural(n, "položka", "položky", "položek");
    }
    function drawDetail() {
      U.clear(detailBox);
      const v = D.vs(sel);
      if (!v) return;
      const r = v.rezimId ? D.rezim(v.rezimId) : null;
      const use = D.vsUsage(v.id);
      const can = R.can("plan.edit");
      const dis = (why) => (can ? why : R.denyReason("plan.edit"));
      const leaf = D.vsLeaf(v);
      const tile = (k, val) => h("div", { class: "tile" }, h("div", { class: "k" }, k), h("div", { class: "v" }, val == null || val === "" ? "–" : val));
      const monthly = [0, 0, 0, 0, 0];
      st.state.spisy.filter((s) => s.vsId === v.id).forEach((s) => { const m = +String(s.datumZalozeni).slice(5, 7) - 1; if (U.year(s.datumZalozeni) === 2025 && m >= 0 && m < 5) monthly[m]++; });
      st.state.docs.filter((d) => d.vsId === v.id).forEach((d) => { const dt = d.datumDoruceni || d.datumVytvoreni; const m = +String(dt).slice(5, 7) - 1; if (U.year(dt) === 2025 && m >= 0 && m < 5) monthly[m]++; });
      const sab = v.typove ? st.state.sablony[v.id] : null;
      const top = h("div", { style: { padding: "var(--sp-lg)" } },
        h("div", { class: "row between", style: { alignItems: "flex-start" } },
          h("div", null, h("div", { class: "row" }, h("span", { class: "chip regime" }, v.znak), h("span", { class: "badge " + (v.datumUzavreni ? "b-closed" : "b-open") }, v.datumUzavreni ? "Uzavřená" : "Aktivní")), h("h2", { class: "h-md", style: { margin: "6px 0" } }, v.znak + " – " + v.nazev), h("p", { class: "muted", style: { maxWidth: "62ch" } }, v.popis || "Bez popisu.")),
          h("div", { class: "row" }, UI.btn("Upravit popis", { icon: "pencil", disabled: !can || !!v.datumUzavreni, title: dis(v.datumUzavreni ? "Věcná skupina je uzavřena." : ""), onClick: () => upravPopisDialog(v) }),
            UI.btn("Změnit režim", { icon: "refresh", disabled: !can || !leaf || v.typove || !!v.datumUzavreni, title: dis(!leaf ? "Režim je přiřazen pouze věcné skupině na nejnižší úrovni." : v.typove ? "U typové věcné skupiny se režim určuje u součástí." : v.datumUzavreni ? "Věcná skupina je uzavřena." : ""), onClick: () => zmenRezimDialog(v) }),
            UI.btn("Uzavřít", { icon: "ban", kind: "danger-solid", disabled: !can || !!v.datumUzavreni || D.vsChildren(v.id).some((c) => !c.datumUzavreni), title: dis(v.datumUzavreni ? "Již uzavřena." : D.vsChildren(v.id).some((c) => !c.datumUzavreni) ? "Nejprve uzavřete podskupiny." : ""), onClick: () => uzavritDialog(v) }))));
      const tiles = h("div", { style: { padding: "0 var(--sp-lg) var(--sp-lg)" } }, h("div", { class: "tiles" },
        tile("Spisový znak", v.znak), tile("Skartační znak a lhůta", r ? UI.rezimChipOf(r) : v.typove ? "Podle součásti" : "–"), tile("Spouštěcí událost", r ? r.udalost : "–"),
        tile("Typový spis", v.typove ? "Ano" : "Ne"), tile("Stav", v.datumUzavreni ? "Uzavřená" : "Aktivní"), tile("Platnost od", U.fmtDate(v.datumOtevreni)), v.datumUzavreni ? tile("Platnost do", U.fmtDate(v.datumUzavreni)) : null,
        tile("Číslo jednací", v.cjMode === "spis" ? "Ze spisové značky a pořadí" : "Pořadové číslo v roce")));
      detailBox.append(top, tiles);
      if (sab) detailBox.appendChild(h("div", { style: { padding: "0 var(--sp-lg) var(--sp-lg)" } }, h("div", { class: "label-md muted", style: { marginBottom: "6px" } }, "Součásti typového spisu (skartační režim se určuje zde, díl jej dědí)"), h("div", { class: "stack", style: { gap: "6px" } }, sab.soucasti.map((x) => h("div", { class: "row between person-card" }, h("span", null, h("span", { class: "link", style: { marginRight: "8px" } }, v.znak + "." + x.znak), x.nazev), UI.rezimChipOf(D.rezim(x.rezimId)))))));
      detailBox.appendChild(h("div", { class: "card-pad", style: { paddingTop: 0 } }, h("div", { class: "person-card" }, h("div", { class: "grow" }, h("div", { class: "label-md" }, "Využití věcné skupiny v roce 2025"), h("div", { class: "muted body-sm" }, "Celkem " + use.spisy + " " + U.plural(use.spisy, "spis", "spisy", "spisů") + " a " + use.docs + " " + U.plural(use.docs, "dokument", "dokumenty", "dokumentů"))), sparkline(monthly))));
    }
    drawTree();
    // detail kontejner: samostatná karta + karta s navázanými položkami
    const relBox = h("section", { class: "card" });
    const wrapRight = h("div", { class: "stack" }, detailBox, relBox);
    function drawAll() {
      drawDetail();
      U.clear(relBox);
      const v = D.vs(sel);
      if (!v) return;
      const related = [];
      st.state.spisy.filter((s) => s.vsId === v.id && !R.hidden(s)).forEach((s) => related.push({ k: "spis", e: s, ident: s.znacka, nazev: s.nazev, typ: s.dilId ? "Typový díl" : "Spis", od: s.datumZalozeni }));
      st.state.docs.filter((d) => d.vsId === v.id && !d.spisId && !R.hidden(d)).forEach((d) => related.push({ k: "dokument", e: d, ident: d.cj, nazev: d.vec, typ: "Dokument", od: d.datumDoruceni || d.datumVytvoreni }));
      related.sort((a, b) => (b.od || "").localeCompare(a.od || ""));
      const rel = UI.table({ rows: related, pageSize: 6, caption: "Navázané díly a dokumenty", empty: { text: "V této věcné skupině zatím nejsou žádné spisy ani dokumenty.", icon: "folder" }, columns: [
        { key: "ident", label: "Spisová značka / ČJ", render: (x) => (x.k === "spis" ? UI.spisLink(x.e) : UI.docLink(x.e)) },
        { key: "nazev", label: "Název dílu / dokumentu", render: (x) => h("span", { class: "trunc", style: { display: "block", maxWidth: "30ch" } }, x.nazev) },
        { key: "typ", label: "Typ" }, { key: "od", label: "Založeno", render: (x) => U.fmtDate(x.od) },
        { key: "stav", label: "Stav", val: (x) => x.e.stav, render: (x) => UI.stavBadge(x.e) }] });
      relBox.append(h("div", { class: "card-head" }, h("h2", null, "Navázané díly a dokumenty"), h("span", { class: "muted body-sm" }, related.length + " záznamů")), rel.el);
    }
    drawAll();
    const q = h("div", { class: "input-icon", style: { flex: 1 } }, ic("search"), h("input", { class: "input", type: "search", "aria-label": "Hledat podle spisového znaku nebo názvu", placeholder: "Hledat podle spisového znaku nebo názvu věcné skupiny…", oninput: (e) => { state.q = e.target.value; drawTree(); } }));
    const seg = h("div", { class: "seg", role: "group", "aria-label": "Skartační znak" });
    [["", "Všechny"], ["A", "A – Archiv"], ["S", "S – Skartace"], ["V", "V – Výběr"]].forEach(([v, l]) => { const b = h("button", { type: "button", "aria-pressed": v === "" ? "true" : "false", onclick: () => { state.znak = v; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); drawTree(); } }, l); seg.appendChild(b); });
    const closedChk = UI.check("Zobrazit uzavřené", { onchange: (e) => { state.closed = e.target.checked; drawTree(); } });
    const can = R.can("plan.edit");
    const exportBtn = UI.btn("Export JSON", { icon: "download", onClick: () => { U.download("spisovy_a_skartacni_plan.json", "application/json", D.exportPlan()); st.log("Přístup", "Spisový plán", "Export spisového a skartačního plánu do JSON."); st.commit(); UI.toast("Plán byl exportován.", "ok"); } });
    const newBtn = UI.btn("Nová věcná skupina", { icon: "plus", kind: "primary", disabled: !can, title: can ? "" : R.denyReason("plan.edit"), onClick: () => novaVsDialog(D.vs(sel) && !D.vs(sel).typove && !D.vsUsage(sel).pouzito && !D.vs(sel).datumUzavreni ? sel : "") });
    return {
      crumbs: [{ label: "Spisový a skartační plán" }],
      node: h("div", { class: "page" },
        h("div", { class: "page-head" }, h("div", null, h("div", { class: "row" }, h("h1", { class: "h-lg" }, "Spisový a skartační plán"), h("span", { class: "badge b-ok" }, "Platnost od " + U.fmtDate(st.state.plan.platnostOd)), h("span", { class: "chip" }, "Verze " + st.state.plan.verze)), h("p", { class: "sub body-sm" }, "Správa věcných skupin, skartačních znaků, lhůt a spouštěcích událostí pro evidenci dokumentů a spisů.")), h("div", { class: "tools" }, exportBtn, newBtn)),
        h("div", { class: "card" }, h("div", { class: "filters", style: { alignItems: "center" } }, q, h("span", { class: "label-md muted" }, "Skartační znak:"), seg, closedChk)),
        h("div", { class: "split narrow-left" }, h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, "Struktura věcných skupin"), count), treeBox), wrapRight))
    };
  }
  E.pages.plan = { render };
})(window.ESSL);
