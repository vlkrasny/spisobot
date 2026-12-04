/* Doménová logika Výpravny: kompletace, evidence a odesílání odchozích zásilek (datová schránka, e-mail, pošta, osobní převzetí). */
(function (E) {
  "use strict";
  const U = E.util, st = E.store, D = E.domain, R = E.rbac;
  const ok = D.ok, fail = D.fail;
  const S = () => st.state;

  D.VYP_STAVY = { pripraveno: "Připraveno k odeslání", odeslano: "Odesláno", doruceno: "Doručeno", vraceno: "Vráceno (nedoručeno)" };
  /* Způsoby doručení odchozí zásilky; skupina slouží k filtrování (ISDS, Pošta, Email, Osobní). */
  D.VYP_ZPUSOBY = [
    { v: "Datová schránka ISDS", skup: "ISDS", popis: "Datová schránka ISDS" },
    { v: "E-mail s podpisem", skup: "Email", popis: "E-mail s podpisem" },
    { v: "Obyčejná listovní", skup: "Pošta", popis: "Česká pošta – obyčejná listovní zásilka" },
    { v: "Doporučeně", skup: "Pošta", popis: "Česká pošta – doporučeně" },
    { v: "Doporučeně s dodejkou", skup: "Pošta", popis: "Česká pošta – doporučeně s dodejkou" },
    { v: "Doporučeně do vlastních rukou", skup: "Pošta", popis: "Česká pošta – doporučeně do vlastních rukou" },
    { v: "Osobní převzetí", skup: "Osobní", popis: "Osobní převzetí" }
  ];
  D.VYP_SKUPINY = [{ v: "ISDS", l: "Datová schránka ISDS" }, { v: "Pošta", l: "Česká pošta (listovní, doporučeně)" }, { v: "Email", l: "E-mail s podpisem" }, { v: "Osobní", l: "Osobní převzetí" }];
  D.vypSkupina = (zpusob) => (D.VYP_ZPUSOBY.find((z) => z.v === zpusob) || {}).skup || "";
  D.vypDodejka = (zpusob) => /Doporučeně/.test(zpusob || "");

  D.vypraveniList = () => S().docs.filter((d) => d.smer === "odchozi" && d.vypraveni && d.stav !== "znicena" && d.stav !== "prenesena");
  D.vypraveniStat = function () {
    const l = D.vypraveniList(), today = st.today();
    return {
      kOdeslani: l.filter((d) => d.vypraveni.stav === "pripraveno").length,
      odeslanoDnes: l.filter((d) => d.vypraveni.odeslano === today).length,
      cekaNaDodejku: l.filter((d) => d.vypraveni.stav === "odeslano" && D.vypDodejka(d.vypraveni.zpusob)).length,
      vraceno: l.filter((d) => d.vypraveni.stav === "vraceno").length
    };
  };

  /* Údaje potřebné pro zvolený způsob doručení adresátovi. Vrací text chyby, nebo prázdný řetězec. */
  D.vypAdresatChyba = function (osoba, zpusob) {
    if (!osoba) return "Vyberte adresáta z jmenného rejstříku.";
    const sk = D.vypSkupina(zpusob);
    if (sk === "ISDS" && !osoba.idDs) return "Adresát nemá v rejstříku ID datové schránky – zvolte jiný způsob doručení.";
    if (sk === "Email" && !osoba.email) return "Adresát nemá v rejstříku e-mailovou adresu – zvolte jiný způsob doručení.";
    if (sk === "Pošta" && !osoba.adresa) return "Adresát nemá v rejstříku poštovní adresu.";
    return "";
  };
  D.vypAdresatKontakt = function (osoba, zpusob) {
    if (!osoba) return "";
    const sk = D.vypSkupina(zpusob);
    if (sk === "ISDS") return osoba.idDs ? "ID DS: " + osoba.idDs : "";
    if (sk === "Email") return osoba.email || "";
    if (sk === "Pošta") return osoba.adresa || "";
    return "";
  };

  /* Nové vypravení = vznik odchozího dokumentu s ČJ, připraveného k odeslání. */
  D.noveVypraveni = function (f) {
    const errs = [];
    const adr = D.osoba(f.adresatId);
    const zp = D.VYP_ZPUSOBY.find((z) => z.v === f.zpusob);
    if (!f.vec || !f.vec.trim()) errs.push("Vyplňte věc dokumentu.");
    if (!zp) errs.push("Vyberte způsob doručení.");
    const ch = zp ? D.vypAdresatChyba(adr, zp.v) : (adr ? "" : "Vyberte adresáta z jmenného rejstříku.");
    if (ch) errs.push(ch);
    const zprac = st.userById(f.zpracovatelId || st.user().id);
    if (!zprac) errs.push("Vyberte zpracovatele.");
    const max = S().nastaveni.maxVelikostMB * 1048576;
    (f.komponenty || []).forEach((k) => {
      if (k.velikost > max) errs.push("Soubor „" + k.nazev + "“ překračuje limit " + S().nastaveni.maxVelikostMB + " MB.");
      if (!D.formatAllowed(k.format)) errs.push("Formát „" + k.format + "“ (soubor „" + k.nazev + "“) není přijímán.");
    });
    let v = null, spis = null;
    if (f.spisId) { spis = D.spis(f.spisId); if (!spis) errs.push("Spis neexistuje."); else if (spis.stav === "uzavrena" || spis.stav === "vyrizena" || spis.znepristupneno) errs.push("Do uzavřeného, vyřízeného nebo znepřístupněného spisu nelze dokument zařadit."); else v = D.vs(spis.vsId); }
    else if (f.vsId) { v = D.vs(f.vsId); if (!v || !D.vsLeaf(v) || v.datumUzavreni) errs.push("Vyberte aktivní věcnou skupinu."); else if (v.typove) errs.push("Do typové věcné skupiny lze dokument zatřídit pouze přes typový spis – vyberte spis."); }
    else errs.push("Vyberte věcnou skupinu nebo spis.");
    if (errs.length) return fail(errs[0], { errors: errs });
    const year = U.year(st.today());
    const nc = st.nextCj(year);
    const d = {
      id: "d" + U.uid(""), jid: st.nextJid(year), cj: nc.cj, poradi: nc.poradi, vec: f.vec.trim(), smer: "odchozi",
      odesilatelId: null, adresatId: adr.id, jineOsoby: [], stav: "otevrena", vsId: v ? v.id : null, spisId: null, druhId: null,
      zpracovatelId: zprac.id, prijalId: null, datumDoruceni: null, zpusobDoruceni: null,
      datumVytvoreni: st.today(), datumVyrizeni: null, lhutaVyrizeni: null, datumOdeslani: null, zpusobOdeslani: null,
      podoba: (f.komponenty || []).length ? "digitalni" : "analogova", pocetListu: (f.komponenty || []).length ? 0 : (parseInt(f.pocetListu, 10) || 1), pocetPriloh: parseInt(f.pocetPriloh, 10) || 0,
      komponenty: [], instrukce: "", kriz: [], pozastaveni: null, znepristupneno: null, vyrazeni: null,
      fyzickeUmisteni: "", posledniZmena: st.today(), puvodniCj: [], pristup: null, klicovaSlova: [],
      vypraveni: { stav: "pripraveno", zpusob: zp.v, pripraveno: st.today(), odeslano: null, doruceno: null, vraceno: null, davka: null, pokusu: 0, duvodVraceni: "" }
    };
    (f.komponenty || []).forEach((k, i) => d.komponenty.push({ id: "k-" + U.uid(""), nazev: k.nazev, format: k.format, verze: 1, velikost: k.velikost, typ: i === 0 ? "hlavni" : "vedlejsi", schvaleno: false, zajistovaciPrvky: [], text: d.vec, hash: k.hash }));
    S().docs.push(d);
    st.log("Vypravení", d.cj, "Založeno vypravení odchozího dokumentu " + d.cj + " (" + zp.v + ") pro adresáta " + D.osobaNazev(adr) + ", zpracovatel " + zprac.jmeno + ", komponent: " + d.komponenty.length + ".");
    st.commit();
    let varovani = null;
    if (spis) { const r = D.vlozDoSpisu(d.id, spis.id); if (!r.ok) varovani = r.error; }
    return ok({ doc: d, varovani });
  };

  const vyp = (id) => { const d = D.doc(id); return d && d.vypraveni ? d : null; };

  /* Odeslání připravených zásilek (jedné nebo více). Zásilky v jiném stavu se přeskočí a nahlásí. */
  D.odesliVypraveni = function (ids) {
    const odeslano = [], preskoceno = [];
    (ids || []).forEach((id) => {
      const d = vyp(id);
      if (!d) { preskoceno.push({ cj: String(id), duvod: "zásilka neexistuje" }); return; }
      if (d.vypraveni.stav !== "pripraveno") { preskoceno.push({ cj: d.cj, duvod: "není ve stavu „Připraveno k odeslání“" }); return; }
      if (d.znepristupneno) { preskoceno.push({ cj: d.cj, duvod: "dokument je znepřístupněn" }); return; }
      const adr = D.osoba(d.adresatId);
      const ch = D.vypAdresatChyba(adr, d.vypraveni.zpusob);
      if (ch) { preskoceno.push({ cj: d.cj, duvod: ch }); return; }
      d.vypraveni.stav = "odeslano"; d.vypraveni.odeslano = st.today(); d.vypraveni.pokusu = (d.vypraveni.pokusu || 0) + 1;
      d.datumOdeslani = st.today(); d.zpusobOdeslani = d.vypraveni.zpusob; d.posledniZmena = st.today();
      st.log("Vypravení", d.cj, "Zásilka odeslána (" + d.vypraveni.zpusob + ") adresátovi " + D.osobaNazev(adr) + (d.vypraveni.davka ? ", dávka " + d.vypraveni.davka : "") + ".");
      odeslano.push(d);
    });
    if (!odeslano.length) return fail(preskoceno.length ? "Nebyla odeslána žádná zásilka: " + preskoceno[0].cj + " – " + preskoceno[0].duvod + "." : "Nebyla vybrána žádná zásilka.", { preskoceno });
    st.commit();
    return ok({ odeslano, preskoceno });
  };

  /* Zařazení připravených zásilek do jedné hromadné dávky. */
  D.zaradDoDavky = function (ids) {
    const d0 = (ids || []).map(vyp).filter((d) => d && d.vypraveni.stav === "pripraveno");
    if (!d0.length) return fail("Do dávky lze zařadit pouze zásilky ve stavu „Připraveno k odeslání“.");
    const c = S().counters; c.davka = (c.davka || 0) + 1;
    const davka = "DÁV-" + U.year(st.today()) + "/" + U.pad(c.davka, 3);
    d0.forEach((d) => { d.vypraveni.davka = davka; });
    st.log("Vypravení", davka, "Do hromadné dávky " + davka + " zařazeno zásilek: " + d0.length + " (" + d0.map((d) => d.cj).join(", ") + ").");
    st.commit();
    return ok({ davka, pocet: d0.length });
  };
  D.vyjmiZDavky = function (id) {
    const d = vyp(id);
    if (!d || d.vypraveni.stav !== "pripraveno" || !d.vypraveni.davka) return fail("Zásilka není zařazena v dávce, nebo již byla odeslána.");
    const davka = d.vypraveni.davka; d.vypraveni.davka = null;
    st.log("Vypravení", d.cj, "Zásilka vyjmuta z hromadné dávky " + davka + ".");
    st.commit();
    return ok();
  };

  D.zaznamenejDoruceni = function (id, datum) {
    const d = vyp(id);
    if (!d || d.vypraveni.stav !== "odeslano") return fail("Doručení lze zaznamenat pouze u odeslané zásilky.");
    const dt = datum || st.today();
    if (dt > st.today()) return fail("Datum doručení nesmí být v budoucnosti.");
    if (dt < d.vypraveni.odeslano) return fail("Datum doručení nesmí předcházet datu odeslání (" + U.fmtDate(d.vypraveni.odeslano) + ").");
    d.vypraveni.stav = "doruceno"; d.vypraveni.doruceno = dt; d.posledniZmena = st.today();
    st.log("Vypravení", d.cj, "Zaznamenáno doručení zásilky adresátovi dne " + U.fmtDate(dt) + (D.vypDodejka(d.vypraveni.zpusob) ? " (dodejka)" : "") + ".");
    st.commit();
    return ok();
  };
  D.zaznamenejVraceni = function (id, duvod) {
    const d = vyp(id);
    if (!d || d.vypraveni.stav !== "odeslano") return fail("Vrácení lze zaznamenat pouze u odeslané zásilky.");
    if (!duvod || duvod.trim().length < 3) return fail("Uveďte důvod vrácení (např. adresát nevyzvedl, neznámý adresát).");
    d.vypraveni.stav = "vraceno"; d.vypraveni.vraceno = st.today(); d.vypraveni.duvodVraceni = duvod.trim(); d.posledniZmena = st.today();
    st.log("Vypravení", d.cj, "Zásilka byla vrácena jako nedoručená. Důvod: " + duvod.trim() + ".");
    st.commit();
    return ok();
  };
  /* Řešení nedoručené zásilky: nové vypravení jiným způsobem (nebo stejným) – zásilka se vrací do stavu „Připraveno k odeslání“. */
  D.resVraceni = function (id, zpusob) {
    const d = vyp(id);
    if (!d || d.vypraveni.stav !== "vraceno") return fail("Řešit lze pouze vrácenou zásilku.");
    const zp = D.VYP_ZPUSOBY.find((z) => z.v === zpusob);
    if (!zp) return fail("Vyberte způsob doručení.");
    const ch = D.vypAdresatChyba(D.osoba(d.adresatId), zp.v);
    if (ch) return fail(ch);
    const puvodni = d.vypraveni.zpusob;
    d.vypraveni.stav = "pripraveno"; d.vypraveni.zpusob = zp.v; d.vypraveni.pripraveno = st.today(); d.vypraveni.odeslano = null; d.vypraveni.doruceno = null; d.vypraveni.vraceno = null; d.vypraveni.davka = null; d.datumOdeslani = null; d.zpusobOdeslani = null; d.posledniZmena = st.today();
    st.log("Vypravení", d.cj, "Nedoručená zásilka připravena k novému vypravení" + (puvodni !== zp.v ? " (změna způsobu: „" + puvodni + "“ → „" + zp.v + "“)" : " (stejný způsob doručení)") + ".");
    st.commit();
    return ok();
  };

})(window.ESSL);
