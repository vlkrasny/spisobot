/* Spisovna: kandidáti s uplynulou skartační lhůtou, konflikty režimů, pozastavení, externí spouštěcí události. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n, c) => E.icon(n, c);

  function konfliktDialog(row) {
    const s = row.e;
    const items = D.conflictOf(s);
    if (!items) { UI.toast("Konflikt již byl vyřešen.", "info"); return; }
    const res = D.computeConflict(s, items);
    const tbl = h("table", { class: "tbl" }, h("thead", null, h("tr", null, ["Zdroj režimu", "Skartační režim", "Rok vyřazení"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", null, items.map((it) => { const trig = it.kind === "spis" ? it.e : s; const rk = D.rokVyrazeniRezim(it.r, "spis", trig); return h("tr", null, h("td", null, it.zdroj), h("td", null, UI.rezimChipOf(it.r), " ", h("span", { class: "muted body-sm" }, it.r.udalost)), h("td", null, rk || "po spuštění události")); })));
    const can = R.can("skartace.manage");
    UI.modal({ title: "Konflikt skartačních režimů – " + s.znacka, size: "wide", body: [h("p", null, s.nazev), UI.banner("info", "Pravidlo vyhodnocení (6.1.8)", "Má-li některá z entit znak A, výsledkem je A; jinak S. Rok vyřazení je nejvzdálenější z roků vypočtených jako rok spuštění lhůty + lhůta + 1."), h("div", { class: "table-wrap card" }, tbl),
      res.deferred ? UI.banner("warn", "Výsledek zatím nelze určit", "Některý z režimů čeká na externí spouštěcí událost.") : h("div", { class: "person-card" }, ic("checkCircle", "ok-text"), h("div", { class: "grow" }, h("div", null, "Výsledný režim: ", h("strong", null, res.znak + " / " + res.lhuta + " let"), ", rok vyřazení ", h("strong", null, String(res.rokVyrazeni))), h("div", { class: "muted body-sm" }, "Určující zdroj: " + res.vitez))),
      !can ? UI.banner("warn", "Pouze pro čtení", R.denyReason("skartace.manage")) : null],
    buttons: [{ label: "Zavřít", value: null }, { label: "Potvrdit výsledek", kind: "primary", icon: "gavel", disabled: !can || res.deferred, onClick: () => { const r = D.resolveConflict(s.id); if (!UI.result(r, "Konflikt byl vyřešen; výsledek " + (r.vysledek ? r.vysledek.znak : "") + " / rok " + (r.vysledek ? r.vysledek.rokVyrazeni : "") + ".")) return false; C.reload(); } }] });
  }

  /* Zařazení vybraných kandidátů do návrhu zvoleného skartačního řízení (jen ve stavu 0) nebo nového řízení. */
  function zaradDoNavrhu(keys) {
    const prep = D.rizeniList().filter((x) => x.stav === 0).sort((a, b) => U.collator.compare(b.id, a.id));
    const opts = prep.map((x) => ({ v: x.id, l: x.id + (x.popis ? " – " + x.popis : "") + " (" + x.polozky.length + " položek)" })).concat([{ v: "__nove", l: "Založit nové skartační řízení" }]);
    const sel = UI.select(opts, opts[0].v);
    const popis = UI.input({ placeholder: "Popis nového řízení (nepovinné)" });
    const popisField = UI.field("Popis nového řízení", popis);
    const sync = () => { popisField.style.display = sel.value === "__nove" ? "" : "none"; };
    sel.addEventListener("change", sync); sync();
    UI.modal({ title: "Zařadit do návrhu skartačního řízení", size: "narrow", body: [h("p", null, "Vybraných kandidátů: ", h("strong", null, String(keys.length)), ". Výběr dokumentů do návrhu lze měnit pouze v řízení ve stavu 0 (Příprava návrhu)."), UI.field("Skartační řízení", sel), popisField],
      buttons: [{ label: "Zrušit", value: null }, { label: "Zařadit", kind: "primary", icon: "listPlus", onClick: () => {
        let rid = sel.value;
        if (rid === "__nove") { const nr = D.novyRizeni(popis.value); if (!UI.result(nr)) return false; rid = nr.id; }
        const res = D.zaradDoNavrhu(rid, keys);
        if (!UI.result(res)) return false;
        const bad = res.odmitnuto.map((o) => o.ident + ": " + o.duvod);
        UI.toast("Do návrhu " + rid + " zařazeno: " + res.pridano.length + (bad.length ? ", odmítnuto: " + bad.length : "") + ".", bad.length ? "warn" : "ok");
        if (bad.length) UI.modal({ title: "Odmítnuté položky (" + bad.length + ")", body: [h("ul", null, bad.map((b) => h("li", null, b)))], buttons: [{ label: "Zavřít", kind: "primary" }] });
        C.reload();
      } }] });
  }

  function render() {
    const bezi = D.rizeniBezi();
    const priprava = bezi.filter((x) => x.stav === 0).length;
    const can = R.can("skartace.manage");
    const kand = D.kandidati();
    const filt = { v: "all" };
    const selKeys = () => Array.from(tbl.selected);
    const counts = { all: kand.length, pripraveno: kand.filter((k) => k.stav === "pripraveno").length, konflikt: kand.filter((k) => k.stav === "konflikt").length, pozastaveno: kand.filter((k) => k.stav === "pozastaveno").length, vlozeno: kand.filter((k) => k.stav === "vlozeno").length };
    const selCount = h("span", { class: "label-md muted" }, "Vybráno: 0");
    const whyIns = !can ? R.denyReason("skartace.manage") : "";

    const statBadge = (c) => {
      if (c.stav === "pripraveno") return h("span", { class: "badge b-ok" }, ic("checkCircle"), "Připraveno");
      if (c.stav === "vlozeno") return h("span", { class: "badge b-info", title: "Skartační řízení " + c.rizeniId }, ic("listPlus"), "V návrhu " + c.rizeniId.replace("SKART-", ""));
      if (c.stav === "pozastaveno") return h("span", { class: "badge b-warn" }, ic("pause"), "Pozastaveno");
      return h("span", { class: "badge b-danger" }, ic("alertCircle"), c.konfliktText);
    };
    const tbl = UI.table({ rows: kand, pageSize: 10, caption: "Kandidáti s uplynulou skartační lhůtou", selectable: true, rowKey: (c) => c.key, rowLabel: (c) => c.ident, isSelectable: (c) => c.stav === "pripraveno", onSelect: (s) => { selCount.textContent = "Vybráno: " + s.size; },
      empty: { text: "Žádní kandidáti v této skupině.", icon: "archive" },
      columns: [
        { key: "ident", label: "Spisová značka / ČJ", val: (c) => c.ident, render: (c) => (c.kind === "spis" ? UI.spisLink(c.e) : UI.docLink(c.e)) },
        { key: "nazev", label: "Název", val: (c) => (c.pristup === "identifikace" ? "" : c.nazev), render: (c) => (c.pristup === "identifikace" ? h("span", { class: "muted" }, "(omezený přístup)") : c.nazev) },
        { key: "label", label: "Skartační znak a lhůta", render: (c) => h("span", { class: "chip regime" }, c.label) },
        { key: "lhutaDo", label: "Datum uplynutí lhůty", render: (c) => U.fmtDate(c.lhutaDo) },
        { key: "stav", label: "Stav / konflikt", val: (c) => c.stav, render: statBadge },
        { key: "akce", label: "Akce", sort: false, render: (c) => {
          if (c.stav === "konflikt") return UI.btn("Vyřešit", { icon: "gavel", sm: true, onClick: () => konfliktDialog(c) });
          if (c.stav === "pozastaveno") return UI.btn("Zrušit pozastavení", { icon: "play", sm: true, disabled: !can || !!c.e.pozastaveni.zdroj, title: !can ? R.denyReason("skartace.manage") : c.e.pozastaveni.zdroj ? "Pozastavení vzniklo na nadřazené entitě." : "", onClick: async () => { const d = await UI.askReason({ title: "Zrušit pozastavení " + c.ident, label: "Důvod zrušení", okLabel: "Zrušit pozastavení", icon: "play" }); if (d && UI.result(D.zrusPozastaveni(c.key, d), "Pozastavení bylo zrušeno.")) C.reload(); } });
          if (c.stav === "pripraveno") return UI.btn("Pozastavit", { icon: "pause", sm: true, disabled: !can, title: !can ? R.denyReason("skartace.manage") : "", onClick: () => pozastav([c.key]) });
          return null;
        } }
      ] });
    function applyFilter() { tbl.setRows(filt.v === "all" ? kand : kand.filter((k) => k.stav === filt.v)); }
    async function pozastav(keys) {
      const d = await UI.askReason({ title: "Pozastavit skartační operaci", text: "Pozastavení se šíří na dceřiné entity a pevné odkazy a blokuje zařazení do návrhu i znepřístupnění (" + keys.length + " položek).", label: "Důvod pozastavení", okLabel: "Pozastavit", icon: "pause", placeholder: "Např. probíhající soudní spor" });
      if (!d) return;
      const res = D.pozastavit(keys, d);
      if (UI.result(res, "Pozastaveno entit: " + res.celkem + ".")) C.reload();
    }
    const seg = h("div", { class: "seg", role: "group", "aria-label": "Filtrovat podle stavu" });
    [["all", "Vše"], ["pripraveno", "Připraveno"], ["konflikt", "Konflikt"], ["pozastaveno", "Pozastaveno"], ["vlozeno", "V návrhu"]].forEach(([v, l]) => { if (v === "vlozeno" && !counts.vlozeno) return; const b = h("button", { type: "button", "aria-pressed": v === "all" ? "true" : "false", onclick: () => { filt.v = v; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); applyFilter(); } }, l + " (" + counts[v] + ")"); seg.appendChild(b); });


    const insBtn = UI.btn("Zařadit do návrhu", { icon: "listPlus", kind: "primary", disabled: !!whyIns, title: whyIns, onClick: () => { const k = selKeys(); if (!k.length) { UI.toast("Vyberte v tabulce alespoň jednoho kandidáta ve stavu „Připraveno“.", "warn"); return; } zaradDoNavrhu(k); } });

    const confBanner = counts.konflikt ? UI.banner("danger", counts.konflikt + " " + U.plural(counts.konflikt, "spis má", "spisy mají", "spisů má") + " konflikt skartačních režimů mezi vloženými dokumenty – vyžaduje posouzení", "Upozornění: znepřístupněné entity se běžným rolím jeví jako zničené. Konfliktní položky nelze automaticky zařadit do návrhu bez rozhodnutí posuzovatele.", UI.btn("Zobrazit konflikty (" + counts.konflikt + ")", { onClick: () => { filt.v = "konflikt"; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x.textContent.indexOf("Konflikt") === 0 ? "true" : "false")); applyFilter(); } })) : null;

    const cekajici = D.cekajiciNaUdalost();
    const cek = cekajici.length ? UI.card("Čekají na externí spouštěcí událost (" + cekajici.length + ")", "clock", h("div", { class: "list-card" }, cekajici.map((x) => h("div", { class: "person-card" }, h("div", { class: "grow" }, h("div", null, UI.spisLink(x.e), " ", x.e.nazev), h("div", { class: "muted body-sm" }, "Režim " + D.rezimLong(x.rezim))), UI.btn("Zaznamenat událost", { icon: "calendar", sm: true, disabled: !can, title: !can ? R.denyReason("skartace.manage") : "", onClick: () => {
      const dt = UI.dateIn({ max: st.today() }); const pop = UI.input({ placeholder: "Např. smlouva skončila dohodou" });
      UI.modal({ title: "Externí spouštěcí událost – " + x.e.znacka, size: "narrow", body: [UI.field("Datum nastání události", dt, { req: true }), UI.field("Popis", pop)], buttons: [{ label: "Zrušit", value: null }, { label: "Zaznamenat", kind: "primary", onClick: () => { if (!UI.result(D.zadejExterniUdalost(x.key, dt.value, pop.value), "Událost byla zaznamenána; rok vyřazení " + D.rokVyrazeni(x.e) + ".")) return false; C.reload(); } }] });
    } }))))) : null;

    const pauseBtn = UI.btn("Pozastavit operaci", { icon: "pause", kind: "warn", disabled: !can, title: !can ? R.denyReason("skartace.manage") : "Pozastaví skartační operaci u vybraných kandidátů", onClick: () => { const k = selKeys(); if (!k.length) { UI.toast("Vyberte v tabulce kandidátů alespoň jednu položku, nebo použijte tlačítko „Pozastavit“ u řádku.", "warn"); return; } pozastav(k); } });

    /* Spisy předané do spisovny a spisy ve spisovně (stavy Předán do spisovny, Ve spisovně). */
    const predane = D.spisyPredane(), veSpisovne = D.spisyVeSpisovne();
    const canPrevzit = R.can("spis.prevzit");
    const kdoKdy = (x) => (x ? U.fmtDate(x.datum) + " (" + st.userName(x.uzivatelId) + ")" : "–");
    const vratBtn = (s) => { const why = D.whyNotVratit(s); return UI.btn(s.stav === "predana" ? "Zrušit předání" : "Vrátit", { icon: "rotate", sm: true, disabled: !!why, title: why, onClick: () => C.vratZeSpisovnyDialog(s, () => C.reload()) }); };
    const predaneCard = h("section", { class: "card" }, h("div", { class: "card-head" }, h("div", { class: "row" }, h("h2", null, "Předané spisy čekající na převzetí"), h("span", { class: "chip" }, String(predane.length)))),
      UI.table({ rows: predane, pageSize: 10, caption: "Spisy předané do spisovny", rowKey: (s) => s.id, empty: { text: "Žádný spis nečeká na převzetí.", icon: "archive" }, columns: [
        { key: "znacka", label: "Spisová značka", val: (s) => s.znacka, render: (s) => UI.spisLink(s) },
        { key: "nazev", label: "Název", val: (s) => s.nazev, render: (s) => s.nazev },
        { key: "predano", label: "Předáno", sort: false, render: (s) => kdoKdy(s.spisovna && s.spisovna.predano) },
        { key: "label", label: "Skartační znak a lhůta", sort: false, render: (s) => h("span", { class: "chip regime" }, D.rezimView(s).label) },
        { key: "akce", label: "Akce", sort: false, render: (s) => h("div", { class: "row" }, UI.btn("Převzít", { icon: "checkCircle", kind: "primary", sm: true, disabled: !canPrevzit, title: canPrevzit ? "" : R.denyReason("spis.prevzit"), onClick: () => C.prevezmiSpisDialog(s, () => C.reload()) }), vratBtn(s)) }
      ] }).el);
    const veSpisovneCard = h("section", { class: "card" }, h("div", { class: "card-head" }, h("div", { class: "row" }, h("h2", null, "Spisy ve spisovně"), h("span", { class: "chip" }, String(veSpisovne.length)))),
      UI.table({ rows: veSpisovne, pageSize: 8, caption: "Spisy ve spisovně", rowKey: (s) => s.id, empty: { text: "Ve spisovně zatím nejsou žádné spisy.", icon: "archive" }, columns: [
        { key: "znacka", label: "Spisová značka", val: (s) => s.znacka, render: (s) => UI.spisLink(s) },
        { key: "nazev", label: "Název", val: (s) => s.nazev, render: (s) => s.nazev },
        { key: "umisteni", label: "Umístění ve spisovně", val: (s) => (s.spisovna || {}).umisteni || "", render: (s) => (s.spisovna || {}).umisteni || "–" },
        { key: "prevzato", label: "Převzato", sort: false, render: (s) => kdoKdy(s.spisovna && s.spisovna.prevzato) },
        { key: "label", label: "Skartační znak a lhůta", sort: false, render: (s) => h("span", { class: "chip regime" }, D.rezimView(s).label) },
        { key: "akce", label: "Akce", sort: false, render: (s) => vratBtn(s) }
      ] }).el);
    const rizeniLink = h("a", { class: "btn btn-secondary", href: "#/skartace" }, ic("gavel"), h("span", null, "Přejít na skartační řízení"));

    return {
      crumbs: [{ label: "Spisovna" }],
      node: h("div", { class: "page" },
        h("section", { class: "card card-pad row between" }, h("div", null, h("div", { class: "row" }, h("span", { class: "badge b-primary plain" }, ic("archive"), "Spisovna"), h("span", { class: "muted body-sm" }, "Pracovník spisovny a posuzovatel skartační operace")), h("h1", { class: "h-lg", style: { marginTop: "6px" } }, "Spisovna")),
          h("div", { class: "row" }, h("div", { class: "note" }, ic("info"), h("div", null, "Pozastavení blokuje zařazení do návrhu a znepřístupnění.")), pauseBtn)),
        !can ? UI.banner("info", "Zobrazení pouze pro čtení", "Skartační operace (pozastavení, zařazení do návrhu) smí provádět pouze role Posuzovatel skartační operace. Spisy do spisovny přebírá a vrací role Pracovník spisovny.") : null,
        UI.banner("info", "Probíhající skartační řízení: " + bezi.length + " (v přípravě návrhu, tedy ve stavu 0: " + priprava + ")", "Kandidáty lze zařadit do návrhu pouze v řízení ve stavu 0 (Příprava návrhu), případně založit nové řízení. Seznam řízení, jejich průběh, balíčky a vyřazení najdete na samostatné stránce.", rizeniLink),
        confBanner,
        predaneCard,
        veSpisovneCard,
        h("section", { class: "card" }, h("div", { class: "card-head" }, h("div", { class: "row" }, h("h2", { title: "Kandidátem je spis až ve stavu Ve spisovně. Dokument se samostatně neuzavírá, jde do řízení se spisem." }, "Kandidáti s uplynulou skartační lhůtou"), seg), h("div", { class: "row" }, selCount, insBtn)), tbl.el),
        cek)
    };
  }
  E.pages.spisovna = { render };
})(window.ESSL);



