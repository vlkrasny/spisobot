/* Doménová logika eSSL: režimy, dokumenty, spisy, křížové odkazy, příjem. Vše s auditním zápisem do transakčního protokolu. */
(function (E) {
  "use strict";
  const U = E.util, st = E.store;
  const D = (E.domain = {});
  const ok = (o) => Object.assign({ ok: true }, o || {});
  const fail = (error, o) => Object.assign({ ok: false, error }, o || {});
  D.ok = ok; D.fail = fail;
  const I = () => st.idx;
  const S = () => st.state;

  /* ============ přístup k entitám ============ */
  D.doc = (id) => I().docs[id] || null;
  D.spis = (id) => I().spisy[id] || null;
  D.vs = (id) => I().vs[id] || null;
  D.osoba = (id) => { let o = I().osoby[id]; while (o && o.slouceno) o = I().osoby[o.slouceno]; return o || null; };
  D.rezim = (id) => I().rezimy[id] || null;
  D.docsOf = (spisId) => S().docs.filter((d) => d.spisId === spisId);
  D.byKey = (key) => { const [k, id] = String(key).split(":"); return k === "s" ? D.spis(id) : D.doc(id); };
  D.keyOf = (kind, e) => (kind === "spis" ? "s:" : "d:") + e.id;
  D.ident = (e) => (e.znacka ? e.znacka : e.cj);
  D.kindOf = (e) => (e.znacka ? "spis" : "dokument");

  D.vsPath = function (id) {
    const out = []; let v = D.vs(id);
    while (v) { out.unshift(v); v = v.parent ? D.vs(v.parent) : null; }
    return out;
  };
  D.vsLabel = (id) => { const v = D.vs(id); return v ? v.znak + " " + v.nazev : "–"; };
  D.vsChildren = (id) => S().vs.filter((v) => v.parent === id);
  D.vsActive = (v) => !v.datumUzavreni;
  D.vsLeaf = (v) => D.vsChildren(v.id).length === 0 && v.parent;
  D.vsLeaves = () => S().vs.filter((v) => D.vsLeaf(v) && D.vsActive(v));
  /* Stavy spisu po uzavření: uzavřený, předaný do spisovny (čeká na převzetí), ve spisovně. Metadata i obsah jsou ve všech třech zafixovány. */
  D.SPIS_UZAVRENE = ["uzavrena", "predana", "vespisovne"];
  D.spisUzavren = (s) => !!s && D.SPIS_UZAVRENE.indexOf(s.stav) >= 0;

  /* ============ skartační režimy ============ */
  D.rezimLabel = (r) => (!r ? "–" : r.externi ? r.znak + " / ext. událost" : r.znak + " / " + r.lhuta + " " + U.plural(r.lhuta, "rok", "roky", "let"));
  D.rezimLong = (r) => (!r ? "–" : r.znak + ", " + r.lhuta + " " + U.plural(r.lhuta, "rok", "roky", "let") + ", " + r.udalost);
  const rezEq = (a, b) => a && b && a.znak === b.znak && a.lhuta === b.lhuta && a.udalost === b.udalost && !!a.externi === !!b.externi;
  D.rezimEq = rezEq;

  D.rezimDoc = function (d) {
    const druh = d.druhId && I().druhy[d.druhId];
    if (druh && druh.rezimId) return D.rezim(druh.rezimId);
    if (d.rezimId) return D.rezim(d.rezimId);
    if (d.spisId) { const s = D.spis(d.spisId); if (s) return D.rezim(s.rezimId); }
    const v = d.vsId && D.vs(d.vsId);
    return v ? D.rezim(v.rezimId) : null;
  };

  function datumSpusteni(r, kind, e) {
    // datum, od jehož roku se lhůta počítá
    if (r.externi) return e.externiUdalost ? e.externiUdalost.datum : null;
    if (kind === "dokument" && e.spisId) { const s = D.spis(e.spisId); return r.udalost.indexOf("vyřízení") >= 0 ? (s && s.datumVyrizeni) || e.datumVyrizeni : s && s.datumUzavreni; }
    if (r.udalost.indexOf("vyřízení") >= 0) return e.datumVyrizeni;
    return e.datumUzavreni || null;
  }
  D.rokVyrazeniRezim = function (r, kind, e) {
    if (!r) return null;
    const dt = datumSpusteni(r, kind, e);
    return dt ? U.year(dt) + r.lhuta + 1 : null;
  };
  /* Rok vyřazení entity = rok spuštění lhůty + lhůta + 1 (6.1.8). U konfliktu vítězný režim. */
  D.rokVyrazeni = function (e) {
    if (e.vysledekKonfliktu) return e.vysledekKonfliktu.rokVyrazeni;
    const kind = D.kindOf(e);
    if (kind === "spis") {
      if (!D.spisUzavren(e)) return null;
      return D.rokVyrazeniRezim(D.rezim(e.rezimId), "spis", e);
    }
    if (e.spisId) { const s = D.spis(e.spisId); return s ? D.rokVyrazeni(s) : null; }
    if (e.stav !== "uzavrena" && e.stav !== "znicena") return null;
    return e.rokVyrazeni || D.rokVyrazeniRezim(D.rezimDoc(e), "dokument", e);
  };
  D.rezimView = function (e) {
    const kind = D.kindOf(e);
    if (e.vysledekKonfliktu) {
      const vk = e.vysledekKonfliktu;
      return { label: vk.znak + " / " + vk.lhuta + " " + U.plural(vk.lhuta, "rok", "roky", "let"), znak: vk.znak, rok: vk.rokVyrazeni, konflikt: false, vyreseno: true, text: "Výsledek vyhodnocení konfliktu (" + vk.znak + ")" };
    }
    const r = kind === "spis" ? D.rezim(e.rezimId) : D.rezimDoc(e);
    return { label: D.rezimLabel(r), znak: r ? r.znak : "–", rok: D.rokVyrazeni(e), konflikt: !!D.conflictOf(e), vyreseno: false, text: r ? D.rezimLong(r) : "" };
  };

  /* ---------- konflikt režimů (6.1.8) ---------- */
  D.conflictOf = function (e) {
    if (D.kindOf(e) !== "spis") return null;
    if (e.vysledekKonfliktu) return null;
    const items = [{ zdroj: "Spis " + e.znacka, r: D.rezim(e.rezimId), kind: "spis", e }];
    D.docsOf(e.id).forEach((d) => {
      const druh = d.druhId && I().druhy[d.druhId];
      if (druh && druh.rezimId) items.push({ zdroj: "Dokument " + d.cj + " (druh „" + druh.nazev + "“)", r: D.rezim(druh.rezimId), kind: "dokument", e: d });
    });
    (e.kriz || []).filter((k) => k.typ === "pevny").forEach((k) => {
      const o = D.spis(k.spisId);
      if (o && D.spisUzavren(o)) items.push({ zdroj: "Pevný odkaz " + o.znacka, r: D.rezim(o.rezimId), kind: "spis", e: o });
    });
    const uniq = [];
    items.forEach((it) => { if (it.r && !uniq.some((u) => rezEq(u.r, it.r))) uniq.push(it); });
    return uniq.length > 1 ? uniq : null;
  };
  const RANK = { A: 3, V: 2, S: 1 };
  D.computeConflict = function (spis, items) {
    let znak = "S", rok = 0, lhuta = 0, deferred = false;
    items.forEach((it) => { if (RANK[it.r.znak] > RANK[znak]) znak = it.r.znak; });
    items.forEach((it) => {
      const trig = it.kind === "spis" ? it.e : spis;
      if (it.r.externi && !trig.externiUdalost) { deferred = true; return; }
      const rr = D.rokVyrazeniRezim(it.r, "spis", trig);
      if (rr && rr > rok) { rok = rr; lhuta = it.r.lhuta; }
    });
    const win = items.find((it) => it.r.znak === znak);
    return { znak, rokVyrazeni: deferred ? null : rok, lhuta, deferred, vitez: win ? win.zdroj : "" };
  };
  D.resolveConflict = function (spisId) {
    const s = D.spis(spisId);
    if (!s) return fail("Spis neexistuje.");
    const items = D.conflictOf(s);
    if (!items) return fail("U tohoto spisu není žádný konflikt skartačních režimů.");
    const res = D.computeConflict(s, items);
    if (res.deferred) return fail("Výsledek nelze určit, jeden z režimů čeká na externí spouštěcí událost.");
    const vk = { znak: res.znak, lhuta: res.lhuta, rokVyrazeni: res.rokVyrazeni, puvodni: items.map((i) => D.rezimLabel(i.r)), vitez: res.vitez, datum: st.today(), uzivatelId: st.user().id };
    const group = [s].concat((s.kriz || []).filter((k) => k.typ === "pevny").map((k) => D.spis(k.spisId)).filter((o) => o && D.spisUzavren(o)));
    group.forEach((g) => { g.vysledekKonfliktu = Object.assign({}, vk); g.rokVyrazeni = vk.rokVyrazeni; });
    st.log("Skartace", s.znacka, "Vyhodnocen konflikt skartačních režimů (" + vk.puvodni.join(" × ") + "): výsledek " + vk.znak + ", rok vyřazení " + vk.rokVyrazeni + (group.length > 1 ? ", včetně " + (group.length - 1) + " pevně provázaných spisů" : "") + ".");
    st.commit();
    return ok({ vysledek: vk, pocet: group.length });
  };

  /* ---------- externí spouštěcí událost ---------- */
  D.zadejExterniUdalost = function (key, datum, popis) {
    const e = D.byKey(key);
    if (!e) return fail("Entita neexistuje.");
    if (!datum) return fail("Zadejte datum nastání události.");
    e.externiUdalost = { datum, popis: popis || "", uzivatelId: st.user().id };
    if (D.kindOf(e) === "spis") e.rokVyrazeni = D.rokVyrazeni(e);
    st.log("Skartace", D.ident(e), "Zaznamenána externí spouštěcí událost (" + U.fmtDate(datum) + "), rok vyřazení " + D.rokVyrazeni(e) + ".");
    st.commit();
    return ok();
  };

  /* ============ viditelnost a přístup ============ */
  D.visible = (e) => !E.rbac.hidden(e);

  /* ============ dokumenty ============ */
  D.smerLabel = { prichozi: "Příchozí", odchozi: "Odchozí", vlastni: "Vlastní" };
  D.docStavLabel = { otevrena: "Otevřený", vyrizena: "Vyřízený", uzavrena: "Uzavřený", znicena: "Zničený", prenesena: "Převedený" };
  D.spisStavLabel = { otevrena: "Otevřený", vyrizena: "Vyřízený", uzavrena: "Uzavřený", znicena: "Zničený", prenesena: "Převedený" };

  /* Druh listinné zásilky (způsob převzetí u zásilky doručené v listinné podobě) */
  D.DRUHY_ZASILKY = ["Obyčejná zásilka", "Doporučená zásilka", "Doporučená do vlastních rukou", "Doporučená s dodejkou", "Cenné psaní", "Balík", "Kurýrní služba", "Osobní předání"];
  D.docAllowedFormats = () => S().nastaveni.prijimaneFormaty;
  D.extToFormat = function (name) {
    const e = (String(name).split(".").pop() || "").toLowerCase();
    return { pdf: "PDF/A-2b", docx: "DOCX", xlsx: "XLSX", xml: "XML", isdoc: "ISDOC", isdocx: "ISDOCX", zfo: "ZFO", zip: "ZIP", eml: "EML", txt: "TXT", doc: "DOC", xls: "XLS", odt: "ODT", jpg: "JPEG", png: "PNG", tif: "TIFF", tiff: "TIFF", rtf: "RTF", html: "HTML" }[e] || e.toUpperCase();
  };
  D.formatAllowed = (fmt) => D.docAllowedFormats().indexOf(fmt) >= 0 || (fmt === "PDF/A-2b") || /^PDF/.test(fmt);

  /* Úprava metadat dokumentu. Číslo jednací a identifikátor (JID) se měnit nedají. `popis` (nepovinné) = popisky polí a formátování hodnot do protokolu. */
  const DOC_EDIT_KEYS = ["vec", "vsId", "datumDoruceni", "datumVytvoreni", "zpusobDoruceni", "zpusobOdeslani", "druhZasilky", "zpracovatelId", "lhutaVyrizeni", "druhId", "pocetListu", "pocetPriloh", "fyzickeUmisteni", "instrukce", "casDoruceni", "odeslaniOdesilatelem", "cjOdesilatele"];
  D.ZPUSOBY_DORUCENI = ["ISDS", "E-mail", "Listinná zásilka"];
  /* Zajišťovací prvek komponenty (příloha č. 8 VMV 85/2024): typ, poskytovatel, úroveň, identifikace certifikátu, platnost, rozhodný okamžik, způsob a výsledek ověření, zneplatnění. Identifikátory certifikátů jsou fiktivní. */
  D.novyZP = function (o) {
    const kdy = o.overeno || st.nowIso();
    return Object.assign({ typ: "Uznávaná elektronická pečeť", poskytovatel: "PostSignum QCA 4", uroven: "kvalifikovaná", platnostOd: "2024-02-01", platnostDo: "2026-02-01", vysledek: "platný", overeno: kdy, rozhodnyOkamzik: kdy, overeniZpusob: "Seznam zneplatněných certifikátů (CRL) poskytovatele", zneplatneni: null }, o, { certifikatId: o.certifikatId || "FIKT-" + U.sha256(String(o.podepisujici) + kdy).slice(0, 12).toUpperCase() });
  };
  D.upravDoc = function (id, patch, popis) {
    const d = D.doc(id);
    if (!d) return fail("Dokument neexistuje.");
    if (d.stav === "uzavrena" || d.stav === "znicena" || d.znepristupneno) return fail("Uzavřený dokument nelze upravovat (metadata jsou zafixována).");
    const sp = d.spisId && D.spis(d.spisId);
    if (sp && D.spisUzavren(sp)) return fail("Dokument je ve spisu, který je uzavřen.");
    const emp = (v) => (v == null ? "" : v);
    const keys = Object.keys(patch);
    for (const k of keys) if (DOC_EDIT_KEYS.indexOf(k) < 0) return fail("Položku „" + k + "“ nelze upravit (číslo jednací a identifikátor jsou neměnné).");
    const zmenene = keys.filter((k) => emp(patch[k]) !== emp(d[k]));
    const isoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
    for (const k of zmenene) {
      const v = patch[k];
      if (k === "vec" && !String(v || "").trim()) return fail("Věc (popis dokumentu) nesmí být prázdná.", { pole: k });
      if (k === "vsId" && v) {
        if (d.spisId) return fail("Dokument je ve spisu, věcná skupina se řídí spisem.", { pole: k });
        const vs = D.vs(v);
        if (!vs || !D.vsLeaf(vs) || !D.vsActive(vs)) return fail("Vyberte platnou (neuzavřenou) věcnou skupinu nejnižší úrovně.", { pole: k });
        if (!vs.rezimId) return fail("Věcná skupina nemá přiřazen skartační režim.", { pole: k });
      }
      if (k === "datumDoruceni" || k === "datumVytvoreni") {
        if (!isoDate(v)) return fail("Zadejte platné datum.", { pole: k });
        if (v > st.today()) return fail("Datum nesmí být v budoucnosti.", { pole: k });
      }
      if (k === "lhutaVyrizeni" && v && !isoDate(v)) return fail("Zadejte platné datum lhůty.", { pole: k });
      if (k === "zpusobDoruceni" && D.ZPUSOBY_DORUCENI.indexOf(v) < 0) return fail("Neplatný způsob doručení.", { pole: k });
      if (k === "zpusobOdeslani" && v && !D.VYP_ZPUSOBY.some((z) => z.v === v) && v !== "ISDS") return fail("Neplatný způsob odeslání.", { pole: k });
      if (k === "druhZasilky" && D.DRUHY_ZASILKY.indexOf(v) < 0) return fail("Vyberte druh zásilky.", { pole: k });
      if (k === "druhId" && v && !I().druhy[v]) return fail("Druh dokumentu neexistuje.", { pole: k });
      if (k === "zpracovatelId") { const u = S().users.find((x) => x.id === v); if (!u || !D.uzivatelAktivni(u)) return fail("Vyberte aktivního zpracovatele.", { pole: k }); }
      if (k === "pocetPriloh" && !(Number.isInteger(v) && v >= 0 && v <= 999)) return fail("Počet příloh musí být celé číslo 0 až 999.", { pole: k });
      if (k === "pocetListu" && !(Number.isInteger(v) && v >= 1 && v <= 9999)) return fail("Počet listů musí být celé číslo od 1.", { pole: k });
      if ((k === "fyzickeUmisteni" || k === "instrukce") && String(v || "").length > 500) return fail("Text je příliš dlouhý (nejvýše 500 znaků).", { pole: k });
      if ((k === "casDoruceni" || k === "odeslaniOdesilatelem" || k === "cjOdesilatele") && d.smer !== "prichozi") return fail("Údaj se eviduje pouze u příchozího dokumentu.", { pole: k });
      if (k === "casDoruceni" && v && (d.podoba !== "digitalni" || !/^\d{2}:\d{2}:\d{2}$/.test(v))) return fail("Čas doručení se eviduje u digitálního dokumentu ve tvaru hh:mm:ss.", { pole: k });
      if (k === "odeslaniOdesilatelem" && v) {
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v) || isNaN(Date.parse(v))) return fail("Zadejte platné datum a čas odeslání.", { pole: k });
        if (v.slice(0, 10) > (patch.datumDoruceni || d.datumDoruceni || st.today())) return fail("Odeslání odesílatelem nemůže následovat po doručení.", { pole: k });
      }
      if (k === "cjOdesilatele" && String(v || "").length > 100) return fail("Identifikace dokumentu odesílatele může mít nejvýše 100 znaků.", { pole: k });
    }
    if (!zmenene.length) return ok({ beze: true });
    const zm = [];
    zmenene.forEach((k) => {
      const p = popis && popis[k], f = (v) => (emp(v) === "" ? "(prázdné)" : p && p[1] ? p[1](v) : v);
      zm.push((p ? p[0] : k) + ": „" + f(d[k]) + "“ → „" + f(patch[k]) + "“");
      d[k] = patch[k] === "" ? null : patch[k];
    });
    d.posledniZmena = st.today();
    st.log("Změna metadat", d.cj, "Změněna metadata dokumentu: " + zm.join("; ") + ".");
    st.commit();
    return ok();
  };
  /* Přidání komponent (souborů) k existujícímu dokumentu. Metadata uzavřeného či vyřazeného dokumentu jsou zafixována. */
  D.pridejKomponenty = function (id, komps) {
    const doc = D.doc(id);
    if (!doc) return fail("Dokument neexistuje.");
    if (doc.stav === "uzavrena" || doc.stav === "znicena" || doc.stav === "prenesena" || doc.znepristupneno) return fail("Uzavřený dokument nelze měnit, komponenty již nelze přidat.");
    const sp = doc.spisId && D.spis(doc.spisId);
    if (sp && D.spisUzavren(sp)) return fail("Dokument je ve spisu, který je uzavřen.");
    if (!komps || !komps.length) return fail("Připojte alespoň jednu komponentu (soubor).");
    const max = S().nastaveni.maxVelikostMB * 1048576;
    for (const k of komps) {
      if (k.velikost > max) return fail("Soubor „" + k.nazev + "“ překračuje limit " + S().nastaveni.maxVelikostMB + " MB.");
      if (!D.formatAllowed(k.format)) return fail("Formát „" + k.format + "“ (soubor „" + k.nazev + "“) není přijímán.");
      if (!k.hash) return fail("Soubor „" + k.nazev + "“ ještě není zpracován.");
    }
    komps.forEach((k) => {
      const hlavni = !doc.komponenty.some((x) => x.typ === "hlavni");
      doc.komponenty.push({ id: "k-" + U.uid(""), nazev: k.nazev, format: k.format, verze: 1, velikost: k.velikost, typ: hlavni ? "hlavni" : "vedlejsi", schvaleno: false, zajistovaciPrvky: [], text: doc.vec, hash: k.hash, hashAlgo: "SHA-256", datumZmeny: st.today() });
    });
    doc.posledniZmena = st.today();
    st.log("Změna metadat", doc.cj, "Připojeny komponenty (" + komps.length + "): " + komps.map((k) => "„" + k.nazev + "“").join(", ") + ".");
    st.commit();
    return ok({ pridano: komps.length });
  };

  /* Volné křížové odkazy dokumentu (NSESSS 4.1.1): jednosměrný odkaz na jiný dokument nebo spis, klíč cíle je d:<id> nebo s:<id>. */
  function krizDocGuard(id) {
    const d = D.doc(id);
    if (!d) return { err: "Dokument neexistuje." };
    if (d.stav === "uzavrena" || d.stav === "znicena" || d.stav === "prenesena" || d.znepristupneno) return { err: "Uzavřený dokument nelze měnit, odkazy upravit nelze." };
    const sp = d.spisId && D.spis(d.spisId);
    if (sp && D.spisUzavren(sp)) return { err: "Dokument je ve spisu, který je uzavřen." };
    return { d };
  }
  D.pridejKrizDoc = function (id, key, popis) {
    const g = krizDocGuard(id); if (g.err) return fail(g.err);
    const d = g.d, e = key && /^[ds]:/.test(key) ? D.byKey(key) : null;
    if (!e) return fail("Vyberte dokument nebo spis, na který se odkazuje.");
    if (e === d) return fail("Dokument nemůže odkazovat sám na sebe.");
    if (e.stav === "znicena" || e.stav === "prenesena" || e.znepristupneno) return fail("Na zničenou, předanou nebo znepřístupněnou entitu odkázat nelze.");
    if (String(popis || "").length > 200) return fail("Popis odkazu může mít nejvýše 200 znaků.");
    d.kriz = d.kriz || [];
    if (d.kriz.some((k) => k.cil === key)) return fail("Odkaz na tuto entitu již existuje.");
    d.kriz.push({ typ: "volny", cil: key, popis: (popis || "").trim() });
    d.posledniZmena = st.today();
    st.log("Změna metadat", d.cj, "Přidán volný křížový odkaz na " + D.ident(e) + ".");
    st.commit();
    return ok();
  };
  D.odeberKrizDoc = function (id, key) {
    const g = krizDocGuard(id); if (g.err) return fail(g.err);
    const d = g.d;
    if (!(d.kriz || []).some((k) => k.cil === key)) return fail("Odkaz neexistuje.");
    const e = D.byKey(key);
    d.kriz = d.kriz.filter((k) => k.cil !== key);
    d.posledniZmena = st.today();
    st.log("Změna metadat", d.cj, "Odebrán volný křížový odkaz na " + (e ? D.ident(e) : key) + ".");
    st.commit();
    return ok();
  };

  D.vyridDoc = function (id) {
    const d = D.doc(id);
    if (!d || d.stav !== "otevrena") return fail("Vyřídit lze pouze otevřený dokument.");
    const sp = d.spisId && D.spis(d.spisId);
    if (sp && sp.stav !== "otevrena") return fail("Spis dokumentu není otevřený.");
    d.stav = "vyrizena"; d.datumVyrizeni = st.today(); d.posledniZmena = st.today();
    st.log("Změna stavu", d.cj, "Stav dokumentu změněn z „Otevřený“ na „Vyřízený“.");
    st.commit();
    return ok();
  };
  D.zrusVyrizeniDoc = function (id) {
    const d = D.doc(id);
    if (!d || d.stav !== "vyrizena") return fail("Zrušit vyřízení lze pouze u vyřízeného dokumentu.");
    const sp = d.spisId && D.spis(d.spisId);
    if (sp && sp.stav !== "otevrena") return fail("Nejprve zrušte vyřízení spisu.");
    d.stav = "otevrena"; d.datumVyrizeni = null; d.posledniZmena = st.today();
    st.log("Změna stavu", d.cj, "Vyřízení dokumentu zrušeno, stav změněn na „Otevřený“.");
    st.commit();
    return ok();
  };
  /* Dokument se samostatně neuzavírá. Uzavře se pouze uzavřením spisu (D.uzavriSpis); dokument mimo spis uzavřít nelze vůbec. */
  D.uzavriDoc = function (id) {
    const d = D.doc(id);
    if (!d) return fail("Dokument neexistuje.");
    return fail(d.spisId ? "Dokument se samostatně neuzavírá. Uzavře se uzavřením spisu." : "Dokument mimo spis nelze uzavřít. Nejprve ho vložte do spisu, uzavře se uzavřením spisu.");
  };

  D.znepristupni = function (key, duvod) {
    const e = D.byKey(key);
    if (!e) return fail("Entita neexistuje.");
    const kind = D.kindOf(e);
    if (!duvod || duvod.trim().length < 10) return fail("Uveďte důvod znepřístupnění (nejméně 10 znaků).");
    if (e.znepristupneno) return fail("Entita je již znepřístupněna.");
    if (e.pozastaveni) return fail("Entita má pozastavenou skartační operaci – znepřístupnění není možné (6.1.13).");
    if (e.stav === "znicena") return fail("Zničená entita již obsahuje pouze hlavičku metadat.");
    const u = st.user();
    if (kind === "dokument") {
      const vlastni = e.zpracovatelId === u.id || e.prijalId === u.id;
      const spravceOk = E.rbac.hasRole("spravce") && !e.spisId;
      if (!vlastni && !spravceOk) return fail("Dokument smí znepřístupnit jeho zpracovatel nebo příjemce; správce pouze dokument nezařazený do spisu (7.2.12).");
    } else {
      if (D.docsOf(e.id).length) return fail("Znepřístupnit lze pouze spis bez dokumentů (7.2.12). Znepřístupněte jednotlivé dokumenty.");
      if (!E.rbac.hasRole("spravce")) return fail("Spis bez dokumentů smí znepřístupnit pouze správce.");
    }
    e.znepristupneno = { datum: st.today(), duvod: duvod.trim(), uzivatelId: u.id };
    st.log("Znepřístupnění", D.ident(e), "Entita znepřístupněna (důvod: " + duvod.trim() + "). Pro běžné uživatele se jeví jako zničená.");
    st.commit();
    return ok();
  };
  D.zpristupni = function (key) {
    const e = D.byKey(key);
    if (!e || !e.znepristupneno) return fail("Entita není znepřístupněna.");
    if (!E.rbac.can("znepristupnit.zpristupnit")) return fail(E.rbac.denyReason("znepristupnit.zpristupnit"));
    e.znepristupneno = null;
    st.log("Znepřístupnění", D.ident(e), "Entita opět zpřístupněna posuzovatelem skartační operace.");
    st.commit();
    return ok();
  };

  /* ---------- vkládání do spisu ---------- */
  D.vlozDoSpisu = function (docId, spisId) {
    const d = D.doc(docId), s = D.spis(spisId);
    if (!d || !s) return fail("Dokument nebo spis neexistuje.");
    if (D.spisUzavren(s)) return fail("Do uzavřeného spisu nelze vkládat dokumenty (3.4.6).");
    if (s.stav === "vyrizena") return fail("Spis je vyřízen. Nejprve zrušte jeho vyřízení.");
    if (s.znepristupneno || d.znepristupneno) return fail("Znepřístupněnou entitu nelze měnit.");
    if (d.stav === "uzavrena" || d.stav === "znicena") return fail("Uzavřený dokument nelze vložit do spisu.");
    if (d.spisId === s.id) return fail("Dokument je v tomto spisu již vložen.");
    if (d.spisId) return fail("Dokument je již součástí jiného spisu (" + D.spis(d.spisId).znacka + "). Nejprve jej vyjměte.");
    d.spisId = s.id; d.vsId = s.vsId;
    d.poradiVeSpisu = Math.max(0, ...D.docsOf(s.id).map((x) => x.poradiVeSpisu || 0)) + 1;
    const v = D.vs(s.vsId);
    if (v && v.cjMode === "spis") { d.puvodniCj = (d.puvodniCj || []).concat([d.cj]); d.cj = s.znacka + "-" + d.poradiVeSpisu; }
    d.posledniZmena = st.today(); s.posledniZmena = st.today();
    st.log("Vložení do spisu", s.znacka, "Dokument " + (d.puvodniCj && d.puvodniCj.length && v.cjMode === "spis" ? d.puvodniCj[d.puvodniCj.length - 1] + " (nové ČJ " + d.cj + ")" : d.cj) + " vložen do spisu " + s.znacka + " (" + D.vsLabel(s.vsId) + ").");
    st.commit();
    return ok({ cj: d.cj });
  };
  D.vyjmiZeSpisu = function (docId) {
    const d = D.doc(docId);
    if (!d || !d.spisId) return fail("Dokument není ve spisu.");
    const s = D.spis(d.spisId);
    if (D.spisUzavren(s)) return fail("Z uzavřeného spisu nelze vyjímat dokumenty (3.4.6).");
    if (s.stav === "vyrizena") return fail("Spis je vyřízen – vyjmutí dokumentu není možné.");
    if (d.stav !== "otevrena") return fail("Vyřízený dokument nelze ze spisu vyjmout.");
    const v = D.vs(s.vsId);
    if (v && v.cjMode === "spis" && d.puvodniCj && d.puvodniCj.length) { d.cj = d.puvodniCj[d.puvodniCj.length - 1]; }
    const zn = s.znacka;
    d.spisId = null; d.poradiVeSpisu = null; d.posledniZmena = st.today();
    st.log("Vložení do spisu", zn, "Dokument " + d.cj + " vyjmut ze spisu " + zn + ".");
    st.commit();
    return ok();
  };

  /* ============ spisy ============ */
  D.zalozTypovySpis = function (vsId, nazev) {
    const v = D.vs(vsId);
    if (!v || !v.typove) return fail("Věcná skupina není typová.");
    if (!nazev || !nazev.trim()) return fail("Zadejte název typového spisu.");
    if (S().typSpisy.some((t) => t.vsId === vsId && U.fold(t.nazev) === U.fold(nazev.trim()))) return fail("Typový spis s tímto názvem již existuje.");
    const sab = S().sablony[vsId];
    const id = "ts-" + U.uid("");
    const ts = { id, nazev: nazev.trim(), vsId, datumZalozeni: st.today(), datumUzavreni: null, soucasti: [] };
    ((sab && sab.soucasti) || []).forEach((sc, i) => {
      const sid = id + "-s" + (i + 1);
      ts.soucasti.push({ id: sid, znak: v.znak + "." + sc.znak, nazev: sc.nazev, rezimId: sc.rezimId });
      S().dily.push({ id: sid + "-d" + U.year(st.today()), soucastId: sid, tsId: id, od: U.year(st.today()) + "-01-01", do: U.year(st.today()) + "-12-31", stav: "otevreny", rezimId: sc.rezimId });
    });
    S().typSpisy.push(ts);
    st.log("Založení", nazev.trim(), "Založen typový spis „" + nazev.trim() + "“ ve věcné skupině " + D.vsLabel(vsId) + " (součástí: " + ts.soucasti.length + ").");
    st.commit();
    return ok({ ts });
  };

  D.zalozSpis = function (f) {
    const v = D.vs(f.vsId);
    if (!f.nazev || !f.nazev.trim()) return fail("Zadejte název spisu.");
    if (!v) return fail("Vyberte věcnou skupinu.");
    if (!D.vsLeaf(v)) return fail("Spis lze založit pouze v nejnižší úrovni věcné skupiny.");
    if (v.datumUzavreni) return fail("Věcná skupina je uzavřena – spis v ní nelze založit.");
    const sp = { id: "s" + U.uid(""), jid: st.nextJid(U.year(st.today()), "S"), znacka: st.nextSpis(U.year(st.today())), nazev: f.nazev.trim(), vsId: v.id, tsId: null, soucastId: null, dilId: null, stav: "otevrena", zpracovatelId: f.zpracovatelId || st.user().id, uzel: st.user().uzel, datumZalozeni: st.today(), datumVyrizeni: null, datumUzavreni: null, rezimId: null, rokVyrazeni: null, vysledekKonfliktu: null, kriz: [], poznamky: [], klicovaSlova: [], jineOsoby: [], umisteni: "", pristup: null, pozastaveni: null, znepristupneno: null, vyrazeni: null, instrukce: f.instrukce || "", lhutaVyrizeni: f.lhutaVyrizeni || null, posledniZmena: st.today() };
    if (v.typove) {
      const ts = I().ts[f.tsId];
      if (!ts || ts.vsId !== v.id) return fail("Vyberte typový spis.");
      if (ts.datumUzavreni) return fail("Typový spis je uzavřen.");
      const sc = ts.soucasti.find((x) => x.id === f.soucastId);
      if (!sc) return fail("Vyberte součást typového spisu (režim se určuje u součásti).");
      let dil = S().dily.find((x) => x.soucastId === sc.id && x.stav === "otevreny");
      if (!dil) {
        const y = U.year(st.today());
        dil = { id: sc.id + "-d" + y + U.uid(""), soucastId: sc.id, tsId: ts.id, od: y + "-01-01", do: y + "-12-31", stav: "otevreny", rezimId: sc.rezimId };
        S().dily.push(dil);
      }
      sp.tsId = ts.id; sp.soucastId = sc.id; sp.dilId = dil.id; sp.rezimId = dil.rezimId;
    } else {
      if (!v.rezimId) return fail("Věcná skupina nemá přiřazen skartační režim.");
      sp.rezimId = v.rezimId;
    }
    S().spisy.push(sp);
    st.log("Založení", sp.znacka, "Založen spis „" + sp.nazev + "“ ve věcné skupině " + D.vsLabel(v.id) + ", skartační režim " + D.rezimLabel(D.rezim(sp.rezimId)) + ".");
    st.commit();
    if (f.docId) { const r = D.vlozDoSpisu(f.docId, sp.id); if (!r.ok) return ok({ spis: sp, varovani: r.error }); }
    return ok({ spis: sp });
  };

  D.upravSpis = function (id, patch) {
    const s = D.spis(id);
    if (!s) return fail("Spis neexistuje.");
    if (D.spisUzavren(s) || s.znepristupneno) return fail("Uzavřený spis nelze upravovat.");
    if (patch.instrukce != null && String(patch.instrukce).length > 500) return fail("Instrukce nebo komentář může mít nejvýše 500 znaků.", { pole: "instrukce" });
    const zm = [];
    Object.keys(patch).forEach((k) => { if (patch[k] !== s[k]) { zm.push(k + ": „" + (s[k] == null ? "" : s[k]) + "“ → „" + patch[k] + "“"); s[k] = patch[k]; } });
    if (!zm.length) return ok({ beze: true });
    s.posledniZmena = st.today();
    st.log("Změna metadat", s.znacka, "Změněna metadata spisu: " + zm.join("; ") + ".");
    st.commit();
    return ok();
  };

  D.vyridSpis = function (id) {
    const s = D.spis(id);
    if (!s || s.stav !== "otevrena") return fail("Vyřídit lze pouze otevřený spis.");
    const docs = D.docsOf(id);
    docs.forEach((d) => { if (d.stav === "otevrena") { d.stav = "vyrizena"; d.datumVyrizeni = st.today(); } });
    s.stav = "vyrizena"; s.datumVyrizeni = st.today(); s.posledniZmena = st.today();
    st.log("Změna stavu", s.znacka, "Stav spisu změněn z „Otevřená“ na „Vyřízená“ (vyřízeno dokumentů: " + docs.length + ").");
    st.commit();
    return ok();
  };
  D.zrusVyrizeniSpisu = function (id) {
    const s = D.spis(id);
    if (!s || s.stav !== "vyrizena") return fail("Zrušit vyřízení lze pouze u vyřízeného spisu.");
    D.docsOf(id).forEach((d) => { if (d.stav === "vyrizena") { d.stav = "otevrena"; d.datumVyrizeni = null; } });
    s.stav = "otevrena"; s.datumVyrizeni = null; s.posledniZmena = st.today();
    st.log("Změna stavu", s.znacka, "Vyřízení spisu zrušeno, stav změněn na „Otevřená“.");
    st.commit();
    return ok();
  };

  const OUT_FMT = /^(PDF\/A|XML|ISDOC|ISDOCX|ZFO|TXT|TIFF|JPEG|PNG)/;
  D.kontrolaUzavreni = function (id) {
    const s = D.spis(id);
    const checks = [];
    if (!s) return { checks, canClose: false };
    const docs = D.docsOf(id);
    checks.push(s.stav === "vyrizena"
      ? { st: "ok", t: "Spis je vyřízen", d: "Vyřízeno " + U.fmtDate(s.datumVyrizeni) + "." }
      : { st: "err", t: "Spis není vyřízen", d: "Před uzavřením spis nejprve vyřiďte." });
    const nevyr = docs.filter((d) => d.stav === "otevrena");
    checks.push(nevyr.length
      ? { st: "err", t: "Nevyřízené dokumenty", d: nevyr.map((d) => d.cj).join(", ") }
      : { st: "ok", t: "Všechny dokumenty (" + docs.length + ") jsou vyřízeny", d: "" });
    const conv = [];
    docs.forEach((d) => (d.komponenty || []).forEach((k) => { if (k.typ !== "puvodni" && !OUT_FMT.test(k.format)) conv.push({ d, k }); }));
    checks.push(conv.length
      ? { st: "conv", t: "Komponenty k převodu do výstupního formátu (" + conv.length + ")", d: conv.map((c) => c.k.nazev + " (" + c.k.format + " → PDF/A-2b)").join("; "), conv }
      : { st: "ok", t: "Všechny komponenty jsou ve výstupním formátu", d: "" });
    const chybiMeta = docs.filter((d) => !d.vec || !d.zpracovatelId);
    checks.push(chybiMeta.length || !s.nazev
      ? { st: "err", t: "Chybí povinná metadata", d: "Doplňte věcné shrnutí dokumentů a název spisu." }
      : { st: "ok", t: "Povinná metadata pro předávací balíček jsou úplná", d: "" });
    const bezHlavni = docs.filter((d) => d.podoba === "digitalni" && !(d.komponenty || []).some((k) => k.typ === "hlavni"));
    checks.push(bezHlavni.length
      ? { st: "err", t: "Digitální dokumenty bez hlavní komponenty (" + bezHlavni.length + ")", d: bezHlavni.map((d) => d.cj).join(", ") + ". Připojte soubor hlavní komponenty, jinak dokument nelze uzavřít." }
      : { st: "ok", t: "Každý digitální dokument má hlavní komponentu", d: "" });
    const analog = docs.filter((d) => d.podoba === "analogova");
    const needU = analog.length && !(s.umisteni && s.umisteni.trim());
    checks.push(analog.length
      ? (needU ? { st: "err", t: "Analogové dokumenty (" + analog.length + ") – chybí fyzické umístění spisu", d: "Vyplňte umístění níže.", needUmisteni: true } : { st: "ok", t: "Fyzické umístění analogové části: " + s.umisteni, d: "" })
      : { st: "info", t: "Spis neobsahuje analogové dokumenty", d: "" });
    const badSig = [];
    docs.forEach((d) => (d.komponenty || []).forEach((k) => (k.zajistovaciPrvky || []).forEach((p) => { if (p.vysledek !== "platný") badSig.push(d.cj); })));
    if (badSig.length) checks.push({ st: "warn", t: "Neplatný zajišťovací prvek u dokumentů", d: badSig.join(", ") + ". Uzavření je možné, informace zůstane v metadatech." });
    const conf = D.conflictOf(s);
    if (conf) checks.push({ st: "warn", t: "Konflikt skartačních režimů", d: conf.map((c) => D.rezimLabel(c.r)).join(" × ") + ". Vyhodnotí se ve skartačním řízení (A přebíjí S, nejvzdálenější rok vyřazení)." });
    const rez = D.rezim(s.rezimId);
    if (rez && rez.externi) checks.push({ st: "info", t: "Režim s externí spouštěcí událostí", d: "Lhůta začne běžet po zaznamenání události (např. skončení platnosti smlouvy)." });
    const v = D.vs(s.vsId);
    if (v && v.datumUzavreni) checks.push({ st: "warn", t: "Věcná skupina je uzavřena", d: "Spis lze uzavřít, ale pro jeho opětovné otevření bude nutné přetřídění." });
    return { checks, canClose: !checks.some((c) => c.st === "err"), needUmisteni: checks.some((c) => c.needUmisteni), conv };
  };

  D.uzavriSpis = function (id, opt) {
    const s = D.spis(id);
    if (!s) return fail("Spis neexistuje.");
    opt = opt || {};
    if (opt.umisteni && opt.umisteni.trim()) s.umisteni = opt.umisteni.trim();
    const kt = D.kontrolaUzavreni(id);
    if (!kt.canClose) return fail(kt.checks.filter((c) => c.st === "err").map((c) => c.t).join("; "));
    let prevedeno = 0;
    const docs = D.docsOf(id);
    docs.forEach((d) => {
      (d.komponenty || []).slice().forEach((k) => {
        if (k.typ !== "puvodni" && !OUT_FMT.test(k.format)) {
          const base = k.nazev.replace(/\.[^.]+$/, "");
          const nova = { id: "k-" + U.uid(""), nazev: base + ".pdf", format: "PDF/A-2b", verze: (k.verze || 1) + 1, velikost: Math.round(k.velikost * 0.8), typ: "hlavni", schvaleno: true, zajistovaciPrvky: [], text: k.text, hash: U.sha256(base + ":pdfa:" + k.hash), hashAlgo: "SHA-256", datumZmeny: st.today(), zPuvodni: k.id };
          k.typ = "puvodni";
          d.komponenty.push(nova);
          prevedeno++;
          st.log("Převod formátu", d.cj, "Komponenta „" + k.nazev + "“ (" + k.format + ") převedena na PDF/A-2b, vznikla nová verze " + nova.verze + "; původní komponenta zachována.");
        }
      });
      d.stav = "uzavrena"; d.posledniZmena = st.today();
    });
    s.stav = "uzavrena"; s.datumUzavreni = st.today(); s.posledniZmena = st.today();
    s.rokVyrazeni = D.rokVyrazeniRezim(D.rezim(s.rezimId), "spis", s);
    st.log("Změna stavu", s.znacka, "Spis uzavřen (dokumentů: " + docs.length + ", převedeno komponent: " + prevedeno + "); skartační režim " + D.rezimLabel(D.rezim(s.rezimId)) + ", rok vyřazení " + (s.rokVyrazeni || "po spuštění události") + ".");
    st.commit();
    return ok({ prevedeno });
  };

  D.otevriSpis = function (id, opt) {
    const s = D.spis(id);
    opt = opt || {};
    if (s && (s.stav === "predana" || s.stav === "vespisovne")) return fail("Spis je ve spisovně nebo čeká na převzetí. Nejprve ho vraťte ze spisovny.");
    if (s.pozastaveni) return fail("Spis má pozastavenou skartační operaci.");
    if (s.vyrazeni) return fail("Spis již prošel vyřazením.");
    if (!opt.duvod || opt.duvod.trim().length < 5) return fail("Uveďte důvod znovuotevření.");
    const v = D.vs(s.vsId);
    let prez = "";
    if (v && v.datumUzavreni) {
      const cil = D.vs(opt.vsId);
      if (!cil || cil.datumUzavreni || !D.vsLeaf(cil)) return fail("Věcná skupina spisu je uzavřena. Vyberte aktivní věcnou skupinu pro přetřídění.");
      if (!!cil.typove !== !!v.typove) return fail("Přetřídit lze jen mezi věcnými skupinami stejného typu.");
      const old = v.znak;
      s.vsId = cil.id;
      if (!cil.typove) s.rezimId = cil.rezimId;
      D.docsOf(id).forEach((d) => { d.vsId = cil.id; });
      prez = " Spis přetříděn z věcné skupiny " + old + " do " + cil.znak + "; skartační režim " + D.rezimLabel(D.rezim(s.rezimId)) + ".";
    }
    if (s.dilId) {
      const dil = I().dily[s.dilId];
      if (dil && dil.stav === "uzavreny") {
        const novy = S().dily.find((x) => x.soucastId === dil.soucastId && x.stav === "otevreny");
        if (!novy) return fail("Díl typového spisu je uzavřen a neexistuje otevřený díl téže součásti.");
        s.dilId = novy.id; s.rezimId = novy.rezimId;
        prez += " Spis přesunut do otevřeného dílu " + novy.od.slice(0, 4) + ".";
      }
    }
    D.docsOf(id).forEach((d) => { d.stav = "vyrizena"; });
    s.stav = "otevrena"; s.datumUzavreni = null; s.datumVyrizeni = null; s.rokVyrazeni = null; s.vysledekKonfliktu = null; s.posledniZmena = st.today();
    st.log("Změna stavu", s.znacka, "Spis znovu otevřen (důvod: " + opt.duvod.trim() + ")." + prez);
    st.commit();
    return ok();
  };

  D.pridejPoznamku = function (spisId, text) {
    const s = D.spis(spisId);
    if (!s) return fail("Spis neexistuje.");
    if (!text || !text.trim()) return fail("Zadejte text poznámky.");
    s.poznamky.push({ ts: st.nowIso(), uzivatelId: st.user().id, text: text.trim() });
    st.log("Změna metadat", s.znacka, "Přidána poznámka ke spisu.");
    st.commit();
    return ok();
  };

  /* ---------- křížové odkazy ---------- */
  D.pridejOdkaz = function (spisId, otherId, typ, popis) {
    const a = D.spis(spisId), b = D.spis(otherId);
    if (!a || !b) return fail("Vyberte existující spis.");
    if (a.id === b.id) return fail("Spis nelze odkázat sám na sebe.");
    if ((a.kriz || []).some((k) => k.spisId === b.id)) return fail("Odkaz mezi těmito spisy již existuje.");
    if (D.spisUzavren(a)) return fail("Do uzavřeného spisu nelze přidávat odkazy (3.4.6).");
    if (b.znepristupneno || b.stav === "znicena") return fail("Cílový spis není dostupný.");
    if (b.pozastaveni && typ === "pevny") return fail("Pevný odkaz na spis s pozastavenou skartační operací nelze vytvořit (6.1.15).");
    a.kriz.push({ spisId: b.id, typ, popis: popis || "" });
    b.kriz = b.kriz || [];
    if (!D.spisUzavren(b)) b.kriz.push({ spisId: a.id, typ, popis: popis || "" });
    a.posledniZmena = st.today();
    st.log("Změna metadat", a.znacka, (typ === "pevny" ? "Vytvořen pevný" : "Vytvořen volný") + " křížový odkaz na spis " + b.znacka + (popis ? " (" + popis + ")" : "") + ".");
    st.commit();
    return ok();
  };
  D.odeberOdkaz = function (spisId, otherId, duvod) {
    const a = D.spis(spisId), b = D.spis(otherId);
    if (!a || !b) return fail("Spis neexistuje.");
    const k = (a.kriz || []).find((x) => x.spisId === b.id);
    if (!k) return fail("Odkaz neexistuje.");
    if (D.spisUzavren(a)) return fail("Z uzavřeného spisu nelze odkazy odebírat (3.4.6).");
    if (k.typ === "pevny" && (!duvod || duvod.trim().length < 5)) return fail("Odebrání pevného odkazu vyžaduje důvod.");
    a.kriz = a.kriz.filter((x) => x.spisId !== b.id);
    if (!D.spisUzavren(b)) b.kriz = (b.kriz || []).filter((x) => x.spisId !== a.id);
    st.log("Změna metadat", a.znacka, "Odebrán " + (k.typ === "pevny" ? "pevný" : "volný") + " křížový odkaz na spis " + b.znacka + (duvod ? " (důvod: " + duvod.trim() + ")" : "") + ".");
    st.commit();
    return ok();
  };

  /* ============ příjem dokumentu ============ */
  D.prijmiDokument = function (f) {
    const errs = [];
    const odes = D.osoba(f.odesilatelId);
    if (!odes) errs.push("Vyberte odesílatele z jmenného rejstříku (2.8.1).");
    if (!f.vec || !f.vec.trim()) errs.push("Vyplňte věcné shrnutí dokumentu.");
    if (!f.datumDoruceni) errs.push("Zadejte datum doručení.");
    else if (f.datumDoruceni > st.today()) errs.push("Datum doručení nesmí být v budoucnosti.");
    const analog = f.zpusob === "Listinná zásilka";
    if (analog) { if (!(f.pocetListu >= 1)) errs.push("Zadejte počet listů listinné zásilky."); if (D.DRUHY_ZASILKY.indexOf(f.druhZasilky) < 0) errs.push("Vyberte druh zásilky (např. obyčejná, doporučená)."); }
    else if (!f.komponenty || !f.komponenty.length) errs.push("Připojte alespoň jednu komponentu (soubor).");
    const casIn = f.casDoruceni ? (/^\d{2}:\d{2}$/.test(f.casDoruceni) ? f.casDoruceni + ":00" : f.casDoruceni) : "";
    if (casIn && !/^\d{2}:\d{2}:\d{2}$/.test(casIn)) errs.push("Čas doručení zadejte ve tvaru hh:mm:ss.");
    const odeslIn = f.odeslaniOdesilatelem ? (/T\d{2}:\d{2}$/.test(f.odeslaniOdesilatelem) ? f.odeslaniOdesilatelem + ":00" : f.odeslaniOdesilatelem) : "";
    if (odeslIn && (isNaN(Date.parse(odeslIn)) || odeslIn.slice(0, 10) > f.datumDoruceni)) errs.push("Odeslání odesílatelem nemůže následovat po datu doručení.");
    if (String(f.cjOdesilatele || "").length > 100) errs.push("Identifikace dokumentu odesílatele může mít nejvýše 100 znaků.");
    const max = S().nastaveni.maxVelikostMB * 1048576;
    (f.komponenty || []).forEach((k) => {
      if (k.velikost > max) errs.push("Soubor „" + k.nazev + "“ překračuje limit " + S().nastaveni.maxVelikostMB + " MB.");
      if (!D.formatAllowed(k.format)) errs.push("Formát „" + k.format + "“ (soubor „" + k.nazev + "“) není přijímán.");
    });
    let v = null, spis = null;
    if (f.spisId) { spis = D.spis(f.spisId); if (!spis) errs.push("Spis neexistuje."); else if (D.spisUzavren(spis) || spis.stav === "vyrizena") errs.push("Do uzavřeného nebo vyřízeného spisu nelze dokument zařadit."); else v = D.vs(spis.vsId); }
    else if (f.vsId) { v = D.vs(f.vsId); if (!v || !D.vsLeaf(v) || v.datumUzavreni) errs.push("Vyberte aktivní věcnou skupinu."); else if (v.typove && !f.noveSpis) errs.push("Do typové věcné skupiny lze dokument zatřídit pouze přes typový spis."); }
    if (errs.length) return { ok: false, error: errs[0], errors: errs };

    const year = U.year(st.today());
    const nc = st.nextCj(year);
    const d = {
      id: "d" + U.uid(""), jid: st.nextJid(year), cj: nc.cj, poradi: nc.poradi, vec: f.vec.trim(), smer: "prichozi",
      odesilatelId: odes.id, adresatId: null, jineOsoby: [], stav: "otevrena", vsId: v ? v.id : null, spisId: null, druhId: f.druhId || null,
      zpracovatelId: f.zpracovatelId || st.user().id, prijalId: st.user().id, datumDoruceni: f.datumDoruceni, zpusobDoruceni: f.zpusob,
      casDoruceni: analog ? null : (casIn || st.nowIso().slice(11, 19)), cjOdesilatele: (f.cjOdesilatele || "").trim() || null, dodaniDS: null, odeslaniOdesilatelem: odeslIn || null,
      datumVytvoreni: null, datumVyrizeni: null, lhutaVyrizeni: f.lhuta || null, datumOdeslani: null, zpusobOdeslani: null,
      podoba: analog ? "analogova" : "digitalni", druhZasilky: analog ? f.druhZasilky : null, pocetListu: analog ? f.pocetListu : 0, pocetPriloh: f.pocetPriloh || 0,
      komponenty: [], instrukce: f.instrukce || "", kriz: [], pozastaveni: null, znepristupneno: null, vyrazeni: null,
      fyzickeUmisteni: analog ? (f.fyzickeUmisteni || "Podatelna – příjmový box") : "", posledniZmena: f.datumDoruceni, puvodniCj: [], pristup: null, klicovaSlova: []
    };
    if (f.zpusob === "ISDS") { d.dodaniDS = d.datumDoruceni + "T" + d.casDoruceni; if (!d.odeslaniOdesilatelem) d.odeslaniOdesilatelem = d.dodaniDS; }
    let podepsano = 0;
    (f.komponenty || []).forEach((k, i) => {
      const kk = { id: "k-" + U.uid(""), nazev: k.nazev, format: k.format, verze: 1, velikost: k.velikost, typ: i === 0 || k.hlavni ? "hlavni" : "vedlejsi", schvaleno: false, zajistovaciPrvky: [], text: d.vec, hash: k.hash, hashAlgo: "SHA-256", datumZmeny: st.today() };
      if (f.zpusob === "ISDS" && /^PDF/.test(k.format) && !/\.zfo$/i.test(k.nazev)) {
        kk.zajistovaciPrvky.push(D.novyZP({ podepisujici: odes.nazev || (odes.jmeno + " " + odes.prijmeni) }));
        podepsano++;
      }
      d.komponenty.push(kk);
    });
    S().docs.push(d);
    st.log("Příjem", d.cj, "Zaevidování dokumentu (" + f.zpusob + (analog ? ", " + f.druhZasilky.toLowerCase() : "") + ") od odesílatele " + (odes.nazev || odes.jmeno + " " + odes.prijmeni) + ", přiděleno číslo jednací " + d.cj + ", komponent: " + d.komponenty.length + ".");
    if (podepsano) st.log("Ověření podpisu", d.cj, "Zajišťovací prvek ověřen (PostSignum QCA 4), platnost potvrzena.");
    let vk = null;
    if (v && v.typove && f.noveSpis) {
      const r = D.zalozSpis(Object.assign({}, f.noveSpis, { vsId: v.id, docId: null }));
      if (!r.ok) { st.commit(); return ok({ doc: d, varovani: "Dokument byl přijat, spis se nepodařilo založit: " + r.error }); }
      spis = r.spis;
    } else if (!spis && f.noveSpis && v && !v.typove) {
      const r = D.zalozSpis({ nazev: f.noveSpis.nazev, vsId: v.id, zpracovatelId: d.zpracovatelId });
      if (r.ok) spis = r.spis;
    }
    st.commit();
    if (spis) { const r = D.vlozDoSpisu(d.id, spis.id); if (!r.ok) vk = r.error; }
    return ok({ doc: d, spis: spis || null, varovani: vk });
  };

  /* ============ vlastní dokument (vzniká v úřadu, bez způsobu doručení) ============ */
  D.vytvorVlastniDokument = function (f) {
    const errs = [];
    if (!f.vec || !f.vec.trim()) errs.push("Vyplňte věcné shrnutí dokumentu.");
    if (!f.datum) errs.push("Zadejte datum vyhotovení.");
    else if (f.datum > st.today()) errs.push("Datum vyhotovení nesmí být v budoucnosti.");
    const zprac = st.userById(f.zpracovatelId || st.user().id);
    if (!zprac) errs.push("Vyberte zpracovatele.");
    const analog = f.podoba === "analogova";
    if (f.podoba && f.podoba !== "digitalni" && !analog) errs.push("Neplatná podoba dokumentu.");
    let pocetListu = 0, pocetPriloh = 0;
    if (analog) {
      if ((f.komponenty || []).length) errs.push("Analogový dokument nemá komponenty (soubory).");
      pocetListu = f.pocetListu == null || f.pocetListu === "" ? 1 : Number(f.pocetListu);
      pocetPriloh = f.pocetPriloh == null || f.pocetPriloh === "" ? 0 : Number(f.pocetPriloh);
      if (!Number.isInteger(pocetListu) || pocetListu < 1) errs.push("Počet listů analogového dokumentu musí být celé číslo od 1.");
      if (!Number.isInteger(pocetPriloh) || pocetPriloh < 0) errs.push("Počet příloh musí být nezáporné celé číslo.");
      if ((f.fyzickeUmisteni || "").length > 200) errs.push("Fyzické umístění může mít nejvýše 200 znaků.");
    }
    const max = S().nastaveni.maxVelikostMB * 1048576;
    (f.komponenty || []).forEach((k) => {
      if (k.velikost > max) errs.push("Soubor „" + k.nazev + "“ překračuje limit " + S().nastaveni.maxVelikostMB + " MB.");
      if (!D.formatAllowed(k.format)) errs.push("Formát „" + k.format + "“ (soubor „" + k.nazev + "“) není přijímán.");
    });
    let v = null, spis = null;
    if (f.spisId) { spis = D.spis(f.spisId); if (!spis) errs.push("Spis neexistuje."); else if (D.spisUzavren(spis) || spis.stav === "vyrizena" || spis.znepristupneno) errs.push("Do uzavřeného, vyřízeného nebo znepřístupněného spisu nelze dokument zařadit."); else v = D.vs(spis.vsId); }
    else if (f.vsId) { v = D.vs(f.vsId); if (!v || !D.vsLeaf(v) || v.datumUzavreni) errs.push("Vyberte aktivní věcnou skupinu."); else if (v.typove) errs.push("Do typové věcné skupiny lze dokument zatřídit pouze přes typový spis – vyberte spis."); }
    else errs.push("Vyberte věcnou skupinu nebo spis.");
    if (errs.length) return fail(errs[0], { errors: errs });
    const year = U.year(st.today());
    const nc = st.nextCj(year);
    const d = {
      id: "d" + U.uid(""), jid: st.nextJid(year), cj: nc.cj, poradi: nc.poradi, vec: f.vec.trim(), smer: "vlastni",
      odesilatelId: null, adresatId: null, jineOsoby: [], stav: "otevrena", vsId: v ? v.id : null, spisId: null, druhId: f.druhId || null,
      zpracovatelId: zprac.id, prijalId: null, datumDoruceni: null, zpusobDoruceni: null,
      datumVytvoreni: f.datum, datumVyrizeni: null, lhutaVyrizeni: f.lhuta || null, datumOdeslani: null, zpusobOdeslani: null,
      podoba: analog ? "analogova" : "digitalni", pocetListu, pocetPriloh,
      komponenty: [], instrukce: f.instrukce || "", kriz: [], pozastaveni: null, znepristupneno: null, vyrazeni: null,
      fyzickeUmisteni: analog ? (f.fyzickeUmisteni || "").trim() : "", posledniZmena: f.datum, puvodniCj: [], pristup: null, klicovaSlova: []
    };
    (f.komponenty || []).forEach((k, i) => d.komponenty.push({ id: "k-" + U.uid(""), nazev: k.nazev, format: k.format, verze: 1, velikost: k.velikost, typ: i === 0 ? "hlavni" : "vedlejsi", schvaleno: false, zajistovaciPrvky: [], text: d.vec, hash: k.hash, hashAlgo: "SHA-256", datumZmeny: st.today() }));
    S().docs.push(d);
    st.log("Vytvoření dokumentu", d.cj, "Vytvořen vlastní " + (analog ? "analogový" : "digitální") + " dokument, přiděleno číslo jednací " + d.cj + ", zpracovatel " + zprac.jmeno + ", komponent: " + d.komponenty.length + ".");
    st.commit();
    let varovani = null;
    if (spis) { const r = D.vlozDoSpisu(d.id, spis.id); if (!r.ok) varovani = r.error; }
    return ok({ doc: d, spis: spis || null, varovani });
  };

  D.predejDokument = function (docId, userId) {
    const d = D.doc(docId);
    if (!d) return fail("Dokument neexistuje.");
    if (d.stav === "uzavrena") return fail("Uzavřený dokument nelze předat.");
    const u = st.userById(userId);
    if (!u) return fail("Vyberte příjemce.");
    d.zpracovatelId = u.id; d.posledniZmena = st.today();
    st.log("Změna metadat", d.cj, "Dokument předán zpracovateli " + u.jmeno + ".");
    st.commit();
    return ok();
  };

  /* ============ klíčová slova spisu a dokumentu ============ */
  const KW_MAX = 20, KW_LEN = 40;
  function kwWhy(e) {
    if (!e) return "Entita neexistuje.";
    if (e.znepristupneno || e.stav === "znicena" || e.stav === "prenesena") return "Vyřazenou nebo znepřístupněnou entitu nelze měnit.";
    if (D.kindOf(e) === "spis" ? D.spisUzavren(e) : e.stav === "uzavrena") return "Metadata uzavřené entity jsou zafixována.";
    return "";
  }
  /* text: jedno nebo více slov oddělených čárkou či středníkem */
  D.pridejKlicovaSlova = function (key, text) {
    const e = D.byKey(key);
    const w = kwWhy(e); if (w) return fail(w);
    const slova = String(text || "").split(/[,;\n]+/).map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean);
    if (!slova.length) return fail("Zadejte klíčové slovo.");
    if (slova.some((x) => x.length > KW_LEN)) return fail("Klíčové slovo může mít nejvýše " + KW_LEN + " znaků.");
    if (!e.klicovaSlova) e.klicovaSlova = [];
    const pridano = [], dup = [];
    slova.forEach((x) => { if (e.klicovaSlova.concat(pridano).some((y) => U.fold(y) === U.fold(x))) dup.push(x); else pridano.push(x); });
    if (!pridano.length) return fail(dup.length > 1 ? "Všechna zadaná klíčová slova již existují." : "Klíčové slovo „" + dup[0] + "“ již existuje.");
    if (e.klicovaSlova.length + pridano.length > KW_MAX) return fail("Entita může mít nejvýše " + KW_MAX + " klíčových slov.");
    e.klicovaSlova.push(...pridano);
    e.posledniZmena = st.today();
    st.log("Změna metadat", D.ident(e), "Přidáno klíčové slovo: " + pridano.map((x) => "„" + x + "“").join(", ") + ".");
    st.commit();
    return ok({ pridano, duplicitni: dup });
  };
  D.odeberKlicoveSlovo = function (key, slovo) {
    const e = D.byKey(key);
    const w = kwWhy(e); if (w) return fail(w);
    const i = (e.klicovaSlova || []).findIndex((y) => y === slovo);
    if (i < 0) return fail("Klíčové slovo na entitě není.");
    e.klicovaSlova.splice(i, 1);
    e.posledniZmena = st.today();
    st.log("Změna metadat", D.ident(e), "Odebráno klíčové slovo „" + slovo + "“.");
    st.commit();
    return ok();
  };

  /* ============ šanony (fyzické pořadače spisů); jeden spis může být ve více šanonech ============ */
  D.sanony = () => (S().sanony || []).slice();
  D.sanon = (id) => (S().sanony || []).find((x) => x.id === id) || null;
  D.sanonyOfSpis = (spisId) => D.sanony().filter((x) => x.spisy.some((v) => v.spisId === spisId));
  D.novySanon = function (f) {
    if (!f.nazev || !f.nazev.trim()) return fail("Zadejte název šanonu.");
    const nazev = f.nazev.trim();
    if (D.sanony().some((x) => U.fold(x.nazev) === U.fold(nazev) && U.fold(x.umisteni || "") === U.fold((f.umisteni || "").trim()))) return fail("Šanon se stejným názvem a umístěním již existuje.");
    if (!S().sanony) S().sanony = [];
    const c = S().counters; c.sanon = (c.sanon || 0) + 1;
    const sn = { id: "sn" + U.uid(""), oznaceni: "Š-" + U.year(st.today()) + "/" + U.pad(c.sanon, 3), nazev, umisteni: (f.umisteni || "").trim(), poznamka: (f.poznamka || "").trim(), zalozeno: st.today(), uzivatelId: st.user().id, spisy: [] };
    S().sanony.push(sn);
    st.log("Založení šanonu", sn.oznaceni, "Založen šanon „" + nazev + "“" + (sn.umisteni ? " (umístění: " + sn.umisteni + ")" : "") + ".");
    st.commit();
    return ok({ sanon: sn });
  };
  D.pridejSpisDoSanonu = function (spisId, sanonId) {
    const sp = D.spis(spisId), sn = D.sanon(sanonId);
    if (!sp) return fail("Spis neexistuje.");
    if (!sn) return fail("Šanon neexistuje.");
    if (sp.znepristupneno || sp.stav === "znicena" || sp.stav === "prenesena") return fail("Vyřazený nebo znepřístupněný spis nelze do šanonu vložit.");
    if (sn.spisy.some((v) => v.spisId === sp.id)) return fail("Spis " + sp.znacka + " je v šanonu " + sn.oznaceni + " již vložen.");
    sn.spisy.push({ spisId: sp.id, vlozeno: st.today(), uzivatelId: st.user().id });
    st.log("Vložení do šanonu", sp.znacka, "Spis vložen do šanonu " + sn.oznaceni + " („" + sn.nazev + "“); spis je nyní v šanonech: " + D.sanonyOfSpis(sp.id).length + ".");
    st.commit();
    return ok({ sanon: sn });
  };
  D.odeberSpisZeSanonu = function (spisId, sanonId) {
    const sp = D.spis(spisId), sn = D.sanon(sanonId);
    if (!sp || !sn) return fail("Spis nebo šanon neexistuje.");
    const i = sn.spisy.findIndex((v) => v.spisId === sp.id);
    if (i < 0) return fail("Spis v tomto šanonu není.");
    sn.spisy.splice(i, 1);
    st.log("Vyjmutí ze šanonu", sp.znacka, "Spis vyjmut ze šanonu " + sn.oznaceni + " („" + sn.nazev + "“).");
    st.commit();
    return ok();
  };

  /* ============ statistiky pro přehled ============ */
  D.stats = function () {
    const me = st.user(), today = st.today();
    const mojeDocs = S().docs.filter((d) => d.zpracovatelId === me.id && d.stav === "otevrena" && !d.znepristupneno);
    const mojeSpisy = S().spisy.filter((s) => s.zpracovatelId === me.id && (s.stav === "otevrena" || s.stav === "vyrizena") && !s.znepristupneno);
    const lhuty = [];
    S().docs.forEach((d) => { if (d.lhutaVyrizeni && (d.stav === "otevrena") && !d.znepristupneno) lhuty.push({ kind: "dokument", e: d, lhuta: d.lhutaVyrizeni }); });
    S().spisy.forEach((s) => { if (s.lhutaVyrizeni && s.stav === "otevrena" && !s.znepristupneno) lhuty.push({ kind: "spis", e: s, lhuta: s.lhutaVyrizeni }); });
    lhuty.forEach((l) => { l.dnu = U.diffDays(today, l.lhuta); });
    lhuty.sort((a, b) => a.dnu - b.dnu);
    return { me, mojeDocs, mojeSpisy, lhuty };
  };
})(window.ESSL = window.ESSL || {});

