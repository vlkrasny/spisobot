/* Spisy: přehled, detail, vyřízení, uzavření, znovuotevření, soupis dokumentů, křížové odkazy. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);
  const svgNS = "http://www.w3.org/2000/svg";

  function donut(parts) {
    const total = parts.reduce((a, p) => a + p.v, 0) || 1;
    const r = 38, c = 2 * Math.PI * r;
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "donut"); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", parts.map((p) => p.l + ": " + p.v).join(", "));
    let off = 0;
    parts.forEach((p) => {
      const ci = document.createElementNS(svgNS, "circle");
      const len = (p.v / total) * c;
      ["cx:50", "cy:50", "fill:none", "stroke-width:14"].forEach((kv) => { const [k, v] = kv.split(":"); ci.setAttribute(k, v); });
      ci.setAttribute("r", r); ci.setAttribute("stroke", p.c);
      ci.setAttribute("stroke-dasharray", len + " " + (c - len)); ci.setAttribute("stroke-dashoffset", -off);
      ci.setAttribute("transform", "rotate(-90 50 50)");
      svg.appendChild(ci); off += len;
    });
    return svg;
  }

  function whyNot(s, a) {
    if (!R.can("spis.edit")) return R.denyReason("spis.edit");
    if (!R.isOwner(s)) return "Se spisem pracuje jeho zpracovatel (" + st.userName(s.zpracovatelId) + ") nebo správce.";
    if (s.znepristupneno || s.stav === "znicena" || s.stav === "prenesena") return "Spis byl vyřazen nebo znepřístupněn.";
    if (a === "vyridit" && s.stav !== "otevrena") return "Spis není otevřený.";
    if (a === "zrusit" && s.stav !== "vyrizena") return "Spis není vyřízen.";
    if (a === "uzavrit" && s.stav === "otevrena") return "Spis je nejprve nutné vyřídit.";
    if (a === "uzavrit" && s.stav !== "vyrizena") return "Spis je již uzavřen.";
    if (a === "otevrit") { if (s.stav === "predana" || s.stav === "vespisovne") return "Spis je ve spisovně. Nejprve ho vraťte ze spisovny."; if (s.stav !== "uzavrena") return "Spis není uzavřen."; if (s.pozastaveni) return "Spis má pozastavenou skartační operaci."; }
    if (a === "vlozit" && s.stav !== "otevrena") return D.spisUzavren(s) ? "Do uzavřeného spisu nelze vkládat dokumenty (3.4.6)." : "Spis je vyřízen – vkládání je zablokováno.";
    if (a === "upravit" && D.spisUzavren(s)) return "Uzavřený spis nelze upravovat.";
    return "";
  }

  function uzavritDialog(s) {
    const kt = D.kontrolaUzavreni(s.id);
    const um = UI.input({ value: s.umisteni || "", placeholder: "Např. Spisovna, regál C2, box 21" });
    const iconOf = { ok: ["checkCircle", "ok-text"], err: ["alertCircle", "danger-text"], warn: ["alertTriangle", "warn-text"], conv: ["refresh", "link"], info: ["info", "muted"] };
    const list = h("ul", { style: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "10px" } }, kt.checks.map((c) => h("li", { class: "row", style: { alignItems: "flex-start", flexWrap: "nowrap" } }, h("span", { class: iconOf[c.st][1] }, ic(iconOf[c.st][0])), h("div", null, h("div", { class: "label-md", style: { fontSize: "13px" } }, c.t), c.d ? h("div", { class: "muted body-sm" }, c.d) : null))));
    const body = [h("p", null, "Kontrola před uzavřením spisu ", h("strong", null, s.znacka), " (3.2.9):"), list];
    if (kt.needUmisteni) body.push(UI.field("Fyzické umístění analogové části spisu", um, { req: true }));
    body.push(h("div", { class: "note" }, ic("lock"), h("div", null, "Uzavřením se metadata spisu a dokumentů zafixují, vypočte se rok vyřazení a spis již nepůjde doplňovat ani z něj vyjímat dokumenty.")));
    UI.modal({ title: "Uzavřít spis", size: "wide", body, buttons: [{ label: "Zrušit", value: null }, { label: "Uzavřít spis", kind: "primary", icon: "lock", disabled: !kt.canClose && !kt.needUmisteni, onClick: () => {
      const r = D.uzavriSpis(s.id, { umisteni: um.value });
      if (!UI.result(r, "Spis byl uzavřen" + (r.prevedeno ? "; převedeno komponent: " + r.prevedeno : "") + ".")) return false;
      C.reload();
    } }] });
  }

  function otevritDialog(s) {
    const v = D.vs(s.vsId);
    const needVs = v && v.datumUzavreni;
    const duvod = h("textarea", { class: "textarea", rows: 2, placeholder: "Např. nově doručený podklad k řízení" });
    const err = UI.errBox();
    const alt = needVs ? UI.select(D.vsLeaves().filter((x) => !!x.typove === !!v.typove).map((x) => ({ v: x.id, l: x.znak + " – " + x.nazev + " (" + (x.rezimId ? D.rezimLabel(D.rezim(x.rezimId)) : "typová") + ")" }))) : null;
    const body = [UI.field("Důvod znovuotevření", duvod, { req: true, err }), needVs ? UI.banner("warn", "Věcná skupina " + v.znak + " je uzavřena", "Spis je nutné přetřídit do aktivní věcné skupiny; změní se skartační režim.") : null, alt ? UI.field("Nová věcná skupina", alt, { req: true }) : null,
      h("div", { class: "note" }, ic("info"), h("div", null, "Znovuotevřením se zruší vypočtený rok vyřazení i výsledek vyhodnocení konfliktu režimů; nový se určí po opětovném uzavření."))];
    UI.modal({ title: "Znovuotevřít spis " + s.znacka, body, buttons: [{ label: "Zrušit", value: null }, { label: "Znovuotevřít", kind: "primary", icon: "unlock", onClick: () => {
      const r = D.otevriSpis(s.id, { duvod: duvod.value, vsId: alt ? alt.value : null });
      if (!r.ok) { UI.setErr(duvod, err, r.error); return false; }
      UI.toast("Spis byl znovu otevřen.", "ok"); C.reload();
    } }] });
  }

  function vlozDokDialog(s) {
    let picked = null;
    const ta = UI.typeahead({ placeholder: "ČJ nebo věc dokumentu mimo spis…", search: (q) => { const f = U.fold(q); return st.state.docs.filter((d) => !d.spisId && (d.stav === "otevrena" || d.stav === "vyrizena") && !R.hidden(d) && (!f || U.fold(d.cj + " " + d.vec).indexOf(f) >= 0)).map((d) => ({ id: d.id, label: d.cj + " – " + d.vec, sub: UI.dnuText ? D.docStavLabel[d.stav] + " · " + st.userName(d.zpracovatelId) : "", doc: d })); }, onPick: (it) => { picked = it; } });
    UI.modal({ title: "Vložit dokument do spisu " + s.znacka, body: [UI.field("Dokument", ta.el, { req: true }), h("div", { class: "note" }, ic("info"), h("div", null, "Vložit lze pouze dokument, který dosud není ve spisu."))], buttons: [{ label: "Zrušit", value: null }, { label: "Vložit", kind: "primary", icon: "folder", onClick: () => {
      if (!picked) { UI.toast("Vyberte dokument.", "warn"); return false; }
      if (!UI.result(D.vlozDoSpisu(picked.id, s.id), "Dokument byl vložen do spisu.")) return false;
      C.reload();
    } }] });
  }

  function odkazDialog(s) {
    let picked = null;
    const ta = UI.typeahead({ placeholder: "Spisová značka nebo název spisu…", search: (q) => { const f = U.fold(q); return st.state.spisy.filter((x) => x.id !== s.id && !R.hidden(x) && x.stav !== "znicena" && (!f || U.fold(x.znacka + " " + x.nazev).indexOf(f) >= 0)).map((x) => ({ id: x.id, label: x.znacka + " – " + x.nazev, sub: D.spisStavLabel[x.stav], spis: x })); }, onPick: (it) => { picked = it; } });
    const radio = (v, t, d, chk) => h("label", { class: "radio-card" }, h("div", null, h("div", { class: "t" }, t), h("div", { class: "d" }, d)), h("input", { type: "radio", name: "ktyp", value: v, checked: chk }));
    const rc = h("div", { class: "radio-cards" }, radio("volny", "Volný odkaz", "Pouze informativní vazba.", true), radio("pevny", "Pevný odkaz", "Vazba se uplatní při skartaci: šíří se pozastavení a sjednocují se režimy.", false));
    const popis = UI.input({ placeholder: "Např. Související řízení" });
    UI.modal({ title: "Přidat křížový odkaz", body: [UI.field("Odkazovaný spis", ta.el, { req: true }), h("div", { class: "field" }, h("div", { class: "lbl" }, "Typ odkazu"), rc), UI.field("Popis vazby", popis)], buttons: [{ label: "Zrušit", value: null }, { label: "Přidat odkaz", kind: "primary", icon: "link", onClick: () => {
      if (!picked) { UI.toast("Vyberte odkazovaný spis.", "warn"); return false; }
      const typ = rc.querySelector("input:checked").value;
      if (!UI.result(D.pridejOdkaz(s.id, picked.id, typ, popis.value.trim()), "Odkaz byl přidán.")) return false;
      C.reload();
    } }] });
  }

  /* Přidání spisu do šanonu: existující šanon, nebo nový. Jeden spis může být ve více šanonech. */
  function sanonDialog(s) {
    const volne = D.sanony().filter((x) => !x.spisy.some((v) => v.spisId === s.id));
    const sel = UI.select(volne.map((x) => ({ v: x.id, l: x.oznaceni + " – " + x.nazev + (x.umisteni ? " (" + x.umisteni + ")" : "") + " · spisů: " + x.spisy.length })), volne[0] ? volne[0].id : "");
    const nazev = UI.input({ placeholder: "Např. Spisy odboru výstavby 2025" });
    const um = UI.input({ placeholder: "Např. Spisovna, regál B2, police 3" });
    const err = UI.errBox();
    const radio = (v, t, dd, chk, dis) => h("label", { class: "radio-card" }, h("div", null, h("div", { class: "t" }, t), h("div", { class: "d" }, dd)), h("input", { type: "radio", name: "sanonmode", value: v, checked: chk, disabled: dis }));
    const rc = h("div", { class: "radio-cards" }, radio("exist", "Existující šanon", volne.length ? "Vybrat z již založených šanonů." : "Spis je již ve všech založených šanonech.", !!volne.length, !volne.length), radio("novy", "Nový šanon", "Založit nový šanon a vložit do něj spis.", !volne.length, false));
    const exist = UI.field("Šanon", sel, { req: true });
    const novy = h("div", { class: "stack", style: { gap: "var(--sp-sm)" } }, UI.field("Název nového šanonu", nazev, { req: true, err }), UI.field("Umístění šanonu", um));
    const mode = () => (rc.querySelector("input:checked") || {}).value;
    const sync = () => { exist.style.display = mode() === "exist" ? "" : "none"; novy.style.display = mode() === "novy" ? "" : "none"; };
    rc.addEventListener("change", sync); sync();
    const cur = D.sanonyOfSpis(s.id);
    const body = [h("p", null, "Spis ", h("strong", null, s.znacka), " – ", s.nazev), cur.length ? h("div", { class: "note" }, ic("info"), h("div", null, "Spis je již v šanonech: " + cur.map((x) => x.oznaceni).join(", ") + ". Do dalšího šanonu jej lze vložit také.")) : null, h("div", { class: "field" }, h("div", { class: "lbl" }, "Kam spis vložit"), rc), exist, novy];
    UI.modal({ title: "Přidat spis do šanonu", size: "wide", body, buttons: [{ label: "Zrušit", value: null }, { label: "Přidat do šanonu", kind: "primary", icon: "folderPlus", onClick: () => {
      let id = sel.value;
      if (mode() === "novy") {
        const nr = D.novySanon({ nazev: nazev.value, umisteni: um.value });
        if (!nr.ok) { UI.setErr(nazev, err, nr.error); nazev.focus(); return false; }
        id = nr.sanon.id;
      }
      const r = D.pridejSpisDoSanonu(s.id, id);
      if (!UI.result(r, r.ok ? "Spis byl vložen do šanonu " + r.sanon.oznaceni + "." : "")) return false;
      C.reload();
    } }] });
  }

  function obalDialog(s) {
    const docs = D.docsOf(s.id);
    const area = h("div", { class: "print-area" },
      h("h2", { style: { margin: "0 0 12px" } }, "Obal spisu"),
      h("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "13px" } }, [["Spisová značka", s.znacka], ["Identifikátor (JID)", s.jid || "–"], ["Název spisu", s.nazev], ["Věcná skupina", D.vsLabel(s.vsId)], ["Skartační režim", D.rezimView(s).label], ["Skartační rok", D.rokVyrazeni(s) ? String(D.rokVyrazeni(s)) : "–"], ["Zpracovatel", st.userName(s.zpracovatelId)], ["Založeno", U.fmtDate(s.datumZalozeni)], ["Uzavřeno", s.datumUzavreni ? U.fmtDate(s.datumUzavreni) : "–"], ["Fyzické umístění", s.umisteni || "–"], ["Instrukce nebo komentář", s.instrukce || "–"], ["Klíčová slova", (s.klicovaSlova || []).join(", ") || "–"], ["Šanony", D.sanonyOfSpis(s.id).map((x) => x.oznaceni + " (" + x.nazev + ")").join("; ") || "–"]].map((r) => h("tr", null, h("th", { style: { textAlign: "left", padding: "4px 8px", border: "1px solid #999", width: "30%" } }, r[0]), h("td", { style: { padding: "4px 8px", border: "1px solid #999" } }, r[1])))),
      h("h3", { style: { margin: "16px 0 6px" } }, "Soupis dokumentů (" + docs.length + ")"),
      h("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: "12px" } }, h("tr", null, ["Poř.", "Číslo jednací", "Věc", "Datum"].map((t) => h("th", { style: { textAlign: "left", padding: "3px 6px", border: "1px solid #999" } }, t))), docs.map((d, i) => h("tr", null, [i + 1, d.cj, d.vec, U.fmtDate(d.datumDoruceni || d.datumVytvoreni)].map((t) => h("td", { style: { padding: "3px 6px", border: "1px solid #999" } }, String(t)))))));
    UI.modal({ title: "Obal spisu – tisk", size: "wide", body: [area], buttons: [{ label: "Zavřít", value: null }, { label: "Tisknout", kind: "primary", icon: "printer", onClick: () => { window.print(); return false; } }] });
    st.log("Přístup", s.znacka, "Vygenerován obal spisu k tisku.");
    st.commit();
  }

  function upravDialog(s) {
    const nazev = UI.input({ value: s.nazev });
    const lhuta = UI.dateIn({ value: s.lhutaVyrizeni || "" });
    const um = UI.input({ value: s.umisteni || "" });
    const zp = UI.select(C.userOptions(["zpracovatel", "spravce"]), s.zpracovatelId);
    const ins = h("textarea", { class: "textarea", rows: 2, maxlength: 500 }); ins.value = s.instrukce || "";
    const omez = UI.check("Omezený přístup (jen zpracovatel a posuzovatel)", { checked: !!(s.pristup && s.pristup.rezim === "omezeny") });
    const err = UI.errBox();
    UI.modal({ title: "Upravit spis " + s.znacka, size: "wide", body: [UI.field("Název", nazev, { req: true, err }), h("div", { class: "form-grid" }, UI.field("Zpracovatel", zp), UI.field("Lhůta k vyřízení", lhuta), UI.field("Fyzické umístění", um)), UI.field("Instrukce nebo komentář k oběhu spisu", ins, { help: "Nepovinné, nejvýše 500 znaků." }), omez], buttons: [{ label: "Zrušit", value: null }, { label: "Uložit", kind: "primary", icon: "save", onClick: () => {
      if (!nazev.value.trim()) { UI.setErr(nazev, err, "Název nesmí být prázdný."); return false; }
      const r = D.upravSpis(s.id, { nazev: nazev.value.trim(), zpracovatelId: zp.value, lhutaVyrizeni: lhuta.value || null, umisteni: um.value.trim(), instrukce: ins.value.trim() });
      if (!UI.result(r, "Spis byl uložen.")) return false;
      const want = omez.querySelector("input").checked;
      if (want !== !!(s.pristup && s.pristup.rezim === "omezeny")) { s.pristup = want ? { rezim: "omezeny", povoleno: [s.zpracovatelId] } : null; st.log("Změna metadat", s.znacka, want ? "Nastaven omezený přístup (5.1.2)." : "Omezený přístup zrušen."); st.commit(); }
      C.reload();
    } }] });
  }

  function detail(s) {
    const hidden = R.hidden(s);
    const wrap = h("div", { class: "stack" });
    if (hidden) {
      wrap.appendChild(UI.card(s.znacka, "folder", h("div", { class: "card-pad" }, UI.banner("info", "Spis byl zničen", "Zůstala pouze hlavička metadat (7.2.14)."), h("div", { style: { marginTop: "var(--sp-md)" } }, UI.kv([["Spisová značka", s.znacka], ["Identifikátor (JID)", s.jid], ["Stav", "Zničený"]].concat(C.vyrazeniPolozky(s)))))));
      return wrap;
    }
    const acc = R.access(s);
    const docs = D.docsOf(s.id).sort((a, b) => (a.poradiVeSpisu || 0) - (b.poradiVeSpisu || 0));
    const rv = D.rezimView(s);
    const conf = D.conflictOf(s);
    const act = (r, m) => { if (UI.result(r, m)) C.reload(); };
    const sbtn = (label, icon, why, fn, kind) => UI.btn(label, { icon, kind: kind || "ghost", sm: true, disabled: !!why, title: why, onClick: fn });
    const btn = (label, icon, a, fn, kind) => { const why = whyNot(s, a); return UI.btn(label, { icon, kind: kind || "ghost", sm: true, disabled: !!why, title: why, onClick: fn }); };
    const typPath = s.tsId ? (st.idx.ts[s.tsId].nazev + " › " + ((st.idx.ts[s.tsId].soucasti.find((x) => x.id === s.soucastId) || {}).nazev || "") + " › díl " + (st.idx.dily[s.dilId] ? st.idx.dily[s.dilId].od.slice(0, 4) : "")) : null;

    const head = h("section", { class: "card card-pad stack", style: { gap: "var(--sp-md)" } },
      h("div", { class: "row" }, h("span", { class: "link mono", style: { fontSize: "14px" } }, s.znacka), UI.stavBadge(s), UI.extraBadges(s), s.jid ? h("span", { class: "muted body-sm mono", title: "Identifikátor spisu (JID)" }, s.jid) : null),
      h("h2", { class: "h-md" }, s.nazev),
      h("div", { class: "muted body-sm" }, "Zpracovatel: ", h("strong", { style: { color: "var(--text)" } }, st.userName(s.zpracovatelId)), " • Založeno: " + U.fmtDate(s.datumZalozeni) + (s.lhutaVyrizeni ? " • Lhůta: " + U.fmtDate(s.lhutaVyrizeni) : "")),
      h("div", { class: "row" },
        btn("Vyřídit spis", "checkCircle", "vyridit", () => act(D.vyridSpis(s.id), "Spis byl vyřízen.")),
        s.stav === "vyrizena" ? btn("Zrušit vyřízení", "rotate", "zrusit", () => act(D.zrusVyrizeniSpisu(s.id), "Vyřízení spisu bylo zrušeno.")) : null,
        btn("Uzavřít spis", "lock", "uzavrit", () => uzavritDialog(s)),
        btn("Znovuotevřít spis", "unlock", "otevrit", () => otevritDialog(s)),
        s.stav === "uzavrena" ? sbtn("Předat do spisovny", "archive", D.whyNotPredat(s), () => C.predejDoSpisovnyDialog(s, () => C.reload()), "primary") : null,
        s.stav === "predana" ? sbtn("Převzít ve spisovně", "checkCircle", R.can("spis.prevzit") ? "" : R.denyReason("spis.prevzit"), () => C.prevezmiSpisDialog(s, () => C.reload()), "primary") : null,
        s.stav === "predana" || s.stav === "vespisovne" ? sbtn(s.stav === "predana" ? "Zrušit předání" : "Vrátit ze spisovny", "rotate", D.whyNotVratit(s), () => C.vratZeSpisovnyDialog(s, () => C.reload())) : null,
        btn("Upravit", "pencil", "upravit", () => upravDialog(s)),
        UI.btn("Tisk obalu", { icon: "printer", kind: "ghost", sm: true, onClick: () => obalDialog(s) }),
        UI.btn("Znepřístupnit", { icon: "shieldX", kind: "ghost", sm: true, disabled: !!(docs.length || !R.can("spis.edit") || !R.hasRole("spravce") || s.pozastaveni), title: docs.length ? "Znepřístupnit lze pouze spis bez dokumentů – znepřístupněte jednotlivé dokumenty." : !R.hasRole("spravce") ? "Spis bez dokumentů smí znepřístupnit pouze správce." : s.pozastaveni ? "Skartační operace je pozastavena." : "", onClick: () => C.znepristupniDialog("s:" + s.id, () => C.reload()) })),
      D.spisUzavren(s) ? h("div", { class: "note" }, ic("alertCircle"), h("div", null, "Do uzavřeného spisu nelze vkládat ani z něj vyjímat dokumenty.")) : null,
      s.stav === "predana" ? UI.banner("warn", "Spis je předán do spisovny a čeká na převzetí", "Předal " + st.userName(s.spisovna.predano.uzivatelId) + " dne " + U.fmtDate(s.spisovna.predano.datum) + ". Pracovník spisovny po převzetí zapíše fyzické umístění.") : null,
      s.stav === "vespisovne" ? UI.banner("info", "Spis je ve spisovně", "Převzal " + st.userName(s.spisovna.prevzato.uzivatelId) + " dne " + U.fmtDate(s.spisovna.prevzato.datum) + ", umístění: " + s.spisovna.umisteni + ".") : null,
      s.znepristupneno ? UI.banner("danger", "Spis je znepřístupněn", s.znepristupneno.duvod, R.can("znepristupnit.zpristupnit") ? UI.btn("Zpřístupnit", { sm: true, icon: "unlock", onClick: () => act(D.zpristupni("s:" + s.id), "Spis byl zpřístupněn.") }) : null) : null,
      s.pozastaveni ? UI.banner("warn", "Skartační operace je pozastavena", s.pozastaveni.duvod + " (od " + U.fmtDate(s.pozastaveni.od) + ")") : null,
      conf ? UI.banner("warn", "Konflikt skartačních režimů (6.1.8)", conf.map((c) => c.zdroj + ": " + D.rezimLabel(c.r)).join(" • ") + ". Vyhodnotí se ve skartačním řízení: A přebíjí S, rok vyřazení se určí nejvzdálenější.") : null,
      s.vysledekKonfliktu ? UI.banner("info", "Konflikt režimů byl vyhodnocen", "Výsledný režim " + s.vysledekKonfliktu.znak + ", skartační rok " + s.vysledekKonfliktu.rokVyrazeni + " (z " + s.vysledekKonfliktu.puvodni.join(" × ") + "; " + U.fmtDate(s.vysledekKonfliktu.datum) + ").") : null,
      acc === "identifikace" ? UI.banner("warn", "Omezený přístup (5.1.2)", "K obsahu spisu nemáte oprávnění.") : null);
    wrap.appendChild(head);
    if (acc === "identifikace") return wrap;
    wrap.appendChild(h("section", { class: "card card-pad" }, C.klicovaSlova("s:" + s.id, whyNot(s, "upravit"))));

    const tile = (k, v) => h("div", { class: "tile" }, h("div", { class: "k" }, k), h("div", { class: "v" }, v == null || v === "" ? "–" : v));
    wrap.appendChild(h("section", { class: "card card-pad" }, h("div", { class: "tiles" },
      tile("Věcná skupina / díl", h("span", null, ic("network"), " ", D.vsLabel(s.vsId))), typPath ? tile("Typový spis", typPath) : null,
      tile("Skartační znak a lhůta", UI.rezimChip(rv)), tile("Skartační rok", rv.rok ? String(rv.rok) : "–"),
      tile("Identifikátor (JID)", s.jid), tile("Spisový uzel", s.uzel), D.spisUzavren(s) ? tile("Uzavřeno", U.fmtDate(s.datumUzavreni)) : null,
      s.spisovna && s.spisovna.predano ? tile("Předáno do spisovny", U.fmtDate(s.spisovna.predano.datum) + " (" + st.userName(s.spisovna.predano.uzivatelId) + ")") : null,
      s.spisovna && s.spisovna.prevzato ? tile("Převzato ve spisovně", U.fmtDate(s.spisovna.prevzato.datum) + " (" + st.userName(s.spisovna.prevzato.uzivatelId) + ")") : null,
      s.spisovna && s.spisovna.umisteni ? tile("Umístění ve spisovně", s.spisovna.umisteni) : null, s.datumVyrizeni ? tile("Vyřízeno", U.fmtDate(s.datumVyrizeni)) : null,
      s.umisteni ? tile("Fyzické umístění", s.umisteni) : null, s.vyber ? tile("Skartační řízení", C.vyberText(s.vyber)) : null, (s.jineOsoby || []).length ? tile("Dotčené subjekty", s.jineOsoby.map((id) => UI.osobaLink(id)).reduce((a, x) => (a.length ? a.concat([", ", x]) : [x]), [])) : null,
      s.instrukce ? tile("Instrukce nebo komentář", s.instrukce) : null,
      s.znepristupneno ? tile("Znepřístupněno", U.fmtDate(s.znepristupneno.datum) + " – " + (s.znepristupneno.duvod || "")) : null,
      ...C.vyrazeniPolozky(s).map((x) => tile(x[0], x[1])))));

    /* soupis */
    const whyIns = whyNot(s, "vlozit");
    const soupis = UI.table({ rows: docs, noPager: true, caption: "Soupis vložených dokumentů", empty: { text: "Spis zatím neobsahuje žádné dokumenty.", icon: "file" }, columns: [
      { key: "cj", label: "Číslo jednací", sort: false, render: (d) => UI.docLink(d) },
      { key: "vec", label: "Název dokumentu", sort: false, render: (d) => d.vec },
      { key: "typ", label: "Typ", sort: false, render: (d) => (D.smerLabel[d.smer] || "Příchozí") },
      { key: "dat", label: "Datum", sort: false, render: (d) => U.fmtDate(d.datumDoruceni || d.datumVytvoreni) },
      { key: "akce", label: "Akce", sort: false, cls: "right", thCls: "right", render: (d) => { const why = D.spisUzavren(s) ? "Z uzavřeného spisu nelze vyjímat dokumenty (3.4.6)." : s.stav === "vyrizena" ? "Spis je vyřízen." : d.stav !== "otevrena" ? "Vyřízený dokument nelze ze spisu vyjmout." : !R.can("spis.edit") || !R.isOwner(s) ? "Nemáte oprávnění." : ""; return UI.btn("Vyjmout", { icon: "minusCircle", sm: true, disabled: !!why, title: why, onClick: async () => { if (await UI.confirm({ title: "Vyjmout dokument", text: "Dokument " + d.cj + " bude vyjmut ze spisu.", okLabel: "Vyjmout" })) act(D.vyjmiZeSpisu(d.id), "Dokument byl vyjmut."); } }); } }
    ] });
    wrap.appendChild(UI.card("Soupis vložených dokumentů (" + docs.length + ")", "fileText", soupis.el, UI.btn("Vložit dokument", { icon: "plus", sm: true, disabled: !!whyIns, title: whyIns, onClick: () => vlozDokDialog(s) })));

    /* šanony */
    const sanony = D.sanonyOfSpis(s.id);
    const whySan = whyNot(s, "sanon");
    wrap.appendChild(UI.card("Šanony (" + sanony.length + ")", "folder", h("div", { class: "list-card" }, sanony.length ? sanony.map((x) => h("div", { class: "item-card", style: { display: "flex", gap: "12px", alignItems: "center" } },
      h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { class: "link mono" }, x.oznaceni), h("div", { class: "trunc" }, x.nazev), h("div", { class: "muted body-sm" }, (x.umisteni || "bez umístění") + " · vloženo " + U.fmtDate(x.spisy.find((v) => v.spisId === s.id).vlozeno) + " · spisů v šanonu: " + x.spisy.length)),
      UI.iconBtn("minusCircle", "Vyjmout spis ze šanonu " + x.oznaceni, async () => {
        if (whySan) { UI.toast(whySan, "warn"); return; }
        if (await UI.confirm({ title: "Vyjmout ze šanonu", text: "Spis " + s.znacka + " bude vyjmut ze šanonu " + x.oznaceni + ". Ostatní šanony zůstanou beze změny.", okLabel: "Vyjmout" })) act(D.odeberSpisZeSanonu(s.id, x.id), "Spis byl vyjmut ze šanonu.");
      }))) : h("div", { class: "empty" }, "Spis zatím není v žádném šanonu. Jeden spis může být ve více šanonech.")), UI.btn("Přidat do šanonu", { icon: "plus", sm: true, disabled: !!whySan, title: whySan, onClick: () => sanonDialog(s) })));

    /* křížové odkazy */
    const kriz = (s.kriz || []).map((k) => ({ k, o: D.spis(k.spisId) })).filter((x) => x.o && !R.hidden(x.o));
    const addWhy = !R.can("spis.edit") ? R.denyReason("spis.edit") : D.spisUzavren(s) ? "Do uzavřeného spisu nelze přidávat odkazy (3.4.6)." : "";
    wrap.appendChild(UI.card("Křížové odkazy na související spisy", "link", h("div", { class: "list-card" }, kriz.length ? kriz.map((x) => h("div", { class: "item-card", style: { display: "flex", gap: "12px", alignItems: "center" } },
      h("a", { href: "#/spisy/" + x.o.id, onclick: UI.stackedClick("spisy", x.o.id), style: { flex: 1, minWidth: 0, color: "inherit", textDecoration: "none" } }, h("div", { class: "link mono" }, x.o.znacka), h("div", { class: "trunc" }, x.o.nazev), h("div", { class: "muted body-sm" }, (x.k.typ === "pevny" ? "Pevný odkaz" : "Volný odkaz") + (x.k.popis ? " – " + x.k.popis : ""))),
      UI.iconBtn("minusCircle", "Odebrat odkaz na " + x.o.znacka, async () => {
        if (D.spisUzavren(s)) { UI.toast("Z uzavřeného spisu nelze odkazy odebírat (3.4.6).", "warn"); return; }
        let duvod = "";
        if (x.k.typ === "pevny") { duvod = await UI.askReason({ title: "Odebrat pevný odkaz", label: "Důvod odebrání", okLabel: "Odebrat", danger: true, icon: "minusCircle" }); if (!duvod) return; }
        else if (!(await UI.confirm({ title: "Odebrat odkaz", text: "Volný odkaz na " + x.o.znacka + " bude odebrán.", okLabel: "Odebrat" }))) return;
        act(D.odeberOdkaz(s.id, x.o.id, duvod), "Odkaz byl odebrán.");
      }))) : h("div", { class: "empty" }, "Spis nemá žádné křížové odkazy.")), UI.btn("Přidat odkaz", { icon: "plus", sm: true, disabled: !!addWhy, title: addWhy, onClick: () => odkazDialog(s) })));

    /* poznámky */
    const note = h("textarea", { class: "textarea", rows: 2, placeholder: "Nová poznámka ke spisu…", "aria-label": "Nová poznámka" });
    wrap.appendChild(UI.card("Poznámky", "pencil", h("div", { class: "card-pad stack", style: { gap: "var(--sp-md)" } },
      (s.poznamky || []).length ? h("ol", { class: "timeline" }, s.poznamky.slice().reverse().map((p) => h("li", null, h("time", null, U.fmtDateTime(p.ts)), h("div", null, h("div", { class: "muted" }, st.userName(p.uzivatelId)), h("div", null, p.text))))) : h("div", { class: "muted" }, "Zatím žádné poznámky."),
      R.can("spis.edit") ? h("div", { class: "row", style: { alignItems: "flex-end", flexWrap: "nowrap" } }, h("div", { style: { flex: 1 } }, note), UI.btn("Přidat", { icon: "plus", onClick: () => { act(D.pridejPoznamku(s.id, note.value), "Poznámka byla přidána."); } })) : null)));
    wrap.appendChild(UI.card("Historie spisu", "history", h("div", { class: "card-pad" }, C.historie([s.znacka]))));
    return wrap;
  }

  function render(ctx) {
    let sel = ctx.param || null;
    const state = { q: "", stav: "", vs: "" };
    const all = st.state.spisy.filter((s) => true);
    const stats = { otv: all.filter((s) => s.stav === "otevrena").length, vyr: all.filter((s) => s.stav === "vyrizena").length, uzav: all.filter((s) => D.spisUzavren(s)).length };
    const total = stats.otv + stats.vyr + stats.uzav;
    const count = h("span", { class: "muted body-sm" }, "");
    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Seznam spisů", rowKey: (s) => s.id, rowClass: (s) => (s.id === sel ? "sel" : ""), onRow: (s) => select(s.id), empty: { text: "Žádné spisy neodpovídají filtru.", icon: "folder" },
      columns: [
        { key: "znacka", label: "Spisová značka", render: (s) => h("a", { class: "id", href: "#/spisy/" + s.id, onclick: (e) => { e.preventDefault(); select(s.id); } }, s.znacka) },
        { key: "nazev", label: "Název spisu", val: (s) => (R.hidden(s) ? "" : s.nazev), render: (s) => h("span", { class: "trunc", style: { display: "block", maxWidth: "26ch" }, title: R.hidden(s) ? "" : s.nazev }, R.hidden(s) ? "–" : s.nazev) },
        { key: "vs", label: "Věcná skupina / díl", val: (s) => D.vsLabel(s.vsId), render: (s) => h("span", { class: "trunc", style: { display: "block", maxWidth: "24ch" } }, D.vsLabel(s.vsId)) },
        { key: "stav", label: "Stav", val: (s) => s.stav, render: (s) => UI.stavBadge(s) }
      ] });
    function apply() {
      const f = U.fold(state.q);
      const rows = st.state.spisy.filter((s) => {
        const hid = R.hidden(s);
        if (state.stav && (hid ? "znicena" : s.stav) !== state.stav) return false;
        if (state.vs && s.vsId !== state.vs) return false;
        if (f && U.fold(s.znacka + " " + (hid ? "" : s.nazev)).indexOf(f) < 0) return false;
        return true;
      }).sort((a, b) => U.collator.compare(b.znacka, a.znacka));
      tbl.setRows(rows);
      count.textContent = "Zobrazeno " + rows.length + " z " + st.state.spisy.length;
      return rows;
    }
    /* Detail se otevírá v dialogu nad seznamem; adresa se přepíše bez opětovného vykreslení stránky. */
    function select(id) { sel = id; history.replaceState(null, "", "#/spisy/" + id); tbl.redraw(); openDetail(); }
    function openDetail() {
      const s = sel && D.spis(sel);
      if (!s) { sel = null; history.replaceState(null, "", "#/spisy"); return; }
      const id = s.id;
      UI.detail.show("s:" + id, () => h("div", { class: "detail-pad", style: { background: "var(--bg)" } }, detail(D.spis(id))), { title: "Detail spisu", onClose: () => { sel = null; history.replaceState(null, "", "#/spisy"); tbl.redraw(); } });
    }

    const q = h("div", { class: "input-icon" }, ic("search"), h("input", { class: "input", type: "search", "aria-label": "Hledat spisovou značku nebo název", placeholder: "Např. SP-2025/00319…", oninput: (e) => { state.q = e.target.value; apply(); } }));
    const stavSel = UI.select([{ v: "", l: "Všechny stavy" }, { v: "otevrena", l: "Otevřené" }, { v: "vyrizena", l: "Vyřízené" }, { v: "uzavrena", l: "Uzavřené" }, { v: "predana", l: "Předané do spisovny" }, { v: "vespisovne", l: "Ve spisovně" }, { v: "znicena", l: "Zničené" }], "", { onchange: (e) => { state.stav = e.target.value; apply(); } });
    const vsSel = UI.select([{ v: "", l: "Všechny skupiny" }].concat(st.state.vs.filter((v) => v.parent).sort((a, b) => U.collator.compare(a.znak, b.znak)).map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev }))), "", { onchange: (e) => { state.vs = e.target.value; apply(); } });
    apply();
    tbl.redraw();
    if (sel) openDetail();

    const createBtn = R.can("spis.create") ? UI.btn("Založit spis", { icon: "folderPlus", kind: "primary", onClick: () => C.zalozSpisDialog() }) : UI.btn("Založit spis", { icon: "folderPlus", kind: "primary", disabled: true, title: R.denyReason("spis.create") });
    return {
      crumbs: [{ label: "Spisy" }],
      node: h("div", { class: "page" },
        h("div", { class: "split wide-left" },
          h("section", { class: "card card-pad stack" }, h("div", { class: "row between" }, h("div", null, h("div", { class: "eyebrow" }, "Evidence spisů"), h("h1", { class: "h-md" }, "Přehled a správa spisů")), createBtn),
            h("div", { class: "form-grid" }, UI.field("Hledat spisovou značku nebo název", q), UI.field("Stav spisu", stavSel), UI.field("Věcná skupina", vsSel))),
          h("section", { class: "card card-pad row", style: { flexWrap: "nowrap", justifyContent: "space-between" } }, h("div", null, h("div", { class: "label-sm upper muted" }, "Aktivní agenda " + U.year(st.today())), h("div", { class: "h-lg" }, U.num(total)), h("div", { class: "body-sm", style: { marginTop: "6px" } }, h("div", null, h("span", { class: "ok-text" }, "● "), "Otevřené: " + stats.otv), h("div", null, h("span", { style: { color: "var(--warn)" } }, "● "), "Vyřízené: " + stats.vyr), h("div", null, h("span", { class: "muted" }, "● "), "Uzavřené: " + stats.uzav))), donut([{ l: "Otevřené", v: stats.otv, c: "var(--primary)" }, { l: "Vyřízené", v: stats.vyr, c: "var(--warn)" }, { l: "Uzavřené", v: stats.uzav, c: "var(--text-2)" }]))),
        h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("folderOpen"), "Seznam spisů", " ", h("span", { class: "muted body-sm" }, "– kliknutím na řádek zobrazíte detail")), count), tbl.el))
    };
  }
  function openDialog(id, onClose) {
    if (!D.spis(id)) return;
    UI.detail.show("s:" + id, () => h("div", { class: "detail-pad", style: { background: "var(--bg)" } }, detail(D.spis(id))), { title: "Detail spisu", sticky: true, onClose });
  }
  function openStacked(id) {
    if (!D.spis(id)) return;
    UI.detail.push("s:" + id, () => detail(D.spis(id)), { title: "Detail spisu" });
  }
  E.pages.spisy = { render, openDialog, openStacked };
})(window.ESSL);




