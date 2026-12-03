/* Jmenný rejstřík: subjekty, ztotožnění v registrech, sloučení duplicit, vazby. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n, c) => E.icon(n, c);
  const svgNS = "http://www.w3.org/2000/svg";

  function ring(frac) {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 40 40"); svg.setAttribute("width", "40"); svg.setAttribute("height", "40"); svg.setAttribute("aria-hidden", "true");
    const c = 2 * Math.PI * 16;
    [["var(--surface-3)", c], ["var(--primary)", c * frac]].forEach((p) => { const ci = document.createElementNS(svgNS, "circle"); ci.setAttribute("cx", 20); ci.setAttribute("cy", 20); ci.setAttribute("r", 16); ci.setAttribute("fill", "none"); ci.setAttribute("stroke-width", 5); ci.setAttribute("stroke", p[0]); ci.setAttribute("stroke-dasharray", p[1] + " " + c); ci.setAttribute("transform", "rotate(-90 20 20)"); svg.appendChild(ci); });
    return svg;
  }

  function vazbyCount() {
    const m = {};
    const add = (id) => { const o = D.osoba(id); if (o) m[o.id] = (m[o.id] || 0) + 1; };
    st.state.docs.forEach((d) => { add(d.odesilatelId); add(d.adresatId); (d.jineOsoby || []).forEach(add); });
    st.state.spisy.forEach((s) => (s.jineOsoby || []).forEach(add));
    return m;
  }

  function mergeDialog(main, dups) {
    const boxes = dups.map((x) => ({ x, i: UI.check(D.osobaNazev(x) + " (" + x.id + (x.ico ? ", IČO " + x.ico : "") + ")", { checked: true }) }));
    UI.modal({ title: "Sloučit záznamy do " + main.id, body: [UI.banner("warn", "Sloučení je nevratné", "Vybrané záznamy budou nahrazeny záznamem " + D.osobaNazev(main) + " (" + main.id + "). Všechny vazby na dokumenty a spisy se přepojí; chybějící údaje se doplní."), h("div", { class: "stack", style: { gap: "8px" } }, boxes.map((b) => b.i))],
      buttons: [{ label: "Zrušit", value: null }, { label: "Sloučit", kind: "primary", icon: "merge", onClick: () => { const ids = boxes.filter((b) => b.i.querySelector("input").checked).map((b) => b.x.id); const r = D.slouci(main.id, ids); if (!UI.result(r, "Záznamy byly sloučeny, přepojeno vazeb: " + (r.pocet || 0) + ".")) return false; C.reload(); } }] });
  }

  function detail(o) {
    const wrap = h("section", { class: "card" });
    const dups = D.duplicity(o);
    const vaz = D.vazbyOsoby(o.id);
    const nVaz = vaz.docs.length + vaz.spisy.length;
    const act = (r, m) => { if (UI.result(r, m)) C.reload(); };
    const canC = R.can("rejstrik.create"), canM = R.can("rejstrik.merge"), canD = R.can("rejstrik.destroy");
    const zt = o.stav === "ztotozneno";
    const reg = D.hledejVRegistru(o);
    const btns = h("div", { class: "row" },
      UI.btn(zt ? "Ověřit údaje v registru" : "Ztotožnit v registru", { icon: "shieldCheck", kind: "primary", disabled: !canC, title: canC ? "" : R.denyReason("rejstrik.create"), onClick: () => { const r = D.ztotozni(o.id); if (UI.result(r, (r.bylo ? "Údaje byly ověřeny" : "Subjekt byl ztotožněn") + " v registru " + (r.zdroj || "") + (r.zmeny && r.zmeny.length ? " (aktualizováno: " + r.zmeny.join(", ") + ")" : "") + ".")) C.reload(); } }),
      UI.btn("Sloučit záznamy", { icon: "merge", disabled: !canM || !dups.length, title: !canM ? R.denyReason("rejstrik.merge") : !dups.length ? "K tomuto subjektu nebyl nalezen žádný duplicitní záznam." : "", onClick: () => mergeDialog(o, dups) }),
      UI.btn("Upravit", { icon: "pencil", disabled: !canC, title: canC ? "" : R.denyReason("rejstrik.create"), onClick: () => C.osobaDialog({ osoba: o, onSaved: () => C.reload() }) }),
      UI.btn("Zničit", { icon: "trash", kind: "danger", disabled: !canD || nVaz > 0, title: !canD ? R.denyReason("rejstrik.destroy") : nVaz ? "Záznam má vazby (" + nVaz + ") a nelze jej zničit." : "", onClick: async () => { if (await UI.confirm({ title: "Zničit záznam", text: "Záznam " + D.osobaNazev(o) + " bude trvale odstraněn z jmenného rejstříku.", okLabel: "Zničit", danger: true, icon: "trash" })) { const r = D.znicOsobu(o.id); if (UI.result(r, "Záznam byl zničen.")) E.router.go("#/rejstrik"); } } }));
    wrap.appendChild(h("div", { class: "card-pad stack", style: { gap: "var(--sp-sm)" } },
      h("div", { class: "row" }, h("span", { class: "chip" }, D.OSOBA_TYPY[o.typ]), dups.length ? h("span", { class: "badge b-warn" }, ic("layers"), "Vícečetný záznam") : null, h("span", { class: "badge " + (zt ? "b-ok" : "b-warn") + " plain" }, zt ? "Ztotožněno" : "Neztotožněno")),
      h("h2", { class: "h-md" }, D.osobaNazev(o)),
      h("div", { class: "muted body-sm" }, "ID subjektu: " + o.id + " • Poslední změna: " + U.fmtDate(o.datumOvereni || o.datumZtotozneni || o.vytvoreno)), btns));
    const tile = (k, v, wide) => h("div", { class: "tile", style: wide ? { gridColumn: "1 / -1" } : null }, h("div", { class: "k" }, k), h("div", { class: "v" }, v == null || v === "" ? "–" : v));
    const tabs = UI.tabs([
      { id: "zakl", label: "Základní údaje", render: () => h("div", { class: "tiles" }, [
        o.typ === "FO" || o.typ === "PFO" ? tile("Jméno a příjmení", ((o.titul ? o.titul + " " : "") + o.jmeno + " " + o.prijmeni).trim()) : tile("Název", o.nazev),
        o.typ === "FO" || o.typ === "PFO" ? tile("Datum narození", o.datumNarozeni ? U.fmtDate(o.datumNarozeni) : "–") : null,
        o.typ !== "FO" ? tile("IČO", o.ico) : null, o.typ === "PFO" ? tile("Druh podnikání", o.druhPodnikani) : null,
        tile("ID datové schránky", o.idDs), tile("E-mail", o.email),
        tile("Adresa", h("div", null, o.adresa || "–", o.ruian ? h("div", { class: "muted body-sm" }, "Kód RÚIAN: " + o.ruian) : null), true),
        tile("Poznámka spisové služby", o.poznamka, true)]) },
      { id: "zt", label: "Ztotožnění (ROB/ROS)", render: () => h("div", { class: "stack", style: { gap: "var(--sp-md)" } },
        h("div", { class: "tiles" }, tile("Stav", zt ? "Ztotožněno" : "Neztotožněno"), tile("Zdroj", o.zdroj || "–"), tile("Datum ztotožnění", o.datumZtotozneni ? U.fmtDate(o.datumZtotozneni) : "–"), tile("Poslední ověření", o.datumOvereni ? U.fmtDate(o.datumOvereni) : "–")),
        reg ? h("div", { class: "person-card" }, ic("shieldCheck"), h("div", { class: "grow" }, h("div", null, "V registru " + reg.kind + " nalezen jednoznačný záznam"), h("div", { class: "muted body-sm" }, [reg.nazev || reg.jmeno + " " + reg.prijmeni, reg.adresa, reg.idDs ? "ID DS " + reg.idDs : ""].filter(Boolean).join(" · ")))) : UI.banner("warn", "Záznam nelze ztotožnit", o.typ === "FO" && !o.datumNarozeni ? "Pro ztotožnění fyzické osoby je nutné datum narození." : "V registru nebyl nalezen jednoznačný záznam podle zadaných údajů."),
        h("div", { class: "note" }, ic("info"), h("div", null, "Demo používá simulované výpisy registrů ROB a ROS; nejde o skutečné napojení na základní registry."))) },
      { id: "dup", label: "Vícečetné záznamy", count: dups.length || null, render: () => (dups.length ? h("div", { class: "stack", style: { gap: "var(--sp-sm)" } }, dups.map((x) => C.osobaCard(x)), UI.btn("Sloučit do tohoto záznamu", { icon: "merge", kind: "primary", disabled: !canM, title: canM ? "" : R.denyReason("rejstrik.merge"), onClick: () => mergeDialog(o, dups) })) : h("div", { class: "empty" }, "Duplicitní záznamy nebyly nalezeny.")) },
      { id: "vaz", label: "Vazby (" + nVaz + ")", render: () => (nVaz ? h("div", { class: "stack", style: { gap: "var(--sp-sm)" } }, vaz.docs.map((d) => h("div", { class: "person-card" }, ic("file"), h("div", { class: "grow" }, UI.docLink(d), h("div", { class: "muted body-sm" }, R.hidden(d) ? "–" : d.vec)), UI.stavBadge(d))), vaz.spisy.map((s) => h("div", { class: "person-card" }, ic("folder"), h("div", { class: "grow" }, UI.spisLink(s), h("div", { class: "muted body-sm" }, R.hidden(s) ? "–" : s.nazev)), UI.stavBadge(s)))) : h("div", { class: "empty" }, "Subjekt zatím nemá vazby na dokumenty ani spisy.")) }
    ], "zakl");
    wrap.appendChild(tabs.el);
    return wrap;
  }

  function render(ctx) {
    let sel = ctx.param || null;
    const state = { q: "", typ: "", stav: "all" };
    const vc = vazbyCount();
    const all = () => st.state.osoby.filter((o) => !o.slouceno);
    const nZt = all().filter((o) => o.stav === "ztotozneno").length;
    const ratio = all().length ? nZt / all().length : 0;
    const detailBox = h("div"), count = h("span", { class: "chip" }, "");
    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Subjekty v rejstříku", rowKey: (o) => o.id, rowClass: (o) => (o.id === sel ? "sel" : ""), onRow: (o) => select(o.id), empty: { text: "Žádný subjekt neodpovídá filtru.", icon: "contact" }, columns: [
      { key: "nazev", label: "Název / jméno", val: (o) => D.osobaNazev(o), render: (o) => h("div", null, h("a", { href: "#/rejstrik/" + o.id, onclick: (e) => { e.preventDefault(); select(o.id); }, style: { color: "var(--text)", fontWeight: 500 } }, D.osobaNazev(o)), h("div", { class: "muted body-sm trunc", style: { maxWidth: "28ch" } }, o.adresa || "")) },
      { key: "typ", label: "Typ", val: (o) => D.OSOBA_TYPY[o.typ], render: (o) => h("span", { class: "chip" }, o.typ === "OVM" ? "OVM" : D.OSOBA_TYPY[o.typ]) },
      { key: "id", label: "IČO / ID DS", val: (o) => o.ico || o.idDs || "", render: (o) => h("div", { class: "body-sm" }, o.ico ? h("div", null, "IČO: " + o.ico) : null, h("div", null, "DS: " + (o.idDs || "neuvedeno"))) },
      { key: "vaz", label: "Vazby", cls: "right", thCls: "right", val: (o) => vc[o.id] || 0, render: (o) => String(vc[o.id] || 0) }
    ] });
    function apply() {
      const f = U.fold(state.q);
      const rows = all().filter((o) => (!state.typ || o.typ === state.typ) && (state.stav === "all" || (state.stav === "dup" ? D.duplicity(o).length > 0 : o.stav === state.stav)) && (!f || U.fold(D.osobaNazev(o) + " " + o.ico + " " + o.idDs + " " + o.id + " " + o.adresa).indexOf(f) >= 0));
      tbl.setRows(rows); count.textContent = rows.length + " " + U.plural(rows.length, "záznam", "záznamy", "záznamů");
    }
    function select(id) { sel = id; history.replaceState(null, "", "#/rejstrik/" + id); tbl.redraw(); drawDetail(); }
    function drawDetail() { U.clear(detailBox); const o = sel && D.osoba(sel); detailBox.appendChild(o ? detail(o) : h("section", { class: "card" }, h("div", { class: "empty", style: { padding: "48px 24px" } }, ic("contact"), h("div", null, "Vyberte subjekt ze seznamu.")))); }

    const q = h("div", { class: "input-icon" }, ic("search"), h("input", { class: "input", type: "search", "aria-label": "Hledat subjekt", placeholder: "Jméno, název, IČO nebo ID datové schránky…", oninput: (e) => { state.q = e.target.value; apply(); } }));
    const typSel = UI.select([{ v: "", l: "Vše" }].concat(Object.keys(D.OSOBA_TYPY).map((k) => ({ v: k, l: D.OSOBA_TYPY[k] }))), "", { onchange: (e) => { state.typ = e.target.value; apply(); } });
    const seg = h("div", { class: "seg", role: "group", "aria-label": "Stav ztotožnění" });
    [["all", "Vše"], ["ztotozneno", "Ztotožněno"], ["neztotozneno", "Neztotožněno"], ["dup", "Vícečetný záznam"]].forEach(([v, l]) => { const b = h("button", { type: "button", "aria-pressed": v === "all" ? "true" : "false", onclick: () => { state.stav = v; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); apply(); } }, l); seg.appendChild(b); });
    apply();
    if (!sel && tbl.all()[0] && window.innerWidth > 1023) sel = tbl.all()[0].id;
    drawDetail(); tbl.redraw();
    const canC = R.can("rejstrik.create");
    const o0 = sel && D.osoba(sel);
    return {
      crumbs: o0 ? [{ label: "Jmenný rejstřík", href: "#/rejstrik" }, { label: D.osobaNazev(o0) }] : [{ label: "Jmenný rejstřík" }],
      node: h("div", { class: "page" },
        h("div", { class: "page-head" }, h("div", null, h("div", { class: "eyebrow" }, "Agenda spisové služby ", h("span", { class: "muted", style: { textTransform: "none", letterSpacing: 0 } }, "/ Centrální evidence subjektů")), h("h1", { class: "h-lg" }, "Jmenný rejstřík")),
          h("div", { class: "tools" }, h("div", { class: "card row", style: { padding: "8px 14px", flexWrap: "nowrap" } }, ring(ratio), h("div", null, h("div", { class: "body-sm muted" }, "Ztotožněno v ROB/ROS"), h("div", null, h("strong", null, Math.round(ratio * 100) + " %"), " (" + all().length + " subjektů)"))), UI.btn("Nový subjekt", { icon: "plus", kind: "primary", lg: true, disabled: !canC, title: canC ? "" : R.denyReason("rejstrik.create"), onClick: () => C.osobaDialog({ onSaved: (o) => E.router.go("#/rejstrik/" + o.id) }) }))),
        h("div", { class: "card" }, h("div", { class: "filters" }, h("div", { class: "field", style: { flex: "2 1 280px" } }, h("label", null, "Hledat subjekt"), q), UI.field("Typ subjektu", typSel), h("div", { class: "field", style: { flex: "2 1 280px" } }, h("div", { class: "lbl" }, "Stav ztotožnění"), seg))),
        h("div", { class: "split narrow-left" }, h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, "Subjekty v rejstříku", count), h("span", { class: "muted body-sm" }, "Řazeno dle: " + "kliknutí na záhlaví")), tbl.el), detailBox))
    };
  }
  E.pages.rejstrik = { render };
})(window.ESSL);
