/* Doménová logika: spisový a skartační plán (věcné skupiny, režimy) a jmenný rejstřík. */
(function (E) {
  "use strict";
  const U = E.util, st = E.store, D = E.domain;
  const ok = D.ok, fail = D.fail;
  const S = () => st.state;

  /* ============ skartační režimy ============ */
  D.UDALOSTI = ["Rok uzavření spisu", "Rok vyřízení spisu", "Externí událost: po skončení platnosti smlouvy", "Externí událost: po skončení účelu zpracování"];
  D.vytvorRezim = function (f) {
    const znak = String(f.znak || "").toUpperCase();
    const lhuta = parseInt(f.lhuta, 10);
    if (znak !== "A" && znak !== "S") return fail("Skartační znak musí být A (archivovat) nebo S (skartovat).");
    if (!(lhuta >= 1 && lhuta <= 100)) return fail("Skartační lhůta musí být celé číslo 1 až 100 let.");
    if (D.UDALOSTI.indexOf(f.udalost) < 0) return fail("Vyberte spouštěcí událost.");
    const externi = f.udalost.indexOf("Externí") === 0;
    if (S().rezimy.some((r) => r.znak === znak && r.lhuta === lhuta && r.udalost === f.udalost && !r.legacy)) return fail("Takový skartační režim již existuje.");
    const r = { id: "r-" + znak.toLowerCase() + lhuta + "-" + U.uid(""), znak, lhuta, udalost: f.udalost, externi, legacy: false, aktivni: true };
    S().rezimy.push(r);
    st.log("Konfigurace", "Spisový plán", "Vytvořen skartační režim " + D.rezimLong(r) + ".");
    st.commit();
    return ok({ rezim: r });
  };
  D.rezimy = function (opt) {
    opt = opt || {};
    return S().rezimy.filter((r) => opt.vsechny || !r.legacy);
  };

  /* ============ věcné skupiny ============ */
  D.vsUsage = function (id) {
    const spisy = S().spisy.filter((s) => s.vsId === id).length;
    const docs = S().docs.filter((d) => d.vsId === id).length;
    return { spisy, docs, pouzito: spisy + docs > 0 };
  };

  D.zalozVs = function (f) {
    const znak = String(f.znak || "").trim();
    if (!/^[A-Za-z0-9]{1,10}$/.test(znak)) return fail("Znak věcné skupiny smí obsahovat pouze písmena a číslice (bez oddělovačů, nejvýše 10 znaků).");
    if (!f.nazev || !f.nazev.trim()) return fail("Zadejte název věcné skupiny.");
    const parent = f.parentId ? D.vs(f.parentId) : null;
    if (f.parentId && !parent) return fail("Nadřazená věcná skupina neexistuje.");
    if (parent) {
      if (parent.datumUzavreni) return fail("Nadřazená věcná skupina je uzavřena.");
      if (parent.typove) return fail("Pod typovou věcnou skupinou nelze vytvářet podskupiny.");
      if (D.vsUsage(parent.id).pouzito) return fail("Nadřazená věcná skupina již obsahuje spisy nebo dokumenty, podskupinu nelze přidat.");
    }
    const plny = (parent ? parent.znak + "." : "") + znak;
    if (S().vs.some((v) => v.znak === plny && !v.datumUzavreni)) return fail("Věcná skupina se značkou " + plny + " již existuje (značka musí být v plánu jednoznačná).");
    const leaf = !!parent || f.jeListova;
    let soucasti = [];
    if (f.typove) {
      soucasti = (f.soucasti || []).filter((x) => x.nazev && x.nazev.trim());
      if (!soucasti.length) return fail("Typová věcná skupina vyžaduje alespoň jednu součást se skartačním režimem.");
      if (soucasti.some((x) => !D.rezim(x.rezimId))) return fail("Každá součást typového spisu musí mít skartační režim.");
    } else if (leaf && !D.rezim(f.rezimId)) return fail("Věcná skupina na nejnižší úrovni musí mít přiřazen skartační režim.");
    const v = { id: "vs" + U.uid(""), znak: plny, nazev: f.nazev.trim(), parent: parent ? parent.id : null, rezimId: f.typove || !leaf ? null : f.rezimId, popis: (f.popis || "").trim(), typove: !!f.typove, cjMode: f.cjMode === "spis" ? "spis" : "poradi", datumOtevreni: st.today(), datumUzavreni: null, trvalySouhlas: false };
    if (parent && parent.rezimId) { parent.rezimId = null; }
    S().vs.push(v);
    if (v.typove) S().sablony[v.id] = { obdobi: "Kalendářní rok", soucasti: soucasti.map((x, i) => ({ znak: String(i + 1), nazev: x.nazev.trim(), rezimId: x.rezimId, cjMode: "poradi" })) };
    st.log("Konfigurace", "Spisový plán", "Vytvořena věcná skupina " + v.znak + " „" + v.nazev + "“" + (v.rezimId ? ", skartační režim " + D.rezimLabel(D.rezim(v.rezimId)) : v.typove ? ", typová (součástí: " + soucasti.length + ")" : "") + ".");
    st.commit();
    return ok({ vs: v });
  };

  D.upravVsPopis = function (id, popis) {
    const v = D.vs(id);
    if (!v) return fail("Věcná skupina neexistuje.");
    if (v.datumUzavreni) return fail("Uzavřenou věcnou skupinu nelze upravovat.");
    if ((popis || "") === v.popis) return ok({ beze: true });
    v.popis = (popis || "").trim();
    st.log("Konfigurace", "Spisový plán", "Změna popisu věcné skupiny " + v.znak + " (bez vzniku nové věcné skupiny).");
    st.commit();
    return ok();
  };

  /* Změna režimu = nová věcná skupina se stejným značením (3.1.x, 6.1.1 b); původní se uzavře. */
  D.zmenRezimVs = function (id, novyRezimId) {
    const v = D.vs(id);
    const r = D.rezim(novyRezimId);
    if (!v || !r) return fail("Vyberte věcnou skupinu a režim.");
    if (v.datumUzavreni) return fail("Věcná skupina je uzavřena.");
    if (v.typove || !D.vsLeaf(v)) return fail("Režim lze měnit pouze u věcné skupiny na nejnižší úrovni, která není typová.");
    if (v.rezimId === novyRezimId) return fail("Vybraný režim je shodný se současným.");
    const nova = Object.assign({}, v, { id: "vs" + U.uid(""), rezimId: novyRezimId, datumOtevreni: st.today(), datumUzavreni: null });
    v.datumUzavreni = U.addDays(st.today(), -1);
    S().vs.push(nova);
    let presun = 0;
    S().spisy.forEach((s) => { if (s.vsId === v.id && s.stav !== "uzavrena") { s.vsId = nova.id; s.rezimId = novyRezimId; presun++; } });
    S().docs.forEach((d) => { if (d.vsId === v.id && d.stav !== "uzavrena" && d.stav !== "znicena" && !(d.spisId && D.spis(d.spisId).stav === "uzavrena")) { d.vsId = nova.id; } });
    st.log("Konfigurace", "Spisový plán", "Změna skartačního režimu věcné skupiny " + v.znak + " z " + D.rezimLabel(D.rezim(v.rezimId)) + " na " + D.rezimLabel(r) + ": původní věcná skupina uzavřena, vytvořena nová, přesunuto otevřených spisů: " + presun + ".");
    st.commit();
    return ok({ vs: nova, presun });
  };

  D.uzavriVs = function (id, cilId) {
    const v = D.vs(id);
    if (!v || v.datumUzavreni) return fail("Věcná skupina neexistuje nebo je již uzavřena.");
    if (D.vsChildren(id).some((c) => !c.datumUzavreni)) return fail("Věcná skupina má aktivní podskupiny. Uzavřete nejprve je.");
    const otevrene = S().spisy.filter((s) => s.vsId === id && s.stav !== "uzavrena" && s.stav !== "znicena");
    const volneDoc = S().docs.filter((d) => d.vsId === id && !d.spisId && (d.stav === "otevrena" || d.stav === "vyrizena"));
    if ((otevrene.length || volneDoc.length)) {
      const cil = D.vs(cilId);
      if (!cil || cil.datumUzavreni || !D.vsLeaf(cil) || cil.id === id) return fail("Věcná skupina obsahuje nevyřízené spisy nebo dokumenty (" + (otevrene.length + volneDoc.length) + "). Vyberte aktivní cílovou věcnou skupinu pro přetřídění.");
      if (!!cil.typove !== !!v.typove) return fail("Přetřídit lze jen do věcné skupiny stejného typu.");
      otevrene.forEach((s) => { s.vsId = cil.id; if (!cil.typove) s.rezimId = cil.rezimId; });
      volneDoc.forEach((d) => { d.vsId = cil.id; });
      S().docs.forEach((d) => { if (d.spisId && otevrene.some((s) => s.id === d.spisId)) d.vsId = cil.id; });
    }
    v.datumUzavreni = st.today();
    st.log("Konfigurace", "Spisový plán", "Věcná skupina " + v.znak + " uzavřena" + (otevrene.length || volneDoc.length ? "; otevřené spisy a dokumenty (" + (otevrene.length + volneDoc.length) + ") přetříděny do " + D.vs(cilId).znak : "") + ".");
    st.commit();
    return ok();
  };

  D.exportPlan = function () {
    const vs = S().vs.map((v) => ({
      id: v.id, znak: v.znak, nazev: v.nazev, nadrazena: v.parent ? D.vs(v.parent).znak : null, popis: v.popis,
      skartacniRezim: v.rezimId ? (({ znak, lhuta, udalost }) => ({ znak, lhuta, udalost }))(D.rezim(v.rezimId)) : null,
      typova: v.typove, ciloJednaci: v.cjMode, platnostOd: v.datumOtevreni, platnostDo: v.datumUzavreni,
      soucasti: v.typove && S().sablony[v.id] ? S().sablony[v.id].soucasti.map((x) => ({ znak: x.znak, nazev: x.nazev, skartacniRezim: D.rezimLabel(D.rezim(x.rezimId)) })) : undefined
    }));
    return JSON.stringify({ spisovyASkartacniPlan: Object.assign({}, S().plan, { exportovano: st.nowIso() }), vecneSkupiny: vs }, null, 2);
  };

  /* ============ jmenný rejstřík ============ */
  D.OSOBA_TYPY = { FO: "Fyzická osoba", PFO: "Podnikající fyzická osoba", PO: "Právnická osoba", OVM: "Orgán veřejné moci" };
  D.osobaNazev = function (o) {
    if (!o) return "–";
    if (o.typ === "FO") return ((o.titul ? o.titul + " " : "") + o.jmeno + " " + o.prijmeni).trim();
    if (o.typ === "PFO") return o.nazev || (o.jmeno + " " + o.prijmeni);
    return o.nazev;
  };
  D.osobaPlne = function (o) { return o ? D.osobaNazev(o) : "–"; };

  D.vazbyOsoby = function (id) {
    const refs = (x) => [x.odesilatelId, x.adresatId].concat(x.jineOsoby || []).filter(Boolean).some((r) => { const o = D.osoba(r); return o && o.id === id; });
    return { docs: S().docs.filter(refs), spisy: S().spisy.filter(refs) };
  };

  D.duplicity = function (o) {
    return S().osoby.filter((x) => x.id !== o.id && !x.slouceno && x.typ === o.typ && (
      (o.ico && x.ico && o.ico === x.ico) ||
      (o.idDs && x.idDs && o.idDs === x.idDs) ||
      ((o.typ === "FO" || o.typ === "PFO") && o.prijmeni && U.fold(o.jmeno + o.prijmeni) === U.fold(x.jmeno + x.prijmeni) && ((o.datumNarozeni && x.datumNarozeni && o.datumNarozeni === x.datumNarozeni) || (!o.datumNarozeni || !x.datumNarozeni)))
    ));
  };

  D.validujOsobu = function (f) {
    const e = {};
    const typ = f.typ;
    if (typ === "FO" || typ === "PFO") {
      if (!f.jmeno || !f.jmeno.trim()) e.jmeno = "Vyplňte jméno.";
      if (!f.prijmeni || !f.prijmeni.trim()) e.prijmeni = "Vyplňte příjmení.";
      if (f.datumNarozeni && f.datumNarozeni > st.today()) e.datumNarozeni = "Datum narození nesmí být v budoucnosti.";
    }
    if (typ === "PO" || typ === "OVM") { if (!f.nazev || !f.nazev.trim()) e.nazev = "Vyplňte název."; }
    if (typ !== "FO") {
      if (!f.ico && typ !== "PFO") e.ico = "Vyplňte IČO.";
      if (f.ico && !U.icoValid(f.ico)) e.ico = "IČO není platné (8 číslic, kontrolní číslice dle modulo 11).";
      if (typ === "PFO" && !f.ico) e.ico = "Podnikající fyzická osoba má IČO.";
    }
    if (f.idDs && !U.dsValid(f.idDs)) e.idDs = "ID datové schránky má 7 znaků (malá písmena a číslice).";
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) e.email = "Zadejte platnou e-mailovou adresu.";
    return e;
  };

  D.vytvorOsobu = function (f) {
    const err = D.validujOsobu(f);
    if (Object.keys(err).length) return { ok: false, error: Object.values(err)[0], errors: err };
    const o = { id: st.nextSub(U.year(st.today())), typ: f.typ, jmeno: (f.jmeno || "").trim(), prijmeni: (f.prijmeni || "").trim(), titul: (f.titul || "").trim(), nazev: (f.nazev || "").trim(), ico: f.ico || "", idDs: f.idDs || "", email: f.email || "", adresa: (f.adresa || "").trim(), ruian: "", datumNarozeni: f.datumNarozeni || "", druhPodnikani: f.druhPodnikani || "", stav: "neztotozneno", zdroj: "", datumZtotozneni: null, datumOvereni: null, slouceno: null, poznamka: f.poznamka || "", vytvoreno: st.today() };
    S().osoby.push(o);
    st.log("Rejstřík", o.id, "Vytvořen záznam jmenného rejstříku: " + D.osobaNazev(o) + " (" + D.OSOBA_TYPY[o.typ] + ").");
    st.commit();
    return ok({ osoba: o, duplicity: D.duplicity(o) });
  };

  D.upravOsobu = function (id, patch) {
    const o = D.osoba(id);
    if (!o) return fail("Záznam neexistuje.");
    const merged = Object.assign({}, o, patch);
    const err = D.validujOsobu(merged);
    if (Object.keys(err).length) return { ok: false, error: Object.values(err)[0], errors: err };
    const zm = [];
    Object.keys(patch).forEach((k) => { if (patch[k] !== o[k]) { zm.push(k); o[k] = patch[k]; } });
    if (!zm.length) return ok({ beze: true });
    if (o.stav === "ztotozneno" && zm.some((k) => ["jmeno", "prijmeni", "nazev", "ico", "datumNarozeni"].indexOf(k) >= 0)) { o.stav = "neztotozneno"; o.datumZtotozneni = null; }
    st.log("Rejstřík", o.id, "Změněny údaje záznamu (" + zm.join(", ") + ").");
    st.commit();
    return ok();
  };

  D.hledejVRegistru = function (o) {
    const reg = S().registry;
    if (o.ico) return reg.find((r) => r.kind === "ROS" && r.ico === o.ico) || null;
    if ((o.typ === "FO") && o.jmeno && o.prijmeni && o.datumNarozeni) return reg.find((r) => r.kind === "ROB" && U.fold(r.jmeno) === U.fold(o.jmeno) && U.fold(r.prijmeni) === U.fold(o.prijmeni) && r.datumNarozeni === o.datumNarozeni) || null;
    return null;
  };
  D.ztotozni = function (id) {
    const o = D.osoba(id);
    if (!o) return fail("Záznam neexistuje.");
    if (o.typ === "FO" && !o.datumNarozeni) return fail("Pro ztotožnění fyzické osoby v registru obyvatel je nutné datum narození.");
    const r = D.hledejVRegistru(o);
    if (!r) return fail("V registru (" + (o.ico ? "ROS" : "ROB") + ") nebyl nalezen jednoznačný záznam. Záznam zůstává neztotožněný.");
    const zm = [];
    const set = (k, v) => { if (v && o[k] !== v) { zm.push(k); o[k] = v; } };
    set("adresa", r.adresa); set("ruian", r.ruian);
    if (r.kind === "ROS") { set("idDs", r.idDs); if (o.typ !== "PFO") set("nazev", r.nazev); }
    const wasOk = o.stav === "ztotozneno";
    o.stav = "ztotozneno"; o.zdroj = r.kind; o.datumOvereni = st.today(); if (!wasOk) o.datumZtotozneni = st.today();
    st.log("Rejstřík", o.id, (wasOk ? "Ověřeny údaje záznamu v registru " : "Záznam ztotožněn v registru ") + r.kind + (zm.length ? " (aktualizováno: " + zm.join(", ") + ")" : "") + ".");
    st.commit();
    return ok({ zdroj: r.kind, zmeny: zm, bylo: wasOk });
  };

  D.slouci = function (hlavniId, ostatniIds) {
    const h = D.osoba(hlavniId);
    if (!h) return fail("Hlavní záznam neexistuje.");
    if (!ostatniIds || !ostatniIds.length) return fail("Vyberte alespoň jeden záznam ke sloučení.");
    const others = [];
    for (const id of ostatniIds) {
      const o = D.osoba(id);
      if (!o) return fail("Záznam " + id + " neexistuje.");
      if (o.id === h.id) return fail("Záznam nelze sloučit sám se sebou.");
      if (o.typ !== h.typ) return fail("Slučovat lze pouze záznamy stejného typu.");
      others.push(o);
    }
    const fields = ["jmeno", "prijmeni", "titul", "nazev", "ico", "idDs", "email", "adresa", "ruian", "datumNarozeni", "druhPodnikani"];
    others.forEach((o) => {
      fields.forEach((k) => { if (!h[k] && o[k]) h[k] = o[k]; });
      o.slouceno = h.id;
    });
    let pocet = 0;
    const re = (x) => {
      ["odesilatelId", "adresatId"].forEach((k) => { if (x[k] && others.some((o) => o.id === x[k])) { x[k] = h.id; pocet++; } });
      if (x.jineOsoby) x.jineOsoby = x.jineOsoby.map((j) => (others.some((o) => o.id === j) ? (pocet++, h.id) : j)).filter((v, i, a) => a.indexOf(v) === i);
    };
    S().docs.forEach(re); S().spisy.forEach(re);
    st.log("Rejstřík", h.id, "Sloučeny záznamy " + others.map((o) => o.id).join(", ") + " do záznamu " + h.id + "; přepojeno vazeb: " + pocet + ".");
    st.commit();
    return ok({ pocet });
  };

  D.znicOsobu = function (id) {
    const o = D.osoba(id);
    if (!o) return fail("Záznam neexistuje.");
    const v = D.vazbyOsoby(o.id);
    if (v.docs.length || v.spisy.length) return fail("Záznam má vazby na " + v.docs.length + " dokumentů a " + v.spisy.length + " spisů a nelze jej zničit.");
    const pos = S().osoby.findIndex((x) => x.id === o.id);
    S().osoby.splice(pos, 1);
    st.log("Rejstřík", o.id, "Záznam jmenného rejstříku zničen (" + D.osobaNazev(o) + ", žádné vazby).");
    st.commit();
    return ok();
  };
})(window.ESSL = window.ESSL || {});
