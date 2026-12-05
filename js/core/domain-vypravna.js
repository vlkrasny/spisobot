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

  /* ---------- číselníky rozhraní eSSL (VMV 85/2024, příloha č. 1): druh zásilky, poštovní služby, způsob manipulace, stav zásilky ---------- */
  D.VYP_DRUHY_ZASILKY = [
    { v: "ObycejnePsani", l: "Obyčejné psaní" }, { v: "DoporucenaZasilka", l: "Doporučená zásilka" }, { v: "CennePsani", l: "Cenné psaní" },
    { v: "ObycejnyBalik", l: "Obyčejný balík" }, { v: "DoporucenyBalicek", l: "Doporučený balíček" }, { v: "CennyBalik", l: "Cenný balík" },
    { v: "ObycejnePsaniStandard", l: "Obyčejné psaní – standard" }, { v: "DoporucenaZasilkaStandard", l: "Doporučená zásilka – standard" },
    { v: "ObchodniPsani", l: "Obchodní psaní" }, { v: "ObchodniBalik", l: "Obchodní balík" },
    { v: "ObycejnaSlepeckaZasilka", l: "Obyčejná slepecká zásilka" }, { v: "DoporucenaSlepeckaZasilka", l: "Doporučená slepecká zásilka" },
    { v: "ObycejnaZasilkaDoZahranici", l: "Obyčejná zásilka do zahraničí" }, { v: "DoporucenaZasilkaDoZahranici", l: "Doporučená zásilka do zahraničí" },
    { v: "StandardniBalikDoZahranici", l: "Standardní balík do zahraničí" }, { v: "CennePsaniDoZahranici", l: "Cenné psaní do zahraničí" },
    { v: "CennyBalikDoZahranici", l: "Cenný balík do zahraničí" }, { v: "ObycejnaSlepeckaZasilkaDoZahranici", l: "Obyčejná slepecká zásilka do zahraničí" },
    { v: "DoporucenaSlepeckaZasilkaDoZahranici", l: "Doporučená slepecká zásilka do zahraničí" }, { v: "ObchodniPsaniDoZahranici", l: "Obchodní psaní do zahraničí" },
    { v: "ObchodniBalikDoZahranici", l: "Obchodní balík do zahraničí" }
  ];
  D.VYP_POSTOVNI_SLUZBY = [
    { v: "Dodejka", l: "Dodejka" }, { v: "DoVlastnichRukou", l: "Do vlastních rukou" }, { v: "DoVlastnichRukouVyhradne", l: "Do vlastních rukou výhradně" }, { v: "Dobirka", l: "Dobírka" },
    { v: "UdanaCena", l: "Udaná cena" }, { v: "Neskladne", l: "Neskladné" }, { v: "NeskladneII", l: "Neskladné II" }, { v: "Krehke", l: "Křehké" }, { v: "Pilne", l: "Pilné" }, { v: "Doplatne", l: "Doplatné" },
    { v: "OdpovedniZasilky", l: "Odpovědní zásilky" }, { v: "OpakovaneDodaniBezne", l: "Opakované dodání (běžné)" }, { v: "OpakovaneDodaniZvlastni", l: "Opakované dodání (zvláštní)" },
    { v: "NeprodluzovatOdberniLhutu", l: "Neprodlužovat odběrní lhůtu" }, { v: "NeprodluzovatLhutu", l: "Neprodlužovat lhůtu" }, { v: "ZkraceniOdberniLhuty3Dny", l: "Zkrácení odběrní lhůty na 3 dny" },
    { v: "ZkraceniOdberniLhuty7Dni", l: "Zkrácení odběrní lhůty na 7 dní" }, { v: "ZkraceniOdberniLhuty10Dni", l: "Zkrácení odběrní lhůty na 10 dní" }, { v: "ProdlouzeniOdberniLhuty1Mesic", l: "Prodloužení odběrní lhůty o 1 měsíc" },
    { v: "Neukladat", l: "Neukládat" }, { v: "NevracetVlozitDoSchranky", l: "Nevracet, vložit do schránky" }, { v: "Nevracet", l: "Nevracet" }, { v: "NevkladatDoSchranky", l: "Nevkládat do schránky" },
    { v: "TerminovanaVyplata", l: "Termínovaná výplata" }, { v: "Nedosilat", l: "Nedosílat" }, { v: "EkonomickeDoruceni", l: "Ekonomické doručení" }
  ];
  D.VYP_MANIPULACE = [
    { v: "Posta", l: "Pošta" }, { v: "Osobne", l: "Osobně" }, { v: "DatovaSchranka", l: "Datová schránka" }, { v: "ElektronickaPosta", l: "Elektronická pošta" }, { v: "Kuryr", l: "Kurýr" },
    { v: "DorucovaciSluzba", l: "Doručovací služba" }, { v: "VerejnaVyhlaska", l: "Veřejná vyhláška" }, { v: "DetasovanaPosta", l: "Detašovaná pošta" }, { v: "HromadnaKonverzniPosta", l: "Hromadná konverzní pošta" },
    { v: "DopisOnline", l: "Dopis online" }, { v: "InterniVypraveni", l: "Interní vypravení" }, { v: "UstneDoProtokolu", l: "Ústně do protokolu" }, { v: "Fax", l: "Fax" }, { v: "DalnopisTelegram", l: "Dálnopis, telegram" },
    { v: "Telefon", l: "Telefon" }, { v: "EPodatelnaNosic", l: "E-podatelna – nosič" }, { v: "EPodatelnaWeb", l: "E-podatelna – web" }, { v: "EPodatelnaMail", l: "E-podatelna – e-mail" }, { v: "Rep", l: "REP" }
  ];
  /* Důvody vrácení zásilky odpovídají hodnotám stavu zásilky v rozhraní (vraceno-*). */
  D.VYP_VRACENI = [
    { v: "vraceno-adresat-neznamy", l: "Adresát neznámý" }, { v: "vraceno-adresat-se-odstehoval", l: "Adresát se odstěhoval bez udání adresy" }, { v: "vraceno-neprijato", l: "Nepřijato" },
    { v: "vraceno-nevyzadano", l: "Nevyžádáno (nevyzvednuto)" }, { v: "vraceno-adresa-nedostatecna", l: "Adresa nedostatečná" },
    { v: "vraceno-jiny-duvod-overeno", l: "Jiný důvod (ověřeno)" }, { v: "vraceno-jiny-duvod-neovereno", l: "Jiný důvod (neověřeno)" }
  ];
  D.vypLabel = (list, v) => (list.find((x) => x.v === v) || {}).l || v || "";
  /* Vychozí údaje zásilky podle zvoleného způsobu doručení (lze upravit ve Výpravně). */
  D.vypVychozi = function (zpusob) {
    const sk = D.vypSkupina(zpusob);
    const o = { zpusobManipulace: sk === "ISDS" ? "DatovaSchranka" : sk === "Email" ? "ElektronickaPosta" : sk === "Osobní" ? "Osobne" : "Posta", druhZasilky: null, postovniSluzby: [] };
    if (sk === "Pošta") {
      o.druhZasilky = /Obyčejná/.test(zpusob) ? "ObycejnePsani" : "DoporucenaZasilka";
      if (/dodejk/.test(zpusob)) o.postovniSluzby = ["Dodejka"];
      if (/rukou/.test(zpusob)) o.postovniSluzby = ["DoVlastnichRukou"];
    }
    return o;
  };
  /* Obálková adresa (až 8 řádků) vychází z jmenného rejstříku. */
  D.vypAdresniRadky = function (osoba) {
    if (!osoba) return [];
    return [D.osobaNazev(osoba)].concat((osoba.adresa || "").split(/,\s*/)).filter(Boolean).slice(0, 8);
  };
  const casNyni = () => st.nowIso().slice(11, 19);
  D.vypNovyObjekt = function (zpusob, osoba) {
    const def = D.vypVychozi(zpusob), year = U.year(st.today()), c = S().counters;
    c.vyp = (c.vyp || 0) + 1;
    return Object.assign({ stav: "pripraveno", zpusob, pripraveno: st.today(), odeslano: null, doruceno: null, vraceno: null, davka: null, pokusu: 0, duvodVraceni: "",
      jid: st.nextJid(year, "VYP"), idZasilky: "ZAS-" + year + "-" + U.pad(c.vyp, 6), vypravna: "Výpravna úřadu", pripravenoCas: casNyni(), predanoVypravne: st.nowIso(), odeslanoCas: null, dorucenoCas: null, vracenoCas: null,
      podaciCislo: null, textAdresy: D.vypAdresniRadky(osoba), poznamka: "", dmId: null, povolenaFikce: false, dorucenoFikci: false, poplatek: null, vaha: null, konverze: "ne", typTisku: null, duvodVraceniKod: null, komponentyIds: null }, def);
  };

  /* Zásilky založené bez vazby na dokument (S().zasilky, u starších dat pole chybí). Mají tvar dokumentu s příznakem bezDokumentu a číslem jednacím nahrazeným ID zásilky. */
  const zasilky = () => S().zasilky || (S().zasilky = []);
  D.vypPolozka = (id) => D.doc(id) || zasilky().find((z) => z.id === id) || null;
  D.vypraveniList = () => S().docs.filter((d) => d.smer === "odchozi" && d.vypraveni && d.stav !== "znicena" && d.stav !== "prenesena").concat(zasilky().filter((z) => z.vypraveni));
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
    if (f.bezDokumentu) return noveVypraveniBezDokumentu(f);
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
    if (f.spisId) { spis = D.spis(f.spisId); if (!spis) errs.push("Spis neexistuje."); else if (D.spisUzavren(spis) || spis.stav === "vyrizena" || spis.znepristupneno) errs.push("Do uzavřeného, vyřízeného nebo znepřístupněného spisu nelze dokument zařadit."); else v = D.vs(spis.vsId); }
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
      vypraveni: D.vypNovyObjekt(zp.v, adr)
    };
    (f.komponenty || []).forEach((k, i) => d.komponenty.push({ id: "k-" + U.uid(""), nazev: k.nazev, format: k.format, verze: 1, velikost: k.velikost, typ: i === 0 ? "hlavni" : "vedlejsi", schvaleno: false, zajistovaciPrvky: [], text: d.vec, hash: k.hash, hashAlgo: "SHA-256", datumZmeny: st.today() }));
    S().docs.push(d);
    st.log("Vypravení", d.cj, "Založeno vypravení odchozího dokumentu " + d.cj + " (" + zp.v + ") pro adresáta " + D.osobaNazev(adr) + ", zpracovatel " + zprac.jmeno + ", komponent: " + d.komponenty.length + ".");
    st.commit();
    let varovani = null;
    if (spis) { const r = D.vlozDoSpisu(d.id, spis.id); if (!r.ok) varovani = r.error; }
    return ok({ doc: d, varovani });
  };

  /* Vypravení bez vazby na dokument: vznikne jen zásilka (bez čísla jednacího, spisu, věcné skupiny a komponent). */
  function noveVypraveniBezDokumentu(f) {
    const errs = [];
    const adr = D.osoba(f.adresatId);
    const zp = D.VYP_ZPUSOBY.find((z) => z.v === f.zpusob);
    if (!f.vec || !f.vec.trim()) errs.push("Vyplňte předmět zásilky.");
    if (!zp) errs.push("Vyberte způsob doručení.");
    const ch = zp ? D.vypAdresatChyba(adr, zp.v) : (adr ? "" : "Vyberte adresáta z jmenného rejstříku.");
    if (ch) errs.push(ch);
    const zprac = st.userById(f.zpracovatelId || st.user().id);
    if (!zprac) errs.push("Vyberte zpracovatele.");
    const pp = f.pocetPriloh == null || f.pocetPriloh === "" ? 0 : parseInt(f.pocetPriloh, 10);
    if (!(pp >= 0)) errs.push("Počet příloh musí být nezáporné číslo.");
    if (errs.length) return fail(errs[0], { errors: errs });
    const v = D.vypNovyObjekt(zp.v, adr);
    const z = {
      id: "z" + U.uid(""), jid: v.jid, cj: v.idZasilky, poradi: 1000000 + (S().counters.vyp || 0), vec: f.vec.trim(), smer: "odchozi", bezDokumentu: true,
      odesilatelId: null, adresatId: adr.id, jineOsoby: [], stav: "otevrena", vsId: null, spisId: null, druhId: null, zpracovatelId: zprac.id, prijalId: null,
      datumVytvoreni: st.today(), datumVyrizeni: null, datumOdeslani: null, zpusobOdeslani: null, podoba: "analogova", pocetListu: 0, pocetPriloh: pp,
      komponenty: [], posledniZmena: st.today(), znepristupneno: null, vyrazeni: null, vypraveni: v
    };
    zasilky().push(z);
    st.log("Vypravení", z.cj, "Založeno vypravení bez vazby na dokument (" + zp.v + ") pro adresáta " + D.osobaNazev(adr) + ", zpracovatel " + zprac.jmeno + ", předmět: " + z.vec + ".");
    st.commit();
    return ok({ doc: z, varovani: null });
  }

  /* Důvod, proč k dokumentu nelze založit vypravení (prázdný řetězec = lze). */
  D.vypraveniDokumentuChyba = function (d) {
    if (!d) return "Dokument neexistuje.";
    if (!E.rbac.can("vypravna.manage")) return E.rbac.denyReason("vypravna.manage");
    if (!E.rbac.isOwner(d) && !E.rbac.hasRole("podatelna")) return "Vypravení může založit zpracovatel dokumentu (" + st.userName(d.zpracovatelId) + "), podatelna nebo správce.";
    if (d.vypraveni) return "Dokument už má vypravení (Výpravna).";
    if (d.znepristupneno) return "Entita je znepřístupněna.";
    if (d.smer === "prichozi") return "Příchozí dokument se nevypravuje. Odpověď založte jako vlastní dokument.";
    if (d.stav !== "otevrena" && d.stav !== "vyrizena") return "Vypravení lze založit pouze u otevřeného nebo vyřízeného dokumentu.";
    return "";
  };

  /* Vypravení existujícího vlastního dokumentu (otevřený nebo vyřízený): dokument se stane odchozím a objeví se ve Výpravně. f = { adresatId, zpusob, pocetPriloh } */
  D.zalozVypraveniDokumentu = function (docId, f) {
    f = f || {};
    const d = D.doc(docId);
    const why = D.vypraveniDokumentuChyba(d);
    if (why) return fail(why);
    const adr = D.osoba(f.adresatId);
    const zp = D.VYP_ZPUSOBY.find((z) => z.v === f.zpusob);
    if (!zp) return fail("Vyberte způsob doručení.");
    const ch = D.vypAdresatChyba(adr, zp.v);
    if (ch) return fail(ch);
    const pp = f.pocetPriloh == null || f.pocetPriloh === "" ? d.pocetPriloh || 0 : parseInt(f.pocetPriloh, 10);
    if (!(pp >= 0)) return fail("Počet příloh musí být nezáporné číslo.");
    d.smer = "odchozi"; d.adresatId = adr.id; d.pocetPriloh = pp; d.posledniZmena = st.today();
    d.vypraveni = D.vypNovyObjekt(zp.v, adr);
    st.log("Vypravení", d.cj, "Založeno vypravení existujícího dokumentu " + d.cj + " (stav dokumentu: " + D.docStavLabel[d.stav] + ", " + zp.v + ") pro adresáta " + D.osobaNazev(adr) + ". Dokument se stal odchozím.");
    st.commit();
    return ok({ doc: d });
  };

  const vyp = (id) => { const d = D.vypPolozka(id); return d && d.vypraveni ? d : null; };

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
      d.vypraveni.stav = "odeslano"; d.vypraveni.odeslano = st.today(); d.vypraveni.odeslanoCas = casNyni(); d.vypraveni.pokusu = (d.vypraveni.pokusu || 0) + 1;
      if (D.vypSkupina(d.vypraveni.zpusob) === "ISDS") d.vypraveni.dmId = "FIKT" + (100000000 + (parseInt(U.sha256(d.id + d.vypraveni.pokusu).slice(0, 7), 16) % 899999999));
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

  /* o = { cas: "hh:mm:ss", fikce: true|false } */
  D.zaznamenejDoruceni = function (id, datum, o) {
    o = o || {};
    const d = vyp(id);
    if (!d || d.vypraveni.stav !== "odeslano") return fail("Doručení lze zaznamenat pouze u odeslané zásilky.");
    const dt = datum || st.today();
    if (dt > st.today()) return fail("Datum doručení nesmí být v budoucnosti.");
    if (dt < d.vypraveni.odeslano) return fail("Datum doručení nesmí předcházet datu odeslání (" + U.fmtDate(d.vypraveni.odeslano) + ").");
    if (o.cas && !/^\d{2}:\d{2}(:\d{2})?$/.test(o.cas)) return fail("Čas doručení zadejte ve tvaru hh:mm.");
    if (o.fikce && !d.vypraveni.povolenaFikce) return fail("U zásilky nebyla povolena fikce doručení (zapište ji v údajích zásilky).");
    d.vypraveni.stav = "doruceno"; d.vypraveni.doruceno = dt; d.vypraveni.dorucenoFikci = !!o.fikce;
    d.vypraveni.dorucenoCas = o.cas ? (o.cas.length === 5 ? o.cas + ":00" : o.cas) : (dt === st.today() ? casNyni() : null);
    d.posledniZmena = st.today();
    st.log("Vypravení", d.cj, "Zaznamenáno doručení zásilky adresátovi dne " + U.fmtDate(dt) + (d.vypraveni.dorucenoCas ? " v " + d.vypraveni.dorucenoCas : "") + (d.vypraveni.dorucenoFikci ? " (doručeno fikcí)" : D.vypDodejka(d.vypraveni.zpusob) ? " (dodejka)" : "") + ".");
    st.commit();
    return ok();
  };
  D.zaznamenejVraceni = function (id, duvod, kod) {
    const d = vyp(id);
    if (!d || d.vypraveni.stav !== "odeslano") return fail("Vrácení lze zaznamenat pouze u odeslané zásilky.");
    if (kod && !D.VYP_VRACENI.some((x) => x.v === kod)) return fail("Neplatný důvod vrácení.");
    if (kod && (!duvod || duvod.trim().length < 3)) duvod = D.vypLabel(D.VYP_VRACENI, kod);
    if (!duvod || duvod.trim().length < 3) return fail("Uveďte důvod vrácení (např. adresát nevyzvedl, neznámý adresát).");
    d.vypraveni.stav = "vraceno"; d.vypraveni.vraceno = st.today(); d.vypraveni.vracenoCas = casNyni(); d.vypraveni.duvodVraceni = duvod.trim(); d.vypraveni.duvodVraceniKod = kod || null; d.posledniZmena = st.today();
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
    Object.assign(d.vypraveni, D.vypVychozi(zp.v), { pripravenoCas: casNyni(), odeslanoCas: null, dorucenoCas: null, vracenoCas: null, podaciCislo: null, dmId: null, dorucenoFikci: false, duvodVraceniKod: null, poplatek: null, vaha: null, konverze: "ne", typTisku: null, textAdresy: D.vypAdresniRadky(D.osoba(d.adresatId)) });
    st.log("Vypravení", d.cj, "Nedoručená zásilka připravena k novému vypravení" + (puvodni !== zp.v ? " (změna způsobu: „" + puvodni + "“ → „" + zp.v + "“)" : " (stejný způsob doručení)") + ".");
    st.commit();
    return ok();
  };

  /* Úprava údajů zásilky (metadata vypravení). Do odeslání lze měnit vše, po odeslání jen podací číslo a poznámku. */
  const VYP_LATE = ["podaciCislo", "poznamka"];
  const VYP_POPISKY = { druhZasilky: "Druh zásilky", postovniSluzby: "Poštovní služby", zpusobManipulace: "Způsob manipulace", podaciCislo: "Podací číslo", textAdresy: "Obálková adresa", poznamka: "Poznámka", povolenaFikce: "Fikce doručení", poplatek: "Poplatek", vaha: "Váha", konverze: "Konverze", typTisku: "Typ tisku", idZasilky: "ID zásilky", komponentyIds: "Komponenty zásilky" };
  D.VYP_EDIT = Object.keys(VYP_POPISKY);
  D.upravVypraveni = function (id, patch) {
    const d = vyp(id);
    if (!d) return fail("Zásilka neexistuje.");
    const v = d.vypraveni, sk = D.vypSkupina(v.zpusob), posta = sk === "Pošta";
    if (d.znepristupneno) return fail("Dokument je znepřístupněn.");
    const keys = Object.keys(patch || {});
    const emp = (x) => (x == null ? "" : x);
    const same = (a, b) => JSON.stringify(emp(a)) === JSON.stringify(emp(b));
    const zm = keys.filter((k) => !same(patch[k], v[k]));
    for (const k of keys) if (D.VYP_EDIT.indexOf(k) < 0) return fail("Položku „" + k + "“ nelze upravit.", { pole: k });
    for (const k of zm) {
      const x = patch[k], pole = { pole: k };
      if (v.stav !== "pripraveno" && VYP_LATE.indexOf(k) < 0) return fail("Po odeslání zásilky lze měnit jen podací číslo a poznámku.", pole);
      const prazdne = x == null || x === "" || x === "ne" || (Array.isArray(x) && !x.length);
      if (["druhZasilky", "postovniSluzby", "podaciCislo", "poplatek", "vaha", "konverze", "typTisku"].indexOf(k) >= 0 && !posta && !prazdne) return fail("Údaj se eviduje jen u poštovní zásilky.", pole);
      if (k === "druhZasilky" && x && !D.VYP_DRUHY_ZASILKY.some((y) => y.v === x)) return fail("Neplatný druh zásilky.", pole);
      if (k === "postovniSluzby" && (!Array.isArray(x) || x.some((y) => !D.VYP_POSTOVNI_SLUZBY.some((z) => z.v === y)))) return fail("Neplatná poštovní služba.", pole);
      if (k === "zpusobManipulace" && !D.VYP_MANIPULACE.some((y) => y.v === x)) return fail("Neplatný způsob manipulace.", pole);
      if (k === "podaciCislo" && x && !/^[A-Za-z0-9 \-]{1,30}$/.test(x)) return fail("Podací číslo může mít 1 až 30 znaků (písmena, číslice, mezera, pomlčka).", pole);
      if (k === "idZasilky" && (!x || String(x).length > 50 || D.vypraveniList().some((o) => o.id !== d.id && o.vypraveni.idZasilky === x))) return fail(!x || String(x).length > 50 ? "ID zásilky je povinné, nejvýše 50 znaků." : "ID zásilky už používá jiná zásilka.", pole);
      if (k === "poznamka" && String(x || "").length > 500) return fail("Poznámka může mít nejvýše 500 znaků.", pole);
      if (k === "textAdresy" && (!Array.isArray(x) || x.length > 8 || x.some((y) => String(y).length > 100))) return fail("Obálková adresa má nejvýše 8 řádků po 100 znacích.", pole);
      if (k === "povolenaFikce" && typeof x !== "boolean") return fail("Neplatná hodnota fikce doručení.", pole);
      if (k === "povolenaFikce" && x && sk !== "ISDS" && !posta) return fail("Fikci doručení lze povolit u datové schránky nebo poštovní zásilky.", pole);
      if (k === "poplatek" && x != null && !(typeof x === "number" && x >= 0 && x <= 100000)) return fail("Poplatek zadejte jako číslo od 0 do 100 000 Kč.", pole);
      if (k === "vaha" && x != null && !(Number.isInteger(x) && x >= 1 && x <= 50000)) return fail("Váha je celé číslo gramů od 1 do 50 000.", pole);
      if (k === "konverze" && ["ano", "ne"].indexOf(x) < 0) return fail("Konverze: ano, nebo ne.", pole);
      if (k === "typTisku" && x && ["jednostranne", "oboustranne"].indexOf(x) < 0) return fail("Neplatný typ tisku.", pole);
      if (k === "komponentyIds") {
        if (x !== null && (!Array.isArray(x) || !x.length || x.some((y) => !d.komponenty.some((kk) => kk.id === y)))) return fail("Vyberte alespoň jednu komponentu dokumentu.", pole);
      }
    }
    const konv = "konverze" in patch ? patch.konverze : v.konverze, tisk = "typTisku" in patch ? patch.typTisku : v.typTisku;
    if (konv !== "ano" && tisk) return fail("Typ tisku se uvádí jen při konverzi.", { pole: "typTisku" });
    if (!zm.length) return ok({ beze: true });
    const f = (x) => (Array.isArray(x) ? (x.length ? x.length + " pol." : "(prázdné)") : x === "" || x == null ? "(prázdné)" : x === true ? "ano" : x === false ? "ne" : String(x));
    const zapis = zm.map((k) => VYP_POPISKY[k] + ": „" + f(v[k]) + "“ → „" + f(patch[k]) + "“");
    zm.forEach((k) => { v[k] = (patch[k] === "" ? null : patch[k]); });
    if (v.konverze !== "ano") v.typTisku = null;
    d.posledniZmena = st.today();
    st.log("Vypravení", d.cj, "Změněny údaje zásilky: " + zapis.join("; ") + ".");
    st.commit();
    return ok();
  };

})(window.ESSL);
