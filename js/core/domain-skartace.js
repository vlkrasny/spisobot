/* Doménová logika: skartační řízení (stavy 0–8 a Chyba podle skartacni-rizeni-SKILL.md), kandidáti, pozastavení skartační operace, seznamy od archivu, vyřazení. */
(function (E) {
  "use strict";
  const U = E.util, st = E.store, D = E.domain;
  const ok = D.ok, fail = D.fail;
  const S = () => st.state;

  D.rizeniList = () => S().rizeni;
  D.rizeni = (id) => S().rizeni.find((x) => x.id === id) || null;
  D.rizeniBezi = () => S().rizeni.filter((x) => x.stav < 8);

  /* ---------- kandidáti ---------- */
  D.kandidati = function () {
    const year = U.year(st.today());
    const vlozene = new Map();
    D.rizeniBezi().forEach((rz) => rz.polozky.forEach((p) => { if (!p.mimo) vlozene.set(p.key, rz.id); }));
    const rows = [];
    const add = (kind, e) => {
      if ((kind === "spis" ? e.stav !== "vespisovne" : e.stav !== "uzavrena") || e.znepristupneno || e.vyrazeni) return;
      const items = kind === "spis" ? D.conflictOf(e) : null;
      let rok, label;
      if (items) {
        const roky = items.map((it) => D.rokVyrazeniRezim(it.r, "spis", it.kind === "spis" ? it.e : e)).filter(Boolean);
        rok = roky.length ? Math.min.apply(null, roky) : null;
        label = D.rezimLabel(items[0].r);
      } else {
        rok = D.rokVyrazeni(e);
        label = D.rezimView(e).label;
      }
      if (rok == null || rok > year) return;
      const key = D.keyOf(kind, e);
      let stav = "pripraveno";
      if (e.pozastaveni) stav = "pozastaveno";
      else if (items) stav = "konflikt";
      else if (vlozene.has(key)) stav = "vlozeno";
      rows.push({ key, kind, e, rizeniId: vlozene.get(key) || null, ident: D.ident(e), nazev: kind === "spis" ? e.nazev : e.vec, label, rok, lhutaDo: (rok - 1) + "-12-31", stav, items, konfliktText: items ? "Konflikt režimu " + items.map((i) => i.r.znak).filter((v, i, a) => a.indexOf(v) === i).join(" vs. ") : "", pristup: E.rbac.access(e) });
    };
    S().spisy.forEach((s) => add("spis", s));
    /* Dokument se samostatně neuzavírá, takže kandidátem je vždy jen spis (dokumenty jdou s ním). */
    return rows.sort((a, b) => a.rok - b.rok || U.collator.compare(a.ident, b.ident));
  };

  D.cekajiciNaUdalost = function () {
    const out = [];
    S().spisy.forEach((s) => { if (D.spisUzavren(s) && !s.vyrazeni && !s.znepristupneno) { const r = D.rezim(s.rezimId); if (r && r.externi && !s.externiUdalost && !s.vysledekKonfliktu) out.push({ key: "s:" + s.id, kind: "spis", e: s, rezim: r }); } });
    return out;
  };

  /* ---------- pozastavení skartační operace (6.1.13–6.1.15) ---------- */
  D.pozastavit = function (keys, duvod) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    if (!keys.length) return fail("Vyberte alespoň jednu položku.");
    if (!duvod || duvod.trim().length < 5) return fail("Uveďte důvod pozastavení.");
    let celkem = 0;
    const mark = (e, zdroj) => { if (!e.pozastaveni) { e.pozastaveni = { od: st.today(), duvod: duvod.trim(), uzivatelId: st.user().id, zdroj }; celkem++; } };
    keys.forEach((k) => {
      const e = D.byKey(k);
      if (!e) return;
      mark(e, null);
      if (D.kindOf(e) === "spis") {
        D.docsOf(e.id).forEach((d) => mark(d, k));
        (e.kriz || []).filter((x) => x.typ === "pevny").forEach((x) => { const o = D.spis(x.spisId); if (o) { mark(o, k); D.docsOf(o.id).forEach((d) => mark(d, k)); } });
      }
      D.rizeniList().forEach((rz) => { if (rz.stav === 0) rz.polozky = rz.polozky.filter((p) => p.key !== k); });
      st.log("Skartace", D.ident(e), "Pozastavena skartační operace (důvod: " + duvod.trim() + "). Pozastavení se šíří na dceřiné entity a pevné odkazy.");
    });
    st.commit();
    return ok({ celkem });
  };
  D.zrusPozastaveni = function (key, duvod) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    const e = D.byKey(key);
    if (!e || !e.pozastaveni) return fail("Entita není pozastavena.");
    if (e.pozastaveni.zdroj) return fail("Pozastavení vzniklo na nadřazené entitě, zrušte jej tam.");
    if (!duvod || duvod.trim().length < 5) return fail("Uveďte důvod zrušení pozastavení.");
    const clear = (x) => { if (x.pozastaveni && (x.pozastaveni.zdroj === key || x === e)) x.pozastaveni = null; };
    clear(e);
    S().docs.forEach(clear); S().spisy.forEach(clear);
    st.log("Skartace", D.ident(e), "Zrušeno pozastavení skartační operace (důvod: " + duvod.trim() + ").");
    st.commit();
    return ok();
  };

  /* ---------- průběh řízení (stavy podle skartacni-rizeni-SKILL.md) ---------- */
  const hist = (r, popis, extra) => r.historie.push(Object.assign({ ts: st.nowIso(), stav: r.stav, uzivatelId: st.user().id, popis }, extra || {}));
  const PREFIX = "ESSL";
  const nextNo = (kind) => { const c = S().counters; c[kind] = (c[kind] || 0) + 1; return U.pad(c[kind], 4); };
  const aktivni = (r) => r.polozky.filter((p) => !p.mimo);
  const norm = (s) => U.fold(String(s || "").trim());
  const OPS = { "vybrat za archivalii": "vybrat za archiválii", "vybrat": "vybrat za archiválii", "znicit": "zničit", "predlozit k vyberu": "předložit k výběru", "vyradit z vyberu": "vyřadit z výběru" };
  const normOp = (s) => OPS[norm(s)] || null;
  D.normOperace = normOp;
  const znakOf = (e) => (D.rezimView(e) || {}).znak || "–";
  D.znakOf = znakOf;

  D.RIZENI_STAVY = ["Příprava návrhu", "Návrh", "Generování SIP", "Seznam", "Výběr archiválií", "Generování SIP", "Řízení", "Vyřazeno", "Odesláno"];
  D.RIZENI_POPIS = [
    "Výběr dokumentů do návrhu; výběr lze měnit jen v tomto stavu.",
    "Návrh je sestaven, čeká se na generování balíčků pro skartační řízení.",
    "Přechodový stav: generují se balíčky pro skartační řízení.",
    "Balíčky jsou vygenerovány, čeká se na rozhodnutí archivu (vložení seznamu).",
    "Archiv vybral archiválie, čeká se na generování předávacích balíčků.",
    "Přechodový stav: generují se předávací balíčky.",
    "Předávací balíčky jsou vygenerovány, čeká se na potvrzení přejímky (vložení seznamu) a vyřazení.",
    "Dokumenty jsou vyřazeny, zbývá odeslání.",
    "Řízení je uzavřeno."
  ];
  D.OPERACE = ["vybrat za archiválii", "zničit", "předložit k výběru", "vyřadit z výběru"];
  D.LABEL_SR = "Datový balíček pro provedení skartačního řízení";
  D.LABEL_PR = "Datový balíček pro předávání dokumentů a jejich metadat do archivu";

  /* Zařazení kandidátů do návrhu (výběr lze měnit jen ve stavu 0). */
  D.zaradDoNavrhu = function (rid, keys) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    const r = D.rizeni(rid); if (!r) return fail("Skartační řízení neexistuje.");
    if (r.stav !== 0) return fail("Výběr dokumentů do návrhu lze měnit pouze ve stavu 0 (Příprava návrhu).");
    const kand = D.kandidati();
    const pridano = [], odmitnuto = [];
    keys.forEach((k) => {
      const c = kand.find((x) => x.key === k);
      if (!c) { odmitnuto.push({ key: k, ident: String(k), duvod: "Položka není kandidátem skartačního řízení." }); return; }
      if (c.stav === "pozastaveno") { odmitnuto.push({ key: k, ident: c.ident, duvod: "Skartační operace je pozastavena." }); return; }
      if (c.stav === "konflikt") { odmitnuto.push({ key: k, ident: c.ident, duvod: "Nevyhodnocený konflikt skartačních režimů." }); return; }
      if (c.stav === "vlozeno") { odmitnuto.push({ key: k, ident: c.ident, duvod: "Položka je již v návrhu." }); return; }
      r.polozky.push({ key: k, operace: null, idDA: null, mimo: null });
      pridano.push(c.ident);
    });
    if (pridano.length) {
      hist(r, "Do návrhu zařazeno položek: " + pridano.length + ".");
      st.log("Skartace", r.id, "Do návrhu skartačního řízení zařazeno položek: " + pridano.length + " (" + pridano.slice(0, 5).join(", ") + (pridano.length > 5 ? ", …" : "") + ").");
      st.commit();
    }
    return ok({ pridano, odmitnuto });
  };
  D.vyjmiZNavrhu = function (rid, key) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    const r = D.rizeni(rid); if (!r) return fail("Skartační řízení neexistuje.");
    if (r.stav !== 0) return fail("Položky lze z návrhu vyjímat pouze ve stavu 0 (výběr lze měnit jen zde).");
    r.polozky = r.polozky.filter((p) => p.key !== key);
    const e = D.byKey(key);
    st.log("Skartace", e ? D.ident(e) : key, "Položka vyjmuta z návrhu skartačního řízení.");
    st.commit();
    return ok();
  };

  /* ---------- přechody ---------- */
  D.rizeniDalsi = function (rid) {
    const r = D.rizeni(rid); if (!r) return { id: "konec", label: "–", disabled: true, reason: "Skartační řízení neexistuje." };
    const akt = aktivni(r);
    const bezRozhodnuti = r.polozky.filter((p) => !p.mimo && !p.operace).length;
    const vseZnicit = r.polozky.length > 0 && bezRozhodnuti === 0 && akt.every((p) => p.operace === "zničit");
    const predat = akt.filter((p) => p.operace === "vybrat za archiválii");
    if (r.chyba) { const to = r.chyba.z === 2 ? 1 : 3; return { id: "zpet", label: "Vrátit se do stavu " + to + " po chybě", disabled: false, chybaMozna: false, cil: to }; }
    switch (r.stav) {
      case 0: return { id: "predat", label: "Předat k návrhu", disabled: !r.polozky.length, reason: r.polozky.length ? "" : "V návrhu nejsou žádné položky. Kandidáty vyberte na stránce Spisovna." };
      case 1: return { id: "generujSR", label: "Generovat balíčky pro skartační řízení", disabled: false, reason: "", chybaMozna: true };
      case 2: return { id: "generujSR", label: "Dokončit generování balíčků", disabled: false, reason: "", chybaMozna: true };
      case 3:
        if (vseZnicit) return { id: "vyradit", label: "Vyřadit dokumenty (vše zničit)", disabled: false, reason: "" };
        return { id: "seznam", label: "Čeká se na rozhodnutí archivu", disabled: true, reason: bezRozhodnuti ? "Stav 4 nastane vložením seznamu s rozhodnutím archivu u všech položek (chybí: " + bezRozhodnuti + ")." : "Čekáte na vložení seznamu s rozhodnutím archivu." };
      case 4: return { id: "generujPR", label: "Generovat předávací balíčky", disabled: false, reason: "", chybaMozna: true };
      case 5: return { id: "generujPR", label: "Dokončit generování balíčků", disabled: false, reason: "", chybaMozna: true };
      case 6: {
        const chybi = predat.filter((p) => !p.idDA).length;
        return { id: "vyradit", label: "Vyřadit dokumenty", disabled: chybi > 0, reason: chybi ? "Čeká se na potvrzení přejímky: IdentifikatorDA chybí u " + chybi + " položek (tlačítko „Vložit seznam“)." : "" };
      }
      case 7: return { id: "odeslat", label: "Odeslat", disabled: false, reason: "" };
      default: return { id: "konec", label: "Řízení je uzavřeno", disabled: true, reason: "Skartační řízení bylo uzavřeno." };
    }
  };

  function pozastavene(r) {
    return aktivni(r).filter((p) => { const e = D.byKey(p.key); return !e || e.pozastaveni; });
  }

  function velikost(e) {
    const docs = D.kindOf(e) === "spis" ? D.docsOf(e.id) : [e];
    return docs.reduce((a, d) => a + (d.komponenty || []).reduce((x, k) => x + (k.velikost || 0), 0), 0);
  }
  function pocetKomponent(e) {
    const docs = D.kindOf(e) === "spis" ? D.docsOf(e.id) : [e];
    return docs.reduce((a, d) => a + (d.komponenty || []).length, 0);
  }

  /* Generování balíčků (jeden SIP = jedna základní entita). opt.chyba = simulace chyby generování. */
  function generuj(r, typ, polozky, opt) {
    const prechod = typ === "SR" ? 2 : 5;
    const cil = typ === "SR" ? 3 : 6;
    if (r.stav !== prechod) { r.stav = prechod; hist(r, "Zahájeno generování " + (typ === "SR" ? "balíčků pro skartační řízení" : "předávacích balíčků") + " (" + polozky.length + " SIP)."); }
    if (opt && opt.chyba) {
      const hotovo = Math.floor(polozky.length / 2);
      r.chyba = { z: prechod, ts: st.nowIso(), popis: "Simulovaná chyba generování SIP u položky " + (polozky[hotovo] ? D.ident(D.byKey(polozky[hotovo].key)) : "–") + " (demo)." };
      hist(r, "Generování SIP: " + hotovo + "/" + polozky.length + " – " + r.chyba.popis, { chyba: true });
      st.log("Skartace", r.id, "Chyba generování SIP ve stavu " + prechod + ": " + r.chyba.popis, "Chyba");
      st.commit();
      return ok({ chyba: true, popis: r.chyba.popis });
    }
    const cnt = S().counters, zaloha = { sr: cnt.sr, pr: cnt.pr };
    let out;
    try {
      out = polozky.map((p) => {
        const e = D.byKey(p.key);
        const id = PREFIX + "-" + typ + "-" + U.year(st.today()) + "-" + nextNo(typ === "SR" ? "sr" : "pr");
        const ts = st.nowIso();
        const base = { id, key: p.key, ident: D.ident(e), label: typ === "SR" ? D.LABEL_SR : D.LABEL_PR, ts };
        if (!E.sip) return Object.assign(base, typ === "SR" ? { fileSec: false, komponent: pocetKomponent(e), velikost: 0, hash: "" } : { fileSec: true, komponent: pocetKomponent(e), velikost: velikost(e), hash: "" });
        const b = E.sip.build(r, p, typ, id, ts);
        return Object.assign(base, { fileSec: typ === "PR", komponent: b.komponent, velikost: typ === "SR" ? b.velikostMets : b.velikostSouboru, velikostMets: b.velikostMets, hash: b.hash, sip: { mets: b.mets, soubory: b.soubory } });
      });
    } catch (ex) {
      cnt.sr = zaloha.sr; cnt.pr = zaloha.pr;
      r.chyba = { z: prechod, ts: st.nowIso(), popis: "Generování SIP selhalo: " + (ex && ex.message ? ex.message : ex) };
      hist(r, "Generování SIP: " + r.chyba.popis, { chyba: true });
      st.log("Skartace", r.id, "Chyba generování SIP ve stavu " + prechod + ": " + r.chyba.popis, "Chyba");
      st.commit();
      return ok({ chyba: true, popis: r.chyba.popis });
    }
    if (typ === "SR") r.balicky = out; else r.predavaci = out;
    r.stav = cil;
    hist(r, "Generování SIP: " + out.length + "/" + out.length + " dokončeno (" + out.slice(0, 3).map((b) => b.id).join(", ") + (out.length > 3 ? ", …" : "") + ").");
    st.log("Skartace", r.id, "Vygenerováno " + out.length + " " + (typ === "SR" ? "balíčků pro skartační řízení" : "předávacích balíčků") + "; stav " + prechod + " → " + cil + ".");
    st.commit();
    return ok({ pocet: out.length });
  }

  D.rizeniPosun = function (rid, opt) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    opt = opt || {};
    const r = D.rizeni(rid); if (!r) return fail("Skartační řízení neexistuje.");
    const nx = D.rizeniDalsi(rid);
    if (nx.disabled) return fail(nx.reason || "Řízení nelze posunout.");
    const from = r.stav;
    let res;
    switch (nx.id) {
      case "zpet": {
        r.stav = nx.cil;
        if (nx.cil === 1) r.balicky = []; else r.predavaci = [];
        const z = r.chyba.z; r.chyba = null;
        hist(r, "Návrat po chybě generování (ze stavu " + z + " do stavu " + nx.cil + ").");
        st.log("Skartace", r.id, "Návrat po chybě generování: stav " + z + " → " + nx.cil + " (" + D.RIZENI_STAVY[nx.cil] + ").");
        st.commit();
        return ok();
      }
      case "predat": {
        if (pozastavene(r).length) return fail("V návrhu jsou pozastavené položky. Vyjměte je z návrhu.");
        r.polozky.forEach((p) => { const e = D.byKey(p.key); if (e) e.vyber = Object.assign({}, e.vyber, { navrhId: r.id, zarazeno: st.today() }); });
        r.stav = 1;
        hist(r, "Návrh je sestaven a předán k dalšímu zpracování (" + r.polozky.length + " položek).");
        st.log("Skartace", r.id, "Skartační řízení: stav 0 → 1 (Návrh), položek " + r.polozky.length + ".");
        st.commit();
        return ok();
      }
      case "generujSR": return generuj(r, "SR", r.polozky, opt);
      case "generujPR": return generuj(r, "PR", aktivni(r).filter((p) => p.operace === "vybrat za archiválii"), opt);
      case "vyradit": {
        const p0 = pozastavene(r);
        if (p0.length) return fail("Položka " + (D.byKey(p0[0].key) ? D.ident(D.byKey(p0[0].key)) : p0[0].key) + " je pozastavena – vyjměte ji z řízení.");
        res = vykonej(r);
        if (!res.ok) return res;
        r.stav = 7;
        hist(r, "Provedeno vyřazení: zničeno " + res.zniceno + ", předáno archivu " + res.predano + (from === 3 ? " (přímo ze stavu 3, bez stavů 4–6)." : "."));
        st.log("Skartace", r.id, "Skartační řízení: stav " + from + " → 7 (Vyřazeno). Zničeno " + res.zniceno + ", předáno " + res.predano + ".");
        st.commit();
        return ok({ zniceno: res.zniceno, predano: res.predano });
      }
      case "odeslat": {
        r.odeslano = { ts: st.nowIso(), uzivatelId: st.user().id };
        r.stav = 8;
        hist(r, "Výsledek skartačního řízení odeslán, řízení uzavřeno.");
        st.log("Skartace", r.id, "Skartační řízení: stav 7 → 8 (Odesláno), řízení uzavřeno.");
        st.commit();
        return ok();
      }
      default: return fail("Řízení nelze posunout.");
    }
  };

  function vykonej(r) {
    const akt = aktivni(r);
    for (const p of akt) {
      const e = D.byKey(p.key);
      if (!e) return fail("Položka " + p.key + " již neexistuje.");
    }
    let zniceno = 0, predano = 0;
    akt.forEach((p) => {
      const e = D.byKey(p.key);
      const kind = D.kindOf(e);
      const targets = kind === "spis" ? [e].concat(D.docsOf(e.id)) : [e];
      const predat = p.operace === "vybrat za archiválii";
      targets.forEach((t) => {
        /* Zničení: v systému zůstává hlavička komponenty s datem zničení (příloha č. 8 VMV 85/2024); předání archivu: komponenty se odstraní. */
        t.komponenty = t.komponenty ? (predat ? [] : t.komponenty.map((k) => ({ id: k.id, nazev: k.nazev, format: k.format, verze: k.verze, velikost: k.velikost, typ: k.typ, schvaleno: !!k.schvaleno, zajistovaciPrvky: [], text: "", hash: k.hash, hashAlgo: k.hashAlgo || "SHA-256", datumZmeny: k.datumZmeny || null, datumZniceni: st.today() }))) : t.komponenty;
        t.stav = predat ? "prenesena" : "znicena";
        t.vyrazeni = { datum: st.today(), duvod: "Skartační řízení " + r.id + (r.archivId ? " (identifikátor archivu " + r.archivId + ")" : "") + ", operace „" + p.operace + "“", operace: p.operace, idDA: predat ? p.idDA : null, skartacniRizeniId: r.archivId || null, prejimkaId: predat ? (r.prejimkaId || null) : null, navrhId: r.id };
      });
      if (predat) predano++; else zniceno++;
      st.log("Skartace", D.ident(e), (predat ? "Entita předána archivu (" + p.idDA + "), v systému zůstává hlavička metadat." : "Entita zničena, v systému zůstává pouze hlavička metadat (7.2.9).") + (kind === "spis" ? " Dotčeno dokumentů: " + (targets.length - 1) + "." : ""));
    });
    return { ok: true, zniceno, predano };
  }

  /* ---------- vložení seznamu od archivu (stavy 3 a 6) ---------- */
  D.vlozSeznam = function (rid, text, h) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    h = h || {};
    const r = D.rizeni(rid); if (!r) return fail("Skartační řízení neexistuje.");
    if (r.chyba) return fail("Řízení je ve stavu Chyba. Nejprve se vraťte po chybě generování.");
    if (r.stav !== 3 && r.stav !== 6) return fail("Seznam lze vložit pouze ve stavech 3 a 6 (aktuální stav je " + r.stav + ").");
    const mode = r.stav === 3 ? "rozhodnuti" : "prejimka";
    const txt = String(text || "").trim();
    let polozkyVstupu;
    const jeXml = txt.charAt(0) === "<";
    if (jeXml) {
      if (!E.sip) return fail("Zpracování XML seznamu není dostupné.");
      const px = E.sip.parseSeznam(txt);
      if (!px.ok) return fail("Seznam byl odmítnut: " + px.error);
      polozkyVstupu = px.entity;
      h = Object.assign({}, h, { identifikatorArchivu: px.hlavicka.identifikatorArchivu || h.identifikatorArchivu, skartacniRizeniId: px.hlavicka.skartacniRizeniId || h.skartacniRizeniId, prejimkaId: px.hlavicka.prejimkaId || h.prejimkaId });
    } else {
      const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return fail("Seznam je prázdný.");
      polozkyVstupu = lines.map((line) => { const parts = line.split(/[;\t]/).map((x) => x.trim()); return { ident: parts[0], hodnota: parts.slice(1).join(";").trim(), typ: null, zdroj: null }; });
    }
    const staged = [], ignorovano = [], chyby = [], seen = new Set();
    let znamych = 0;
    const najdi = (ident) => (ident && (st.idx.spisByZnacka[ident] || st.idx.dokByCj[ident] || S().spisy.find((x) => x.jid === ident) || S().docs.find((x) => x.jid === ident))) || null;
    polozkyVstupu.forEach((vstup) => {
      const ident = vstup.ident;
      const hodnota = vstup.hodnota;
      const e = najdi(ident);
      const p = e && r.polozky.find((x) => x.key === D.keyOf(D.kindOf(e), e));
      if (!p) { ignorovano.push(ident + " – entita není v tomto řízení"); return; }
      if (p.mimo) { ignorovano.push(ident + " – entita byla z řízení vyřazena (" + (p.mimo === "prohlidka" ? "předložena k výběru" : "vyřazena z výběru") + ")"); return; }
      znamych++;
      if (seen.has(p.key)) { chyby.push(ident + ": entita je v seznamu více než jednou."); return; }
      seen.add(p.key);
      if (vstup.zdroj !== null && vstup.zdroj !== E.sip.ZDROJ) { chyby.push(ident + ": zdroj identifikátoru „" + vstup.zdroj + "“ neodpovídá zdroji v balíčku („" + E.sip.ZDROJ + "“)."); return; }
      if (mode === "rozhodnuti") {
        if (vstup.typ === "da") { chyby.push(ident + ": chybí Operace (entita obsahuje IdentifikatorDA)."); return; }
        if (!hodnota) { chyby.push(ident + ": chybí Operace."); return; }
        const op = normOp(hodnota);
        if (!op) { chyby.push(ident + ": neplatná Operace „" + hodnota + "“ (platné: " + D.OPERACE.join(", ") + ")."); return; }
        staged.push({ p, e, op });
      } else {
        if (vstup.typ === "op") { chyby.push(ident + ": potvrzení přejímky nesmí obsahovat Operaci, pouze IdentifikatorDA."); return; }
        if (!hodnota) { chyby.push(ident + ": chybí IdentifikatorDA."); return; }
        if (vstup.typ !== "da" && normOp(hodnota)) { chyby.push(ident + ": potvrzení přejímky nesmí obsahovat Operaci, pouze IdentifikatorDA."); return; }
        if (p.operace !== "vybrat za archiválii") { chyby.push(ident + ": entita nebyla vybrána za archiválii, IdentifikatorDA k ní nelze přijmout."); return; }
        staged.push({ p, e, da: hodnota });
      }
    });
    if (!znamych) return fail("Seznam neobsahuje žádnou entitu z tohoto řízení, byl odmítnut.", { ignorovano });
    if (chyby.length) return fail("Seznam byl odmítnut (chyb: " + chyby.length + "). Opravte jej a vložte znovu.", { chyby, ignorovano });
    const zaznam = { ts: st.nowIso(), uzivatelId: st.user().id, typ: mode, format: jeXml ? "XML" : "text", identifikatorArchivu: (h.identifikatorArchivu || "").trim(), identifikatorSkartacnihoRizeni: (h.skartacniRizeniId || "").trim(), identifikatorPrejimky: (h.prejimkaId || "").trim(), entit: staged.length, ignorovano: ignorovano.length, odovodneni: (h.odovodneni || "").trim() };
    r.seznamy = (r.seznamy || []).concat([zaznam]);
    let noveStav = r.stav;
    if (mode === "rozhodnuti") {
      if (zaznam.identifikatorSkartacnihoRizeni) r.archivId = zaznam.identifikatorSkartacnihoRizeni;
      staged.forEach(({ p, e, op }) => {
        p.operace = op;
        p.mimo = op === "předložit k výběru" ? "prohlidka" : op === "vyřadit z výběru" ? "upravaRezimu" : null;
        p.rozhodnuti = { datum: st.today(), uzivatelId: st.user().id, odovodneni: zaznam.odovodneni };
        e.vyber = Object.assign({}, e.vyber, { navrhId: r.id, operace: op, datumVyberu: st.today(), posuzovatelId: st.user().id, skartacniRizeniId: p.mimo || !r.archivId ? null : r.archivId });
        st.log("Skartace", D.ident(e), "Rozhodnutí archivu: operace „" + op + "“" + (zaznam.odovodneni ? " (odůvodnění: " + zaznam.odovodneni + ")" : "") + (op === "vyřadit z výběru" ? ". Posuzovatel je vyzván k úpravě skartačního režimu." : op === "předložit k výběru" ? ". Původce je vyzván k archivní prohlídce." : "."));
      });
      const bez = r.polozky.filter((p) => !p.mimo && !p.operace).length;
      const akt = aktivni(r);
      hist(r, "Vložen seznam s rozhodnutím archivu (entit: " + staged.length + ", ignorováno: " + ignorovano.length + (r.archivId ? ", identifikátor skartačního řízení " + r.archivId : "") + ").");
      if (!bez && !akt.every((p) => p.operace === "zničit")) { r.stav = 4; noveStav = 4; hist(r, "Archiv vybral archiválie, řízení pokračuje do stavu 4 (Výběr archiválií)."); }
      st.log("Skartace", r.id, "Vložen seznam s rozhodnutím archivu (" + staged.length + " entit)" + (noveStav === 4 ? "; stav 3 → 4." : "."));
    } else {
      if (zaznam.identifikatorPrejimky) r.prejimkaId = zaznam.identifikatorPrejimky;
      staged.forEach(({ p, e, da }) => {
        p.idDA = da;
        e.vyber = Object.assign({}, e.vyber, { idDA: da });
      });
      hist(r, "Vloženo potvrzení přejímky (entit: " + staged.length + ", ignorováno: " + ignorovano.length + (r.prejimkaId ? ", identifikátor přejímky " + r.prejimkaId : "") + ").");
      st.log("Skartace", r.id, "Vloženo potvrzení přejímky s IdentifikatorDA (" + staged.length + " entit).");
    }
    st.commit();
    const chybi = mode === "rozhodnuti" ? r.polozky.filter((p) => !p.mimo && !p.operace).length : aktivni(r).filter((p) => p.operace === "vybrat za archiválii" && !p.idDA).length;
    return ok({ prijato: staged.length, ignorovano, noveStav, chybi, mode });
  };

  /* Ukázkový (fiktivní) seznam od archivu ve formátu XML (nsesss:Seznam, příloha č. 4 VMV 85/2024). Simuluje archiv. ops: { klíč entity: operace }. */
  D.generujSeznam = function (rid, ops) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    const r = D.rizeni(rid); if (!r) return fail("Skartační řízení neexistuje.");
    if (r.chyba) return fail("Řízení je ve stavu Chyba.");
    if (r.stav !== 3 && r.stav !== 6) return fail("Seznam lze vygenerovat pouze ve stavech 3 a 6 (aktuální stav je " + r.stav + ").");
    if (!E.sip) return fail("Generování XML seznamu není dostupné.");
    const mode = r.stav === 3 ? "rozhodnuti" : "prejimka";
    for (const k of Object.keys(ops || {})) if (D.OPERACE.indexOf(ops[k]) < 0) return fail("Neplatná operace „" + ops[k] + "“ (platné: " + D.OPERACE.join(", ") + ").");
    try {
      const x = E.sip.seznamXml(r, mode, ops || {}, { identifikatorArchivu: r.seznamy && r.seznamy.length ? r.seznamy[r.seznamy.length - 1].identifikatorArchivu : "", skartacniRizeniId: r.archivId || "", prejimkaId: r.prejimkaId || "" });
      return ok({ xml: x.xml, entit: x.entit, mode, hlavicka: x.attrs });
    } catch (ex) { return fail("Seznam se nepodařilo vygenerovat: " + (ex && ex.message ? ex.message : ex)); }
  };
  /* Navrhovaná (výchozí) rozhodnutí pro generování ukázkového seznamu. */
  D.vychoziOperace = function (rid) {
    const r = D.rizeni(rid); if (!r) return [];
    return aktivni(r).map((p) => { const e = D.byKey(p.key); return { key: p.key, ident: D.ident(e), nazev: D.kindOf(e) === "spis" ? e.nazev : e.vec, znak: znakOf(e), operace: znakOf(e) === "S" ? "zničit" : "vybrat za archiválii" }; });
  };

  /* Ukázkový (fiktivní) seznam pro demonstraci. */
  D.ukazkovySeznam = function (rid) {
    const r = D.rizeni(rid); if (!r) return "";
    const akt = aktivni(r);
    if (r.stav === 3) return akt.map((p) => { const e = D.byKey(p.key); return D.ident(e) + ";" + (znakOf(e) === "S" ? "zničit" : "vybrat za archiválii"); }).join("\n");
    if (r.stav === 6) return akt.filter((p) => p.operace === "vybrat za archiválii").map((p, i) => D.ident(D.byKey(p.key)) + ";DA-FIKT-" + U.year(st.today()) + "-" + U.pad(i + 1, 4)).join("\n");
    return "";
  };

  D.novyRizeni = function (popis) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    const n = ++S().counters.rizeni;
    const r = D.noveRizeniObjekt("SKART-" + U.year(st.today()) + "/" + U.pad(n, 3), st.nowIso(), st.user().id, (popis || "").trim());
    S().rizeni.push(r);
    st.log("Skartace", r.id, "Založeno nové skartační řízení" + (r.popis ? " („" + r.popis + "“)" : "") + ".");
    st.commit();
    return ok({ id: r.id });
  };
  D.zrusRizeni = function (rid) {
    if (!E.rbac.can("skartace.manage")) return fail(E.rbac.denyReason("skartace.manage"));
    const r = D.rizeni(rid);
    if (!r) return fail("Skartační řízení neexistuje.");
    if (r.stav !== 0 || r.polozky.length) return fail("Zrušit lze pouze řízení ve stavu 0 bez položek v návrhu.");
    S().rizeni = S().rizeni.filter((x) => x !== r);
    st.log("Skartace", r.id, "Prázdné skartační řízení zrušeno.");
    st.commit();
    return ok();
  };
  D.noveRizeniObjekt = (id, ts, uzivatelId, popis) => ({ id, popis: popis || "", stav: 0, chyba: null, polozky: [], archivId: null, prejimkaId: null, balicky: [], predavaci: [], seznamy: [], odeslano: null, historie: [{ ts, stav: 0, uzivatelId, popis: "Řízení založeno, zahájena příprava návrhu." }] });
})(window.ESSL = window.ESSL || {});

