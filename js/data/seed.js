/* Testovací (fiktivní) data demonstrace. Všechny osoby, organizace, IČO a ID datových schránek jsou vymyšlené.
   Struktura odpovídá entitám NSESSS (příloha č. 8): spisový plán, věcná skupina, skartační režim, šablona typového spisu,
   typový spis, díl, spis, dokument, komponenta, záznam ve jmenném rejstříku, transakční protokol. */
(function (E) {
  "use strict";
  const U = E.util;
  const NOW = "2025-05-15T10:00:00"; // demonstrační „dnes“

  function rng(seed) { // deterministický generátor, aby měla demo vždy stejná data
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function build() {
    const R = rng(20250515);
    const pick = (arr) => arr[Math.floor(R() * arr.length)];
    const S = { v: 13 };

    /* ---------- uživatelé a role ---------- */
    // role = primární role (pro přepínač rolí v demu), roles = všechny přidělené role (Administrace)
    const usr = (id, jmeno, roles, uzel, email, login, posl, o) => Object.assign({ id, jmeno, role: roles[0], roles, uzel, email, login, posledniPrihlaseni: posl, stav: "aktivni", vytvoreno: "2023-01-09" }, o || {});
    S.users = [
      usr("u1", "Ing. Petra Novotná", ["zpracovatel", "podatelna", "spravce", "posuzovatel", "pracovnik_spisovny"], "Odbor výstavby a ÚP", "p.novotna@horni-lhota.example", "novotna.p", "2025-05-15T08:14:00", { souhrnRoli: true }),
      usr("u2", "Mgr. Jana Horáková", ["zpracovatel"], "Odbor financí a dotací", "j.horakova@horni-lhota.example", "horakova.j", "2025-05-14T16:40:00"),
      usr("u3", "Bc. Tomáš Dvořák", ["podatelna"], "Podatelna", "t.dvorak@horni-lhota.example", "dvorak.t", "2025-05-15T07:52:00"),
      usr("u4", "Ing. Petr Novotný", ["spravce"], "Odbor informatiky", "p.novotny@horni-lhota.example", "novotny.p", "2025-05-15T09:30:00"),
      usr("u5", "JUDr. Eva Králová", ["posuzovatel", "spravce"], "Spisovna", "e.kralova@horni-lhota.example", "kralova.e", "2025-05-14T14:05:00"),
      usr("u6", "Ing. Lucie Veselá", ["zpracovatel", "podatelna"], "Odbor životního prostředí", "l.vesela@horni-lhota.example", "vesela.l", "2025-05-12T09:03:00", { vytvoreno: "2025-04-22" }),
      usr("u7", "Tomáš Horák", ["zpracovatel"], "Odbor financí a dotací", "t.horak@horni-lhota.example", "horak.t", "2025-03-02T11:28:00", { stav: "neaktivni", vytvoreno: "2022-06-01" }),
      usr("u8", "Mgr. Martin Procházka", ["zpracovatel"], "Odbor správních agend", "m.prochazka@horni-lhota.example", "prochazka.m", "2025-05-13T15:22:00", { vytvoreno: "2025-05-02" }),
      usr("u9", "Ladislav Kratochvíl, DiS.", ["pracovnik_spisovny"], "Spisovna", "l.kratochvil@horni-lhota.example", "kratochvil.l", "2025-05-15T08:05:00", { vytvoreno: "2024-09-02" })
    ];
    let uzn = 0;
    const uz = (nazev, vedouci, popis, o) => Object.assign({ id: "uz" + ++uzn, nazev, vedouci, popis: popis || "", aktivni: true }, o || {});
    S.uzly = [
      uz("Kancelář starosty", "Ing. Miroslav Kubát", "Sekretariát vedení města"),
      uz("Odbor správních agend", "Mgr. Alena Burešová", "Správní řízení, matrika, evidence obyvatel"),
      uz("Odbor výstavby a ÚP", "Ing. Karel Dolejš", "Stavební úřad a územní plánování"),
      uz("Odbor financí a dotací", "Ing. Jitka Marešová", "Rozpočet, účetnictví, dotace"),
      uz("Odbor životního prostředí", "Ing. Roman Šimek", "Ochrana přírody, odpady, vodní hospodářství"),
      uz("Odbor sociálních věcí", "Mgr. Hana Pospíšilová", "Sociální dávky a služby"),
      uz("Odbor dopravy", "Ing. Zdeněk Kolář", "Silniční správní úřad"),
      uz("Odbor školství a kultury", "Mgr. Ivana Fialová", "Školství, kultura, sport"),
      uz("Odbor majetku", "Bc. Pavel Němec", "Správa majetku města"),
      uz("Odbor informatiky", "Ing. Petr Novotný", "Provoz informačních systémů"),
      uz("Podatelna", "Bc. Tomáš Dvořák", "Příjem a odesílání dokumentů"),
      uz("Spisovna", "JUDr. Eva Králová", "Spisovna a skartační řízení")
    ];

    /* ---------- skartační režimy ---------- */
    const rez = (id, znak, lhuta, udalost, o) => Object.assign({ id, znak, lhuta, udalost, externi: false, legacy: false, aktivni: true }, o || {});
    S.rezimy = [
      rez("r-a10", "A", 10, "Rok uzavření spisu"),
      rez("r-a5", "A", 5, "Rok uzavření spisu"),
      rez("r-s3", "S", 3, "Rok uzavření spisu"),
      rez("r-s5", "S", 5, "Rok uzavření spisu"),
      rez("r-s10", "S", 10, "Rok uzavření spisu"),
      rez("r-s10v", "S", 10, "Rok vyřízení spisu"),
      rez("r-s10e", "S", 10, "Externí událost: po skončení platnosti smlouvy", { externi: true, kontrolaLet: 2 }),
      rez("r-s15", "S", 15, "Rok uzavření spisu")
    ];

    /* ---------- spisový plán a věcné skupiny ---------- */
    S.plan = { id: "plan-2025-1", nazev: "Spisový a skartační plán původce", verze: "2025.1", popis: "Spisový a skartační plán Městského úřadu Horní Lhota (fiktivní původce).", platnostOd: "2025-01-01", platnostDo: null };
    const vs = (id, znak, nazev, parent, rezimId, o) => Object.assign({
      id, znak, nazev, parent: parent || null, rezimId: rezimId || null, popis: "", typove: false, cjMode: "poradi",
      datumOtevreni: "2025-01-01", datumUzavreni: null, trvalySouhlas: false
    }, o || {});
    S.vs = [
      vs("vs100", "100", "Organizace a řízení", null),
      vs("vs100_1", "100.1", "Vnitřní předpisy a směrnice", "vs100", "r-a10", { popis: "Směrnice, příkazy, spisový řád a další vnitřní předpisy původce." }),
      vs("vs100_2", "100.2", "Veřejné zakázky", "vs100", "r-a10", { popis: "Zadávání veřejných zakázek a související dokumentace." }),
      vs("vs100_3", "100.3", "Běžná korespondence", "vs100", "r-s5", { popis: "Běžná korespondence bez zvláštního zatřídění." }),
      vs("vs200", "200", "Stavební a investiční činnost", null),
      vs("vs200_1", "200.1", "Stavební řízení", "vs200", null, { typove: true, popis: "Územní rozhodnutí, stavební povolení, kolaudační souhlasy a související dokumentace stavebních řízení. Vede se jako typové spisy podle jednotlivých staveb." }),
      vs("vs200_2", "200.2", "Dotace a finanční podpory", "vs200", "r-s15", { popis: "Žádosti o dotace, vyúčtování a kontroly poskytnutých podpor." }),
      vs("vs300", "300", "Správní a přestupková agenda", null),
      vs("vs300_1", "300.1", "Přestupková agenda", "vs300", "r-s5", { cjMode: "spis", popis: "Přestupková řízení. Číslo jednací se tvoří ze spisové značky a pořadí dokumentu ve spisu." }),
      vs("vs300_2", "300.2", "Žádosti o informace (zákon č. 106/1999 Sb.)", "vs300", "r-s5", { popis: "Žádosti o poskytnutí informací a související odvolání." }),
      vs("vs300_3", "300.3", "Personální agenda", "vs300", "r-s5", { popis: "Výběrová řízení a pracovněprávní záležitosti zaměstnanců." }),
      vs("vs300_9", "300.9", "Správní řízení (do roku 2024)", "vs300", "r-s5", { popis: "Uzavřená věcná skupina z minulého spisového plánu.", datumOtevreni: "2018-01-01", datumUzavreni: "2024-12-31" }),
      vs("vs400", "400", "Ekonomika a účetnictví", null),
      vs("vs400_1", "400.1", "Faktury a účetní doklady", "vs400", "r-s10"),
      vs("vs400_2", "400.2", "Rozpočet a rozpočtová opatření", "vs400", "r-a10"),
      vs("vs400_3", "400.3", "Smlouvy", "vs400", "r-s10e", { popis: "Smlouvy a dodatky. Skartační lhůta běží po skončení platnosti smlouvy (externí spouštěcí událost)." }),
      vs("vs400_4", "400.4", "Provozní výdaje", "vs400", "r-s5")
    ];
    S.sablony = { vs200_1: { obdobi: "Kalendářní rok", soucasti: [
      { znak: "1", nazev: "Stavební povolení", rezimId: "r-a10", cjMode: "poradi" },
      { znak: "2", nazev: "Kolaudace", rezimId: "r-a10", cjMode: "poradi" },
      { znak: "3", nazev: "Ostatní", rezimId: "r-s5", cjMode: "poradi" }] } };

    S.druhy = [
      { id: "dr-fa", nazev: "Faktury", rezimId: "r-s10v", meta: ["Číslo účtu", "Variabilní symbol", "Částka"] },
      { id: "dr-sm", nazev: "Smlouvy", rezimId: "r-a10", meta: ["Hodnota plnění", "Platnost do"] },
      { id: "dr-ps", nazev: "Pracovní smlouvy", rezimId: "r-a5", meta: [] }
    ];

    /* ---------- typové spisy ---------- */
    S.typSpisy = []; S.dily = [];
    const mkTs = (id, nazev, zalozeno) => {
      const ts = { id, nazev, vsId: "vs200_1", datumZalozeni: zalozeno, datumUzavreni: null, soucasti: [] };
      S.sablony.vs200_1.soucasti.forEach((sc, i) => {
        const sid = id + "-s" + (i + 1);
        ts.soucasti.push({ id: sid, znak: "200.1." + sc.znak, nazev: sc.nazev, rezimId: sc.rezimId });
        S.dily.push({ id: sid + "-d2025", soucastId: sid, tsId: id, od: "2025-01-01", do: "2025-12-31", stav: "otevreny", rezimId: sc.rezimId });
      });
      S.typSpisy.push(ts);
    };
    mkTs("ts-jih", "Bytový dům Jih", "2024-11-04");
    mkTs("ts-severni", "Bytový dům Severní", "2024-06-17");
    mkTs("ts-zs", "Rekonstrukce ZŠ Komenského", "2023-09-01");
    S.dily.push({ id: "ts-zs-s1-d2024", soucastId: "ts-zs-s1", tsId: "ts-zs", od: "2024-01-01", do: "2024-12-31", stav: "uzavreny", rezimId: "r-a10" });

    /* ---------- jmenný rejstřík ---------- */
    const O = (id, typ, o) => Object.assign({ id, typ, jmeno: "", prijmeni: "", nazev: "", ico: "", idDs: "", email: "", adresa: "", ruian: "", datumNarozeni: "", druhPodnikani: "", stav: "neztotozneno", zdroj: "", datumZtotozneni: null, datumOvereni: null, slouceno: null, poznamka: "", vytvoreno: "2025-01-10" }, o);
    const I = U.icoComplete;
    S.osoby = [
      O("SUB-2025-00841", "FO", { jmeno: "Karel", prijmeni: "Novotný", titul: "Ing.", datumNarozeni: "1974-05-12", idDs: "7k9m2pq", email: "novotny@hornilhota.cz", adresa: "Lipová 142, 512 34 Horní Lhota", ruian: "24918452", stav: "ztotozneno", zdroj: "ROB", datumZtotozneni: "2025-03-14", datumOvereni: "2025-05-02", poznamka: "Zastupitel obce Horní Lhota, častý podatel v agendě stavebního úřadu a majetkoprávních věcí.", vytvoreno: "2025-03-14" }),
      O("SUB-2024-00317", "FO", { jmeno: "Karel", prijmeni: "Novotný", titul: "Ing.", datumNarozeni: "1974-05-12", adresa: "Lipová 142, Horní Lhota", stav: "neztotozneno", poznamka: "Záznam vytvořen při příjmu písemnosti bez ztotožnění.", vytvoreno: "2024-11-22" }),
      O("SUB-2019-00102", "OVM", { nazev: "Obec Horní Lhota", ico: I("0024851"), idDs: "b4x8k2w", adresa: "Náměstí 1, 512 34 Horní Lhota", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2019-02-11", datumOvereni: "2025-04-30", poznamka: "Zřizovatel; obecní úřad.", vytvoreno: "2019-02-11" }),
      O("SUB-2021-00455", "PO", { nazev: "Stavební správa Sever s.r.o.", ico: I("2849103"), idDs: "r9p2m4n", adresa: "Průmyslová 412, 460 01 Liberec", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2021-06-02", datumOvereni: "2025-04-02", vytvoreno: "2021-06-02" }),
      O("SUB-2022-00219", "FO", { jmeno: "Jana", prijmeni: "Dvořáková", titul: "Mgr.", adresa: "Lipová 18, Horní Lhota", stav: "neztotozneno", poznamka: "Datum narození nebylo uvedeno, ztotožnění v registru nebylo možné.", vytvoreno: "2022-08-19" }),
      O("SUB-2018-00033", "OVM", { nazev: "Krajský úřad Středočeského kraje", ico: I("7089109"), idDs: "keebyyf", adresa: "Zborovská 11, 150 21 Praha 5", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2018-04-10", datumOvereni: "2025-03-12", vytvoreno: "2018-04-10" }),
      O("SUB-2020-00147", "PO", { nazev: "Lesní družstvo Bukovina", ico: I("4910284"), adresa: "Bukovina 45, 407 47 Dolní Újezd", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2020-05-05", datumOvereni: "2024-12-18", vytvoreno: "2020-05-05" }),
      O("SUB-2018-00012", "OVM", { nazev: "Magistrát hlavního města Prahy", ico: I("0006497"), idDs: "48ia97h", adresa: "Mariánské náměstí 2, 110 01 Praha 1", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2018-03-01", datumOvereni: "2025-04-22", vytvoreno: "2018-03-01" }),
      O("SUB-2023-00608", "PO", { nazev: "TechSys s.r.o.", ico: I("2706488"), idDs: "q8d3kz1", email: "faktury@techsys.example", adresa: "Technologická 7, 612 00 Brno", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2023-01-17", datumOvereni: "2025-02-11", vytvoreno: "2023-01-17" }),
      O("SUB-2019-00205", "OVM", { nazev: "Městská část Praha 8", ico: I("0006328"), idDs: "w5fcp3v", adresa: "Zenklova 1, 180 48 Praha 8", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2019-09-23", datumOvereni: "2025-01-28", vytvoreno: "2019-09-23" }),
      O("SUB-2021-00311", "FO", { jmeno: "Petr", prijmeni: "Novotný", titul: "Ing.", datumNarozeni: "1981-09-03", adresa: "Polní 9, 512 34 Horní Lhota", stav: "ztotozneno", zdroj: "ROB", datumZtotozneni: "2021-04-14", datumOvereni: "2025-01-14", vytvoreno: "2021-04-14" }),
      O("SUB-2023-00712", "PFO", { jmeno: "Pavel", prijmeni: "Svoboda", nazev: "Pavel Svoboda – truhlářství", druhPodnikani: "Truhlářství", ico: I("6612345"), datumNarozeni: "1968-11-30", idDs: "h3m7xa2", adresa: "Vinohrady 5, 512 34 Horní Lhota", stav: "ztotozneno", zdroj: "ROS", datumZtotozneni: "2023-06-08", datumOvereni: "2025-03-03", vytvoreno: "2023-06-08" })
    ];
    // simulace základních registrů (ROB/ROS) – slouží jen k ověření údajů v demu
    S.registry = [
      { kind: "ROB", jmeno: "Karel", prijmeni: "Novotný", datumNarozeni: "1974-05-12", adresa: "Lipová 142, 512 34 Horní Lhota", ruian: "24918452" },
      { kind: "ROB", jmeno: "Petr", prijmeni: "Novotný", datumNarozeni: "1981-09-03", adresa: "Polní 9, 512 34 Horní Lhota", ruian: "24918901" },
      { kind: "ROB", jmeno: "Ivana", prijmeni: "Smetanová", datumNarozeni: "1990-02-17", adresa: "Rooseveltova 31, 602 00 Brno", ruian: "21877140" },
      { kind: "ROS", ico: S.osoby[2].ico, nazev: "Obec Horní Lhota", adresa: "Náměstí 1, 512 34 Horní Lhota", idDs: "b4x8k2w" },
      { kind: "ROS", ico: S.osoby[3].ico, nazev: "Stavební správa Sever s.r.o.", adresa: "Průmyslová 412, 460 01 Liberec", idDs: "r9p2m4n" },
      { kind: "ROS", ico: S.osoby[6].ico, nazev: "Lesní družstvo Bukovina", adresa: "Bukovina 45, 407 47 Dolní Újezd", idDs: "" },
      { kind: "ROS", ico: I("2519084"), nazev: "Dopravní podnik Horní Lhota a.s.", adresa: "Nádražní 3, 512 34 Horní Lhota", idDs: "nr4k8cz" }
    ];

    /* ---------- dokumenty a spisy ---------- */
    S.docs = []; S.spisy = [];
    const usedCj = new Set();
    const cjOf = (n, year) => "ČJ-" + (year || 2025) + "/" + U.pad(n, 5);
    let docSeq = 1;
    let jidSeq = 994000;
    const K = (nazev, format, velikost, o) => Object.assign({
      id: "k-" + (docSeq++) + "-" + Math.floor(R() * 9999), nazev, format, verze: 1, velikost, typ: "hlavni", schvaleno: false, zajistovaciPrvky: [], text: ""
    }, o || {}, { hash: U.sha256(nazev + ":" + velikost), hashAlgo: "SHA-256", datumZmeny: null });
    const podpis = (kdo, vysledek, kdy) => ({ typ: "Uznávaná elektronická pečeť", poskytovatel: "PostSignum QCA 4", uroven: "kvalifikovaná", certifikatId: "FIKT-" + U.sha256(kdo + "|" + kdy).slice(0, 12).toUpperCase(), podepisujici: kdo, platnostOd: "2024-02-01", platnostDo: "2026-02-01", vysledek: vysledek || "platný", overeno: kdy, rozhodnyOkamzik: kdy, overeniZpusob: "Seznam zneplatněných certifikátů (CRL) poskytovatele", zneplatneni: null });
    const mkDoc = (o) => {
      const d = Object.assign({
        id: "d" + (S.docs.length + 1), jid: "ESSL-" + String(o.rok || 2025) + "-" + (jidSeq += 7 + Math.floor(R() * 40)), cj: null, poradi: null, vec: "", smer: "prichozi",
        odesilatelId: null, adresatId: null, jineOsoby: [], stav: "otevrena", vsId: null, spisId: null, druhId: null,
        zpracovatelId: "u1", prijalId: "u3", datumDoruceni: null, zpusobDoruceni: "ISDS", datumVytvoreni: null,
        datumVyrizeni: null, lhutaVyrizeni: null, datumOdeslani: null, zpusobOdeslani: null, podoba: "digitalni", pocetListu: 1, pocetPriloh: 0,
        komponenty: [], instrukce: "", kriz: [], pozastaveni: null, znepristupneno: null, vyrazeni: null, fyzickeUmisteni: "", posledniZmena: null,
        puvodniCj: [], pristup: null
      }, o);
      if (!d.cj) {
        const yr = d.rok || U.year(d.datumDoruceni || d.datumVytvoreni);
        while (usedCj.has(cjOf(d.poradi, yr))) d.poradi++;
        d.cj = cjOf(d.poradi, yr);
      }
      usedCj.add(d.cj);
      if (!d.posledniZmena) d.posledniZmena = d.datumVyrizeni || d.datumDoruceni || d.datumVytvoreni;
      delete d.rok;
      S.docs.push(d);
      return d;
    };
    const mkSpis = (o) => {
      const s = Object.assign({
        id: "s" + (S.spisy.length + 1), znacka: "", nazev: "", vsId: null, tsId: null, soucastId: null, dilId: null, stav: "otevrena",
        zpracovatelId: "u1", uzel: "", datumZalozeni: null, datumVyrizeni: null, datumUzavreni: null, rezimId: null, rokVyrazeni: null,
        vysledekKonfliktu: null, kriz: [], poznamky: [], jineOsoby: [], umisteni: "", pristup: null, pozastaveni: null, znepristupneno: null,
        vyrazeni: null, instrukce: "", lhutaVyrizeni: null, posledniZmena: null
      }, o);
      const v = S.vs.find((x) => x.id === s.vsId);
      if (!s.rezimId) {
        if (s.dilId) s.rezimId = S.dily.find((d) => d.id === s.dilId).rezimId;
        else s.rezimId = v.rezimId;
      }
      if (!s.uzel) s.uzel = vsUzel(s.vsId);
      if (!s.posledniZmena) s.posledniZmena = s.datumUzavreni || s.datumVyrizeni || s.datumZalozeni;
      S.spisy.push(s);
      return s;
    };
    function vsUzel(id) {
      if (id.startsWith("vs200_2") || id.startsWith("vs400")) return "Odbor financí a dotací";
      if (id.startsWith("vs200")) return "Odbor výstavby a ÚP";
      if (id === "vs100_2") return "Odbor informatiky";
      return "Odbor správních agend";
    }
    const rokVyr = (s) => {
      const r = S.rezimy.find((x) => x.id === s.rezimId);
      if (!r || r.externi || !s.datumUzavreni) return null;
      return U.year(s.datumUzavreni) + r.lhuta + 1;
    };
    const closeSpis = (s, datum) => { s.datumUzavreni = datum; s.stav = "uzavrena"; s.rokVyrazeni = rokVyr(s); };
    const pdf = (n, kb) => K(n, "PDF/A-2b", kb * 1024, { schvaleno: true });
    const isds = (zprava, kb, kdo, kdy) => [
      K(zprava + ".zfo", "ZFO", kb * 1024 + 8000, { typ: "puvodni" }),
      K(zprava + ".pdf", "PDF/A-2b", kb * 1024, { zajistovaciPrvky: [podpis(kdo, "platný", kdy)] })
    ];

    /* --- spis z návrhu: stavební povolení (uzavřený, v typovém spisu) --- */
    const s319 = mkSpis({ znacka: "SP-2025/00319", nazev: "Stavební povolení – bytový dům Jih", vsId: "vs200_1", tsId: "ts-jih", soucastId: "ts-jih-s1", dilId: "ts-jih-s1-d2025", datumZalozeni: "2025-01-12", datumVyrizeni: "2025-03-02", lhutaVyrizeni: "2025-03-15", jineOsoby: ["SUB-2021-00455"], poznamky: [{ ts: "2025-03-03T09:12:00", uzivatelId: "u1", text: "Rozhodnutí vyhotoveno, doručeno účastníkům řízení." }] });
    const dd = (n, vec, od, dt, smer, extra) => mkDoc(Object.assign({ poradi: n, vec, odesilatelId: smer === "odchozi" ? null : od, adresatId: smer === "odchozi" ? od : null, smer, datumDoruceni: smer === "odchozi" ? null : dt, datumVytvoreni: smer === "odchozi" ? dt : null, datumOdeslani: smer === "odchozi" ? dt : null, zpusobOdeslani: smer === "odchozi" ? "ISDS" : null }, extra));
    const d1 = dd(98, "Žádost o stavební povolení", "SUB-2021-00455", "2025-01-12", "prichozi", { spisId: s319.id, vsId: "vs200_1", stav: "uzavrena", datumVyrizeni: "2025-03-02", komponenty: isds("DZ_zadost_stavebni_povoleni", 410, "Stavební správa Sever s.r.o.", "2025-01-12T08:41:10") });
    const d2 = dd(152, "Projektová dokumentace – situace", "SUB-2021-00455", "2025-01-18", "prichozi", { spisId: s319.id, vsId: "vs200_1", stav: "uzavrena", datumVyrizeni: "2025-03-02", zpusobDoruceni: "E-mail", komponenty: [pdf("situace_projekt_BD_Jih.pdf", 2480)] });
    const d3 = dd(431, "Vyjádření dotčených orgánů", "SUB-2018-00033", "2025-02-04", "prichozi", { spisId: s319.id, vsId: "vs200_1", stav: "uzavrena", datumVyrizeni: "2025-03-02", komponenty: isds("DZ_vyjadreni_dotcene_organy", 190, "Krajský úřad Středočeského kraje", "2025-02-04T10:02:51") });
    const d4 = dd(812, "Rozhodnutí o povolení stavby", "SUB-2021-00455", "2025-03-02", "odchozi", { spisId: s319.id, vsId: "vs200_1", stav: "uzavrena", datumVyrizeni: "2025-03-02", komponenty: [pdf("rozhodnuti_povoleni_stavby.pdf", 360)] });
    closeSpis(s319, "2025-03-20");

    /* --- další curated spisy --- */
    const s_zak = mkSpis({ znacka: "SP-2025/00320", nazev: "Veřejná zakázka – rekonstrukce budovy B", vsId: "vs100_2", zpracovatelId: "u2", datumZalozeni: "2025-02-03", lhutaVyrizeni: "2025-06-30" });
    const s_itz = mkSpis({ znacka: "SP-2025/00284", nazev: "Veřejná zakázka malého rozsahu – správa IT", vsId: "vs100_2", zpracovatelId: "u1", datumZalozeni: "2025-02-11", lhutaVyrizeni: "2025-05-22" });
    const s_kol = mkSpis({ znacka: "SP-2025/00318", nazev: "Kolaudační souhlas – bytový dům Severní", vsId: "vs200_1", tsId: "ts-severni", soucastId: "ts-severni-s2", dilId: "ts-severni-s2-d2025", datumZalozeni: "2025-02-20", datumVyrizeni: "2025-04-11", stav: "vyrizena", lhutaVyrizeni: "2025-04-30" });
    const s_prest = mkSpis({ znacka: "SP-2025/00311", nazev: "Přestupek proti veřejnému pořádku – rušení nočního klidu", vsId: "vs300_1", zpracovatelId: "u1", datumZalozeni: "2025-02-17", lhutaVyrizeni: "2025-05-20", jineOsoby: ["SUB-2022-00219"] });
    const s_prest_old = mkSpis({ znacka: "SP-2024/01720", nazev: "Přestupek proti veřejnému pořádku – předchozí oznámení", vsId: "vs300_1", zpracovatelId: "u1", datumZalozeni: "2024-09-02", datumVyrizeni: "2024-11-10" });
    closeSpis(s_prest_old, "2024-11-18");
    s_prest.kriz = [{ spisId: s_prest_old.id, typ: "pevny", popis: "Opakované oznámení téže osoby" }];
    s_prest_old.kriz = [{ spisId: s_prest.id, typ: "pevny", popis: "Opakované oznámení téže osoby" }];
    const s_dod = mkSpis({ znacka: "SP-2025/00294", nazev: "Dodatek č. 2 ke smlouvě o dílo – údržba zeleně", vsId: "vs400_3", zpracovatelId: "u2", datumZalozeni: "2025-02-24", datumVyrizeni: "2025-04-03", stav: "vyrizena", lhutaVyrizeni: "2025-04-15" });
    const s_zel = mkSpis({ znacka: "SP-2025/00192", nazev: "Smlouva o dílo – údržba zeleně v městském parku", vsId: "vs400_3", zpracovatelId: "u1", datumZalozeni: "2025-01-20", datumVyrizeni: "2025-04-25", lhutaVyrizeni: "2025-04-30" });
    closeSpis(s_zel, "2025-05-02");
    const s_uz = mkSpis({ znacka: "SP-2024/01842", nazev: "Územní rozhodnutí – kolaudace ZŠ Komenského", vsId: "vs200_1", tsId: "ts-zs", soucastId: "ts-zs-s1", dilId: "ts-zs-s1-d2024", zpracovatelId: "u1", datumZalozeni: "2024-04-08", datumVyrizeni: "2024-10-15" });
    closeSpis(s_uz, "2024-11-04");
    const s_zp = mkSpis({ znacka: "SP-2025/00321", nazev: "Územní souhlas pro napojení RD na vodovod", vsId: "vs200_1", tsId: "ts-severni", soucastId: "ts-severni-s3", dilId: "ts-severni-s3-d2025", datumZalozeni: "2025-03-10", lhutaVyrizeni: "2025-05-19" });
    const s_zp2 = mkSpis({ znacka: "SP-2024/01905", nazev: "Stanovisko odboru životního prostředí", vsId: "vs200_1", tsId: "ts-jih", soucastId: "ts-jih-s3", dilId: "ts-jih-s3-d2025", datumZalozeni: "2024-12-03", datumVyrizeni: "2024-12-20" });
    closeSpis(s_zp2, "2025-01-09");
    s319.kriz = [{ spisId: s_zp.id, typ: "volny", popis: "Související řízení" }, { spisId: s_zp2.id, typ: "volny", popis: "Předchozí spis" }];
    const s_dot = mkSpis({ znacka: "SP-2025/00310", nazev: "Dotace na opravu místní komunikace – Horní Lhota", vsId: "vs200_2", zpracovatelId: "u2", datumZalozeni: "2025-05-14", lhutaVyrizeni: "2025-06-13" });
    const s_old = mkSpis({ znacka: "SP-2023/00871", nazev: "Správní řízení – oprava omezení parkování", vsId: "vs300_9", zpracovatelId: "u1", datumZalozeni: "2023-05-04", datumVyrizeni: "2023-09-12" });
    closeSpis(s_old, "2023-09-30");

    /* --- kandidáti skartačního řízení (uzavřené, lhůta uplynula) --- */
    const s_k1 = mkSpis({ znacka: "SP-2019/00412", nazev: "Veřejná zakázka – rekonstrukce budovy B (archivní 2019)", vsId: "vs100_2", rezimId: "r-s5", zpracovatelId: "u2", datumZalozeni: "2019-02-01", datumVyrizeni: "2019-10-04" });
    closeSpis(s_k1, "2019-11-15");
    const s_k2 = mkSpis({ znacka: "SP-2018/01104", nazev: "Personální agenda – výběrové řízení odbor IT", vsId: "vs300_3", zpracovatelId: "u2", datumZalozeni: "2018-03-12", datumVyrizeni: "2018-08-30", pristup: { rezim: "omezeny", povoleno: ["u2"] } });
    closeSpis(s_k2, "2018-12-10");
    const s_k3 = mkSpis({ znacka: "SP-2014/00290", nazev: "Smlouva o dílo – dodávka spisového systému", vsId: "vs100_2", rezimId: "r-s10", zpracovatelId: "u2", datumZalozeni: "2014-01-20", datumVyrizeni: "2014-09-30" });
    closeSpis(s_k3, "2014-12-01");
    const s_k4 = mkSpis({ znacka: "SP-2019/00054", nazev: "Správní řízení – stavební úřad č. 4", vsId: "vs300_2", zpracovatelId: "u1", datumZalozeni: "2019-01-14", datumVyrizeni: "2019-06-20", pozastaveni: { od: "2025-05-08", duvod: "Probíhá soudní spor, spis je potřeba pro doložení postupu úřadu.", uzivatelId: "u5" } });
    closeSpis(s_k4, "2019-07-02");

    // dokumenty kandidátských spisů
    dd(1004, "Zadávací dokumentace – rekonstrukce budovy B", "SUB-2023-00608", "2019-02-14", "prichozi", { rok: 2019, spisId: s_k1.id, vsId: "vs100_2", stav: "uzavrena", datumVyrizeni: "2019-10-04", komponenty: [pdf("zadavaci_dokumentace.pdf", 3200)] });
    dd(2201, "Výběrové řízení – odbor IT – přihlášky uchazečů", "SUB-2022-00219", "2018-04-05", "prichozi", { rok: 2018, spisId: s_k2.id, vsId: "vs300_3", stav: "uzavrena", datumVyrizeni: "2018-08-30", komponenty: [pdf("prihlasky_uchazecu.pdf", 880)] });
    dd(2202, "Pracovní smlouva – vítěz výběrového řízení", "SUB-2022-00219", "2018-09-01", "odchozi", { rok: 2018, spisId: s_k2.id, vsId: "vs300_3", druhId: "dr-ps", stav: "uzavrena", datumVyrizeni: "2018-09-01", komponenty: [pdf("pracovni_smlouva.pdf", 140)] });
    dd(330, "Smlouva o dílo – dodávka spisového systému", "SUB-2023-00608", "2014-02-10", "prichozi", { rok: 2014, spisId: s_k3.id, vsId: "vs100_2", druhId: "dr-sm", stav: "uzavrena", datumVyrizeni: "2014-09-30", komponenty: [pdf("smlouva_o_dilo_spisovy_system.pdf", 520)] });
    dd(471, "Návrh opatření ve správním řízení č. 4", "SUB-2019-00205", "2019-02-02", "prichozi", { rok: 2019, spisId: s_k4.id, vsId: "vs300_2", stav: "uzavrena", datumVyrizeni: "2019-06-20", komponenty: [pdf("navrh_opatreni.pdf", 410)] });
    // starší agendy zatříděné přímo ve věcné skupině: dokument se samostatně neuzavírá, proto jsou každý ve vlastním spisu
    const s_fa = mkSpis({ znacka: "SP-2019/00655", nazev: "Fakturace a provozní výdaje Q4 2019", vsId: "vs400_4", rezimId: "r-s5", zpracovatelId: "u2", datumZalozeni: "2019-12-10", datumVyrizeni: "2019-12-20" });
    closeSpis(s_fa, "2019-12-31");
    const s_ko = mkSpis({ znacka: "SP-2019/00061", nazev: "Běžná korespondence podatelny – leden 2019", vsId: "vs100_3", rezimId: "r-s5", zpracovatelId: "u1", datumZalozeni: "2019-01-31", datumVyrizeni: "2019-02-05" });
    closeSpis(s_ko, "2019-12-31");
    dd(8831, "Fakturace a provozní výdaje Q4 2019", "SUB-2023-00608", "2019-12-10", "prichozi", { rok: 2019, spisId: s_fa.id, vsId: "vs400_4", stav: "uzavrena", datumVyrizeni: "2019-12-20", datumDoruceni: "2019-12-10", komponenty: [pdf("fakturace_Q4_2019.pdf", 760)], posledniZmena: "2019-12-31" });
    dd(9102, "Běžná korespondence podatelny – leden 2019", "SUB-2019-00205", "2019-01-31", "prichozi", { rok: 2019, spisId: s_ko.id, vsId: "vs100_3", stav: "uzavrena", datumVyrizeni: "2019-02-05", komponenty: [pdf("korespondence_01_2019.pdf", 330)] });
    // „zničená“ entita (spis i jeho dokument) – zůstává jen hlavička metadat
    const VYR_ZN = { datum: "2025-02-14", duvod: "Skartační řízení SKART-2025/001 (identifikátor archivu NA-FIKT-2025/0001), operace „zničit“", operace: "zničit", idDA: null, skartacniRizeniId: "NA-FIKT-2025/0001", navrhId: "SKART-2025/001" };
    const s_zn = mkSpis({ znacka: "SP-2020/00188", nazev: "Běžná korespondence – dotazy občanů (2020)", vsId: "vs100_3", rezimId: "r-s3", zpracovatelId: "u2", datumZalozeni: "2020-03-02", datumVyrizeni: "2020-03-20" });
    closeSpis(s_zn, "2020-12-18");
    s_zn.stav = "znicena"; s_zn.vyrazeni = Object.assign({}, VYR_ZN);
    s_zn.spisovna = { predano: { datum: "2020-12-28", uzivatelId: "u2" }, prevzato: { datum: "2021-01-04", uzivatelId: "u9" }, umisteni: "Spisovna, regál A2, box 3" };
    dd(812, "Běžná korespondence – dotazy občanů", "SUB-2022-00219", "2020-03-02", "prichozi", { rok: 2020, spisId: s_zn.id, vsId: "vs100_3", stav: "znicena", komponenty: [], datumDoruceni: "2020-03-02", vyrazeni: Object.assign({}, VYR_ZN) });

    /* --- dokumenty z obrazovek --- */
    dd(1482, "Žádost o dotaci na rekonstrukci ZŠ", "SUB-2019-00205", "2025-05-14", "prichozi", { jid: "ESSL-2025-994120", vsId: "vs200_2", spisId: s_dot.id, zpracovatelId: "u2", lhutaVyrizeni: "2025-05-16", pocetPriloh: 3, instrukce: "Předat odboru financí k posouzení způsobilosti výdajů.", komponenty: isds("DZ_zadost_dotace_ZS", 640, "Městská část Praha 8", "2025-05-14T07:55:31").concat([K("rozpocet_akce.xlsx", "XLSX", 91 * 1024, { typ: "vedlejsi" })]) });
    dd(1479, "Vyjádření k územnímu plánu", "SUB-2018-00012", "2025-05-12", "prichozi", { vsId: "vs200_2", stav: "vyrizena", datumVyrizeni: "2025-05-14", zpracovatelId: "u1", komponenty: isds("DZ_vyjadreni_UP", 280, "Magistrát hlavního města Prahy", "2025-05-12T09:20:00") });
    dd(1451, "Oznámení o zahájení správního řízení", "SUB-2021-00311", "2025-05-09", "prichozi", { vsId: "vs300_2", stav: "vyrizena", datumVyrizeni: "2025-05-12", zpusobDoruceni: "Listinná zásilka", podoba: "analogova", pocetListu: 4, fyzickeUmisteni: "Spisovna, regál B3, box 14", komponenty: [], zpracovatelId: "u1" });
    dd(1440, "Faktura č. 2025089 – IT služby", "SUB-2023-00608", "2025-05-07", "prichozi", { vsId: "vs400_1", druhId: "dr-fa", zpusobDoruceni: "E-mail", zpracovatelId: "u2", lhutaVyrizeni: "2025-05-20", komponenty: [K("faktura_2025089.isdocx", "ISDOCX", 78 * 1024)] });
    dd(1509, "Vyjádření k návrhu rozpočtového opatření č. 4", "SUB-2019-00102", "2025-05-13", "prichozi", { vsId: "vs400_2", stav: "vyrizena", datumVyrizeni: "2025-05-15", zpracovatelId: "u2", komponenty: [pdf("RO4_vyjadreni.pdf", 210)] });
    dd(1390, "Oznámení o konání veřejného shromáždění", "SUB-2022-00219", "2025-05-02", "prichozi", { vsId: "vs300_2", stav: "vyrizena", datumVyrizeni: "2025-05-06", zpusobDoruceni: "E-mail", zpracovatelId: "u1", komponenty: [pdf("oznameni_shromazdeni.pdf", 120)] });
    dd(1411, "Výzva k doplnění podání – přestupkové řízení", "SUB-2022-00219", "2025-05-05", "odchozi", { spisId: s_prest.id, vsId: "vs300_1", zpracovatelId: "u1", lhutaVyrizeni: "2025-05-19", komponenty: [pdf("vyzva_doplneni.pdf", 98)] });
    dd(1520, "Stanovisko k územnímu plánu – lokalita Sever", "SUB-2018-00033", "2025-05-15", "prichozi", { vsId: "vs200_2", zpracovatelId: "u1", lhutaVyrizeni: "2025-05-20", komponenty: isds("DZ_stanovisko_UP_sever", 350, "Krajský úřad Středočeského kraje", "2025-05-15T08:14:09") });
    dd(1530, "Žádost o poskytnutí informace – rozpočet obce", "SUB-2023-00712", "2025-05-15", "prichozi", { vsId: "vs300_2", zpracovatelId: "u1", lhutaVyrizeni: "2025-05-21", zpusobDoruceni: "E-mail", komponenty: [pdf("zadost_106_rozpocet.pdf", 66)] });
    // vlastní dokumenty (směr „vlastní“, bez odesílatele a adresáta)
    const vl = (n, vec, dt, extra) => mkDoc(Object.assign({ poradi: n, vec, smer: "vlastni", datumDoruceni: null, datumVytvoreni: dt, vsId: "vs100_3", komponenty: [pdf("vlastni_" + n + ".pdf", 40 + (n % 7) * 11)] }, extra));
    vl(1480, "Záznam z jednání komise", "2025-05-14", { zpracovatelId: "u8", prijalId: null });
    vl(1469, "Interní sdělení – změna úředních hodin", "2025-05-12", { zpracovatelId: "u1", prijalId: null, stav: "vyrizena", datumVyrizeni: "2025-05-13" });
    vl(1455, "Pracovní postup – evidence odpadů", "2025-05-08", { zpracovatelId: "u2", prijalId: null, vsId: "vs100_1" });
    vl(1431, "Zápis z porady vedení", "2025-04-29", { zpracovatelId: "u8", prijalId: null, stav: "vyrizena", datumVyrizeni: "2025-04-30" });
    dd(1528, "Pozvánka na jednání komise pro dotace", "SUB-2019-00102", "2025-05-15", "prichozi", { vsId: "vs100_3", zpracovatelId: "u2", komponenty: [K("pozvanka.docx", "DOCX", 54 * 1024)], zpusobDoruceni: "E-mail" });

    /* --- dokumenty dalších curated spisů --- */
    const inSpis = (sp, n, vec, od, dt, smer, extra) => dd(n, vec, od, dt, smer, Object.assign({ spisId: sp.id, vsId: sp.vsId, zpracovatelId: sp.zpracovatelId }, extra));
    inSpis(s_zak, 1210, "Zadávací dokumentace – rekonstrukce budovy B", "SUB-2023-00608", "2025-02-10", "prichozi", { komponenty: [pdf("zadavaci_dokumentace_B.pdf", 2900)] });
    inSpis(s_zak, 1244, "Nabídka dodavatele – Stavební správa Sever", "SUB-2021-00455", "2025-04-02", "prichozi", { komponenty: isds("DZ_nabidka_rekonstrukce_B", 1840, "Stavební správa Sever s.r.o.", "2025-04-02T11:30:45") });
    inSpis(s_itz, 1260, "Výzva k podání nabídek – správa IT", "SUB-2023-00608", "2025-02-14", "odchozi", { komponenty: [pdf("vyzva_sprava_IT.pdf", 150)] });
    inSpis(s_itz, 1291, "Nabídka na správu IT infrastruktury", "SUB-2023-00608", "2025-03-05", "prichozi", { zpusobDoruceni: "E-mail", komponenty: [pdf("nabidka_sprava_IT.pdf", 640)] });
    inSpis(s_kol, 1300, "Žádost o kolaudační souhlas", "SUB-2021-00455", "2025-02-20", "prichozi", { stav: "vyrizena", komponenty: isds("DZ_zadost_kolaudace", 220, "Stavební správa Sever s.r.o.", "2025-02-20T09:02:11") });
    inSpis(s_kol, 1342, "Kolaudační souhlas – bytový dům Severní", "SUB-2021-00455", "2025-04-11", "odchozi", { stav: "vyrizena", komponenty: [pdf("kolaudacni_souhlas_severni.pdf", 310)] });
    inSpis(s_prest, 1355, "Oznámení přestupku – rušení nočního klidu", "SUB-2022-00219", "2025-02-17", "prichozi", { zpusobDoruceni: "E-mail", komponenty: [pdf("oznameni_prestupku.pdf", 95)] });
    inSpis(s_prest_old, 1361, "Oznámení přestupku – předchozí", "SUB-2022-00219", "2024-09-02", "prichozi", { rok: 2024, komponenty: [pdf("oznameni_2024.pdf", 80)] });
    inSpis(s_dod, 1370, "Dodatek č. 2 ke smlouvě o dílo – návrh", "SUB-2020-00147", "2025-02-24", "prichozi", { druhId: "dr-sm", stav: "vyrizena", komponenty: [pdf("dodatek_2_navrh.pdf", 120)] });
    inSpis(s_dod, 1373, "Dodatek č. 2 ke smlouvě o dílo – podepsaný", "SUB-2020-00147", "2025-04-03", "odchozi", { druhId: "dr-sm", stav: "vyrizena", komponenty: [pdf("dodatek_2_podepsany.pdf", 130)] });
    inSpis(s_zel, 1380, "Smlouva o dílo – údržba zeleně v městském parku", "SUB-2020-00147", "2025-01-20", "prichozi", { komponenty: [pdf("smlouva_zelen.pdf", 260)] });
    inSpis(s_uz, 1390 + 2000, "Územní rozhodnutí – kolaudace ZŠ Komenského", "SUB-2019-00102", "2024-10-15", "odchozi", { rok: 2024, komponenty: [pdf("uzemni_rozhodnuti_ZS.pdf", 540)] });
    inSpis(s_zp, 1400, "Žádost o územní souhlas – napojení RD na vodovod", "SUB-2023-00712", "2025-03-10", "prichozi", { zpusobDoruceni: "E-mail", komponenty: [K("zadost_uzemni_souhlas.docx", "DOCX", 118 * 1024)] });
    inSpis(s_zp, 1402, "Situační výkres napojení", "SUB-2023-00712", "2025-03-10", "prichozi", { zpusobDoruceni: "E-mail", typ: null, komponenty: [K("situace_pripojka.xlsx", "XLSX", 64 * 1024, { typ: "vedlejsi" })] });
    inSpis(s_zp2, 1410, "Stanovisko odboru životního prostředí", "SUB-2018-00033", "2024-12-03", "prichozi", { rok: 2024, komponenty: isds("DZ_stanovisko_ZP", 175, "Krajský úřad Středočeského kraje", "2024-12-03T10:15:00") });
    inSpis(s_old, 1420, "Žádost o omezení parkování", "SUB-2021-00311", "2023-05-04", "prichozi", { rok: 2023, komponenty: [pdf("zadost_parkovani.pdf", 85)] });

    /* --- generované dokumenty a spisy pro hustší data --- */
    const gen = [
      ["vs100_2", "Veřejná zakázka – obnova datového centra úřadu", ["Výzva k podání nabídek", "Nabídka dodavatele – obnova datového centra", "Posouzení kvalifikace dodavatele", "Oznámení o výběru dodavatele"], "u2"],
      ["vs100_2", "Veřejná zakázka malého rozsahu – kancelářský software", ["Poptávka kancelářského softwaru", "Nabídka dodavatele – licence"], "u2"],
      ["vs100_2", "Veřejná zakázka – bezpečnostní audit eSSL", ["Zadání bezpečnostního auditu", "Nabídka na bezpečnostní audit"], "u1"],
      ["vs100_1", "Směrnice o ochraně osobních údajů – novela", ["Návrh novely směrnice", "Připomínky pověřence"], "u1"],
      ["vs200_2", "Vyúčtování dotace za rok 2024", ["Vyúčtování dotace – průvodní zpráva", "Výzva k doplnění vyúčtování"], "u2"],
      ["vs300_1", "Přestupek – nedovolené parkování", ["Oznámení přestupku", "Výzva k podání vysvětlení"], "u1"],
      ["vs300_2", "Žádost o informace – odpady a poplatky", ["Žádost o poskytnutí informace", "Odpověď na žádost o informace"], "u1"],
      ["vs400_2", "Rozpočtové opatření č. 3", ["Návrh rozpočtového opatření č. 3", "Stanovisko finančního výboru"], "u2"],
      ["vs400_3", "Smlouva o poskytování servisních služeb", ["Návrh smlouvy o servisu", "Podepsaná smlouva o servisu"], "u2"],
      ["vs400_1", "Faktury – kancelářské potřeby", ["Faktura – kancelářské potřeby 04/2025", "Dobropis k faktuře"], "u2"]
    ];
    const senders = ["SUB-2023-00608", "SUB-2019-00205", "SUB-2018-00012", "SUB-2021-00455", "SUB-2019-00102", "SUB-2020-00147", "SUB-2023-00712", "SUB-2021-00311"];
    let zn = 150, cjn = 160;
    gen.forEach((g, gi) => {
      const prog = gi / gen.length; // 0 = nejstarší
      const start = U.addDays("2025-01-08", Math.floor(prog * 90));
      const stav = prog < 0.3 ? "uzavrena" : prog < 0.6 ? "vyrizena" : "otevrena";
      const sp = mkSpis({ znacka: "SP-2025/" + U.pad(zn += 11 + Math.floor(R() * 6), 5), nazev: g[1], vsId: g[0], zpracovatelId: g[3], datumZalozeni: start, lhutaVyrizeni: U.addDays(start, 60) });
      g[2].forEach((vec, di) => {
        const dt = U.addDays(start, di * 6 + Math.floor(R() * 3));
        const odchozi = /Odpověď|Výzva|Oznámení o výběru|Stanovisko|Podepsaná/.test(vec);
        const druh = g[0] === "vs400_1" ? "dr-fa" : g[0] === "vs400_3" ? "dr-sm" : null;
        const d = dd(cjn += 12 + Math.floor(R() * 25), vec, pick(senders), dt, odchozi ? "odchozi" : "prichozi", {
          spisId: sp.id, vsId: g[0], druhId: druh, zpracovatelId: g[3], stav: "otevrena", zpusobDoruceni: pick(["ISDS", "ISDS", "E-mail", "Listinná zásilka"]),
          komponenty: [pdf(U.fold(vec).replace(/[^a-z0-9]+/g, "_").slice(0, 36) + ".pdf", 80 + Math.floor(R() * 900))]
        });
        if (d.zpusobDoruceni === "Listinná zásilka") { d.podoba = "analogova"; d.komponenty = []; d.pocetListu = 2 + Math.floor(R() * 5); d.fyzickeUmisteni = "Kancelář zpracovatele, složka " + (gi + 1); }
        if (stav !== "otevrena" || di === 0) { d.datumVyrizeni = U.addDays(dt, 4); d.stav = "vyrizena"; }
        if (stav === "uzavrena") d.stav = "uzavrena";
      });
      if (stav !== "otevrena") { sp.datumVyrizeni = U.addDays(start, 24); sp.stav = "vyrizena"; }
      if (stav === "uzavrena") { closeSpis(sp, U.addDays(start, 30)); }
    });
    // samostatné rozpracované dokumenty bez spisu
    const lone = [
      ["Dotaz občana k úředním hodinám", "vs100_3", "u2"], ["Pozvánka na školení k ochraně osobních údajů", "vs100_3", "u1"],
      ["Oznámení o změně sídla dodavatele", "vs100_2", "u2"], ["Žádost o výpis z evidence obyvatel", "vs300_2", "u1"],
      ["Kontrolní zpráva k dotaci za rok 2023", "vs200_2", "u2"], ["Stížnost na hluk ze stavby", "vs300_1", "u1"]
    ];
    lone.forEach((l, i) => {
      const dt = U.addDays("2025-04-02", i * 7);
      const d = dd(cjn += 14 + Math.floor(R() * 20), l[0], pick(senders), dt, "prichozi", { vsId: l[1], zpracovatelId: l[2], zpusobDoruceni: pick(["ISDS", "E-mail"]), lhutaVyrizeni: U.addDays(dt, 30), komponenty: [pdf(U.fold(l[0]).replace(/[^a-z0-9]+/g, "_").slice(0, 32) + ".pdf", 60 + Math.floor(R() * 300))] });
      if (i < 2) { d.stav = "vyrizena"; d.datumVyrizeni = U.addDays(dt, 5); }
    });

    // přepočet: číslování dokumentů ve spisech s režimem čísla jednacího „spis“
    S.spisy.filter((s) => S.vs.find((v) => v.id === s.vsId).cjMode === "spis").forEach((s) => {
      const dt = (d) => d.datumDoruceni || d.datumVytvoreni || "";
      S.docs.filter((d) => d.spisId === s.id).sort((a, b) => (dt(a) < dt(b) ? -1 : dt(a) > dt(b) ? 1 : 0)).forEach((d, i) => { d.puvodniCj.push(d.cj); d.cj = s.znacka + "-" + (i + 1); d.poradiVeSpisu = i + 1; });
    });
    const perSpis = {};
    S.docs.forEach((d) => { if (d.spisId && !d.poradiVeSpisu) d.poradiVeSpisu = perSpis[d.spisId] = (perSpis[d.spisId] || 0) + 1; });
    // uzavřené spisy s analogovými dokumenty mají vyplněné fyzické umístění
    S.spisy.forEach((s, i) => {
      if (s.stav === "uzavrena" && !s.umisteni && S.docs.some((d) => d.spisId === s.id && d.podoba === "analogova")) s.umisteni = "Spisovna, regál C" + (1 + (i % 4)) + ", box " + (20 + i);
    });
    // text komponent (strojově čitelná vrstva) pro fulltext
    S.docs.forEach((d) => d.komponenty.forEach((k) => { if (!k.text) k.text = d.vec + ". " + (d.instrukce || ""); }));
    // spisy zdědí režim ze šablony; dokumenty ve spisech po zavření dostanou stav
    S.spisy.forEach((s) => {
      S.docs.filter((d) => d.spisId === s.id).forEach((d) => {
        if (s.stav === "uzavrena") { d.stav = "uzavrena"; d.datumVyrizeni = d.datumVyrizeni || s.datumVyrizeni; }
        else if (s.stav === "vyrizena") { d.stav = "vyrizena"; d.datumVyrizeni = d.datumVyrizeni || s.datumVyrizeni; }
      });
    });

    /* ---------- skartační řízení ---------- */
    S.rizeni = [{
      id: "SKART-2025/004", popis: "Běžné skartační řízení 2025", stav: 0, chyba: null, polozky: [], archivId: null, prejimkaId: null, balicky: [], predavaci: [], seznamy: [], odeslano: null,
      historie: [
        { ts: "2025-05-05T08:10:00", stav: 0, uzivatelId: "u5", popis: "Řízení založeno, zahájena příprava návrhu." },
        { ts: "2025-05-06T13:40:00", stav: 0, uzivatelId: "u5", popis: "Zahájen výběr kandidátů s uplynulou skartační lhůtou." }
      ]
    }];
    S.vyberRizeni = [];

    /* ---------- transakční protokol ---------- */
    S.log = []; S.logHeadHash = "0".repeat(64);
    const L = (ts, userId, typ, entita, popis, vysledek) => S.log.push({ ts, userId, typ, entita, popis, vysledek: vysledek || "Úspěch" });
    L("2025-05-13T11:19:44", "u4", "Znepřístupnění", "ČJ-2025/00388", "Dokument označen jako znepřístupněný dle zákona o ochraně osobních údajů (důvod: chybně přijatá písemnost).");
    L("2025-05-14T14:22:10", "u3", "Skartace", "SP-2014/00290", "Pokus o zahájení skartačního řízení bez oprávnění role Posuzovatel skartační operace.", "Blokováno");
    L("2025-05-14T14:35:02", "u5", "Skartace", "SP-2014/00290", "Zařazení spisu do kandidátů skartačního řízení SKART-2025/004 (skartační znak S, lhůta 10 let).");
    L("2025-05-14T16:08:51", "u1", "Změna stavu", "SP-2025/00311", "Stav spisu změněn z „Otevřená“ na „Vyřízená“.");
    L("2025-05-14T16:30:12", "u1", "Změna stavu", "SP-2025/00311", "Vyřízení spisu zrušeno, stav změněn na „Otevřená“.");
    L("2025-05-14T17:02:40", "u2", "Příjem", "ČJ-2025/01482", "Zaevidování datové zprávy (ID DZ: 9841205) z ISDS, přiděleno číslo jednací.");
    L("2025-05-14T17:02:42", "u3", "Ověření podpisu", "ČJ-2025/01482", "Zajišťovací prvek ověřen (PostSignum QCA 4), platnost potvrzena.");
    L("2025-05-15T09:15:04", "u2", "Vložení do spisu", "SP-2025/00310", "Dokument ČJ-2025/01482 vložen do spisu SP-2025/00310 (Dotace a finanční podpory).");
    L("2025-05-15T09:42:18", "u3", "Příjem", "ČJ-2025/01520", "Zaevidování datové zprávy (ID DZ: 9841330) z ISDS, přiděleno číslo jednací.");
    L("2025-05-15T09:42:20", "u3", "Ověření podpisu", "ČJ-2025/01520", "Kvalifikovaný elektronický podpis ověřen (PostSignum QCA 4), časové razítko platné.");
    L("2025-05-15T09:51:07", "u4", "Konfigurace", "Spisový plán", "Změna popisu věcné skupiny 300.2 (bez vzniku nové věcné skupiny).");
    /* ---------- spisovna: stavy spisu „Předán do spisovny“ a „Ve spisovně“ (fiktivní data) ---------- */
    {
      const addD = (iso, n) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
      let reg = 0;
      S.spisy.forEach((x) => {
        if (x.stav !== "uzavrena") return;
        const vSpisovne = /^Spisovna/.test(x.umisteni || "");
        if (!(vSpisovne || (x.rokVyrazeni && x.rokVyrazeni <= 2025) || x.datumUzavreni < "2024-01-01")) return;
        x.stav = "vespisovne";
        x.spisovna = {
          predano: { datum: addD(x.datumUzavreni, 7), uzivatelId: x.zpracovatelId },
          prevzato: { datum: addD(x.datumUzavreni, 14), uzivatelId: "u9" },
          umisteni: vSpisovne ? x.umisteni : "Spisovna, regál " + "ABC"[reg % 3] + (1 + Math.floor(reg / 3)) + ", box " + (11 + reg * 3)
        };
        reg++;
      });
      const s192 = S.spisy.find((z) => z.znacka === "SP-2025/00192");
      s192.stav = "predana";
      s192.spisovna = { predano: { datum: "2025-05-14", uzivatelId: s192.zpracovatelId }, prevzato: null, umisteni: "" };
      L("2025-05-14T15:10:33", s192.zpracovatelId, "Předání do spisovny", s192.znacka, "Spis předán do spisovny (čeká na převzetí). Stav změněn z „Uzavřený“ na „Předán do spisovny“.");
    }
    // starší historie protokolu (generovaná deterministicky z dat demonstrace)
    {
      const pick = (a) => a[Math.floor(R() * a.length)];
      const p2 = (n) => (n < 10 ? "0" : "") + n;
      const docsC = S.docs.filter((d) => d.cj), spisyC = S.spisy.filter((s) => s.znacka);
      const blockMenu = [["u1", "Transakční protokol", "Zpracovatel"], ["u3", "Skartační řízení", "Podatelna"], ["u2", "Skartační řízení", "Zpracovatel"], ["u4", "Podatelna", "Správce spisové služby"], ["u5", "Podatelna", "Posuzovatel skartační operace"]];
      const hist = [];
      for (let day = 0; day < 70; day++) {
        const dt = new Date(Date.UTC(2025, 2, 3 + day));
        const wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue;
        const ds = dt.getUTCFullYear() + "-" + p2(dt.getUTCMonth() + 1) + "-" + p2(dt.getUTCDate());
        const n = 1 + Math.floor(R() * 3);
        for (let k = 0; k < n; k++) {
          let sec = 7 * 3600 + Math.floor(R() * 10 * 3600);
          const T = (add) => { const x = sec + (add || 0); return ds + "T" + p2(Math.floor(x / 3600)) + ":" + p2(Math.floor((x % 3600) / 60)) + ":" + p2(x % 60); };
          const kind = Math.floor(R() * 10);
          const d = pick(docsC), s = pick(spisyC);
          if (kind <= 2) { const u = pick(["u2", "u3"]); hist.push({ ts: T(), userId: u, typ: "Příjem", entita: d.cj, popis: "Zaevidování dokumentu „" + d.vec + "“, přiděleno číslo jednací.", vysledek: "Úspěch" }); if (R() < 0.6) hist.push({ ts: T(2), userId: u, typ: "Ověření podpisu", entita: d.cj, popis: "Zajišťovací prvek ověřen, platnost potvrzena.", vysledek: "Úspěch" }); }
          else if (kind === 3) hist.push({ ts: T(), userId: pick(["u1", "u2"]), typ: "Vložení do spisu", entita: s.znacka, popis: "Dokument " + d.cj + " vložen do spisu " + s.znacka + ".", vysledek: "Úspěch" });
          else if (kind === 4) hist.push({ ts: T(), userId: pick(["u1", "u2"]), typ: "Změna stavu", entita: s.znacka, popis: "Stav spisu změněn z „Otevřená“ na „Vyřízená“.", vysledek: "Úspěch" });
          else if (kind === 5) hist.push({ ts: T(), userId: pick(["u1", "u2"]), typ: "Změna metadat", entita: d.cj, popis: "Upraveny metadata dokumentu (lhůta k vyřízení, zpracovatel).", vysledek: "Úspěch" });
          else if (kind === 6) hist.push({ ts: T(), userId: "u4", typ: "Rejstřík", entita: "Jmenný rejstřík", popis: "Ověření subjektu v základních registrech (ROB/ROS).", vysledek: "Úspěch" });
          else if (kind === 7) { const b = pick(blockMenu); hist.push({ ts: T(), userId: b[0], typ: "Přístup", entita: b[1], popis: "Pokus o otevření obrazovky „" + b[1] + "“ bez oprávnění role " + b[2] + ".", vysledek: "Blokováno" }); }
          else if (kind === 8) hist.push({ ts: T(), userId: "u4", typ: "Konfigurace", entita: "Spisový plán", popis: "Kontrola spisového a skartačního plánu, bez změny.", vysledek: "Úspěch" });
          else hist.push({ ts: T(), userId: pick(["u1", "u2"]), typ: "Změna stavu", entita: d.cj, popis: "Dokument vyřízen.", vysledek: "Úspěch" });
        }
      }
      S.log = hist.concat(S.log);
      S.log.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
    }
    // hash řetězec
    let prev = S.logHeadHash;
    S.log.forEach((r, i) => {
      r.id = i + 1; r.prev = prev;
      r.hash = U.sha256(prev + "|" + [r.ts, r.userId, r.typ, r.entita, r.popis, r.vysledek].join("|"));
      prev = r.hash;
    });
    S.logHeadHash = prev;

    {
      const druhy = ["Doporučená zásilka", "Obyčejná zásilka", "Doporučená do vlastních rukou", "Doporučená s dodejkou", "Osobní předání", "Cenné psaní"];
      let n = 0;
      S.docs.forEach((x) => { if (x.zpusobDoruceni === "Listinná zásilka" && x.podoba === "analogova") x.druhZasilky = druhy[n++ % druhy.length]; });
    }
    S.counters = { cj: { 2025: 1530 }, spis: { 2025: 330 }, sub: 842, doc: 1, rizeni: 4, sr: 3, pr: 0, sanon: 2 };
    /* ---------- Výpravna: odchozí zásilky a jejich stav (fiktivní data) ---------- */
    {
      const VZ = { isds: "Datová schránka ISDS", dod: "Doporučeně s dodejkou", dor: "Doporučeně", ruce: "Doporučeně do vlastních rukou", obyc: "Obyčejná listovní", mail: "E-mail s podpisem", osob: "Osobní převzetí" };
      const sign = (kdo, kdy) => podpis(kdo, "platný", kdy);
      const vyp = (stav, zpusob, o) => Object.assign({ stav, zpusob, pripraveno: null, odeslano: null, doruceno: null, vraceno: null, davka: null, pokusu: stav === "pripraveno" ? 0 : 1, duvodVraceni: "" }, o || {});
      const novy = (n, vec, adresat, datum, vs, v, extra) => {
        const d = dd(n, vec, adresat, datum, "odchozi", Object.assign({ vsId: vs, zpracovatelId: "u1", komponenty: [], datumOdeslani: null, zpusobOdeslani: null }, extra || {}));
        d.vypraveni = v; return d;
      };
      const a = novy(1535, "Vyjádření k územnímu řízení", "SUB-2018-00033", "2025-05-15", "vs200_2", vyp("pripraveno", VZ.isds, { pripraveno: "2025-05-15" }), { komponenty: [pdf("vyjadreni_uzemni_rizeni.pdf", 410), pdf("priloha_situace.pdf", 1280)], pocetPriloh: 1 });
      a.komponenty.forEach((k) => { k.zajistovaciPrvky = [sign("Městský úřad Horní Lhota", "2025-05-15T08:20:00")]; });
      novy(1536, "Rozhodnutí o povolení stavby – doplnění", "SUB-2025-00841", "2025-05-13", "vs200_1", vyp("odeslano", VZ.dod, { pripraveno: "2025-05-12", odeslano: "2025-05-13" }), { komponenty: [pdf("rozhodnuti_povoleni_doplneni.pdf", 360)], datumOdeslani: "2025-05-13", zpusobOdeslani: VZ.dod, pocetPriloh: 1 });
      const c = novy(1537, "Souhlas s užíváním komunikace", "SUB-2021-00455", "2025-05-12", "vs200_1", vyp("doruceno", VZ.isds, { pripraveno: "2025-05-12", odeslano: "2025-05-12", doruceno: "2025-05-12" }), { komponenty: [pdf("souhlas_uzivani_komunikace.pdf", 150)], datumOdeslani: "2025-05-12", zpusobOdeslani: VZ.isds });
      c.komponenty.forEach((k) => { k.zajistovaciPrvky = [sign("Městský úřad Horní Lhota", "2025-05-12T10:05:00")]; });
      novy(1538, "Výzva k doplnění žádosti", "SUB-2023-00712", "2025-05-15", "vs300_1", vyp("pripraveno", VZ.obyc, { pripraveno: "2025-05-15" }), { komponenty: [pdf("vyzva_doplneni_zadosti.pdf", 98)] });
      novy(1539, "Upozornění na nedodržení termínu", "SUB-2020-00147", "2025-05-08", "vs300_1", vyp("vraceno", VZ.ruce, { pripraveno: "2025-05-08", odeslano: "2025-05-09", vraceno: "2025-05-14", duvodVraceni: "Adresát si zásilku ve lhůtě nevyzvedl (uložena na poště)." }), { komponenty: [pdf("upozorneni_termin.pdf", 120)], datumOdeslani: "2025-05-09", zpusobOdeslani: VZ.ruce, pocetPriloh: 1 });
      novy(1540, "Odpověď na dotaz k odpadovému hospodářství", "SUB-2023-00608", "2025-05-15", "vs300_2", vyp("odeslano", VZ.mail, { pripraveno: "2025-05-15", odeslano: "2025-05-15" }), { komponenty: [pdf("odpoved_odpady.pdf", 70)], datumOdeslani: "2025-05-15", zpusobOdeslani: VZ.mail });
      novy(1541, "Pozvánka k projednání návrhu", "SUB-2019-00205", "2025-05-15", "vs100_3", vyp("pripraveno", VZ.isds, { pripraveno: "2025-05-15", davka: "DÁV-2025/001" }), { komponenty: [pdf("pozvanka_projednani.pdf", 45)] });
      novy(1542, "Předvolání – ústní jednání", "SUB-2022-00219", "2025-05-15", "vs300_1", vyp("pripraveno", VZ.dor, { pripraveno: "2025-05-15", davka: "DÁV-2025/001" }), { komponenty: [pdf("predvolani.pdf", 60)] });
      // ostatní odchozí dokumenty z ukázkových dat byly již vypraveny dříve
      const dnes = "2025-05-15";
      let i = 0;
      S.docs.forEach((x) => {
        if (x.smer !== "odchozi" || x.vypraveni || x.stav === "znicena" || x.stav === "prenesena") return;
        const dt = x.datumOdeslani || x.datumVytvoreni || dnes;
        const zp = [VZ.isds, VZ.isds, VZ.isds, VZ.dod, VZ.obyc, VZ.mail][i++ % 6];
        x.zpusobOdeslani = zp;
        x.vypraveni = vyp(dt >= "2025-05-14" ? "odeslano" : "doruceno", zp, { pripraveno: dt, odeslano: dt, doruceno: dt >= "2025-05-14" ? null : dt });
      });
      S.counters.davka = 1;
      S.counters.cj[2025] = Math.max(S.counters.cj[2025], 1542);
    }
    /* ---------- klíčová slova (nepovinná metadata spisu a dokumentu) ---------- */
    {
      const kwSpis = { "SP-2025/00252": ["informace", "poplatky"], "SP-2025/00319": ["stavební řízení", "bytový dům"] };
      S.spisy.forEach((x) => { x.klicovaSlova = kwSpis[x.znacka] || []; });
      const kwDoc = { 1520: ["územní plán", "stanovisko"], 1482: ["dotace", "základní škola"], 1440: ["faktura", "IT služby"], 1530: ["informace", "rozpočet"] };
      S.docs.forEach((x) => { const m = /\/0*(\d+)$/.exec(x.cj || ""); x.klicovaSlova = (m && kwDoc[parseInt(m[1], 10)]) || []; });
    }
    /* ---------- šanony (fyzické pořadače); jeden spis může být ve více šanonech ---------- */
    {
      const otevrene = S.spisy.filter((x) => x.stav === "otevrena");
      const uzavrene = S.spisy.filter((x) => x.stav === "uzavrena");
      const v = (x, kdy) => ({ spisId: x.id, vlozeno: kdy, uzivatelId: "u1" });
      S.sanony = [
        { id: "sn1", oznaceni: "Š-2025/001", nazev: "Rozpracované spisy odboru výstavby", umisteni: "Kancelář odboru výstavby, police 2", poznamka: "", zalozeno: "2025-02-03", uzivatelId: "u1", spisy: otevrene.slice(0, 3).map((x) => v(x, "2025-02-03")) },
        { id: "sn2", oznaceni: "Š-2025/002", nazev: "Spisy k pravidelné kontrole", umisteni: "Spisovna, regál A1", poznamka: "Spis může být i v jiném šanonu.", zalozeno: "2025-03-11", uzivatelId: "u1", spisy: otevrene.slice(2, 4).concat(uzavrene.slice(0, 2)).map((x) => v(x, "2025-03-11")) }
      ];
    }
    /* ---------- další skartační řízení: ukončené a probíhající (fiktivní data) ---------- */
    {
      const LSR = "Datový balíček pro provedení skartačního řízení";
      const sr = (rid, no, key, ident, ts, kompon, vel) => ({ id: "ESSL-SR-2025-" + no, key, ident, label: LSR, ts, fileSec: false, komponent: kompon, velikost: vel, hash: U.sha256("SR|" + rid + "|" + key + "|" + ident) });
      const kzn = "s:" + s_zn.id;
      const r1 = {
        id: "SKART-2025/001", popis: "Zničení běžné korespondence z roku 2020", stav: 8, chyba: null, archivId: "NA-FIKT-2025/0001", prejimkaId: null,
        polozky: [{ key: kzn, operace: "zničit", idDA: null, mimo: null, rozhodnuti: { datum: "2025-02-10", uzivatelId: "u5", odovodneni: "Protokol o výběru archiválií č. FIKT-2025/01" } }],
        balicky: [sr("SKART-2025/001", "0001", kzn, s_zn.znacka, "2025-02-06T10:12:00", 0, 15230)], predavaci: [],
        seznamy: [{ ts: "2025-02-10T09:30:00", uzivatelId: "u5", typ: "rozhodnuti", identifikatorArchivu: "ARCH-FIKT-01", identifikatorSkartacnihoRizeni: "NA-FIKT-2025/0001", identifikatorPrejimky: "", entit: 1, ignorovano: 0, odovodneni: "Protokol o výběru archiválií č. FIKT-2025/01" }],
        odeslano: { ts: "2025-02-17T11:00:00", uzivatelId: "u5" },
        historie: [
          { ts: "2025-02-03T08:00:00", stav: 0, uzivatelId: "u5", popis: "Řízení založeno, zahájena příprava návrhu." },
          { ts: "2025-02-03T08:20:00", stav: 0, uzivatelId: "u5", popis: "Do návrhu zařazeno položek: 1." },
          { ts: "2025-02-04T09:00:00", stav: 1, uzivatelId: "u5", popis: "Návrh je sestaven a předán k dalšímu zpracování (1 položek)." },
          { ts: "2025-02-06T10:10:00", stav: 2, uzivatelId: "u5", popis: "Zahájeno generování balíčků pro skartační řízení (1 SIP)." },
          { ts: "2025-02-06T10:12:00", stav: 3, uzivatelId: "u5", popis: "Generování SIP: 1/1 dokončeno (ESSL-SR-2025-0001)." },
          { ts: "2025-02-10T09:30:00", stav: 3, uzivatelId: "u5", popis: "Vložen seznam s rozhodnutím archivu (entit: 1, ignorováno: 0, identifikátor skartačního řízení NA-FIKT-2025/0001)." },
          { ts: "2025-02-14T13:15:00", stav: 7, uzivatelId: "u5", popis: "Provedeno vyřazení: zničeno 1, předáno archivu 0 (přímo ze stavu 3, bez stavů 4–6)." },
          { ts: "2025-02-17T11:00:00", stav: 8, uzivatelId: "u5", popis: "Výsledek skartačního řízení odeslán, řízení uzavřeno." }
        ]
      };
      s_zn.vyber = { navrhId: "SKART-2025/001", zarazeno: "2025-02-03", operace: "zničit", datumVyberu: "2025-02-10", posuzovatelId: "u5", skartacniRizeniId: "NA-FIKT-2025/0001" };
      const s_a = mkSpis({ znacka: "SP-2018/00877", nazev: "Dotační program 2018 – provoz mateřské školy", vsId: "vs400_4", rezimId: "r-s5", zpracovatelId: "u2", datumZalozeni: "2018-02-05", datumVyrizeni: "2018-06-30" });
      closeSpis(s_a, "2018-12-14");
      const s_b = mkSpis({ znacka: "SP-2017/00410", nazev: "Nájemní smlouva – městské prostory (2017)", vsId: "vs300_2", rezimId: "r-s5", zpracovatelId: "u1", datumZalozeni: "2017-03-02", datumVyrizeni: "2017-09-15" });
      closeSpis(s_b, "2017-12-12");
      dd(6001, "Žádost o dotaci – provoz mateřské školy", "SUB-2022-00219", "2018-02-12", "prichozi", { rok: 2018, spisId: s_a.id, vsId: "vs400_4", stav: "uzavrena", datumVyrizeni: "2018-06-30", komponenty: [pdf("zadost_o_dotaci_ms.pdf", 640)] });
      dd(6002, "Nájemní smlouva – městské prostory", "SUB-2019-00205", "2017-03-10", "prichozi", { rok: 2017, spisId: s_b.id, vsId: "vs300_2", stav: "uzavrena", datumVyrizeni: "2017-09-15", komponenty: [pdf("najemni_smlouva_prostory.pdf", 290)] });
      const ka = "s:" + s_a.id, kb = "s:" + s_b.id;
      const r3 = {
        id: "SKART-2025/003", popis: "Skartace agendy z let 2017 a 2018", stav: 3, chyba: null, archivId: null, prejimkaId: null,
        polozky: [{ key: ka, operace: null, idDA: null, mimo: null }, { key: kb, operace: null, idDA: null, mimo: null }],
        balicky: [sr("SKART-2025/003", "0002", ka, s_a.znacka, "2025-05-02T10:03:00", 1, 16410), sr("SKART-2025/003", "0003", kb, s_b.znacka, "2025-05-02T10:03:00", 1, 15980)], predavaci: [], seznamy: [], odeslano: null,
        historie: [
          { ts: "2025-04-22T08:30:00", stav: 0, uzivatelId: "u5", popis: "Řízení založeno, zahájena příprava návrhu." },
          { ts: "2025-04-22T08:50:00", stav: 0, uzivatelId: "u5", popis: "Do návrhu zařazeno položek: 2." },
          { ts: "2025-04-24T09:10:00", stav: 1, uzivatelId: "u5", popis: "Návrh je sestaven a předán k dalšímu zpracování (2 položek)." },
          { ts: "2025-05-02T10:00:00", stav: 2, uzivatelId: "u5", popis: "Zahájeno generování balíčků pro skartační řízení (2 SIP)." },
          { ts: "2025-05-02T10:03:00", stav: 3, uzivatelId: "u5", popis: "Generování SIP: 2/2 dokončeno (ESSL-SR-2025-0002, ESSL-SR-2025-0003)." }
        ]
      };
      s_a.vyber = { navrhId: "SKART-2025/003", zarazeno: "2025-04-24" };
      s_b.vyber = { navrhId: "SKART-2025/003", zarazeno: "2025-04-24" };
      /* spisy zařazené do skartačního řízení jsou ve spisovně (kandidáti jsou jen spisy ve stavu „Ve spisovně“) */
      [s_a, s_b].forEach((x, i) => {
        if (x.stav !== "uzavrena") return;
        const addD = (iso, k) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
        x.stav = "vespisovne";
        x.spisovna = { predano: { datum: addD(x.datumUzavreni, 7), uzivatelId: x.zpracovatelId }, prevzato: { datum: addD(x.datumUzavreni, 14), uzivatelId: "u9" }, umisteni: "Spisovna, regál E" + (i + 1) + ", box " + (60 + i) };
      });
      S.rizeni.unshift(r3); S.rizeni.unshift(r1);
    }

    S.nastaveni = { prijimaneFormaty: ["PDF/A-1a", "PDF/A-2b", "PDF", "XML", "ISDOC", "ISDOCX", "ZFO", "DOCX", "XLSX", "ZIP", "EML"], maxVelikostMB: 25 };
    /* ---------- číselníky a integrace (Administrace) ---------- */
    const cis = (id, nazev, popis, zdroj, polozky, o) => Object.assign({ id, nazev, popis, zdroj, editovatelny: zdroj === "Úřad", aktualizace: zdroj === "NSESSS" ? "2024-07-01" : "2025-02-14", polozky: polozky.map((p, i) => ({ kod: Array.isArray(p) ? p[0] : String(i + 1), nazev: Array.isArray(p) ? p[1] : p, aktivni: true })) }, o || {});
    S.ciselniky = [
      cis("c-druhy", "Druhy dokumentů", "Druhy dokumentů s vlastním skartačním režimem a doplňkovými metadaty.", "Úřad", [["FA", "Faktury"], ["SM", "Smlouvy"], ["PS", "Pracovní smlouvy"], ["RZ", "Rozhodnutí"], ["ZA", "Žádosti"], ["OZ", "Oznámení"]]),
      cis("c-doruceni", "Způsoby doručení", "Způsob, kterým byl dokument doručen původci.", "NSESSS", [["ISDS", "Datová schránka (ISDS)"], ["EML", "E-mail"], ["LIST", "Listinná zásilka"], ["OSOB", "Osobní podání"]]),
      cis("c-znaky", "Skartační znaky", "Skartační znak určuje osud dokumentu po uplynutí skartační lhůty.", "NSESSS", [["A", "Archivovat"], ["S", "Skartovat"]]),
      cis("c-udalosti", "Spouštěcí události skartační lhůty", "Událost, od které se počítá skartační lhůta.", "NSESSS", ["Rok uzavření spisu", "Rok vyřízení spisu", "Externí událost: po skončení platnosti smlouvy", "Externí událost: po skončení účelu zpracování"]),
      cis("c-subjekty", "Typy subjektů", "Typy subjektů ve jmenném rejstříku.", "NSESSS", [["FO", "Fyzická osoba"], ["PFO", "Podnikající fyzická osoba"], ["PO", "Právnická osoba"], ["OVM", "Orgán veřejné moci"]]),
      cis("c-stavy-dok", "Stavy dokumentu", "Životní cyklus dokumentu.", "NSESSS", ["Otevřený", "Vyřízený", "Uzavřený", "Zničený", "Předaný archivu"]),
      cis("c-stavy-spis", "Stavy spisu", "Životní cyklus spisu.", "NSESSS", ["Otevřený", "Vyřízený", "Uzavřený", "Zničený", "Předaný archivu"]),
      cis("c-formaty", "Formáty komponent", "Výstupní a přijímané formáty komponent dokumentů.", "NSESSS", ["PDF/A-1a", "PDF/A-2b", "PDF", "XML", "ISDOC", "ISDOCX", "ZFO", "DOCX", "XLSX", "ZIP", "EML"]),
      cis("c-priority", "Priority vyřízení", "Předvolené lhůty k vyřízení při příjmu.", "Úřad", [["30", "Běžná (30 dnů)"], ["5", "Urgentní (5 dnů)"], ["60", "Rozšířená (60 dnů)"]]),
      cis("c-vazby", "Druhy vazeb mezi spisy", "Typy křížových odkazů mezi spisy.", "Úřad", ["Související řízení", "Předchozí spis", "Následný spis", "Nadřazený spis"]),
      cis("c-udalosti-log", "Typy událostí transakčního protokolu", "Klasifikace záznamů auditní stopy.", "NSESSS", ["Příjem", "Ověření podpisu", "Změna stavu", "Změna metadat", "Vložení do spisu", "Znepřístupnění", "Skartace", "Konfigurace", "Rejstřík", "Přístup", "Přihlášení", "Předání do spisovny", "Převzetí ve spisovně", "Vrácení ze spisovny"]),
      cis("c-znepr", "Důvody znepřístupnění", "Předvolené důvody znepřístupnění entity.", "Úřad", ["Ochrana osobních údajů", "Chybně přijatá písemnost", "Ochrana utajovaných informací", "Obchodní tajemství", "Rozhodnutí soudu"]),
      cis("c-pozast", "Důvody pozastavení skartační operace", "Důvody, pro které lze pozastavit skartační operaci.", "Úřad", ["Probíhající správní řízení", "Soudní spor", "Kontrola dozorového orgánu", "Žádost archivu", "Mimořádná událost"]),
      cis("c-operace", "Operace skartačního řízení", "Rozhodnutí archivu o osudu entity ve skartačním řízení (seznam podle přílohy č. 4 VMV č. 85/2024).", "NSESSS", ["vybrat za archiválii", "zničit", "předložit k výběru", "vyřadit z výběru"]),
      cis("c-podoba", "Podoby dokumentu", "Digitální, analogová nebo hybridní podoba.", "NSESSS", ["Digitální", "Analogová", "Hybridní"]),
      cis("c-smer", "Směry dokumentu", "Směr pohybu dokumentu.", "NSESSS", ["Příchozí", "Odchozí", "Interní"]),
      cis("c-role", "Role eSSL", "Role uživatelů systému.", "Úřad", ["Zpracovatel", "Podatelna", "Správce spisové služby", "Posuzovatel skartační operace", "Pracovník spisovny"], { editovatelny: false }),
      cis("c-prvky", "Zajišťovací prvky", "Typy elektronických podpisů, pečetí a razítek.", "NSESSS", ["Kvalifikovaný elektronický podpis", "Kvalifikovaná elektronická pečeť", "Kvalifikované časové razítko", "Zaručený elektronický podpis"])
    ];
    S.integrace = {
      isds: { nazev: "Informační systém datových schránek (ISDS)", stav: "online", identifikator: "h3x9k2m", certifikatDo: "2026-11-14", posledniSpojeni: "2025-05-15T09:40:00", popis: "Příjem a odesílání datových zpráv, stahování ZFO." },
      rob: { nazev: "Základní registry (ROB / ROS)", stav: "online", identifikator: "AIFO agendový přístup AP-4471", certifikatDo: "2026-11-14", posledniSpojeni: "2025-05-15T09:12:00", popis: "Ztotožnění fyzických a právnických osob ve jmenném rejstříku." },
      tsa: { nazev: "Časové razítko (RFC 3161)", stav: "online", identifikator: "tsa.example.cz", certifikatDo: "2027-03-31", posledniSpojeni: "2025-05-15T09:42:20", popis: "Kvalifikovaná časová razítka na komponentách a transakčním protokolu." }
    };
    S.ulozeneDotazy = [];
    S.koncept = null;
    S.clock = { start: NOW };
    S.pristupLog = [];
    /* ---------- metadata dle přílohy č. 8 VMV 85/2024 (doplnění ke všem entitám; fiktivní data) ---------- */
    {
      const hv = (s) => parseInt(U.sha256(String(s)).slice(0, 8), 16);
      const hms = (n) => U.pad(7 + (n % 9)) + ":" + U.pad(n % 60) + ":" + U.pad((n >>> 3) % 60);
      const minus = (iso, min) => { const t = U.parse(iso); t.setMinutes(t.getMinutes() - min); return U.isoDateTime(t); };
      S.docs.forEach((d) => {
        const dat = d.datumDoruceni || d.datumVytvoreni || d.posledniZmena;
        const n = hv(d.id + "|" + d.cj);
        d.casDoruceni = null; d.dodaniDS = null; d.odeslaniOdesilatelem = null; d.cjOdesilatele = null;
        if (d.smer === "prichozi") {
          if (d.podoba === "digitalni" && d.datumDoruceni) {
            const zp = [].concat.apply([], d.komponenty.map((k) => k.zajistovaciPrvky || [])).find((x) => x.overeno && String(x.overeno).slice(0, 10) === d.datumDoruceni);
            d.casDoruceni = zp ? String(zp.overeno).slice(11, 19) : hms(n);
            const t = d.datumDoruceni + "T" + d.casDoruceni;
            if (d.zpusobDoruceni === "ISDS") { d.dodaniDS = t; d.odeslaniOdesilatelem = t; }
            else if (d.zpusobDoruceni === "E-mail") d.odeslaniOdesilatelem = minus(t, 1 + (n % 4));
          }
          if (n % 4 !== 0) d.cjOdesilatele = ["OZN/", "ČJ ", "SZ-"][n % 3] + U.year(dat) + "/" + (100 + (n % 8900));
        }
        d.komponenty.forEach((k) => { k.hashAlgo = k.hashAlgo || "SHA-256"; k.datumZmeny = k.datumZmeny || dat; });
        if (d.stav === "znicena" && d.podoba === "digitalni" && !d.komponenty.length && d.vyrazeni) {
          const nz = "dokument_" + d.poradi + ".pdf", vel = (40 + (n % 400)) * 1024;
          d.komponenty.push({ id: "k-z" + d.id, nazev: nz, format: "PDF/A-2b", verze: 1, velikost: vel, typ: "hlavni", schvaleno: true, zajistovaciPrvky: [], text: "", hash: U.sha256(nz + ":" + vel), hashAlgo: "SHA-256", datumZmeny: dat, datumZniceni: d.vyrazeni.datum });
        }
        if (!d.kriz) d.kriz = [];
        if (d.vyrazeni && d.vyrazeni.prejimkaId === undefined) d.vyrazeni.prejimkaId = d.vyrazeni.idDA ? "PREJ-FIKT-" + U.year(d.vyrazeni.datum) + "/001" : null;
      });
      /* Výpravna: údaje zásilky dle rozhraní eSSL (příloha č. 1 VMV 85/2024) */
      {
        const skup = (z) => (/Datová/.test(z) ? "ISDS" : /E-mail/.test(z) ? "Email" : /Osobní/.test(z) ? "Osobne" : "Pošta");
        let vseq = 0;
        S.docs.filter((d) => d.vypraveni).forEach((d) => {
          const v = d.vypraveni, n = hv(d.id + "|vyp"), sk = skup(v.zpusob), year = U.year(v.pripraveno || "2025-05-15");
          const o = S.osoby.find((x) => x.id === d.adresatId);
          const radky = o ? [o.nazev || ((o.jmeno || "") + " " + (o.prijmeni || "")).trim()].concat((o.adresa || "").split(/,\s*/)).filter(Boolean).slice(0, 8) : [];
          const posta = sk === "Pošta", obyc = /Obyčejná/.test(v.zpusob);
          vseq++;
          Object.assign(v, {
            jid: "ESSL-VYP-" + year + "-" + (jidSeq += 3 + (n % 17)), idZasilky: "ZAS-" + year + "-" + U.pad(vseq, 6), vypravna: "Výpravna úřadu",
            pripravenoCas: hms(n), predanoVypravne: (v.pripraveno || "2025-05-15") + "T" + hms(n),
            odeslanoCas: v.odeslano ? hms(n + 11) : null, dorucenoCas: v.doruceno ? hms(n + 29) : null, vracenoCas: v.vraceno ? hms(n + 41) : null,
            zpusobManipulace: sk === "ISDS" ? "DatovaSchranka" : sk === "Email" ? "ElektronickaPosta" : sk === "Osobne" ? "Osobne" : "Posta",
            druhZasilky: posta ? (obyc ? "ObycejnePsani" : "DoporucenaZasilka") : null,
            postovniSluzby: posta ? (/rukou/.test(v.zpusob) ? ["DoVlastnichRukou"] : /dodejk/.test(v.zpusob) ? ["Dodejka"] : []) : [],
            podaciCislo: posta && !obyc && v.stav !== "pripraveno" ? "RR" + String(100000000 + (n % 899999999)).slice(0, 9) + "CZ" : null,
            textAdresy: radky, poznamka: "", dmId: sk === "ISDS" && v.odeslano ? "FIKT" + (100000000 + (n % 899999999)) : null,
            povolenaFikce: sk === "ISDS" || (posta && !obyc), dorucenoFikci: false,
            poplatek: posta ? (obyc ? 31 : /dodejk/.test(v.zpusob) ? 92 : /rukou/.test(v.zpusob) ? 95 : 70) : null, vaha: posta ? 20 + (n % 180) : null,
            konverze: "ne", typTisku: null, duvodVraceniKod: v.stav === "vraceno" ? "vraceno-nevyzadano" : null, komponentyIds: null
          });
        });
        S.counters.vyp = vseq;
      }
      /* ukázkový volný křížový odkaz dokumentu */
      { const a = S.docs.find((x) => /\/01520$/.test(x.cj || "")), z = S.docs.find((x) => /\/01482$/.test(x.cj || "")); if (a && z) a.kriz.push({ typ: "volny", cil: "d:" + z.id, popis: "Související podání ve věci územního plánu a dotací" }); }
      S.spisy.forEach((s) => {
        s.jid = "ESSL-S-" + U.year(s.datumZalozeni) + "-" + (jidSeq += 5 + Math.floor(hv(s.id) % 31));
        if (s.vyrazeni && s.vyrazeni.prejimkaId === undefined) s.vyrazeni.prejimkaId = s.vyrazeni.idDA ? "PREJ-FIKT-" + U.year(s.vyrazeni.datum) + "/001" : null;
      });
    }
    return S;
  }

  E.seed = { build, NOW };
})(window.ESSL = window.ESSL || {});





