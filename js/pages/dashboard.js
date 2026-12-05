/* Přehled / pracovní plocha. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac;
  const ic = (n) => E.icon(n);

  function ring(frac, color) {
    const r = 22, c = 2 * Math.PI * r;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "ring"); svg.setAttribute("viewBox", "0 0 56 56"); svg.setAttribute("aria-hidden", "true");
    [["var(--surface-3)", c], [color, c * Math.max(0.03, Math.min(1, frac))]].forEach((p) => {
      const ci = document.createElementNS(ns, "circle");
      ci.setAttribute("cx", 28); ci.setAttribute("cy", 28); ci.setAttribute("r", r); ci.setAttribute("fill", "none"); ci.setAttribute("stroke-width", 6);
      ci.setAttribute("stroke", p[0]); ci.setAttribute("stroke-dasharray", p[1] + " " + c); ci.setAttribute("stroke-linecap", "round");
      svg.appendChild(ci);
    });
    return svg;
  }
  function bars(vals) {
    const mx = Math.max.apply(null, vals);
    return h("div", { class: "bars", "aria-hidden": "true" }, vals.map((v) => h("span", { style: { height: Math.max(4, Math.round((v / mx) * 22)) + "px" } })));
  }

  function render() {
    const stats = D.stats(), me = stats.me, today = st.today();
    const vis = (arr) => arr.filter((e) => !R.hidden(e) && e.stav !== "znicena" && e.stav !== "prenesena");
    const docs = vis(st.state.docs), spisy = vis(st.state.spisy);
    const cnt = (stav) => docs.filter((d) => d.stav === stav).length + spisy.filter((s) => (stav === "uzavrena" ? D.spisUzavren(s) : s.stav === stav)).length;
    const otv = cnt("otevrena"), vyr = cnt("vyrizena"), uzav = cnt("uzavrena");
    const total = otv + vyr + uzav;
    const lh = stats.lhuty.filter((l) => l.dnu <= 7 && (me.role !== "zpracovatel" || l.e.zpracovatelId === me.id));
    const krit = lh.filter((l) => l.dnu <= 5).length;

    const kpi = (lbl, dot, val, hint, hintCls, deco) => h("div", { class: "card kpi" }, h("div", null, h("div", { class: "lbl" }, h("span", { class: "dot", style: { background: dot } }), lbl), h("div", { class: "val" }, String(val)), h("div", { class: "hint " + (hintCls || "") }, hint)), deco);
    const kpis = h("div", { class: "grid g-4" },
      kpi("Otevřené", "var(--st-open-fg)", otv, "Aktivní k vyřízení", "link", ring(otv / total, "var(--primary)")),
      kpi("Vyřízené", "var(--st-done-fg)", vyr, "Čeká na uzavření", "link", ring(vyr / total, "var(--primary)")),
      kpi("Uzavřené", "var(--text-2)", uzav, "Uloženo ve spisovně", "muted", bars([4, 6, 5, 8, 7, 11, 9, 12])),
      kpi("Blížící se lhůty", "var(--warn)", krit, "Do 5 dnů", "warn-text", h("div", { class: "avatar-sm", style: { background: "var(--warn-bg)", color: "var(--warn-fg)" } }, ic("clock"))));

    /* moje dokumenty a spisy */
    /* Detail entity se otevírá v dialogu přímo nad Přehledem. */
    const openEntity = (kind, id) => E.pages[kind === "spis" ? "spisy" : "dokumenty"].openDialog(id);
    const entLink = (kind, e, cls) => h("a", { class: cls || "id", href: (kind === "spis" ? "#/spisy/" : "#/dokumenty/") + e.id, onclick: (ev) => { ev.preventDefault(); openEntity(kind, e.id); } }, D.ident(e));
    const mine = [];
    const owner = me.role === "zpracovatel" ? me.id : null;
    st.state.docs.forEach((d) => { if (!R.hidden(d) && d.stav !== "znicena" && d.stav !== "prenesena" && !d.spisId && (!owner || d.zpracovatelId === owner)) mine.push({ kind: "dokument", e: d }); });
    st.state.spisy.forEach((s) => { if (!R.hidden(s) && s.stav !== "znicena" && s.stav !== "prenesena" && (!owner || s.zpracovatelId === owner)) mine.push({ kind: "spis", e: s }); });
    mine.sort((a, b) => (b.e.posledniZmena || "").localeCompare(a.e.posledniZmena || ""));
    let fStav = "all", fText = "", fDruh = "all";
    const count = h("span", { class: "chip" }, mine.length + " položek");
    const tbl = UI.table({
      rows: mine, pageSize: 7, caption: "Moje dokumenty a spisy", rowKey: (r) => r.kind + r.e.id, onRow: (r) => openEntity(r.kind, r.e.id),
      empty: { text: "Nemáte přiděleny žádné dokumenty ani spisy.", icon: "file" },
      columns: [
        { key: "id", label: "Číslo jednací / spisová značka", val: (r) => D.ident(r.e), render: (r) => entLink(r.kind, r.e) },
        { key: "nazev", label: "Název / věc", val: (r) => (r.kind === "spis" ? r.e.nazev : r.e.vec), render: (r) => h("span", { class: "trunc", style: { display: "block", maxWidth: "38ch" }, title: r.kind === "spis" ? r.e.nazev : r.e.vec }, r.kind === "spis" ? r.e.nazev : r.e.vec) },
        { key: "typ", label: "Druh", val: (r) => (r.kind === "spis" ? "Spis" : UI.druhDokumentu(r.e)), render: (r) => (r.kind === "spis" ? h("span", { class: "badge plain b-closed", title: "Spis" }, ic("folder"), "Spis") : UI.druhBadge(r.e)) },
        { key: "stav", label: "Stav", val: (r) => r.e.stav, render: (r) => UI.stavBadge(r.e) }
      ]
    });
    const apply = () => {
      const q = U.fold(fText);
      const rows = mine.filter((r) => (fStav === "all" || r.e.stav === fStav) && (fDruh === "all" || (fDruh === "spis" ? r.kind === "spis" : r.kind === "dokument" && UI.druhDokumentu(r.e) === fDruh)) && (!q || U.fold(D.ident(r.e) + " " + (r.e.nazev || r.e.vec)).indexOf(q) >= 0));
      tbl.setRows(rows); count.textContent = rows.length + " položek";
    };
    const seg = h("div", { class: "seg", role: "group", "aria-label": "Filtr stavu" });
    [["all", "Vše"], ["otevrena", "Otevřená"], ["vyrizena", "Vyřízená"], ["uzavrena", "Uzavřená"]].forEach(([v, l]) => {
      const b = h("button", { type: "button", "aria-pressed": v === "all" ? "true" : "false", onclick: () => { fStav = v; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); apply(); } }, l);
      seg.appendChild(b);
    });
    const segD = h("div", { class: "seg", role: "group", "aria-label": "Filtr druhu" });
    [["all", "Vše"], ["dorucene", "Doručené"], ["vlastni", "Vlastní"], ["spis", "Spisy"]].forEach(([v, l]) => {
      const b = h("button", { type: "button", "aria-pressed": v === "all" ? "true" : "false", onclick: () => { fDruh = v; U.$$("button", segD).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); apply(); } }, l);
      segD.appendChild(b);
    });
    const search = h("div", { class: "input-icon", style: { flex: "1 1 200px" } }, ic("search"), h("input", { class: "input", type: "search", "aria-label": "Hledat ČJ, spis, věc", placeholder: "Hledat ČJ, spis, věc…", oninput: (e) => { fText = e.target.value; apply(); } }));
    const mineCard = h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", null, ic("folderOpen"), "Moje dokumenty a spisy", count)),
      h("div", { class: "row", style: { padding: "var(--sp-md) var(--sp-lg)", flexWrap: "wrap" } }, seg, segD, search), tbl.el);

    /* blížící se lhůty */
    const lhutyList = lh.slice(0, 5).map((l) => {
      const e = l.e;
      const warn = l.dnu <= 1 ? "b-danger" : l.dnu <= 4 ? "b-warn plain" : "b-closed plain";
      return h("a", { class: "item-card", href: (l.kind === "spis" ? "#/spisy/" : "#/dokumenty/") + e.id, onclick: (ev) => { ev.preventDefault(); openEntity(l.kind, e.id); } },
        h("div", { class: "top" }, h("span", { class: "link mono" }, D.ident(e)), h("span", { class: "badge " + warn + (l.dnu <= 1 ? "" : "") }, l.dnu < 0 ? "Po lhůtě" : l.dnu === 0 ? "Dnes" : l.dnu === 1 ? "Zbývá 1 den" : "Zbývá " + l.dnu + " " + U.plural(l.dnu, "den", "dny", "dní"))),
        h("div", null, l.kind === "spis" ? e.nazev : e.vec),
        h("div", { class: "go" }, h("span", null, "Lhůta: " + U.fmtDate(l.lhuta)), h("span", { class: "link" }, "Přejít →")));
    });
    const lhutyCard = h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", null, ic("bell"), "Blížící se lhůty", h("span", { class: "chip" }, krit + " kritických"))),
      h("div", { class: "list-card" }, lhutyList.length ? lhutyList : h("div", { class: "empty" }, "Žádné blížící se lhůty.")));

    const tools = [UI.btn("Aktualizovat", { icon: "refresh", onClick: () => { E.router.refresh(); UI.toast("Přehled byl aktualizován.", "info"); } })];
    tools.push(R.can("doc.create") ? h("a", { class: "btn btn-primary", href: "#/prijem" }, ic("plus"), h("span", null, "Nový dokument")) : UI.btn("Nový dokument", { icon: "plus", kind: "primary", disabled: true, title: R.denyReason("doc.create") }));
    return {
      crumbs: [{ label: "Pracovní plocha" }],
      node: h("div", { class: "page" },
        h("div", { class: "page-head" }, h("div", null, h("h1", { class: "sr-only" }, "Pracovní plocha"), h("div", { class: "row" }, h("span", { class: "badge b-primary" }, "PRACOVNÍ PLOCHA"), h("span", { class: "muted" }, me.uzel + " · " + me.jmeno + " · dnes " + U.fmtDate(today)))), h("div", { class: "tools" }, tools)),
        kpis, h("div", { class: "split wide-left" }, mineCard, lhutyCard))
    };
  }
  E.pages.prehled = { render };
})(window.ESSL);

