/* Transakční protokol: audit, filtry, export, ověření integrity hash řetězce. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);
  const svgNS = "http://www.w3.org/2000/svg";

  function typBadge(t, vysl) {
    if (vysl === "Blokováno" || t === "Skartace") return h("span", { class: "badge b-danger plain" }, t);
    if (t === "Změna stavu" || t === "Znepřístupnění" || t === "Změna metadat" || t === "Konfigurace" || t === "Rejstřík") return h("span", { class: "badge b-warn" }, t);
    return h("span", { class: "badge b-open" }, t);
  }
  function entityLink(ident) {
    const s = st.idx.spisByZnacka[ident], d = st.idx.dokByCj[ident], o = st.idx.osoby[ident];
    if (s) return h("a", { class: "id", href: "#/spisy/" + s.id }, ident);
    if (d) return h("a", { class: "id", href: "#/dokumenty/" + d.id }, ident);
    if (o) return h("a", { class: "id", href: "#/rejstrik/" + o.id }, ident);
    return h("span", { class: "mono" }, ident || "–");
  }
  function spark(vals) {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "sparkline"); svg.setAttribute("viewBox", "0 0 110 32"); svg.setAttribute("aria-hidden", "true");
    const mx = Math.max(1, ...vals);
    const pl = document.createElementNS(svgNS, "polyline");
    pl.setAttribute("points", vals.map((v, i) => (i * (104 / Math.max(1, vals.length - 1)) + 3).toFixed(1) + "," + (28 - (v / mx) * 24).toFixed(1)).join(" "));
    ["fill:none", "stroke:currentColor", "stroke-width:2", "stroke-linejoin:round"].forEach((kv) => { const [k, v] = kv.split(":"); pl.setAttribute(k, v); });
    svg.appendChild(pl); return svg;
  }

  function render() {
    const rows = () => st.state.log.slice().reverse();
    const flt = { user: "", q: "", typ: "", od: "", do: "" };
    const roleOf = (id) => { const u = st.userById(id); return u ? st.roleName(u.role) : "Systém"; };
    const nameOf = (id) => { const u = st.userById(id); return u ? u.jmeno : "Systém"; };
    const total = st.state.log.length;
    const okN = st.state.log.filter((r) => r.vysledek === "Úspěch").length;
    const blocked = total - okN;
    const today = st.today();
    const last24 = st.state.log.filter((r) => r.ts.slice(0, 10) === today).length;
    const days = []; for (let i = 6; i >= 0; i--) { const d = U.addDays(today, -i); days.push(st.state.log.filter((r) => r.ts.slice(0, 10) === d).length); }
    let integrity = st.verifyLog();
    let checked = st.nowIso();
    const integBox = h("div");
    function drawInteg() {
      U.clear(integBox);
      integBox.append(h("div", { class: "label-md muted" }, "Integrita řetězce"), h("div", { class: "h-md " + (integrity.ok ? "ok-text" : "danger-text") }, integrity.ok ? "Neporušena" : "Porušena (záznam č. " + integrity.id + ")"), h("div", { class: "muted body-sm" }, "Poslední kontrola: " + U.fmtDateTime(checked)), h("div", { class: "hash", title: "Hash posledního záznamu" }, "HEAD: " + st.state.logHeadHash.slice(0, 24) + "…"));
    }
    drawInteg();
    const verifyBtn = UI.btn("Ověřit integritu", { icon: "shieldCheck", sm: true, onClick: () => { integrity = st.verifyLog(); checked = st.nowIso(); drawInteg(); UI.toast(integrity.ok ? "Řetězec je neporušen (" + integrity.total + " záznamů)." : "Integrita řetězce je porušena u záznamu č. " + integrity.id + ".", integrity.ok ? "ok" : "err"); } });
    const tamperBtn = UI.btn("Simulovat zásah", { icon: "alertTriangle", sm: true, kind: "ghost", title: "Demonstrace: změní text jednoho záznamu mimo aplikační rozhraní a ukáže, že ověření integrity zásah odhalí.", onClick: async () => { if (await UI.confirm({ title: "Simulovat neoprávněný zásah", text: "Demonstračně se změní popis jednoho záznamu přímo v úložišti. Následné ověření integrity zásah odhalí. Původní stav obnovíte tlačítkem pro obnovení demo dat.", okLabel: "Simulovat" })) { const r = st.state.log[Math.min(2, st.state.log.length - 1)]; r.popis = r.popis + " (změněno)"; st.save(); UI.toast("Záznam č. " + r.id + " byl změněn mimo aplikaci. Spusťte ověření integrity.", "warn"); } } });

    const users = st.state.users;
    const userSel = UI.select([{ v: "", l: "Všichni uživatelé" }].concat(users.map((u) => ({ v: u.id, l: u.jmeno + " – " + st.roleName(u.role) }))), "", { onchange: (e) => { flt.user = e.target.value; apply(); } });
    const typy = Array.from(new Set(st.state.log.map((r) => r.typ))).sort(U.collator.compare);
    const typSel = UI.select([{ v: "", l: "Vše" }].concat(typy.map((t) => ({ v: t, l: t }))), "", { onchange: (e) => { flt.typ = e.target.value; apply(); } });
    const q = h("div", { class: "input-icon" }, ic("search"), h("input", { class: "input", type: "search", placeholder: "Např. ČJ-2025/01482", "aria-label": "Entita nebo popis", oninput: (e) => { flt.q = e.target.value; apply(); } }));
    const od = UI.input({ placeholder: "D. M. RRRR", "aria-label": "Od", onchange: (e) => { const d = U.parseCz(e.target.value); flt.od = d || ""; if (d) e.target.value = U.fmtDate(flt.od); apply(); } });
    const doo = UI.input({ placeholder: "D. M. RRRR", "aria-label": "Do", onchange: (e) => { const d = U.parseCz(e.target.value); flt.do = d || ""; if (d) e.target.value = U.fmtDate(flt.do); apply(); } });
    const count = h("div", { class: "muted body-sm", "aria-live": "polite" }, "");
    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Transakční protokol", rowKey: (r) => r.id, empty: { text: "Žádný záznam neodpovídá filtru.", icon: "history" }, sortKey: "ts", sortDir: -1, columns: [
      { key: "ts", label: "Časové razítko", val: (r) => r.ts, render: (r) => h("span", { class: "mono nowrap" }, U.fmtDateTime(r.ts, true)) },
      { key: "user", label: "Uživatel a role", val: (r) => nameOf(r.userId), render: (r) => h("div", null, h("div", { style: { fontWeight: 600 } }, nameOf(r.userId)), h("div", { class: "muted body-sm" }, roleOf(r.userId))) },
      { key: "typ", label: "Typ události", render: (r) => typBadge(r.typ, r.vysledek) },
      { key: "entita", label: "Entita (ČJ / spis)", render: (r) => entityLink(r.entita) },
      { key: "popis", label: "Detail změny / popis operace", render: (r) => h("span", { style: { display: "block", maxWidth: "46ch" } }, r.popis) },
      { key: "vysledek", label: "Výsledek", render: (r) => h("span", { class: "badge plain " + (r.vysledek === "Úspěch" ? "b-ok" : "b-danger") }, r.vysledek === "Úspěch" ? ic("checkCircle") : ic("ban"), r.vysledek) }
    ] });
    function filtered() {
      const f = U.fold(flt.q);
      return rows().filter((r) => (!flt.user || r.userId === flt.user) && (!flt.typ || r.typ === flt.typ) && (!flt.od || r.ts.slice(0, 10) >= flt.od) && (!flt.do || r.ts.slice(0, 10) <= flt.do) && (!f || U.fold(r.entita + " " + r.popis).indexOf(f) >= 0));
    }
    function apply() { const r = filtered(); tbl.setRows(r); count.textContent = "Zobrazeno " + r.length + " ze " + total + " vyfiltrovaných záznamů"; }
    apply();

    const exportCsv = () => { const r = filtered(); C.csv("transakcni_protokol.csv", [["ID", "Časové razítko", "Uživatel", "Role", "Typ", "Entita", "Popis", "Výsledek", "Hash"]].concat(r.map((x) => [x.id, x.ts, nameOf(x.userId), roleOf(x.userId), x.typ, x.entita, x.popis, x.vysledek, x.hash]))); UI.toast("Exportováno " + r.length + " záznamů (CSV).", "ok"); };
    const exportXml = () => {
      const r = filtered().slice().reverse();
      const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<transakcniProtokol vygenerovano="' + st.nowIso() + '" pocet="' + r.length + '" headHash="' + st.state.logHeadHash + '">\n' + r.map((x) => '  <zaznam id="' + x.id + '" cas="' + x.ts + '" hash="' + x.hash + '" predchoziHash="' + x.prev + '">\n    <uzivatel role="' + U.xmlEsc(roleOf(x.userId)) + '">' + U.xmlEsc(nameOf(x.userId)) + '</uzivatel>\n    <typ>' + U.xmlEsc(x.typ) + '</typ>\n    <entita>' + U.xmlEsc(x.entita) + '</entita>\n    <popis>' + U.xmlEsc(x.popis) + '</popis>\n    <vysledek>' + U.xmlEsc(x.vysledek) + '</vysledek>\n  </zaznam>').join("\n") + "\n</transakcniProtokol>\n";
      U.download("transakcni_protokol.xml", "application/xml", xml); UI.toast("Exportováno " + r.length + " záznamů (XML).", "ok");
    };
    const kpi = (lbl, big, hint, deco, cls) => h("div", { class: "card kpi" }, h("div", null, h("div", { class: "lbl" }, lbl), h("div", { class: "val " + (cls || "") }, big), h("div", { class: "hint muted" }, hint)), deco);
    const pctOk = total ? ((okN / total) * 100).toFixed(2).replace(".", ",") : "100";
    return {
      crumbs: [{ label: "Transakční protokol" }],
      node: h("div", { class: "page" },
        h("div", { class: "page-head" }, h("div", null, h("div", { class: "row" }, h("span", { class: "badge b-primary" }, "AUDITNÍ STOPA ESSL"), h("span", { class: "muted body-sm" }, "NSESSS § 4.3")), h("h1", { class: "h-lg", style: { marginTop: "6px" } }, "Transakční protokol"), h("p", { class: "sub body-sm" }, ic("shieldCheck"), " Neměnná auditní stopa – záznamy jsou řetězeny kryptografickým otiskem SHA-256. Úpravy a mazání jsou systémem blokovány.")), h("div", { class: "tools" }, UI.btn("Exportovat protokol (CSV)", { icon: "download", kind: "primary", onClick: exportCsv }), UI.btn("Exportovat XML", { icon: "code", onClick: exportXml }))),
        h("div", { class: "grid g-4" },
          kpi("Celkem záznamů", U.num(total), "+" + last24 + " dnes", spark(days), ""),
          kpi("Ověřené operace", pctOk + " %", U.num(okN) + " úspěšných", null, ""),
          kpi("Blokované pokusy", String(blocked), "Neoprávněný přístup / skartace", h("div", { class: "avatar-sm", style: { background: "var(--danger-bg)", color: "#fff" } }, ic("shieldX")), "warn-text"),
          h("div", { class: "card kpi" }, h("div", { class: "stack", style: { gap: "4px" } }, integBox, h("div", { class: "row" }, verifyBtn, tamperBtn)), h("div", { class: "avatar-sm", style: { background: "var(--surface-3)", color: "var(--text)" } }, ic("lock")))),
        h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("filter"), "Filtrování záznamů"), UI.btn("Vymazat filtry", { sm: true, kind: "ghost", onClick: () => E.router.refresh() })),
          h("div", { class: "filters" }, UI.field("Uživatel / role", userSel), UI.field("Entita (ČJ / spisová značka)", q), UI.field("Typ události", typSel), UI.field("Od (D. M. RRRR)", od), UI.field("Do (D. M. RRRR)", doo))),
        h("section", { class: "card" }, tbl.el, h("div", { class: "pager", style: { borderTop: 0, paddingTop: 0 } }, count)))
    };
  }
  E.pages.protokol = { render };
})(window.ESSL);
