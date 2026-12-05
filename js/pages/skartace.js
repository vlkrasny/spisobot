/* Skartační řízení: stavy 0–8 a Chyba, balíčky (SIP), seznamy od archivu, vyřazení. Postup vychází z skartacni-rizeni-SKILL.md. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n, c) => E.icon(n, c);

  /* ---------- generování ukázkového seznamu od archivu (simulace archivu) ---------- */
  function operaceDialog(r, hotovo) {
    const rows = D.vychoziOperace(r.id);
    const sels = rows.map((x) => UI.select(D.OPERACE.map((o) => ({ v: o, l: o })), x.operace, { "aria-label": "Operace pro " + x.ident }));
    const tbl = h("table", { class: "tbl" }, h("thead", null, h("tr", null, ["Značka / ČJ", "Název", "Znak", "Operace (rozhodnutí archivu)"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", null, rows.map((x, i) => h("tr", null, h("td", { class: "mono" }, x.ident), h("td", null, x.nazev), h("td", null, x.znak), h("td", null, sels[i])))));
    UI.modal({ title: "Vygenerovat ukázkový seznam – rozhodnutí archivu", size: "wide", body: [
      h("p", null, "Ukázkový seznam simuluje rozhodnutí archivu a vznikne jako XML (nsesss:Seznam). Skutečné rozhodnutí dodá archiv. Výchozí operace: skartační znak A → vybrat za archiválii, S → zničit. Operace lze změnit."),
      h("div", { class: "table-wrap card" }, tbl),
      h("div", { class: "note" }, ic("info"), h("div", null, "Modelová data jsou fiktivní. Identifikátor archivu a skartačního řízení jsou vymyšlené."))],
    buttons: [{ label: "Zrušit", value: null }, { label: "Vygenerovat seznam", kind: "primary", icon: "fileText", onClick: () => {
      const ops = {}; rows.forEach((x, i) => { ops[x.key] = sels[i].value; });
      const res = D.generujSeznam(r.id, ops);
      if (!UI.result(res, null)) return false;
      hotovo(res);
    } }] });
  }

  /* Stáhne ukázkový seznam, který by vrátil archiv (výchozí operace; vlastní operace nabízí dialog „Vložit seznam“). */
  function stahniUkazkovySeznam(r) {
    const res = D.generujSeznam(r.id, {});
    if (!UI.result(res, null)) return;
    U.download("seznam-" + E.sip.zipSoubor(r.id) + (res.mode === "rozhodnuti" ? "-rozhodnuti" : "-prejimka") + ".xml", "text/xml", res.xml + "\n");
    UI.toast("Ukázkový seznam od archivu byl stažen (entit: " + res.entit + "). Lze jej vložit tlačítkem „Vložit seznam“ (Načíst ze souboru…).", "ok");
  }

  /* ---------- dialog „Vložit seznam“ (jen stavy 3 a 6) ---------- */
  function vlozSeznamDialog(r) {
    if (!R.can("skartace.manage")) { UI.toast(R.denyReason("skartace.manage"), "err"); return; }
    if (r.stav !== 3 && r.stav !== 6) { UI.toast("Tlačítko „Vložit seznam“ je dostupné pouze ve stavech 3 a 6.", "warn"); return; }
    const rozhodnuti = r.stav === 3;
    const ta = h("textarea", { class: "textarea", rows: 8, "aria-label": "Seznam", style: { fontFamily: "var(--font-mono)" }, placeholder: rozhodnuti ? "XML (nsesss:Seznam) nebo řádky:\nSP-2019/00412;vybrat za archiválii\nSP-2018/01104;zničit" : "XML (nsesss:Seznam) nebo řádky:\nSP-2019/00412;DA-FIKT-2025-0001" });
    const soubor = h("input", { type: "file", accept: ".xml,.txt,text/xml,text/plain", style: { display: "none" }, "aria-label": "Načíst seznam ze souboru", onchange: () => {
      const f = soubor.files && soubor.files[0]; if (!f) return;
      f.text().then((t) => { ta.value = t.replace(/^\ufeff/, ""); UI.toast("Seznam byl načten ze souboru " + f.name + ".", "ok"); });
      soubor.value = "";
    } });
    const naplnHlavicku = (hl) => { if (hl.identifikatorArchivu) idArch.value = hl.identifikatorArchivu; if (hl.skartacniRizeniId) idSkart.value = hl.skartacniRizeniId; if (hl.prejimkaId) idPrej.value = hl.prejimkaId; };
    const naplnSeznam = (res) => { ta.value = res.xml; naplnHlavicku({ identifikatorArchivu: res.hlavicka.identifikatorArchivu, skartacniRizeniId: res.hlavicka.identifikatorSkartacnihoRizeni, prejimkaId: res.hlavicka.identifikatorPrejimky }); UI.toast("Ukázkový seznam byl vygenerován (entit: " + res.entit + "). Zkontrolujte jej a vložte tlačítkem „Vložit seznam“.", "ok"); };
    const idArch = UI.input({ placeholder: "Dodá archiv (fiktivní v demu), nepovinné", value: "" });
    const idSkart = UI.input({ placeholder: "Např. NA-FIKT-2025/0001 (přidělil archiv)", value: r.archivId || "" });
    const idPrej = UI.input({ placeholder: "Např. PREJ-FIKT-2025-01", value: r.prejimkaId || "" });
    const odu = h("textarea", { class: "textarea", rows: 2, placeholder: "Např. protokol o výběru archiválií č. … (fiktivní)" });
    const box = h("div", { role: "alert" });
    const body = [
      rozhodnuti ? h("p", null, "Seznam s rozhodnutím archivu (příloha č. 4 VMV č. 85/2024) ve formátu XML (", h("code", null, "nsesss:Seznam"), ") nebo jako řádky ", h("code", null, "identifikátor;operace"), ". Entity se párují podle identifikátoru (JID), značky nebo čísla jednacího.")
        : h("p", null, "Potvrzení přejímky po přenosu předávacích balíčků ve formátu XML (", h("code", null, "nsesss:Seznam"), ") nebo jako řádky ", h("code", null, "identifikátor;IdentifikatorDA"), "."),
      h("div", { class: "form-grid" }, UI.field("Identifikátor archivu", idArch), rozhodnuti ? UI.field("Identifikátor skartačního řízení (přidělil archiv)", idSkart, { help: "Zaznamená se u entit s operací „vybrat za archiválii“ nebo „zničit“. Není totéž co interní označení návrhu " + r.id + "." }) : UI.field("Identifikátor přejímky", idPrej)),
      rozhodnuti ? UI.field("Odůvodnění výběru / odkaz na protokol o výběru archiválií", odu, { help: "Zapíše se k rozhodnutí a do transakčního protokolu." }) : null,
      UI.field(rozhodnuti ? "Seznam entit a operací" : "Seznam entit a IdentifikatorDA", ta, { help: rozhodnuti ? "Platné operace: " + D.OPERACE.join(", ") + ". Entity, které nejsou v řízení, se ignorují a nahlásí; seznam bez jediné entity z řízení se odmítne." : "Entity, které nejsou v řízení, se ignorují a nahlásí; seznam bez jediné entity z řízení se odmítne." }),
      box, soubor,
      h("div", { class: "note" }, ic("info"), h("div", null, "Modelová data jsou fiktivní. Skutečný seznam, identifikátory archivu a přejímky dodá archiv; předpis jejich tvaru schéma nestanovuje. Seznam v XML se v prohlížeči neověřuje proti XSD, kontroluje se struktura a hodnoty."))
    ];
    UI.modal({ title: rozhodnuti ? "Vložit seznam – rozhodnutí archivu" : "Vložit seznam – potvrzení přejímky", size: "wide", body,
      buttons: [{ label: "Zrušit", value: null },
        { label: "Načíst ze souboru…", icon: "upload", onClick: () => { soubor.click(); return false; } },
        { label: "Vygenerovat ukázkový seznam (XML)", icon: "fileText", onClick: () => {
          if (rozhodnuti) operaceDialog(r, naplnSeznam);
          else { const res = D.generujSeznam(r.id, {}); if (UI.result(res, null)) naplnSeznam(res); }
          return false;
        } },
        { label: "Stáhnout seznam", icon: "download", onClick: () => {
          const t = ta.value.trim();
          if (!t) { UI.toast("Seznam je prázdný. Nejprve jej vygenerujte nebo vložte.", "warn"); return false; }
          const xml = t.charAt(0) === "<";
          U.download("seznam-" + E.sip.zipSoubor(r.id) + (rozhodnuti ? "-rozhodnuti" : "-prejimka") + (xml ? ".xml" : ".txt"), xml ? "text/xml" : "text/plain", xml ? t + "\n" : t + "\n");
          return false;
        } },
        { label: "Vložit seznam", kind: "primary", icon: "listPlus", onClick: () => {
          U.clear(box);
          const res = D.vlozSeznam(r.id, ta.value, { identifikatorArchivu: idArch.value, skartacniRizeniId: idSkart.value, prejimkaId: idPrej.value, odovodneni: odu.value });
          if (!res.ok) {
            box.appendChild(UI.banner("danger", res.error, null));
            const list = (res.chyby || []).concat((res.ignorovano || []).map((x) => "Ignorováno: " + x));
            if (list.length) box.appendChild(h("ul", { class: "body-sm" }, list.map((x) => h("li", null, x))));
            return false;
          }
          const zpravy = ["Přijato entit: " + res.prijato + (res.ignorovano.length ? ", ignorováno: " + res.ignorovano.length : "") + "."];
          if (res.mode === "rozhodnuti" && res.noveStav === 4) zpravy.push("Řízení pokračuje do stavu 4 (Výběr archiválií).");
          else if (res.mode === "rozhodnuti" && res.chybi) zpravy.push("Rozhodnutí stále chybí u " + res.chybi + " položek.");
          else if (res.mode === "rozhodnuti") zpravy.push("Všechny dokumenty mají operaci „zničit“, lze je vyřadit rovnou (bez stavů 4–6).");
          else if (res.chybi) zpravy.push("IdentifikatorDA stále chybí u " + res.chybi + " položek.");
          else zpravy.push("Přejímka je potvrzena u všech předávaných entit, lze provést vyřazení.");
          UI.toast(zpravy.join(" "), res.ignorovano.length ? "warn" : "ok");
          if (res.ignorovano.length) UI.modal({ title: "Ignorované položky seznamu (" + res.ignorovano.length + ")", body: [h("p", null, "Tyto entity nejsou v řízení a byly ignorovány:"), h("ul", null, res.ignorovano.map((x) => h("li", null, x)))], buttons: [{ label: "Zavřít", kind: "primary" }] });
          C.reload();
        } }] });
  }

  /* ---------- posun řízení ---------- */
  async function posunDialog(r) {
    const nx = D.rizeniDalsi(r.id);
    const sim = nx.chybaMozna ? UI.check("Simulovat chybu generování (demo): řízení přejde do stavu Chyba", {}) : null;
    const popisy = {
      predat: "Návrh bude sestaven. Výběr dokumentů už nepůjde měnit (výběr lze měnit jen ve stavu 0). Dokumenty se označí jako zařazené do výběru.",
      generujSR: "Pro každou entitu v návrhu se vygeneruje jeden balíček (SIP): METS s metadaty NSESSS a transakčními protokoly, pouze metadata bez souborů komponent. Balíčky půjde stáhnout jako ZIP. Po dokončení řízení přejde do stavu 3 (Seznam), při chybě do stavu Chyba.",
      generujPR: "Předávací balíček vznikne jen pro entity, které archiv vybral za archiválii. Obsahuje metadata a soubory komponent (SIZE a SHA-256 ze skutečných bajtů). Spisobot originální soubory neukládá, proto jsou v balíčku ukázkové zástupné soubory s fiktivním obsahem. Balíčky půjde stáhnout jako ZIP. Po dokončení řízení přejde do stavu 6, při chybě do stavu Chyba.",
      vyradit: r.stav === 3 ? "Všechny dokumenty mají operaci „zničit“, proto se vyřadí rovnou ze stavu 3 (bez stavů 4–6). Jde o modelové zjednodušení ke schválení zadavatelem. Akci nelze vrátit zpět." : "Entity budou zničeny nebo předány archivu. V systému zůstane pouze hlavička metadat. Akci nelze vrátit zpět.",
      odeslat: "Výsledek skartačního řízení bude odeslán a řízení se uzavře. V demu se odeslání pouze zapíše do historie.",
      zpet: "Řízení se vrátí do stavu " + nx.cil + " a generování balíčků bude možné spustit znovu."
    };
    const ok = await new Promise((res) => UI.modal({ title: nx.label, size: "narrow", onClose: (v) => res(v === true), body: [h("p", null, popisy[nx.id] || "Řízení bude posunuto do dalšího stavu."), sim],
      buttons: [{ label: "Zrušit", value: false }, { label: nx.label, kind: nx.id === "vyradit" ? "danger-solid" : "primary", icon: "arrowRight", value: true }] }));
    if (!ok) return;
    const chyba = !!(sim && sim.querySelector("input").checked);
    const res = D.rizeniPosun(r.id, { chyba });
    if (!UI.result(res, null)) return;
    if (res.chyba) UI.toast("Generování SIP skončilo chybou: " + res.popis, "err");
    else UI.toast("Řízení je ve stavu " + r.stav + " – " + D.RIZENI_STAVY[r.stav] + ".", "ok");
    C.reload();
  }

  const OP_BADGE = { "vybrat za archiválii": ["b-ok", "Vybrat za archiválii"], "zničit": ["b-closed", "Zničit"], "předložit k výběru": ["b-warn", "Předložit k výběru"], "vyřadit z výběru": ["b-danger", "Vyřadit z výběru"] };

  function detailBody(r) {
    const can = R.can("skartace.manage");
    const nx = D.rizeniDalsi(r.id);
    const whyList = !can ? R.denyReason("skartace.manage") : r.chyba ? "Řízení je ve stavu Chyba." : r.stav !== 3 && r.stav !== 6 ? "Vložit seznam lze pouze ve stavech 3 a 6." : "";
    const posunBtn = UI.btn(nx.label, { icon: nx.chyba || nx.id === "zpet" ? "rotate" : "arrowRight", kind: "primary", disabled: !can || nx.disabled, title: !can ? R.denyReason("skartace.manage") : nx.reason, onClick: () => posunDialog(r) });
    const stahBtn = (r.stav === 3 || r.stav === 6) ? UI.btn("Stáhnout ukázkový seznam", { icon: "download", kind: "secondary", disabled: !can || !!r.chyba, title: !can ? R.denyReason("skartace.manage") : r.chyba ? "Řízení je ve stavu Chyba." : (r.stav === 3 ? "Ukázkový (fiktivní) seznam s rozhodnutím archivu, jaký by vrátil archiv. Vlastní operace lze zvolit v dialogu Vložit seznam." : "Ukázkový (fiktivní) seznam s potvrzením přejímky (IdentifikatorDA), jaký by vrátil archiv."), onClick: () => stahniUkazkovySeznam(r) }) : null;
    const insBtn = UI.btn("Vložit seznam", { icon: "listPlus", kind: "secondary", disabled: !!whyList, title: whyList, onClick: () => vlozSeznamDialog(r) });

    /* stepper */
    const stepper = h("ol", { class: "stepper", "aria-label": "Stavy skartačního řízení" }, D.RIZENI_STAVY.map((t, i) => {
      const prechod = i === 2 || i === 5;
      const aktivni = i === r.stav;
      return h("li", { class: "step " + (i < r.stav ? "done" : aktivni ? "active" : "") + (aktivni && r.chyba ? " has-error" : ""), "aria-current": aktivni ? "step" : null },
        h("div", { class: "n" }, h("span", null, aktivni ? i + " (Aktivní)" : String(i)), ic(i < r.stav ? "checkCircle" : aktivni ? (r.chyba ? "alertCircle" : "play") : "circle")),
        h("div", { class: "t" }, t, prechod ? h("div", { class: "muted body-sm" }, "přechodový") : null));
    }));
    const chybaBanner = r.chyba ? UI.banner("danger", "Stav Chyba: generování ze stavu " + r.chyba.z + " selhalo", r.chyba.popis + " Řízení se vrátí do stavu " + (r.chyba.z === 2 ? 1 : 3) + " a generování lze spustit znovu.") : null;
    const ids = h("div", { class: "row", style: { gap: "var(--sp-lg)" } },
      h("span", { class: "muted body-sm" }, "Interní označení návrhu: ", h("strong", { style: { color: "var(--text)" } }, r.id)),
      h("span", { class: "muted body-sm" }, "Identifikátor skartačního řízení (přidělil archiv): ", h("strong", { style: { color: "var(--text)" } }, r.archivId || "zatím nepřidělen")),
      r.prejimkaId ? h("span", { class: "muted body-sm" }, "Identifikátor přejímky: ", h("strong", { style: { color: "var(--text)" } }, r.prejimkaId)) : null);

    /* návrh */
    const navRows = r.polozky.map((p) => ({ p, e: D.byKey(p.key) })).filter((x) => x.e);
    const navTbl = UI.table({ rows: navRows, noPager: true, rowKey: (x) => x.p.key, caption: "Položky návrhu", empty: { text: r.stav === 0 ? "Návrh zatím neobsahuje žádné položky. Kandidáty vyberte na stránce Spisovna." : "Návrh neobsahuje žádné položky.", icon: "package" }, columns: [
      { key: "id", label: "Značka / ČJ", sort: false, render: (x) => (D.kindOf(x.e) === "spis" ? UI.spisLink(x.e) : UI.docLink(x.e)) },
      { key: "n", label: "Název", sort: false, render: (x) => (D.kindOf(x.e) === "spis" ? x.e.nazev : x.e.vec) },
      { key: "rez", label: "Režim", sort: false, render: (x) => h("span", { class: "chip regime" }, D.rezimView(x.e).label) },
      { key: "op", label: "Operace (rozhodnutí archivu)", sort: false, render: (x) => {
        if (!x.p.operace) return h("span", { class: "muted" }, r.stav >= 3 ? "čeká na rozhodnutí" : "–");
        const b = OP_BADGE[x.p.operace];
        return h("span", { class: "badge " + b[0] + " plain", title: x.p.mimo === "prohlidka" ? "Původce je vyzván k archivní prohlídce; entita není v tomto řízení dále zpracována." : x.p.mimo === "upravaRezimu" ? "Posuzovatel je vyzván k úpravě skartačního režimu; entita není v tomto řízení dále zpracována." : "" }, b[1]);
      } },
      { key: "da", label: "IdentifikatorDA", sort: false, render: (x) => (x.p.idDA ? h("span", { class: "mono" }, x.p.idDA) : h("span", { class: "muted" }, x.p.operace === "vybrat za archiválii" && r.stav >= 6 && r.stav < 7 ? "čeká na přejímku" : "–")) },
      { key: "a", label: "", sort: false, render: (x) => (r.stav === 0 && can ? UI.iconBtn("minusCircle", "Vyjmout " + D.ident(x.e) + " z návrhu", () => { if (UI.result(D.vyjmiZNavrhu(r.id, x.p.key), "Položka byla vyjmuta z návrhu.")) C.reload(); }) : null) }
    ] });
    const mimo = r.polozky.filter((p) => p.mimo);
    const nav = h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", null, ic("package"), "Návrh skartačního řízení", h("span", { class: "chip" }, r.polozky.length + " položek")), r.stav === 0 ? h("span", { class: "muted body-sm" }, "Výběr lze měnit jen ve stavu 0") : null),
      mimo.length ? h("div", { class: "card-pad" }, UI.banner("warn", mimo.length + " " + U.plural(mimo.length, "entita nebyla", "entity nebyly", "entit nebylo") + " v tomto řízení dále zpracováno", "„Předložit k výběru“ znamená výzvu původci k archivní prohlídce, „vyřadit z výběru“ výzvu posuzovateli k úpravě skartačního režimu. Takové entity se nevyřazují a mezi kandidáty se vrací jako „Připraveno“.")) : null,
      navTbl.el);

    /* balíčky */
    const balTable = (rows, caption, pr) => UI.table({ rows, noPager: true, caption, rowKey: (b) => b.id, columns: [
      { key: "id", label: "OBJID", sort: false, render: (b) => h("span", { class: "mono" }, b.id) },
      { key: "ident", label: "Entita", sort: false, render: (b) => b.ident },
      { key: "obsah", label: "Obsah", sort: false, render: (b) => h("span", { class: "body-sm" }, pr ? "Metadata + komponenty (" + b.komponent + " souborů), mets:fileSec" : "Pouze metadata (komponent popsáno: " + b.komponent + "), bez souborů a mets:fileSec") },
      { key: "vel", label: pr ? "Velikost (mets.xml + soubory)" : "Velikost mets.xml", sort: false, render: (b) => (pr && b.velikostMets ? U.bytes(b.velikostMets) + " + " + U.bytes(b.velikost) : U.bytes(b.velikost)) },
      { key: "hash", label: "SHA-256 mets.xml", sort: false, render: (b) => (b.hash ? h("span", { class: "hash", title: b.hash }, b.hash.slice(0, 16) + "…") : "–") },
      { key: "dl", label: "", sort: false, render: (b) => UI.btn("Stáhnout ZIP", { icon: "download", kind: "ghost", sm: true, disabled: !E.sip.maSip(b), title: E.sip.maSip(b) ? "Stáhnout balíček " + b.id + " (mets.xml" + (pr ? " a komponenty" : "") + ")" : "Záznam o balíčku vznikl bez XML (ukázková data). Balíček lze vygenerovat u nového řízení.", onClick: () => E.sip.stahni(b.id + ".zip", E.sip.zipBalicek(b)) }) }
    ] });
    const stahniVse = (list, jmeno) => UI.btn("Stáhnout vše (ZIP)", { icon: "download", kind: "secondary", sm: true, disabled: !list.some(E.sip.maSip), title: list.some(E.sip.maSip) ? "Stáhnout všechny balíčky řízení, každý ve vlastní složce" : "Záznamy o balíčcích vznikly bez XML (ukázková data).", onClick: () => E.sip.stahni(E.sip.zipSoubor(r.id) + "-" + jmeno + ".zip", E.sip.zipBalicky(list)) });
    const srCard = r.balicky && r.balicky.length ? h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", null, ic("package"), "Balíčky pro skartační řízení (SIP)", h("span", { class: "chip" }, r.balicky.length)), h("div", { class: "row" }, h("span", { class: "muted body-sm" }, "Jeden SIP = jedna základní entita"), stahniVse(r.balicky, "balicky-skartacni-rizeni"))),
      h("div", { class: "card-pad" }, h("div", { class: "muted body-sm", style: { marginBottom: "6px" } }, "LABEL: ", h("span", { class: "mono" }, D.LABEL_SR))), balTable(r.balicky, "Balíčky pro skartační řízení", false).el) : null;
    const prCard = r.predavaci && r.predavaci.length ? h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", null, ic("package"), "Předávací balíčky do archivu (SIP)", h("span", { class: "chip" }, r.predavaci.length)), h("div", { class: "row" }, h("span", { class: "muted body-sm" }, "Jen entity vybrané za archiválii"), stahniVse(r.predavaci, "predavaci-balicky"))),
      h("div", { class: "card-pad" }, h("div", { class: "muted body-sm", style: { marginBottom: "6px" } }, "LABEL: ", h("span", { class: "mono" }, D.LABEL_PR))), balTable(r.predavaci, "Předávací balíčky", true).el) : null;

    /* seznamy od archivu */
    const sezCard = r.seznamy && r.seznamy.length ? UI.card("Seznamy od archivu (" + r.seznamy.length + ")", "fileText", UI.table({ rows: r.seznamy.slice().reverse(), noPager: true, caption: "Seznamy od archivu", rowKey: (s) => s.ts, columns: [
      { key: "ts", label: "Vloženo", sort: false, render: (s) => U.fmtDateTime(s.ts) },
      { key: "typ", label: "Druh", sort: false, render: (s) => (s.typ === "rozhodnuti" ? "Rozhodnutí archivu (Operace)" : "Potvrzení přejímky (IdentifikatorDA)") + (s.format ? " – " + s.format : "") },
      { key: "ids", label: "Identifikátory", sort: false, render: (s) => h("span", { class: "body-sm" }, [s.identifikatorArchivu && "archiv: " + s.identifikatorArchivu, s.identifikatorSkartacnihoRizeni && "řízení: " + s.identifikatorSkartacnihoRizeni, s.identifikatorPrejimky && "přejímka: " + s.identifikatorPrejimky].filter(Boolean).join(" · ") || "–") },
      { key: "n", label: "Entit", sort: false, render: (s) => s.entit + (s.ignorovano ? " (ignorováno " + s.ignorovano + ")" : "") },
      { key: "u", label: "Vložil", sort: false, render: (s) => st.userName(s.uzivatelId) },
      { key: "o", label: "Odůvodnění", sort: false, render: (s) => s.odovodneni || "–" }
    ] }).el) : null;

    const hist = UI.card("Průběh řízení", "history", h("div", { class: "card-pad" }, h("ol", { class: "timeline" }, r.historie.slice().reverse().map((x) => h("li", null, h("time", null, U.fmtDateTime(x.ts)), h("div", null, h("div", null, h("span", { class: "chip" }, "Stav " + x.stav + " – " + D.RIZENI_STAVY[x.stav]), x.chyba ? h("span", { class: "badge b-danger", style: { marginLeft: "6px" } }, "Chyba") : null, " ", h("span", { class: "muted" }, st.userName(x.uzivatelId))), h("div", null, x.popis)))))));

    const zrusBtn = r.stav === 0 && !r.polozky.length && can ? UI.btn("Zrušit prázdné řízení", { icon: "trash", kind: "ghost", sm: true, onClick: async () => { if (await UI.confirm({ title: "Zrušit řízení", text: "Prázdné skartační řízení " + r.id + " bude zrušeno.", okLabel: "Zrušit řízení", danger: true, icon: "trash" })) { if (UI.result(D.zrusRizeni(r.id), "Řízení bylo zrušeno.")) C.reload(); } } }) : null;
    return h("div", { class: "detail-pad stack", style: { background: "var(--bg)", gap: "var(--sp-md)" } },
      h("section", { class: "card card-pad stack", style: { gap: "var(--sp-md)" } },
        h("div", { class: "row between" }, h("div", null, h("div", { class: "row" }, h("span", { class: "link mono", style: { fontSize: "14px" } }, r.id), h("span", { class: "badge " + (r.chyba ? "b-danger" : r.stav >= 8 ? "b-closed" : "b-primary plain") }, r.chyba ? "Chyba (ze stavu " + r.chyba.z + ")" : "Stav " + r.stav + ": " + D.RIZENI_STAVY[r.stav])), r.popis ? h("h2", { class: "h-md", style: { marginTop: "4px" } }, r.popis) : null), h("div", { class: "row" }, zrusBtn, stahBtn, insBtn, posunBtn)),
        ids, h("div", null, h("div", { class: "label-md muted", style: { marginBottom: "6px" } }, "Průběh řízení"), stepper),
        h("div", { class: "muted body-sm" }, r.chyba ? "Chyba generování; vraťte se do předchozího stavu." : D.RIZENI_POPIS[r.stav]),
        h("div", { class: "muted body-sm" }, "„Vložit seznam“: stavy 3 a 6 · generování balíčků pro skartační řízení: stav 1 · generování předávacích balíčků: stav 4.")),
      chybaBanner, nav, srCard, prCard, sezCard, hist);
  }

  /* ---------- seznam skartačních řízení ---------- */
  function noveRizeniDialog() {
    const popis = UI.input({ placeholder: "Např. Skartace agendy z roku 2019 (nepovinné)" });
    UI.modal({ title: "Založit skartační řízení", size: "narrow", body: [UI.field("Popis řízení", popis, { help: "Interní označení návrhu se přidělí automaticky." })],
      buttons: [{ label: "Zrušit", value: null }, { label: "Založit řízení", kind: "primary", icon: "plus", onClick: () => {
        const res = D.novyRizeni(popis.value);
        if (!UI.result(res, "Bylo založeno nové skartační řízení.")) return false;
        history.replaceState(null, "", "#/skartace/" + encodeURIComponent(res.id));
        C.reload();
      } }] });
  }

  const KROK = (r) => D.rizeniDalsi(r.id).label;

  function render(ctx) {
    const can = R.can("skartace.manage");
    const kand = D.kandidati();
    const cnt = (s) => kand.filter((k) => k.stav === s).length;
    const all = D.rizeniList().slice().sort((a, b) => U.collator.compare(b.id, a.id));
    const counts = { bezi: all.filter((r) => r.stav < 8).length, konec: all.filter((r) => r.stav >= 8).length, all: all.length };
    const filt = { v: "bezi" };
    let sel = ctx && ctx.param ? ctx.param : null;
    const prvni = (r) => r.historie[0] ? r.historie[0].ts : null;
    const posledni = (r) => (r.historie.length ? r.historie[r.historie.length - 1].ts : null);
    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Skartační řízení", rowKey: (r) => r.id, rowClass: (r) => (r.id === sel ? "sel" : ""), onRow: (r) => select(r.id),
      empty: { text: "Žádná skartační řízení v této skupině.", icon: "gavel" },
      columns: [
        { key: "id", label: "Označení", val: (r) => r.id, render: (r) => h("a", { class: "id", href: "#/skartace/" + encodeURIComponent(r.id), onclick: (e) => { e.preventDefault(); select(r.id); } }, r.id) },
        { key: "popis", label: "Popis", val: (r) => r.popis || "", render: (r) => h("span", { class: "trunc", style: { display: "block", maxWidth: "34ch" }, title: r.popis || "" }, r.popis || "–") },
        { key: "stav", label: "Stav", val: (r) => r.stav, render: (r) => (r.chyba ? h("span", { class: "badge b-danger" }, ic("alertCircle"), "Chyba (ze stavu " + r.chyba.z + ")") : h("span", { class: "badge " + (r.stav >= 8 ? "b-closed" : "b-primary plain") }, r.stav + " – " + D.RIZENI_STAVY[r.stav])) },
        { key: "n", label: "Položek", val: (r) => r.polozky.length, cls: "right", thCls: "right", render: (r) => String(r.polozky.length) },
        { key: "archiv", label: "Identifikátor řízení (archiv)", val: (r) => r.archivId || "", render: (r) => (r.archivId ? h("span", { class: "mono" }, r.archivId) : h("span", { class: "muted" }, "nepřidělen")) },
        { key: "od", label: "Zahájeno", val: (r) => prvni(r) || "", render: (r) => (prvni(r) ? U.fmtDate(prvni(r)) : "–") },
        { key: "zm", label: "Poslední změna", val: (r) => posledni(r) || "", render: (r) => (posledni(r) ? U.fmtDateTime(posledni(r)) : "–") },
        { key: "krok", label: "Další krok", sort: false, render: (r) => h("span", { class: "muted body-sm" }, r.stav >= 8 ? "–" : KROK(r)) }
      ] });
    function apply() { tbl.setRows(filt.v === "all" ? all : all.filter((r) => (filt.v === "bezi" ? r.stav < 8 : r.stav >= 8))); }
    const seg = h("div", { class: "seg", role: "group", "aria-label": "Filtrovat řízení" });
    [["bezi", "Probíhající"], ["konec", "Ukončená"], ["all", "Vše"]].forEach(([v, l]) => {
      const b = h("button", { type: "button", "aria-pressed": v === filt.v ? "true" : "false", onclick: () => { filt.v = v; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); apply(); } }, l + " (" + counts[v] + ")");
      seg.appendChild(b);
    });

    /* Detail se otevírá v dialogu nad seznamem; adresa se přepíše bez opětovného vykreslení stránky. */
    function select(id) { sel = id; history.replaceState(null, "", "#/skartace/" + encodeURIComponent(id)); tbl.redraw(); openDetail(); }
    function openDetail() {
      const r = sel && D.rizeni(sel);
      if (!r) { sel = null; history.replaceState(null, "", "#/skartace"); return; }
      if (r.stav >= 8 && filt.v === "bezi") { filt.v = "all"; U.$$("button", seg).forEach((x, i) => x.setAttribute("aria-pressed", i === 2 ? "true" : "false")); apply(); }
      const id = r.id;
      UI.detail.show("r:" + id, () => detailBody(D.rizeni(id)), { title: "Detail skartačního řízení", onClose: () => { sel = null; history.replaceState(null, "", "#/skartace"); tbl.redraw(); } });
    }
    apply(); tbl.redraw();
    if (sel) openDetail();

    const noveBtn = UI.btn("Založit skartační řízení", { icon: "plus", kind: "primary", disabled: !can, title: !can ? R.denyReason("skartace.manage") : "", onClick: noveRizeniDialog });
    const kandSum = h("section", { class: "card card-pad row between" },
      h("div", { class: "row" }, ic("archive"), h("div", null, h("div", { class: "label-md" }, "Kandidáti s uplynulou skartační lhůtou"), h("div", { class: "muted body-sm" }, "Připraveno: " + cnt("pripraveno") + " · V návrhu: " + cnt("vlozeno") + " · Konflikt: " + cnt("konflikt") + " · Pozastaveno: " + cnt("pozastaveno")))),
      h("a", { class: "btn btn-secondary", href: "#/spisovna" }, ic("archive"), h("span", null, "Přejít na Spisovnu")));

    return {
      crumbs: [{ label: "Skartační řízení" }],
      node: h("div", { class: "page" },
        h("section", { class: "card card-pad row between" }, h("div", null, h("div", { class: "row" }, h("span", { class: "badge b-primary plain" }, ic("gavel"), "Skartační řízení"), h("span", { class: "muted body-sm" }, "Posuzovatel skartační operace")), h("h1", { class: "h-lg", style: { marginTop: "6px" } }, "Skartační řízení")),
          h("div", { class: "row" }, h("div", { class: "note" }, ic("info"), h("div", null, "Detail řízení včetně jeho průběhu otevřete kliknutím na řádek.")), noveBtn)),
        !can ? UI.banner("info", "Zobrazení pouze pro čtení", "Skartační operace smí provádět pouze role Posuzovatel skartační operace. Pro provedení operací je nutné mít přidělenou tuto roli.") : null,
        kandSum,
        h("section", { class: "card" }, h("div", { class: "card-head" }, h("div", { class: "row" }, h("h2", null, ic("gavel"), "Seznam skartačních řízení"), seg)), tbl.el))
    };
  }
  E.pages.skartace = { render };
})(window.ESSL);
