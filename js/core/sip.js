/* Generování balíčků SIP (METS + NSESSS v4 + transakční protokoly), ZIP a XML seznamů podle přílohy č. 4 VMV 85/2024.
   Postup vychází z skartacni-rizeni-SKILL.md. Všechny identifikátory původce, archivu, přejímky a digitálního archivu jsou FIKTIVNÍ.
   Balíček pro skartační řízení nese jen metadata (komponenty jsou popsané, bez souboru, mets:fileSec a mets:fptr).
   Předávací balíček obsahuje i soubory komponent. Spisobot originální soubory neukládá, proto jsou v balíčku
   ukázkové zástupné soubory s fiktivním obsahem a SIZE i SHA-256 se počítají ze skutečných bajtů těchto souborů. */
(function (E) {
  "use strict";
  const U = E.util, st = E.store, D = E.domain;
  const SIP = (E.sip = {});

  SIP.ZDROJ = "Spisobot";
  SIP.PUVODCE = { id: "DEMO-MUHL", zdroj: "Spisobot (fiktivní identifikátor původce)", nazev: "Městský úřad Horní Lhota", sidlo: "Náměstí 1, 512 34 Horní Lhota" };
  SIP.ARCHIV = { id: "DEMO-ARCHIV-01", zdrojDA: "DEMO-DA" };
  SIP.NS = { mets: "http://www.loc.gov/METS/", nsesss: "http://www.mvcr.cz/nsesss/v4", tp: "http://www.mvcr.cz/nsesss/2024/log", xlink: "http://www.w3.org/1999/xlink", xsi: "http://www.w3.org/2001/XMLSchema-instance" };

  /* ---------- XML ---------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const escA = (s) => esc(s).replace(/"/g, "&quot;");
  const node = (t, a, c) => ({ t, a: a || null, c: c == null ? [] : (Array.isArray(c) ? c : [c]).filter((x) => x != null && x !== false) });
  const N = (t, a, c) => node("nsesss:" + t, a, c);
  const M = (t, a, c) => node("mets:" + t, a, c);
  const T = (t, a, c) => node("tp:" + t, a, c);
  function ser(x, ind) {
    const pad = "  ".repeat(ind);
    if (typeof x === "string") return pad + esc(x);
    let open = pad + "<" + x.t;
    if (x.a) Object.keys(x.a).forEach((k) => { if (x.a[k] != null) open += " " + k + '="' + escA(x.a[k]) + '"'; });
    if (!x.c.length) return open + "/>";
    if (x.c.every((y) => typeof y === "string")) return open + ">" + x.c.map(esc).join("") + "</" + x.t + ">";
    return open + ">\n" + x.c.map((y) => ser(y, ind + 1)).join("\n") + "\n" + pad + "</" + x.t + ">";
  }
  const xmlDoc = (root, komentar) => '<?xml version="1.0" encoding="UTF-8"?>\n' + (komentar ? "<!-- " + komentar.replace(/--/g, "- -") + " -->\n" : "") + ser(root, 0) + "\n";
  const bytesOf = (s) => new TextEncoder().encode(s);

  /* ---------- čas (Praha) ---------- */
  function lastSunday(y, m0) { const d = new Date(Date.UTC(y, m0 + 1, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.getUTCDate(); }
  function offsetFor(iso) {
    const y = +iso.slice(0, 4), mo = +iso.slice(5, 7), da = +iso.slice(8, 10), h = iso.length > 10 ? +iso.slice(11, 13) : 12;
    const m3 = lastSunday(y, 2), m10 = lastSunday(y, 9);
    const dst = (mo > 3 && mo < 10) || (mo === 3 && (da > m3 || (da === m3 && h >= 3))) || (mo === 10 && (da < m10 || (da === m10 && h < 3)));
    return dst ? "+02:00" : "+01:00";
  }
  const dt = (iso) => { if (!iso) return null; const s = iso.length <= 10 ? iso + "T00:00:00" : iso.slice(0, 19); return s + offsetFor(s); };
  SIP.dt = dt;
  const dateOnly = (iso) => (iso ? String(iso).slice(0, 10) : null);

  /* ---------- identifikátory a osoby ---------- */
  const idn = (val, zdroj) => N("Identifikator", { zdroj: zdroj || SIP.ZDROJ }, String(val));
  const userOf = (uid) => st.userById(uid) || st.user();
  function subjektInterni(uid) {
    const u = userOf(uid), P = SIP.PUVODCE;
    return N("Subjekt", null, [
      N("IdentifikatorOrganizace", { zdroj: P.zdroj }, P.id), N("NazevOrganizace", null, P.nazev),
      N("IdentifikatorFyzickeOsoby", { zdroj: SIP.ZDROJ }, u.id), N("NazevFyzickeOsoby", null, u.jmeno),
      N("OrganizacniUtvar", null, u.uzel || "neuvedeno"), N("PracovniPozice", null, st.roleName(u.role)), N("SidloOrganizace", null, P.sidlo)]);
  }
  function subjektExterni(osobaId) {
    const o = osobaId ? D.osoba(osobaId) : null;
    if (!o) return N("Subjekt", null, [N("IdentifikatorOrganizace", { zdroj: SIP.ZDROJ }, "neuvedeno"), N("NazevOrganizace", null, "neuvedeno"), N("SidloOrganizace", null, "neuvedeno")]);
    const jmeno = o.nazev || [o.jmeno, o.prijmeni].filter(Boolean).join(" ") || "neuvedeno";
    const kontakt = o.idDs ? "ID datové schránky: " + o.idDs : o.email || null;
    if (o.typ === "FO") {
      return N("Subjekt", null, [N("IdentifikatorFyzickeOsoby", { zdroj: SIP.ZDROJ }, o.id), N("NazevFyzickeOsoby", null, jmeno), N("PostovniAdresa", null, o.adresa || "neuvedeno"), kontakt ? N("ElektronickyKontakt", null, kontakt) : null]);
    }
    return N("Subjekt", null, [o.ico ? N("IdentifikatorOrganizace", { zdroj: "IČO" }, o.ico) : N("IdentifikatorOrganizace", { zdroj: SIP.ZDROJ }, o.id), N("NazevOrganizace", null, jmeno), N("SidloOrganizace", null, o.adresa || "neuvedeno"), kontakt ? N("ElektronickyKontakt", null, kontakt) : null]);
  }

  /* ---------- věcná skupina, spisový plán, skartační režim ---------- */
  const simpleZnak = (v) => String(v.znak).split(".").pop();
  function fullZnak(chain, i) { return chain.slice(0, i + 1).map(simpleZnak).join("."); }
  const ano = (b) => (b ? "ano" : "ne");

  function rezimNode(r, nazevOverride, idOverride) {
    return N("SkartacniRezim", null, [
      idn(idOverride || r.id), N("Nazev", null, nazevOverride || (D.rezimLabel(r) + " – " + r.udalost)),
      N("SkartacniZnak", null, r.znak), N("SkartacniLhuta", null, String(r.lhuta)), N("SpousteciUdalost", null, r.udalost),
      r.externi && r.kontrolaLet ? N("KontrolaLhuta", null, String(r.kontrolaLet)) : null]);
  }
  /* Režim konkrétní entity (spis, dokument) včetně roku spouštěcí události a roku skartační operace. */
  function vyrazovani(e, rizeni) {
    const kind = D.kindOf(e);
    const vk = e.vysledekKonfliktu;
    const r = kind === "spis" ? D.rezim(e.rezimId) : D.rezimDoc(e);
    const out = [];
    if (vk) {
      const shoda = st.state.rezimy.find((x) => x.znak === vk.znak && x.lhuta === vk.lhuta && !x.externi);
      out.push(shoda ? rezimNode(shoda, vk.znak + " / " + vk.lhuta + " let – výsledek vyhodnocení konfliktu režimů") : rezimNode({ id: "VYSLEDEK-" + (e.jid || e.id), znak: vk.znak, lhuta: vk.lhuta, udalost: "Výsledek vyhodnocení konfliktu režimů" }));
    } else if (r) out.push(rezimNode(r));
    const rok = D.rokVyrazeni(e);
    if (rok && (r || vk)) {
      const lhuta = vk ? vk.lhuta : r.lhuta;
      const spust = r && r.externi && e.externiUdalost ? U.year(e.externiUdalost.datum) : rok - lhuta - 1;
      out.push(N("DataceVyrazeni", null, [N("RokSpousteciUdalosti", null, String(spust)), N("RokSkartacniOperace", null, String(rok))]));
    }
    if (rizeni) out.push(rizeni);
    return N("Vyrazovani", null, out);
  }

  function vecnaSkupina(chain, i) {
    const v = chain[i];
    const r = v.rezimId ? D.rezim(v.rezimId) : null;
    const trideni = [N("JednoduchySpisovyZnak", null, simpleZnak(v)), N("PlneUrcenySpisovyZnak", null, fullZnak(chain, i)),
      i === 0 ? planNode() : N("MaterskaEntita", null, vecnaSkupina(chain, i - 1))];
    return N("VecnaSkupina", { ID: "VG_" + v.id }, [N("EvidencniUdaje", null, [
      N("Identifikace", null, idn(v.id)),
      N("Popis", null, [N("Nazev", null, v.nazev)]),
      N("Puvod", null, N("DatumVytvoreni", null, v.datumOtevreni)),
      N("Trideni", null, trideni),
      N("Vyrazovani", null, r ? rezimNode(r) : null),
      N("Manipulace", null, [N("AnalogovyDokument", null, "ne"), N("DatumOtevreni", null, v.datumOtevreni), v.datumUzavreni ? N("DatumUzavreni", null, v.datumUzavreni) : null]),
      N("UrcenoProTypoveSpisy", null, ano(v.typove)),
      N("TrvalySkartacniSouhlas", null, ano(v.trvalySouhlas))])]);
  }
  function planNode() {
    const p = st.state.plan, P = SIP.PUVODCE;
    return N("SpisovyPlan", { ID: "PLAN_1" }, [
      idn(p.id), N("Nazev", null, p.nazev), p.popis ? N("Komentar", null, p.popis) : null,
      N("Manipulace", null, [N("DatumOtevreni", null, p.platnostOd), p.platnostDo ? N("DatumUzavreni", null, p.platnostDo) : null]),
      N("Vydavatel", null, N("Subjekt", null, [N("IdentifikatorOrganizace", { zdroj: P.zdroj }, P.id), N("NazevOrganizace", null, P.nazev), N("SidloOrganizace", null, P.sidlo)]))]);
  }

  /* ---------- komponenty: popis a ukázkový soubor ---------- */
  const foldA = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "?");
  const extOf = (nazev) => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(nazev || ""); return m ? m[1].toLowerCase() : ""; };
  const safeName = (s) => foldA(s).replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "soubor";

  function pdfText(lines) {
    const esc2 = (s) => foldA(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    let content = "BT /F1 12 Tf 14 TL 50 790 Td\n" + lines.map((l, i) => (i ? "T* " : "") + "(" + esc2(l) + ") Tj").join("\n") + "\nET";
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    ];
    let out = "%PDF-1.4\n"; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    const xref = out.length;
    out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + off.map((x) => String(x).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    return out;
  }
  /* Ukázkový (fiktivní) soubor komponenty; originál Spisobot neukládá. */
  function souborKomponenty(k, d, s) {
    const ext = extOf(k.nazev);
    const radky = ["UKAZKOVY ZASTUPNY SOUBOR (FIKTIVNI OBSAH)", "Originalni soubor Spisobot neuklada, tento obsah vznikl pri generovani baliccku.", "", "Komponenta: " + k.id, "Nazev: " + k.nazev, "Datovy format (dle evidence): " + (k.format || "-"), "Dokument: " + d.cj, s ? "Spis: " + s.znacka : "Spis: -"];
    const base = "komponenty/" + safeName(k.id) + "-" + safeName(k.nazev);
    if (ext === "pdf") return { href: base, mime: "application/pdf", text: pdfText(radky) };
    if (ext === "xml" || ext === "isdoc") return { href: base, mime: "text/xml", text: '<?xml version="1.0" encoding="UTF-8"?>\n<ukazkovyObsah fiktivni="ano">\n  <poznamka>Originální soubor Spisobot neukládá, tento obsah vznikl při generování balíčku.</poznamka>\n  <komponenta id="' + escA(k.id) + '" nazev="' + escA(k.nazev) + '" format="' + escA(k.format || "") + '"/>\n  <dokument>' + esc(d.cj) + "</dokument>\n</ukazkovyObsah>\n" };
    const text = "UKÁZKOVÝ ZÁSTUPNÝ SOUBOR (FIKTIVNÍ OBSAH)\nOriginální soubor Spisobot neukládá, tento obsah vznikl při generování balíčku.\n\nKomponenta: " + k.id + "\nNázev: " + k.nazev + "\nDatový formát (dle evidence): " + (k.format || "–") + "\nDokument: " + d.cj + "\n" + (s ? "Spis: " + s.znacka + "\n" : "") + (k.text ? "\nText komponenty:\n" + k.text + "\n" : "");
    return { href: base + ".txt", mime: "text/plain", text };
  }

  const DRUH = { hlavni: "hlavní dokument", vedlejsi: "příloha", puvodni: "původní doručená verze" };

  /* ---------- sestavení balíčku ---------- */
  SIP.build = function (r, polozka, typ, objid, tsIso) {
    const e = D.byKey(polozka.key);
    if (!e) throw new Error("Entita " + polozka.key + " již neexistuje.");
    const kind = D.kindOf(e);
    const PR = typ === "PR";
    const ts = tsIso || st.nowIso();
    const ctx = { n: { doc: 0, komp: 0, file: 0 }, soubory: [], files: [], amd: [], docs: [], dokDivs: [] };

    const vsId = kind === "spis" ? e.vsId : (e.vsId || (e.spisId && (D.spis(e.spisId) || {}).vsId));
    if (!vsId || !D.vs(vsId)) throw new Error("Entita " + D.ident(e) + " nemá věcnou skupinu.");
    const chain = D.vsPath(vsId);
    const leaf = chain.length - 1;
    const trideniZnak = () => [N("JednoduchySpisovyZnak", null, simpleZnak(chain[leaf])), N("PlneUrcenySpisovyZnak", null, fullZnak(chain, leaf))];

    /* události transakčního protokolu */
    const nadObjekt = [];
    function udalosti(ident, odvozeno, extra) {
      const real = (st.state.log || []).filter((l) => l.entita === ident).map((l) => ({ ts: l.ts, kdo: l.userId, typ: l.typ, popis: l.popis }));
      let ev = real.slice();
      const zalozeni = real.some((x) => x.typ === "Založení" || x.typ === "Příjem" || x.typ === "Vytvoření dokumentu");
      if (!zalozeni && odvozeno && odvozeno.datum) ev.unshift({ ts: odvozeno.datum, kdo: odvozeno.kdo, typ: "Založení", popis: "Událost odvozena z metadat entity (datum " + dateOnly(odvozeno.datum) + "); záznam o založení není v transakčním protokolu Spisobotu. Skutečný export musí obsahovat úplnou historii objektu.", odvozena: true });
      (extra || []).forEach((x) => ev.push(x));
      ev.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
      return ev;
    }
    function typUdalosti(x) {
      const p = x.popis || "";
      const id = (v) => T("TypUdalosti", null, T("TypUdalostiId", null, v));
      const m = {
        "Příjem": "Zalozeni", "Založení": "Zalozeni", "Vytvoření dokumentu": "Zalozeni", "Změna metadat": "Uprava", "Vložení do spisu": "VlozeniDoSpisu",
        "Předání do spisovny": "PredaniNaSpisovnu", "Převzetí ve spisovně": "PrevzetiNaSpisovnu", "Vrácení ze spisovny": "VraceniZeSpisovny", "Převod formátu": "KonverzeFormatu"
      };
      if (x.export) return id("Export");
      if (x.typ === "Změna stavu") return id(/znovu|otev/i.test(p) ? "Otevreni" : /uzav/i.test(p) ? "Uzavreni" : /vyříz/i.test(p) ? "Vyrizeni" : "Uprava");
      if (x.typ === "Vypravení") return id(/doručen/i.test(p) ? "Doruceno" : /odesl|vypraven/i.test(p) ? "Vypraveno" : "Uprava");
      if (m[x.typ]) return id(m[x.typ]);
      return T("TypUdalosti", null, T("TypUdalostiText", null, x.typ === "Skartace" ? (/Rozhodnutí archivu/.test(p) ? "Rozhodnutí archivu ve skartačním řízení" : "Skartační řízení") : (x.typ || "Jiná událost")));
    }
    function kdoText(uid) { const u = uid && st.userById(uid); return u ? u.jmeno + ", " + st.roleName(u.role) + ", " + u.id : "systém, Spisobot"; }
    function amd(id, typObj, hodnota, ev) {
      const casy = ev.map((x) => dt(x.ts));
      const od = casy.length ? casy[0] : dt(ts);
      return M("amdSec", { ID: "AMD_" + id }, M("digiprovMD", { ID: "PROV_" + id }, M("mdWrap", { MDTYPE: "OTHER", OTHERMDTYPE: "TP", MDTYPEVERSION: "4.0", MIMETYPE: "text/xml" }, M("xmlData", null, T("TransakcniLogObjektu", null, [
        T("TransLogInfo", null, [
          T("Identifikator", null, [T("HodnotaID", null, "LOG-" + hodnota), T("ZdrojID", null, SIP.ZDROJ)]),
          T("DatumVzniku", null, dt(ts)), T("DatumCasOd", null, od), T("DatumCasDo", null, dt(ts)),
          T("Software", null, "Spisobot (demo)"), T("VerzeSoftware", null, "1.0"),
          T("Objekt", null, [T("TypObjektu", null, T("TypObjektuId", null, typObj)), T("Identifikator", null, [T("HodnotaID", null, hodnota), T("ZdrojID", null, SIP.ZDROJ)])])]),
        T("Udalosti", null, ev.map((x, i) => T("Udalost", null, [
          T("Poradi", null, String(i + 1)), T("DatumVzniku", null, dt(x.ts)), T("provedlKdo", null, kdoText(x.kdo)),
          typUdalosti(x), T("PopisUdalosti", null, x.popis)])))])))));
    }

    /* komponenty */
    function komponenty(d, s) {
      const ks = (d.komponenty || []).slice().sort((a, b) => (a.typ === "hlavni" ? 0 : 1) - (b.typ === "hlavni" ? 0 : 1));
      if (!ks.length) return { node: null, divs: [] };
      const divs = [];
      const nodes = ks.map((k, i) => {
        const kid = "KOMP_" + (++ctx.n.komp);
        const tvar = [k.format ? "Datový formát (dle evidence): " + k.format : null, k.velikost ? "velikost v evidenci: " + k.velikost + " B" : null, k.schvaleno ? "schváleno" : null].filter(Boolean).join("; ");
        let file = null;
        if (PR) {
          const sf = souborKomponenty(k, d, s);
          const bytes = bytesOf(sf.text);
          const fid = "FILE_" + (++ctx.n.file);
          file = { id: fid, kid, href: sf.href, mime: sf.mime, text: sf.text, velikost: bytes.length, sha256: U.sha256(bytes) };
          ctx.files.push(file); ctx.soubory.push({ href: sf.href, mime: sf.mime, text: sf.text });
        }
        const komentar = (PR ? "Soubor v balíčku je ukázkový zástupce s fiktivním obsahem (Spisobot originální soubory neukládá). " : "Komponenta je popsána metadaty, soubor se v balíčku pro skartační řízení nepředává. ") + (tvar ? tvar + "." : "");
        const ev = udalosti(k.id, { datum: k.datumZmeny || d.datumDoruceni || d.datumVytvoreni || e.datumZalozeni, kdo: d.prijalId || d.zpracovatelId });
        ctx.amd.push(amd(kid, "Komponenta", k.id, ev));
        divs.push(M("div", { TYPE: "komponenta", DMDID: kid, ADMID: "AMD_" + kid }, file ? M("fptr", { FILEID: file.id }) : null));
        return N("Komponenta", { ID: kid, poradi: String(i + 1), druh: DRUH[k.typ] || "příloha", verze: String(k.verze || 1), forma_uchovani: k.typ === "puvodni" ? "originál" : (k.zPuvodni ? "originál ve výstupním datovém formátu" : "originál") }, [N("EvidencniUdaje", null, [
          N("Identifikace", null, idn(k.id)), N("Popis", null, [N("Nazev", null, k.nazev), N("Komentar", null, komentar)]), N("Trideni", null, trideniZnak())])]);
      });
      return { node: N("Komponenty", null, nodes), divs };
    }

    /* dokument */
    function dokument(d, s) {
      const did = "DOC_" + (++ctx.n.doc);
      const rok = U.year(d.datumDoruceni || d.datumVytvoreni || (s && s.datumZalozeni)) || U.year(st.today());
      const rokCj = (/(\d{4})\//.exec(d.cj) || [])[1];
      const prichozi = d.smer === "prichozi";
      const cas = d.casDoruceni ? d.datumDoruceni + "T" + (d.casDoruceni.length === 5 ? d.casDoruceni + ":00" : d.casDoruceni) : null;
      const puvod = prichozi
        ? N("DorucenyDokument", null, [
          d.odeslaniOdesilatelem ? N("DatumVytvoreni", null, dateOnly(d.odeslaniOdesilatelem)) : null,
          N("DatumDoruceni", cas ? { datum: dt(cas) } : null, d.datumDoruceni),
          d.cjOdesilatele ? N("OdesilatelovoEvidencniCislo", null, d.cjOdesilatele) : null,
          N("Odesilatel", null, subjektExterni(d.odesilatelId))])
        : N("VlastniDokument", null, [N("DatumVytvoreni", null, d.datumVytvoreni || dateOnly(d.datumOdeslani) || (s && s.datumZalozeni)), N("Autor", null, subjektInterni(d.zpracovatelId))]);
      const druh = d.druhId && st.state.druhy.find((x) => x.id === d.druhId);
      const vyriz = d.datumVyrizeni ? N("Vyrizeni", null, [
        N("Datum", null, d.datumVyrizeni), N("Zpracovatel", null, subjektInterni(d.zpracovatelId)),
        d.datumOdeslani ? N("DatumOdeslani", null, d.datumOdeslani) : null, d.datumOdeslani && d.adresatId ? N("Prijemce", null, subjektExterni(d.adresatId)) : null]) : null;
      const analog = d.podoba === "analogova";
      const k = komponenty(d, s);
      const ev = udalosti(d.cj, { datum: d.datumDoruceni || d.datumVytvoreni || (s && s.datumZalozeni), kdo: d.prijalId || d.zpracovatelId });
      ctx.amd.push(amd(did, "Dokument", d.jid, ev));
      ctx.dokDivs.push(M("div", { TYPE: "dokument", DMDID: did, ADMID: "AMD_" + did }, k.divs));
      return N("Dokument", { ID: did }, [N("EvidencniUdaje", null, [
        N("Identifikace", null, idn(d.jid)),
        N("Popis", null, [N("Nazev", null, d.vec)]),
        N("Evidence", null, [N("EvidencniCislo", null, d.cj), d.poradi ? N("PoradoveCislo", null, String(d.poradi)) : null, N("UrceneCasoveObdobi", null, N("Rok", null, String(rokCj || rok))), N("NazevEvidenceDokumentu", null, "Podací deník (Spisobot)")]),
        N("Jazyky", null, N("Jazyk", null, "ces")),
        N("Puvod", null, puvod),
        N("Trideni", null, [...trideniZnak(), druh ? N("DruhDokumentu", null, [idn(druh.id), N("Nazev", null, druh.nazev)]) : null]),
        vyriz,
        vyrazovani(d, null),
        N("Manipulace", null, [N("AnalogovyDokument", null, ano(analog)), analog && d.fyzickeUmisteni ? N("UkladaciJednotka", null, String(d.fyzickeUmisteni).slice(0, 100)) : null])]),
      k.node]);
    }

    let root, rootId, dmdNode;
    if (kind === "spis") {
      rootId = "SPIS_1";
      const docs = D.docsOf(e.id).slice().sort((a, b) => (a.poradiVeSpisu || a.poradi || 0) - (b.poradiVeSpisu || b.poradi || 0));
      if (!docs.length) throw new Error("Spis " + e.znacka + " neobsahuje žádný dokument.");
      const dokNodes = docs.map((d) => dokument(d, e));
      let rizeniNode = null;
      if (PR) {
        const op = (polozka.rozhodnuti || {});
        const posuz = op.uzivatelId || (e.vyber && e.vyber.posuzovatelId) || st.user().id;
        rizeniNode = N("SkartacniRizeni", null, [
          N("Datum", null, op.datum || (e.vyber && e.vyber.datumVyberu) || st.today()),
          N("SkartacniOperace", null, "trvalé uložení"),
          N("Oduvodneni", null, "Výběr za archiválii v rámci skartačního řízení " + (r.archivId || "(identifikátor archivu zatím nepřidělen)") + ", návrh původce " + r.id + ". Fiktivní modelová data." + (op.odovodneni ? " " + op.odovodneni : "")),
          N("Posuzovatel", null, subjektInterni(posuz))]);
      }
      const num = parseInt((/(\d+)$/.exec(e.znacka) || [])[1], 10);
      const evS = udalosti(e.znacka, { datum: e.datumZalozeni, kdo: e.zpracovatelId }, PR ? [{ ts: ts, kdo: st.user().id, typ: "Export", popis: "Export předávacího balíčku " + objid + " (skartační řízení " + r.id + ").", export: true }] : [{ ts: ts, kdo: st.user().id, typ: "Export", popis: "Export balíčku pro skartační řízení " + objid + " (skartační řízení " + r.id + ").", export: true }]);
      ctx.amd.push(amd(rootId, "Spis", e.jid, evS));
      const analogS = docs.some((d) => d.podoba === "analogova") || !!e.umisteni;
      root = N("Spis", { ID: rootId }, [
        N("EvidencniUdaje", null, [
          N("Identifikace", null, idn(e.jid)),
          N("Popis", null, [N("Nazev", null, e.nazev)]),
          N("Evidence", null, [N("EvidencniCislo", null, e.znacka), isFinite(num) ? N("PoradoveCislo", null, String(num)) : null, N("UrceneCasoveObdobi", null, N("Rok", null, String(U.year(e.datumZalozeni)))), N("NazevEvidenceDokumentu", null, "Evidence spisů (Spisobot)")]),
          N("Puvod", null, N("DatumVytvoreni", null, e.datumZalozeni)),
          N("Trideni", null, [...trideniZnak(), N("MaterskaEntita", null, vecnaSkupina(chain, leaf))]),
          N("VyrizeniUzavreni", null, [N("Datum", null, e.datumVyrizeni || e.datumUzavreni), N("Zpracovatel", null, subjektInterni(e.zpracovatelId))]),
          vyrazovani(e, rizeniNode),
          N("Manipulace", null, [N("AnalogovyDokument", null, ano(analogS)), N("DatumOtevreni", null, e.datumZalozeni), e.datumUzavreni ? N("DatumUzavreni", null, e.datumUzavreni) : null, e.umisteni ? N("Umisteni", null, e.umisteni) : null])]),
        N("Dokumenty", null, dokNodes)]);
    } else {
      rootId = "DOC_1";
      root = dokument(e, e.spisId ? D.spis(e.spisId) : null);
      rootId = "DOC_1";
    }

    /* obálka METS */
    const chainDivs = (inner) => { let acc = inner; for (let i = chain.length - 1; i >= 0; i--) { const id = "VG_" + chain[i].id; acc = M("div", { TYPE: "věcná skupina", DMDID: id, ADMID: "AMD_" + id }, acc); } return acc; };
    const vgAmd = chain.map((v, i) => amd("VG_" + v.id, "VecnaSkupina", v.id, udalosti("§VG:" + v.id, { datum: v.datumOtevreni, kdo: null })));
    const planAmd = amd("PLAN_1", "SpisovyPlan", st.state.plan.id, udalosti("§PLAN", { datum: st.state.plan.platnostOd, kdo: null }));
    const entDiv = kind === "spis" ? M("div", { TYPE: "spis", DMDID: rootId, ADMID: "AMD_" + rootId }, ctx.dokDivs) : ctx.dokDivs[0];
    const label = PR ? D.LABEL_PR : D.LABEL_SR;
    const P = SIP.PUVODCE;
    const mets = M("mets", { "xmlns:mets": SIP.NS.mets, "xmlns:nsesss": SIP.NS.nsesss, "xmlns:tp": SIP.NS.tp, "xmlns:xlink": SIP.NS.xlink, "xmlns:xsi": SIP.NS.xsi, OBJID: objid, LABEL: label }, [
      M("metsHdr", { CREATEDATE: dt(ts), LASTMODDATE: dt(ts) }, [
        M("agent", { ID: "AGENT_ORG", ROLE: "CREATOR", TYPE: "ORGANIZATION" }, [M("name", null, P.nazev), M("note", null, P.id + "; fiktivní modelový původce")]),
        M("agent", { ID: "AGENT_PERSON", ROLE: "CREATOR", TYPE: "INDIVIDUAL" }, [M("name", null, st.user().jmeno), M("note", null, "Uživatel Spisobotu, který balíček vygeneroval.")])]),
      M("dmdSec", { ID: "DMD_1" }, M("mdWrap", { MDTYPE: "OTHER", OTHERMDTYPE: "NSESSS", MDTYPEVERSION: "4.0", MIMETYPE: "text/xml" }, M("xmlData", null, root))),
      planAmd, ...vgAmd, ...ctx.amd,
      PR ? M("fileSec", null, M("fileGrp", null, ctx.files.map((f) => M("file", { ID: f.id, DMDID: f.kid, MIMETYPE: f.mime, CHECKSUMTYPE: "SHA-256", CHECKSUM: f.sha256, SIZE: String(f.velikost), CREATED: dt(ts) }, M("FLocat", { LOCTYPE: "URL", "xlink:type": "simple", "xlink:href": f.href }))))) : null,
      M("structMap", null, M("div", { TYPE: "spisový plán", DMDID: "PLAN_1", ADMID: "AMD_PLAN_1" }, chainDivs(entDiv)))]);
    const xml = xmlDoc(mets, "FIKTIVNÍ MODELOVÁ DATA: balíček vygenerovaný Spisobotem (demo), nejde o skutečný export ani o věcně ověřený balíček.");
    const b = bytesOf(xml);
    return { id: objid, mets: xml, soubory: ctx.soubory, velikostMets: b.length, hash: U.sha256(b), velikostSouboru: ctx.files.reduce((a, f) => a + f.velikost, 0), komponent: ctx.n.komp };
  };

  /* ---------- ZIP (bez komprese) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  SIP.zip = function (files, when) {
    const d = when || new Date();
    const tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const da = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = []; let off = 0;
    files.forEach((f) => {
      const name = bytesOf(f.name), data = f.data, crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, tm, true); lh.setUint16(12, da, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, tm, true); ch.setUint16(14, da, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    });
    const csize = central.reduce((a, x) => a + x.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
    const all = parts.concat(central, [new Uint8Array(end.buffer)]);
    const out = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let p = 0;
    all.forEach((x) => { out.set(x, p); p += x.length; });
    return out;
  };
  const filesOf = (b, prefix) => [{ name: (prefix || "") + "mets.xml", data: bytesOf(b.sip.mets) }].concat((b.sip.soubory || []).map((f) => ({ name: (prefix || "") + f.href, data: bytesOf(f.text) })));
  SIP.maSip = (b) => !!(b && b.sip && b.sip.mets);
  SIP.zipBalicek = (b) => SIP.zip(filesOf(b, ""), st.now());
  SIP.zipBalicky = (list) => SIP.zip(list.filter(SIP.maSip).reduce((a, b) => a.concat(filesOf(b, b.id + "/")), []), st.now());
  SIP.zipSoubor = (s) => String(s).replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  SIP.stahni = (nazev, data) => U.download(nazev, "application/zip", data);

  /* ---------- seznam od archivu (příloha č. 4 VMV 85/2024, nsesss-DA.xsd) ---------- */
  const idSeznamu = (s) => String(s).replace(/[^A-Za-z0-9_-]+/g, "-");
  /* mode: "rozhodnuti" | "prejimka"; ops: { klíč entity: operace } (jen u rozhodnutí) */
  SIP.seznamXml = function (r, mode, ops, hlavicka) {
    const h = hlavicka || {};
    const rok = U.year(st.today());
    const aktivni = r.polozky.filter((p) => !p.mimo);
    const polozky = mode === "rozhodnuti" ? aktivni : aktivni.filter((p) => p.operace === "vybrat za archiválii");
    if (!polozky.length) throw new Error("Pro seznam nejsou k dispozici žádné entity.");
    const c = (/(\d+)$/.exec(r.id) || [, "0"])[1];
    const attrs = {
      "xmlns:nsesss": SIP.NS.nsesss, "xmlns:xsi": SIP.NS.xsi, "xsi:schemaLocation": SIP.NS.nsesss + " https://www.mvcr.cz/nsesss/v4/nsesss-DA.xsd",
      ID: "SEZNAM-" + idSeznamu(r.id) + (mode === "rozhodnuti" ? "-ROZHODNUTI" : "-PREJIMKA"),
      identifikatorArchivu: h.identifikatorArchivu || SIP.ARCHIV.id, identifikatorPuvodce: SIP.PUVODCE.id,
      identifikatorSkartacnihoRizeni: h.skartacniRizeniId || r.archivId || "DEMO-ARCH-" + rok + "/" + U.pad(parseInt(c, 10) || 1, 4)
    };
    if (mode === "prejimka") attrs.identifikatorPrejimky = h.prejimkaId || r.prejimkaId || "PREJ-DEMO-" + rok + "-" + U.pad(parseInt(c, 10) || 1, 2);
    attrs.datumVytvoreni = dt(st.nowIso());
    const entity = polozky.map((p) => {
      const e = D.byKey(p.key); if (!e) throw new Error("Entita " + p.key + " již neexistuje.");
      const ident = e.jid;
      if (mode === "rozhodnuti") {
        const op = (ops && ops[p.key]) || (D.znakOf(e) === "S" ? "zničit" : "vybrat za archiválii");
        return N("EntitaSeznamu", null, [idn(ident), N("Operace", null, op)]);
      }
      const da = p.idDA || "DA-DEMO-" + (U.year(e.datumUzavreni) || rok) + "-" + U.pad(parseInt(U.sha256(ident).slice(0, 6), 16) % 10000, 4);
      return N("EntitaSeznamu", null, [idn(ident), N("IdentifikatorDA", { zdroj: SIP.ARCHIV.zdrojDA }, da)]);
    });
    const xml = xmlDoc(N("Seznam", attrs, entity), mode === "rozhodnuti" ? "UKÁZKA: fiktivní rozhodnutí archivu ve skartačním řízení; nejde o skutečné rozhodnutí archivu." : "UKÁZKA: fiktivní potvrzení přejímky; nejde o skutečné rozhodnutí archivu.");
    return { xml, entit: polozky.length, attrs };
  };
  /* Rozbor XML seznamu: { ok, error, hlavicka, entity: [{ ident, zdroj, typ: "op"|"da", hodnota }] }. Neověřuje proti XSD. */
  SIP.parseSeznam = function (text) {
    const doc = new DOMParser().parseFromString(String(text), "application/xml");
    if (doc.getElementsByTagName("parsererror").length) return { ok: false, error: "XML není dobře utvořené: " + (doc.getElementsByTagName("parsererror")[0].textContent || "").replace(/\s+/g, " ").slice(0, 160) };
    const root = doc.documentElement;
    if (root.localName !== "Seznam" || root.namespaceURI !== SIP.NS.nsesss) return { ok: false, error: "Kořenový prvek musí být nsesss:Seznam (jmenný prostor " + SIP.NS.nsesss + ")." };
    if (!root.getAttribute("ID")) return { ok: false, error: "Chybí povinný atribut ID prvku Seznam." };
    if (!root.getAttribute("datumVytvoreni")) return { ok: false, error: "Chybí povinný atribut datumVytvoreni prvku Seznam." };
    const entity = [], chyby = [];
    Array.from(root.children).forEach((c, i) => {
      if (c.localName !== "EntitaSeznamu") { chyby.push("Neočekávaný prvek " + c.localName + " na pozici " + (i + 1) + "."); return; }
      const id = Array.from(c.children).find((x) => x.localName === "Identifikator");
      const op = Array.from(c.children).filter((x) => x.localName === "Operace");
      const da = Array.from(c.children).filter((x) => x.localName === "IdentifikatorDA");
      const ident = id ? id.textContent.trim() : "";
      if (!ident) { chyby.push("Entita " + (i + 1) + ": chybí Identifikator."); return; }
      if (op.length + da.length !== 1) { chyby.push(ident + ": musí obsahovat právě jeden z prvků Operace a IdentifikatorDA."); return; }
      entity.push({ ident, zdroj: id.getAttribute("zdroj") || "", typ: op.length ? "op" : "da", hodnota: (op.length ? op[0] : da[0]).textContent.trim() });
    });
    if (chyby.length) return { ok: false, error: chyby.join(" ") };
    if (!entity.length) return { ok: false, error: "Seznam neobsahuje žádnou entitu." };
    return { ok: true, entity, hlavicka: { identifikatorArchivu: root.getAttribute("identifikatorArchivu") || "", identifikatorPuvodce: root.getAttribute("identifikatorPuvodce") || "", skartacniRizeniId: root.getAttribute("identifikatorSkartacnihoRizeni") || "", prejimkaId: root.getAttribute("identifikatorPrejimky") || "" } };
  };
})(window.ESSL = window.ESSL || {});
