/* Podací deník: chronologický přehled přidělených čísel jednacích (NSESSS 2.1). */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);
  const svgNS = "http://www.w3.org/2000/svg";
  let flt = null;

  const dateOf = (d) => d.datumDoruceni || d.datumVytvoreni || "";
  const stavOf = (d) => (R.hidden(d) ? "znicena" : d.stav);
  const kdo = (d) => {
    if (R.hidden(d)) return "–";
    if (d.smer === "vlastni") return "Vlastní úřad";
    const o = D.osoba(d.smer === "odchozi" ? d.adresatId : d.odesilatelId);
    return o ? D.osobaNazev(o) : "–";
  };

  function spark(vals) {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 80 40"); svg.setAttribute("width", "80"); svg.setAttribute("height", "40"); svg.setAttribute("aria-hidden", "true"); svg.style.color = "var(--primary)"; svg.style.flex = "none";
    const mn = Math.min(...vals), mx = Math.max(...vals), rg = Math.max(1, mx - mn);
    const pts = vals.map((v, i) => [2 + (i * 76) / Math.max(1, vals.length - 1), 34 - ((v - mn) / rg) * 28]);
    const line = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    const mk = (tag, a) => { const e = document.createElementNS(svgNS, tag); Object.keys(a).forEach((k) => e.setAttribute(k, a[k])); svg.appendChild(e); };
    mk("polygon", { points: line + " 78,40 2,40", fill: "currentColor", "fill-opacity": "0.12" });
    mk("polyline", { points: line, fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" });
    return svg;
  }
  function ring(frac) {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 44 44"); svg.setAttribute("width", "48"); svg.setAttribute("height", "48"); svg.setAttribute("aria-hidden", "true"); svg.style.color = "var(--primary)"; svg.style.transform = "rotate(-90deg)"; svg.style.flex = "none";
    const c = 2 * Math.PI * 18;
    [[0.18, c], [1, c * frac]].forEach((p) => { const e = document.createElementNS(svgNS, "circle"); [["cx", 22], ["cy", 22], ["r", 18], ["fill", "none"], ["stroke", "currentColor"], ["stroke-opacity", p[0]], ["stroke-width", 4], ["stroke-linecap", "round"], ["stroke-dasharray", p[1] + " " + c]].forEach((kv) => e.setAttribute(kv[0], kv[1])); svg.appendChild(e); });
    return svg;
  }
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  function render() {
    const today = st.today(), thisYear = String(U.year(today));
    if (!flt) flt = { q: "", year: thisYear, typ: "", stav: "" };
    const all = st.state.docs.filter((d) => d.cj);
    const yearOf = (d) => U.year(dateOf(d));
    const years = Array.from(new Set(all.map(yearOf))).sort((a, b) => b - a);

    /* --- ukazatele --- */
    const cur = all.filter((d) => String(yearOf(d)) === thisYear);
    const weekAgo = U.addDays(today, -7);
    const lastWeek = cur.filter((d) => dateOf(d) > weekAgo).length;
    const weeks = []; for (let i = 7; i >= 0; i--) { const lim = U.addDays(today, -7 * i); weeks.push(cur.filter((d) => dateOf(d) <= lim).length); }
    const n = { prichozi: 0, vlastni: 0, odchozi: 0 };
    all.forEach((d) => { n[d.smer] = (n[d.smer] || 0) + 1; });
    const inSpis = all.filter((d) => d.spisId).length;
    const znic = all.filter((d) => stavOf(d) === "znicena").length;
    const kpi = (lbl, ico, body) => h("div", { class: "card kpi", style: { flexDirection: "column", alignItems: "stretch", justifyContent: "space-between", gap: "var(--sp-md)" } }, h("div", { class: "row between", style: { flexWrap: "nowrap", alignItems: "flex-start" } }, h("span", { class: "lbl", style: { textTransform: "none", letterSpacing: 0, fontSize: "13px" } }, lbl), h("span", { style: { color: "var(--link)", fontSize: "20px" } }, ic(ico))), body);
    const kpis = h("div", { class: "grid g-4" },
      kpi("Celkem přidělených ČJ (" + thisYear + ")", "hash", h("div", { class: "row between", style: { flexWrap: "nowrap", alignItems: "flex-end" } }, h("div", null, h("div", { class: "val" }, U.num(cur.length)), h("div", { class: "hint link row", style: { gap: "4px" } }, ic("trendUp"), "+" + lastWeek + " za poslední týden")), spark(weeks))),
      kpi("Příchozí / Vlastní / Odchozí", "arrowRight", h("div", { class: "stack", style: { gap: "var(--sp-sm)" } },
        h("div", { class: "h-md", style: { fontVariantNumeric: "tabular-nums" } }, n.prichozi + " / " + n.vlastni + " / " + n.odchozi),
        h("div", { class: "mix-bar", role: "img", "aria-label": "Podíl příchozích, vlastních a odchozích" }, h("span", { style: { width: pct(n.prichozi, all.length) + "%", background: "var(--primary)" }, title: "Příchozí: " + n.prichozi }), h("span", { style: { width: pct(n.vlastni, all.length) + "%", background: "var(--st-open-fg)" }, title: "Vlastní: " + n.vlastni }), h("span", { style: { width: pct(n.odchozi, all.length) + "%", background: "var(--warn)" }, title: "Odchozí: " + n.odchozi })),
        h("div", { class: "row between muted body-sm" }, h("span", null, pct(n.prichozi, all.length) + " % příchozí"), h("span", null, pct(n.vlastni, all.length) + " % vlastní"), h("span", null, pct(n.odchozi, all.length) + " % odchozí")))),
      kpi("Zařazeno ve spisu", "folderOpen", h("div", { class: "row between", style: { flexWrap: "nowrap" } }, h("div", null, h("div", { class: "val" }, U.num(inSpis)), h("div", { class: "hint muted" }, pct(inSpis, all.length) + " % ze všech ČJ")), ring(all.length ? inSpis / all.length : 0))),
      kpi("Zničené / Stornované", "trash", h("div", { class: "row between", style: { flexWrap: "nowrap", alignItems: "flex-end" } }, h("div", null, h("div", { class: "val" }, U.num(znic)), h("div", { class: "hint muted" }, "Dle pravidel NSESSS")), h("span", { class: "badge b-danger plain" }, (all.length ? ((znic / all.length) * 100).toFixed(1).replace(".", ",") : "0") + " %"))));

    /* --- filtry a tabulka --- */
    const q = h("div", { class: "input-icon" }, ic("search"), h("input", { class: "input", type: "search", id: "dn-q", placeholder: "Hledat ČJ, věc, odesílatele nebo spis…", value: flt.q, "aria-label": "Vyhledávání", oninput: (e) => { flt.q = e.target.value; apply(); } }));
    const yearSel = UI.select([{ v: "", l: "Všechny roky" }].concat(years.map((y) => ({ v: String(y), l: String(y) }))), flt.year, { "aria-label": "Rok", onchange: (e) => { flt.year = e.target.value; apply(); } });
    const typSel = UI.select([{ v: "", l: "Všechny typy" }, { v: "prichozi", l: "Příchozí" }, { v: "vlastni", l: "Vlastní" }, { v: "odchozi", l: "Odchozí" }], flt.typ, { "aria-label": "Typ dokumentu", onchange: (e) => { flt.typ = e.target.value; apply(); } });
    const stavSel = UI.select([{ v: "", l: "Všechny stavy" }, { v: "otevrena", l: "Otevřená" }, { v: "vyrizena", l: "Vyřízená" }, { v: "uzavrena", l: "Uzavřená" }, { v: "znicena", l: "Zničená" }, { v: "prenesena", l: "Předaná archivu" }], flt.stav, { "aria-label": "Stav", onchange: (e) => { flt.stav = e.target.value; apply(); } });
    const badge = h("span", { class: "chip", "aria-live": "polite" });
    const spisOf = (d) => (d.spisId ? st.idx.spisy[d.spisId] : null);
    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Podací deník", rowKey: (d) => d.id, sortKey: "por", sortDir: -1, empty: { text: "Žádný záznam neodpovídá filtru.", icon: "search" }, columns: [
      { key: "por", label: "Poř. č.", val: (d) => yearOf(d) * 100000 + (d.poradi || 0), render: (d) => h("span", { class: "tabnum" }, String(d.poradi || "–")) },
      { key: "cj", label: "Číslo jednací (ČJ)", val: (d) => d.cj, cls: "nowrap", render: (d) => h("a", { class: "id", href: "#/dokumenty/" + d.id, title: d.puvodniCj && d.puvodniCj.length ? "Původní ČJ: " + d.puvodniCj.join(", ") : "" }, d.cj) },
      { key: "dat", label: "Datum podání", val: (d) => dateOf(d), cls: "nowrap", render: (d) => U.fmtDate(dateOf(d)) },
      { key: "typ", label: "Typ", val: (d) => D.smerLabel[d.smer] || "", render: (d) => h("span", { class: "chip" }, D.smerLabel[d.smer] || "Příchozí") },
      { key: "vec", label: "Věc / Název dokumentu", val: (d) => (R.hidden(d) ? "" : d.vec), render: (d) => h("span", { style: { display: "block", minWidth: "150px", fontWeight: 500 } }, R.hidden(d) ? "–" : d.vec) },
      { key: "kdo", label: "Odesílatel / Adresát", val: kdo, render: (d) => h("span", { style: { display: "block", minWidth: "100px" } }, kdo(d)) },
      { key: "spis", label: "Spisová značka", val: (d) => { const s = spisOf(d); return s ? s.znacka : ""; }, cls: "nowrap", render: (d) => { const s = spisOf(d); return s && !R.hidden(s) ? UI.spisLink(s) : h("span", { class: "muted" }, "—"); } },
      { key: "zpr", label: "Zpracovatel", val: (d) => st.userName(d.zpracovatelId), render: (d) => st.userName(d.zpracovatelId) },
      { key: "stav", label: "Stav", val: stavOf, render: (d) => UI.stavBadge(d) }
    ] });
    function filtered() {
      const f = U.fold(flt.q);
      return all.filter((d) => (!flt.year || String(yearOf(d)) === flt.year) && (!flt.typ || d.smer === flt.typ) && (!flt.stav || stavOf(d) === flt.stav)
        && (!f || U.fold(d.cj + " " + (d.puvodniCj || []).join(" ") + " " + (R.hidden(d) ? "" : d.vec) + " " + kdo(d) + " " + (spisOf(d) ? spisOf(d).znacka : "")).indexOf(f) >= 0));
    }
    function apply() { const r = filtered(); tbl.setRows(r); badge.textContent = U.num(r.length) + " " + U.plural(r.length, "záznam", "záznamy", "záznamů"); }
    apply();

    const sorted = () => filtered().sort((a, b) => yearOf(a) - yearOf(b) || (a.poradi || 0) - (b.poradi || 0));
    const rowsFor = (arr) => arr.map((d) => [d.poradi, d.cj, U.fmtDate(dateOf(d)), D.smerLabel[d.smer], R.hidden(d) ? "" : d.vec, kdo(d), spisOf(d) && !R.hidden(spisOf(d)) ? spisOf(d).znacka : "", st.userName(d.zpracovatelId), D.docStavLabel[stavOf(d)]]);
    const HEAD = ["Poř. č.", "Číslo jednací", "Datum podání", "Typ", "Věc", "Odesílatel / adresát", "Spisová značka", "Zpracovatel", "Stav"];
    const exportCsv = () => { const r = sorted(); C.csv("podaci_denik.csv", [HEAD].concat(rowsFor(r))); st.log("Přístup", "Podací deník", "Export podacího deníku do CSV (" + r.length + " záznamů)."); st.commit(); UI.toast("Exportováno " + r.length + " záznamů (CSV).", "ok"); };
    const exportPdf = () => {
      const r = sorted();
      const th = { textAlign: "left", padding: "3px 6px", border: "1px solid #999" }, td = { padding: "3px 6px", border: "1px solid #999" };
      const area = h("div", { class: "print-area" }, h("h2", { style: { margin: "0 0 4px" } }, "Podací deník – Městský úřad Horní Lhota"), h("div", { style: { fontSize: "12px", marginBottom: "10px" } }, "Vytištěno " + U.fmtDateTime(st.nowIso()) + " · " + st.user().jmeno + " · " + r.length + " záznamů" + (flt.year ? " · rok " + flt.year : "")),
        h("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "11px" } }, h("tr", null, HEAD.map((t) => h("th", { style: th }, t))), rowsFor(r).map((row) => h("tr", null, row.map((t) => h("td", { style: td }, String(t == null ? "" : t)))))));
      UI.modal({ title: "Podací deník – tisk do PDF", size: "wide", body: [h("p", { class: "muted body-sm" }, "V dialogu tisku zvolte „Uložit jako PDF“."), area], buttons: [{ label: "Zavřít", value: null }, { label: "Tisknout / uložit PDF", kind: "primary", icon: "printer", onClick: () => { window.print(); st.log("Přístup", "Podací deník", "Tisk podacího deníku (" + r.length + " záznamů)."); st.commit(); return false; } }] });
    };

    return h("div", { class: "page" },
      h("div", { class: "page-head" }, h("div", null, h("div", { class: "eyebrow" }, h("span", { class: "dot-sm" }), "EVIDENCE DOKUMENTŮ / NSESSS § 2.1"), h("h1", { class: "h-lg" }, "Podací deník"), h("p", { class: "sub body-sm" }, "Chronologický přehled přidělených čísel jednacích (ČJ) použitých na dokumentech.")),
        h("div", { class: "tools" }, UI.btn("Exportovat PDF", { icon: "fileText", onClick: exportPdf }), UI.btn("Exportovat CSV", { icon: "download", kind: "primary", onClick: exportCsv }))),
      kpis,
      h("section", { class: "card" }, h("div", { class: "filters" }, UI.field("Vyhledávání", q), UI.field("Rok", yearSel), UI.field("Typ dokumentu", typSel), UI.field("Stav", stavSel))),
      h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("bookOpen"), "Přehled čísel jednacích"), badge), tbl.el));
  }
  E.pages.denik = { render };
})(window.ESSL);

