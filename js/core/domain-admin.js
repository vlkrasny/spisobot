/* Doménová logika Administrace: uživatelé a role, spisové uzly, číselníky, nastavení systému a integrace. */
(function (E) {
  "use strict";
  const U = E.util, st = E.store, D = E.domain, R = E.rbac;
  const ok = D.ok, fail = D.fail;
  const S = () => st.state;

  D.ROLES = [
    { id: "zpracovatel", nazev: "Zpracovatel", popis: "Vyřizování dokumentů a spisů v uzlu" },
    { id: "podatelna", nazev: "Podatelna", popis: "Příjem, evidence a rozdělování zásilek" },
    { id: "spravce", nazev: "Správce spisové služby", popis: "Konfigurace spisového plánu a uzlů" },
    { id: "posuzovatel", nazev: "Posuzovatel skartační operace", popis: "Schvalování skartačních návrhů a výběru" },
    { id: "pracovnik_spisovny", nazev: "Pracovník spisovny", popis: "Přebírání spisů do spisovny a jejich fyzické umístění" }
  ];
  const ROLE_IDS = D.ROLES.map((r) => r.id);
  const guard = () => (R.can("admin.manage") ? null : fail(R.denyReason("admin.manage")));
  const sortRoles = (arr) => ROLE_IDS.filter((r) => arr.indexOf(r) >= 0);
  const rolesOf = (u) => u.roles || [u.role];
  D.rolesOf = rolesOf;
  D.uzivatelAktivni = (u) => u.stav !== "neaktivni";
  const roleNames = (arr) => sortRoles(arr).map((r) => st.roleName(r)).join(", ") || "žádná role";

  /* ============ uživatelé ============ */
  D.agendaUzivatele = function (id) {
    const docs = S().docs.filter((d) => d.zpracovatelId === id && (d.stav === "otevrena" || d.stav === "vyrizena") && !d.spisId).length;
    const spisy = S().spisy.filter((s) => s.zpracovatelId === id && (s.stav === "otevrena" || s.stav === "vyrizena")).length;
    return { docs, spisy, celkem: docs + spisy };
  };
  D.loginNavrh = function (jmeno) {
    const w = String(jmeno || "").trim().split(/\s+/).filter((x) => x && !/\.$/.test(x) && !/^(ph\.?d|csc|dis)$/i.test(x));
    if (w.length < 2) return "";
    const f = (s) => U.fold(s).replace(/[^a-z0-9]/g, "");
    return f(w[w.length - 1]) + "." + f(w[0]).slice(0, 1);
  };
  D.validujUzivatele = function (f, id) {
    const e = {};
    const jmeno = String(f.jmeno || "").trim(), email = String(f.email || "").trim(), login = String(f.login || "").trim();
    if (jmeno.length < 3 || jmeno.indexOf(" ") < 0) e.jmeno = "Zadejte jméno a příjmení.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.email = "Zadejte platnou e-mailovou adresu.";
    else if (S().users.some((u) => u.id !== id && u.email.toLowerCase() === email.toLowerCase())) e.email = "Uživatel s tímto e-mailem již existuje.";
    if (!/^[a-z0-9._-]{3,}$/.test(login)) e.login = "Login smí obsahovat malá písmena bez diakritiky, číslice, tečku, pomlčku nebo podtržítko (nejméně 3 znaky).";
    else if (S().users.some((u) => u.id !== id && u.login === login)) e.login = "Tento login je již obsazen.";
    if (!f.uzel || !S().uzly.some((x) => x.nazev === f.uzel)) e.uzel = "Vyberte spisový uzel.";
    return e;
  };
  D.vytvorUzivatele = function (f) {
    const g = guard(); if (g) return g;
    const e = D.validujUzivatele(f);
    if (Object.keys(e).length) return fail(Object.values(e)[0], { chyby: e });
    const roles = sortRoles(f.roles || []);
    if (!roles.length) return fail("Přidělte uživateli alespoň jednu roli.", { chyby: { roles: "Přidělte alespoň jednu roli." } });
    const n = S().users.reduce((m, u) => Math.max(m, parseInt(String(u.id).replace(/\D/g, ""), 10) || 0), 0) + 1;
    const u = { id: "u" + n, jmeno: f.jmeno.trim(), role: roles[0], roles, uzel: f.uzel, email: f.email.trim(), login: f.login.trim(), posledniPrihlaseni: null, stav: "aktivni", vytvoreno: st.today() };
    S().users.push(u);
    st.log("Konfigurace", "Administrace", "Založen uživatel " + u.jmeno + " (" + u.login + "), role: " + roleNames(roles) + ", uzel " + u.uzel + ".");
    st.commit();
    return ok({ uzivatel: u });
  };
  D.upravUzivatele = function (id, f) {
    const g = guard(); if (g) return g;
    const u = st.idx.users[id];
    if (!u) return fail("Uživatel nebyl nalezen.");
    const e = D.validujUzivatele(f, id);
    if (Object.keys(e).length) return fail(Object.values(e)[0], { chyby: e });
    const aktivni = f.stav !== "neaktivni";
    if (!aktivni && D.uzivatelAktivni(u)) {
      if (st.user().id === u.id) return fail("Nelze deaktivovat uživatele, pod kterým právě pracujete.", { chyby: { stav: "Nelze deaktivovat aktuálně přihlášeného uživatele." } });
      const a = D.agendaUzivatele(id);
      if (a.celkem) return fail("Uživatel má nevyřízenou agendu (" + a.celkem + "). Nejprve ji předejte jinému zpracovateli.", { chyby: { stav: "Uživatel má nevyřízenou agendu (" + a.celkem + ")." } });
      const kriticke = rolesOf(u).filter((r) => (r === "spravce" || r === "posuzovatel") && !S().users.some((x) => x.id !== id && D.uzivatelAktivni(x) && rolesOf(x).indexOf(r) >= 0));
      if (kriticke.length) return fail("Nelze deaktivovat posledního držitele role „" + st.roleName(kriticke[0]) + "“.", { chyby: { stav: "Poslední držitel role „" + st.roleName(kriticke[0]) + "“." } });
    }
    const zmeny = [];
    if (u.jmeno !== f.jmeno.trim()) zmeny.push("jméno");
    if (u.email !== f.email.trim()) zmeny.push("e-mail");
    if (u.login !== f.login.trim()) zmeny.push("login");
    if (u.uzel !== f.uzel) zmeny.push("uzel (" + u.uzel + " → " + f.uzel + ")");
    if (D.uzivatelAktivni(u) !== aktivni) zmeny.push(aktivni ? "účet aktivován" : "účet deaktivován");
    Object.assign(u, { jmeno: f.jmeno.trim(), email: f.email.trim(), login: f.login.trim(), uzel: f.uzel, stav: aktivni ? "aktivni" : "neaktivni" });
    if (zmeny.length) { st.log("Konfigurace", "Administrace", "Upraven uživatel " + u.jmeno + ": " + zmeny.join(", ") + "."); }
    st.commit();
    return ok({ uzivatel: u, zmeny });
  };
  D.nastavRole = function (id, roles) {
    const g = guard(); if (g) return g;
    const u = st.idx.users[id];
    if (!u) return fail("Uživatel nebyl nalezen.");
    roles = sortRoles(roles || []);
    if (!roles.length) return fail("Přidělte uživateli alespoň jednu roli.");
    const stare = rolesOf(u);
    if (D.uzivatelAktivni(u)) {
      const ztracene = stare.filter((r) => roles.indexOf(r) < 0 && (r === "spravce" || r === "posuzovatel"));
      for (const r of ztracene) {
        if (!S().users.some((x) => x.id !== id && D.uzivatelAktivni(x) && rolesOf(x).indexOf(r) >= 0)) return fail("Roli „" + st.roleName(r) + "“ musí mít v systému alespoň jeden aktivní uživatel.");
      }
      if (u.id === st.user().id && E.rbac.hasRole("spravce") && stare.indexOf("spravce") >= 0 && roles.indexOf("spravce") < 0) return fail("Nemůžete si odebrat roli Správce spisové služby, pod kterou právě pracujete.");
    }
    if (stare.join() === roles.join()) return ok({ beze_zmeny: true });
    u.roles = roles;
    if (roles.indexOf(u.role) < 0) u.role = roles[0];
    st.log("Konfigurace", "Administrace", "Změněna oprávnění uživatele " + u.jmeno + ": " + roleNames(stare) + " → " + roleNames(roles) + ".");
    st.commit();
    return ok({ uzivatel: u });
  };

  /* ============ spisové uzly ============ */
  D.uzelPocty = function (nazev) {
    return { uzivatele: S().users.filter((u) => u.uzel === nazev && D.uzivatelAktivni(u)).length, spisy: S().spisy.filter((s) => s.uzel === nazev).length };
  };
  D.vytvorUzel = function (f) {
    const g = guard(); if (g) return g;
    const nazev = String(f.nazev || "").trim();
    if (nazev.length < 3) return fail("Zadejte název uzlu.");
    if (S().uzly.some((x) => x.nazev.toLowerCase() === nazev.toLowerCase())) return fail("Spisový uzel s tímto názvem již existuje.");
    const n = S().uzly.reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ""), 10) || 0), 0) + 1;
    const u = { id: "uz" + n, nazev, vedouci: String(f.vedouci || "").trim(), popis: String(f.popis || "").trim(), aktivni: true };
    S().uzly.push(u);
    st.log("Konfigurace", "Administrace", "Založen spisový uzel „" + nazev + "“.");
    st.commit();
    return ok({ uzel: u });
  };
  D.upravUzel = function (id, f) {
    const g = guard(); if (g) return g;
    const u = S().uzly.find((x) => x.id === id);
    if (!u) return fail("Spisový uzel nebyl nalezen.");
    const aktivni = f.aktivni !== false;
    if (!aktivni && u.aktivni) {
      const p = D.uzelPocty(u.nazev);
      if (p.uzivatele) return fail("V uzlu jsou aktivní uživatelé (" + p.uzivatele + "). Nejprve je přeřaďte.");
    }
    const zmeny = [];
    if (u.vedouci !== (f.vedouci || "").trim()) zmeny.push("vedoucí");
    if (u.popis !== (f.popis || "").trim()) zmeny.push("popis");
    if (u.aktivni !== aktivni) zmeny.push(aktivni ? "uzel aktivován" : "uzel uzavřen");
    u.vedouci = (f.vedouci || "").trim(); u.popis = (f.popis || "").trim(); u.aktivni = aktivni;
    if (zmeny.length) st.log("Konfigurace", "Administrace", "Upraven spisový uzel „" + u.nazev + "“: " + zmeny.join(", ") + ".");
    st.commit();
    return ok({ uzel: u });
  };

  /* ============ číselníky ============ */
  D.ciselnik = (id) => S().ciselniky.find((c) => c.id === id);
  D.ciselnikPridej = function (id, f) {
    const g = guard(); if (g) return g;
    const c = D.ciselnik(id);
    if (!c) return fail("Číselník nebyl nalezen.");
    if (!c.editovatelny) return fail("Číselník spravuje " + (c.zdroj === "NSESSS" ? "standard NSESSS" : "výrobce systému") + " a nelze jej upravovat.");
    const kod = String(f.kod || "").trim(), nazev = String(f.nazev || "").trim();
    if (!kod || !nazev) return fail("Vyplňte kód i název položky.");
    if (c.polozky.some((p) => p.kod.toLowerCase() === kod.toLowerCase())) return fail("Položka s kódem „" + kod + "“ již v číselníku existuje.");
    c.polozky.push({ kod, nazev, aktivni: true });
    c.aktualizace = st.today();
    st.log("Konfigurace", "Administrace", "Číselník „" + c.nazev + "“: přidána položka „" + nazev + "“ (" + kod + ").");
    st.commit();
    return ok({});
  };
  D.ciselnikPolozka = function (id, kod, aktivni) {
    const g = guard(); if (g) return g;
    const c = D.ciselnik(id);
    if (!c) return fail("Číselník nebyl nalezen.");
    if (!c.editovatelny) return fail("Číselník nelze upravovat.");
    const p = c.polozky.find((x) => x.kod === kod);
    if (!p) return fail("Položka nebyla nalezena.");
    if (!aktivni && c.polozky.filter((x) => x.aktivni && x !== p).length === 0) return fail("V číselníku musí zůstat alespoň jedna aktivní položka.");
    p.aktivni = !!aktivni;
    c.aktualizace = st.today();
    st.log("Konfigurace", "Administrace", "Číselník „" + c.nazev + "“: položka „" + p.nazev + "“ " + (aktivni ? "aktivována" : "deaktivována") + ".");
    st.commit();
    return ok({});
  };

  /* ============ nastavení a integrace ============ */
  D.FORMATY = ["PDF/A-1a", "PDF/A-2b", "PDF", "XML", "ISDOC", "ISDOCX", "ZFO", "DOCX", "XLSX", "ZIP", "EML", "ODT", "JPEG", "PNG", "TXT"];
  D.ulozNastaveni = function (f) {
    const g = guard(); if (g) return g;
    const max = parseInt(f.maxVelikostMB, 10);
    if (!(max >= 1 && max <= 200)) return fail("Maximální velikost souboru musí být celé číslo 1 až 200 MB.");
    const fm = D.FORMATY.filter((x) => (f.formaty || []).indexOf(x) >= 0);
    if (fm.indexOf("PDF/A-1a") < 0 && fm.indexOf("PDF/A-2b") < 0) return fail("Mezi přijímanými formáty musí být alespoň jeden výstupní formát PDF/A.");
    const n = S().nastaveni;
    const zmeny = [];
    if (n.maxVelikostMB !== max) zmeny.push("limit velikosti " + n.maxVelikostMB + " → " + max + " MB");
    if (n.prijimaneFormaty.join() !== fm.join()) zmeny.push("přijímané formáty (" + fm.length + ")");
    n.maxVelikostMB = max; n.prijimaneFormaty = fm;
    if (zmeny.length) st.log("Konfigurace", "Administrace", "Změna systémových parametrů: " + zmeny.join(", ") + ".");
    st.commit();
    return ok({ zmeny });
  };
  D.testIntegrace = function (key) {
    const g = guard(); if (g) return g;
    const i = S().integrace[key];
    if (!i) return fail("Neznámá integrace.");
    i.stav = "online"; i.posledniSpojeni = st.nowIso();
    st.log("Konfigurace", "Administrace", "Test spojení: " + i.nazev + " – odpověď v pořádku (simulace).");
    st.commit();
    return ok({ integrace: i });
  };
  D.certifikatDny = (key) => U.diffDays(st.today(), S().integrace[key].certifikatDo);
  D.exportKonfigurace = function () {
    const s = S();
    return JSON.stringify({
      vygenerovano: st.nowIso(), system: "Spisobot (demo) v4.2",
      uzivatele: s.users.map((u) => ({ id: u.id, jmeno: u.jmeno, email: u.email, login: u.login, uzel: u.uzel, role: rolesOf(u), stav: u.stav })),
      spisoveUzly: s.uzly, ciselniky: s.ciselniky.map((c) => ({ id: c.id, nazev: c.nazev, zdroj: c.zdroj, aktualizace: c.aktualizace, polozky: c.polozky })),
      nastaveni: s.nastaveni,
      integrace: Object.keys(s.integrace).map((k) => ({ id: k, nazev: s.integrace[k].nazev, stav: s.integrace[k].stav, certifikatDo: s.integrace[k].certifikatDo }))
    }, null, 2);
  };
})(window.ESSL = window.ESSL || {});
