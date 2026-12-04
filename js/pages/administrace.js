/* Administrace: uživatelé a role, spisové uzly, číselníky, systémové parametry a integrace (ISDS, ROB/ROS, časové razítko). */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);

  const ui = { tab: "uziv", sel: null, q: "", role: "", stav: "", cis: null, cisQ: "" };

  const initials = (jmeno) => {
    const w = String(jmeno).trim().split(/\s+/).filter((x) => x && !/\.$/.test(x));
    if (!w.length) return "?";
    return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
  };
  const stavBadge = (u) => (D.uzivatelAktivni(u) ? h("span", { class: "badge b-ok" }, "Aktivní") : h("span", { class: "badge b-danger" }, "Neaktivní"));
  const roleChip = (r) => h("span", { class: "chip role-chip role-" + r }, st.roleName(r));
  const iconBox = (name) => h("div", { class: "avatar-sm kpi-ic" }, ic(name));
  const act = (r, msg) => { if (UI.result(r, msg)) { C.reload(); return true; } return false; };

  /* ---------- dialog uživatele (nový / úprava) ---------- */
  function userDialog(u) {
    const novy = !u;
    const jmeno = UI.input({ value: u ? u.jmeno : "", placeholder: "Např. Ing. Jan Novák", autocomplete: "off" });
    const email = UI.input({ type: "email", value: u ? u.email : "", placeholder: "jmeno@urad.cz", autocomplete: "off" });
    const login = UI.input({ value: u ? u.login : "", placeholder: "novak.j", autocomplete: "off" });
    let loginTouched = !novy;
    login.addEventListener("input", () => { loginTouched = true; });
    jmeno.addEventListener("input", () => { if (!loginTouched) login.value = D.loginNavrh(jmeno.value); });
    const aktivniUzly = st.state.uzly.filter((x) => x.aktivni || (u && x.nazev === u.uzel));
    const uzel = UI.select([{ v: "", l: "Vyberte spisový uzel…" }].concat(aktivniUzly.map((x) => ({ v: x.nazev, l: x.nazev }))), u ? u.uzel : "");
    const stavSel = UI.select([{ v: "aktivni", l: "Aktivní" }, { v: "neaktivni", l: "Neaktivní" }], u ? (u.stav || "aktivni") : "aktivni");
    const errs = { jmeno: UI.errBox(), email: UI.errBox(), login: UI.errBox(), uzel: UI.errBox(), stav: UI.errBox(), roles: UI.errBox() };
    const ctl = { jmeno, email, login, uzel, stav: stavSel };
    const roleBoxes = D.ROLES.map((r) => ({ r, c: UI.check(r.nazev + " – " + r.popis, { checked: r.id === "zpracovatel" }) }));
    const body = h("div", { class: "stack", style: { gap: "var(--sp-md)" } },
      UI.field("Jméno a příjmení", jmeno, { req: true, err: errs.jmeno }),
      h("div", { class: "form-grid" }, UI.field("E-mail", email, { req: true, err: errs.email }), UI.field("Přihlašovací jméno (login)", login, { req: true, err: errs.login, help: novy ? "Navrhne se z jména, lze upravit." : "" })),
      UI.field("Spisový uzel", uzel, { req: true, err: errs.uzel }),
      novy ? h("div", { class: "field" }, h("div", { class: "lbl" }, "Role ", h("span", { class: "req" }, "*")), h("div", { class: "stack", style: { gap: "8px" } }, roleBoxes.map((b) => b.c)), errs.roles) : UI.field("Stav účtu", stavSel, { err: errs.stav }));
    UI.modal({ title: novy ? "Nový uživatel" : "Upravit uživatele", body,
      buttons: [{ label: "Zrušit", value: null }, { label: novy ? "Založit uživatele" : "Uložit změny", kind: "primary", icon: "save", onClick: () => {
        Object.keys(errs).forEach((k) => { errs[k].textContent = ""; if (ctl[k]) ctl[k].removeAttribute("aria-invalid"); });
        const f = { jmeno: jmeno.value, email: email.value, login: login.value, uzel: uzel.value, stav: stavSel.value, roles: roleBoxes.filter((b) => b.c.querySelector("input").checked).map((b) => b.r.id) };
        const r = novy ? D.vytvorUzivatele(f) : D.upravUzivatele(u.id, f);
        if (!r.ok) {
          const ch = r.chyby || {};
          if (!Object.keys(ch).length) { UI.toast(r.error, "err"); return false; }
          Object.keys(ch).forEach((k) => { if (errs[k]) errs[k].textContent = ch[k]; if (ctl[k]) ctl[k].setAttribute("aria-invalid", "true"); });
          const first = Object.keys(ch).find((k) => ctl[k]); if (first) ctl[first].focus();
          return false;
        }
        if (novy) ui.sel = r.uzivatel.id;
        UI.toast(novy ? "Uživatel " + r.uzivatel.jmeno + " byl založen." : "Změny uživatele byly uloženy.", "ok");
        C.reload();
      } }] });
  }

  /* ---------- záložka: uživatelé a role ---------- */
  function tabUzivatele(can, why) {
    const users = st.state.users;
    if (!ui.sel || !st.idx.users[ui.sel]) ui.sel = users[0].id;
    const q = h("div", { class: "input-icon" }, ic("search"), h("input", { class: "input", type: "search", id: "adm-q", placeholder: "Jméno, e-mail, login nebo spisový uzel…", value: ui.q, "aria-label": "Vyhledat uživatele", oninput: (e) => { ui.q = e.target.value; apply(); } }));
    const roleSel = UI.select([{ v: "", l: "Všechny role" }].concat(D.ROLES.map((r) => ({ v: r.id, l: r.nazev }))), ui.role, { "aria-label": "Filtrovat podle role", onchange: (e) => { ui.role = e.target.value; apply(); } });
    const stavSel = UI.select([{ v: "", l: "Všechny stavy" }, { v: "aktivni", l: "Aktivní" }, { v: "neaktivni", l: "Neaktivní" }], ui.stav, { "aria-label": "Stav účtu", onchange: (e) => { ui.stav = e.target.value; apply(); } });
    const count = h("span", { class: "muted body-sm", "aria-live": "polite" });
    const detailBox = h("aside", { class: "card card-pad stack", "aria-label": "Detail oprávnění vybraného uživatele", style: { gap: "var(--sp-lg)" } });
    let tbl;
    const sel = (id, focus) => { ui.sel = id; tbl.redraw(); drawDetail(); if (focus) { const sw = detailBox.querySelector("input.sw-input"); if (sw) { sw.focus(); detailBox.scrollIntoView({ block: "nearest", behavior: "smooth" }); } } };
    tbl = UI.table({ rows: [], pageSize: 8, caption: "Uživatelé", rowKey: (u) => u.id, onRow: (u) => sel(u.id), rowClass: (u) => (u.id === ui.sel ? "sel" : ""), empty: { text: "Žádný uživatel neodpovídá filtru.", icon: "users" }, columns: [
      { key: "jmeno", label: "Jméno a příjmení", cls: "nowrap", render: (u) => h("span", { style: { fontWeight: 600 } }, u.jmeno) },
      { key: "email", label: "E-mail / Login", cls: "nowrap", render: (u) => h("div", null, h("div", null, u.email), h("div", { class: "muted body-sm" }, u.login)) },
      { key: "uzel", label: "Spisový uzel", cls: "nowrap" },
      { key: "role", label: "Přiřazené role", sort: false, render: (u) => h("div", { class: "row", style: { gap: "4px" } }, D.rolesOf(u).map(roleChip)) },
      { key: "posl", label: "Poslední přihlášení", val: (u) => u.posledniPrihlaseni || "", render: (u) => h("span", { class: "nowrap muted" }, u.posledniPrihlaseni ? U.fmtDateTime(u.posledniPrihlaseni) : "nikdy") },
      { key: "stav", label: "Stav", val: (u) => (D.uzivatelAktivni(u) ? "a" : "n"), render: stavBadge },
      { key: "akce", label: "Akce", sort: false, thCls: "right", cls: "right", render: (u) => h("div", { class: "row", style: { gap: "4px", justifyContent: "flex-end", flexWrap: "nowrap" } }, UI.btn("Upravit", { sm: true, disabled: !can, title: why, onClick: () => userDialog(u) }), UI.btn("Oprávnění", { sm: true, onClick: () => sel(u.id, true) })) }
    ] });
    function filtered() {
      const f = U.fold(ui.q);
      return users.filter((u) => (!f || U.fold(u.jmeno + " " + u.email + " " + u.login + " " + u.uzel).indexOf(f) >= 0) && (!ui.role || D.rolesOf(u).indexOf(ui.role) >= 0) && (!ui.stav || (u.stav || "aktivni") === ui.stav));
    }
    function apply() { const r = filtered(); tbl.setRows(r); count.textContent = "Zobrazeno " + r.length + " z " + users.length + " uživatelů"; }

    function drawDetail() {
      const u = st.idx.users[ui.sel];
      U.clear(detailBox);
      if (!u) return;
      const draft = new Set(D.rolesOf(u));
      const fb = h("div", { class: "save-feedback", role: "status", "aria-live": "polite", hidden: true }, ic("checkCircle"), h("span", null, "Oprávnění byla úspěšně uložena."));
      const aa = D.agendaUzivatele(u.id);
      const rows = D.ROLES.map((r) => {
        const inp = h("input", { type: "checkbox", class: "sw-input", role: "switch", checked: draft.has(r.id), disabled: !can, "aria-label": r.nazev, onchange: (e) => { if (e.target.checked) draft.add(r.id); else draft.delete(r.id); fb.hidden = true; } });
        return h("label", { class: "switch-row" + (can ? "" : " off"), title: why }, h("div", { class: "grow" }, h("div", { style: { fontWeight: 600 } }, r.nazev), h("div", { class: "muted body-sm" }, r.popis)), inp, h("span", { class: "sw", "aria-hidden": "true" }));
      });
      detailBox.append(
        h("div", { class: "row between", style: { flexWrap: "nowrap", alignItems: "flex-start" } },
          h("div", { class: "row", style: { flexWrap: "nowrap", minWidth: 0 } }, h("div", { class: "avatar-lg", "aria-hidden": "true" }, initials(u.jmeno)), h("div", { style: { minWidth: 0 } }, h("div", { class: "eyebrow" }, "Detail uživatele"), h("h3", { class: "h-md trunc" }, u.jmeno), h("div", { class: "muted body-sm trunc" }, u.email))),
          stavBadge(u)),
        h("div", { class: "tile stack", style: { gap: "6px" } },
          h("div", { class: "row between" }, h("span", { class: "muted" }, "Spisový uzel"), h("span", { style: { textAlign: "right" } }, u.uzel)),
          h("div", { class: "row between" }, h("span", { class: "muted" }, "Poslední přihlášení"), h("span", null, u.posledniPrihlaseni ? U.fmtDateTime(u.posledniPrihlaseni) : "nikdy")),
          h("div", { class: "row between" }, h("span", { class: "muted" }, "Přidělená agenda"), h("span", null, aa.celkem ? aa.docs + " dok., " + aa.spisy + " spisů" : "žádná"))),
        h("div", { class: "stack", style: { gap: "var(--sp-sm)" } }, h("div", { class: "row between" }, h("h4", { class: "label-lg" }, "Role"), h("span", { class: "muted body-sm" }, "NSESSS")), h("div", { class: "stack", style: { gap: "var(--sp-xs)" } }, rows)),
        h("div", { class: "stack", style: { gap: "var(--sp-sm)" } },
          UI.btn("Uložit oprávnění", { icon: "save", kind: "primary", block: true, disabled: !can, title: why, onClick: () => { const r = D.nastavRole(u.id, Array.from(draft)); if (!r.ok) { UI.toast(r.error, "err"); drawDetail(); return; } if (r.beze_zmeny) { UI.toast("Oprávnění se nezměnila.", "info"); return; } UI.toast("Oprávnění uživatele " + u.jmeno + " byla uložena.", "ok"); tbl.redraw(); drawDetail(); const f2 = detailBox.querySelector(".save-feedback"); if (f2) f2.hidden = false; } }),
          fb));
    }
    apply(); drawDetail();
    return h("div", { class: "stack", style: { gap: "var(--gutter)" } },
      h("div", { class: "card" }, h("div", { class: "filters", style: { padding: "var(--sp-lg)" } }, UI.field("Vyhledat uživatele", q), UI.field("Filtrovat podle role", roleSel), UI.field("Stav účtu", stavSel))),
      h("div", { class: "split wide-left" }, h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("users"), "Seznam uživatelů"), count), tbl.el), detailBox));
  }

  /* ---------- záložka: spisové uzly ---------- */
  function uzelDialog(u) {
    const novy = !u;
    const nazev = UI.input({ value: u ? u.nazev : "", placeholder: "Např. Odbor kontroly", disabled: !novy });
    const ved = UI.input({ value: u ? u.vedouci : "", placeholder: "Jméno vedoucího pracovníka" });
    const pop = UI.input({ value: u ? u.popis : "", placeholder: "Stručný popis agendy" });
    const stavSel = UI.select([{ v: "1", l: "Aktivní" }, { v: "0", l: "Uzavřený" }], u && !u.aktivni ? "0" : "1");
    const err = UI.errBox();
    UI.modal({ title: novy ? "Nový spisový uzel" : "Upravit spisový uzel", body: h("div", { class: "stack", style: { gap: "var(--sp-md)" } },
      UI.field("Název uzlu", nazev, { req: true, help: novy ? "" : "Název uzlu nelze změnit, je uložen u spisů a uživatelů." }), UI.field("Vedoucí pracovník", ved), UI.field("Popis", pop), novy ? null : UI.field("Stav", stavSel), err),
      buttons: [{ label: "Zrušit", value: null }, { label: novy ? "Založit uzel" : "Uložit změny", kind: "primary", icon: "save", onClick: () => {
        const r = novy ? D.vytvorUzel({ nazev: nazev.value, vedouci: ved.value, popis: pop.value }) : D.upravUzel(u.id, { vedouci: ved.value, popis: pop.value, aktivni: stavSel.value === "1" });
        if (!r.ok) { err.textContent = r.error; return false; }
        UI.toast(novy ? "Spisový uzel byl založen." : "Změny uzlu byly uloženy.", "ok"); C.reload();
      } }] });
  }
  function tabUzly(can, why) {
    const rows = st.state.uzly.slice();
    const tbl = UI.table({ rows, pageSize: 12, caption: "Spisové uzly", rowKey: (x) => x.id, columns: [
      { key: "nazev", label: "Spisový uzel", render: (x) => h("span", { style: { fontWeight: 600 } }, x.nazev) },
      { key: "vedouci", label: "Vedoucí pracovník", render: (x) => x.vedouci || "–" },
      { key: "popis", label: "Popis", render: (x) => h("span", { class: "muted" }, x.popis || "–") },
      { key: "u", label: "Aktivní uživatelé", val: (x) => D.uzelPocty(x.nazev).uzivatele, cls: "right", thCls: "right" },
      { key: "s", label: "Spisů", val: (x) => D.uzelPocty(x.nazev).spisy, cls: "right", thCls: "right" },
      { key: "stav", label: "Stav", val: (x) => (x.aktivni ? "a" : "n"), render: (x) => h("span", { class: "badge " + (x.aktivni ? "b-ok" : "b-closed") }, x.aktivni ? "Aktivní" : "Uzavřený") },
      { key: "akce", label: "Akce", sort: false, thCls: "right", cls: "right", render: (x) => UI.btn("Upravit", { sm: true, disabled: !can, title: why, onClick: () => uzelDialog(x) }) }
    ] });
    const act1 = st.state.uzly.filter((x) => x.aktivni).length;
    return h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("network"), "Spisové uzly organizace", h("span", { class: "chip" }, act1 + " aktivních")), UI.btn("Nový uzel", { icon: "plus", kind: "primary", sm: true, disabled: !can, title: why, onClick: () => uzelDialog(null) })),
      h("div", { class: "card-pad muted body-sm" }, "Spisový uzel je organizační útvar, ke kterému se přiřazují uživatelé a spisy. Uzel s aktivními uživateli nelze uzavřít."), tbl.el);
  }

  /* ---------- záložka: číselníky ---------- */
  function tabCiselniky(can, why) {
    const list = st.state.ciselniky;
    if (!ui.cis || !D.ciselnik(ui.cis)) ui.cis = list[0].id;
    const detailBox = h("section", { class: "card" });
    let tbl;
    const sel = (id) => { ui.cis = id; tbl.redraw(); drawDetail(); };
    tbl = UI.table({ rows: list, pageSize: 10, caption: "Číselníky", rowKey: (c) => c.id, onRow: (c) => sel(c.id), rowClass: (c) => (c.id === ui.cis ? "sel" : ""), columns: [
      { key: "nazev", label: "Číselník", render: (c) => h("span", { style: { fontWeight: 600 } }, c.nazev) },
      { key: "zdroj", label: "Správce", render: (c) => h("span", { class: "chip" }, c.zdroj === "NSESSS" ? "NSESSS" : "Úřad") },
      { key: "n", label: "Položek", val: (c) => c.polozky.length, cls: "right", thCls: "right" },
      { key: "akt", label: "Aktualizace", val: (c) => c.aktualizace, render: (c) => h("span", { class: "nowrap muted" }, U.fmtDate(c.aktualizace)) }
    ] });
    function drawDetail() {
      const c = D.ciselnik(ui.cis);
      U.clear(detailBox);
      const edit = c.editovatelny && can;
      const kod = UI.input({ placeholder: "Kód", "aria-label": "Kód nové položky", style: { maxWidth: "120px" } });
      const naz = UI.input({ placeholder: "Název položky", "aria-label": "Název nové položky" });
      const items = UI.table({ rows: c.polozky, noPager: true, caption: "Položky číselníku " + c.nazev, rowKey: (p) => p.kod, columns: [
        { key: "kod", label: "Kód", render: (p) => h("span", { class: "mono" }, p.kod) },
        { key: "nazev", label: "Název" },
        { key: "aktivni", label: "Stav", val: (p) => (p.aktivni ? "a" : "n"), render: (p) => h("span", { class: "badge plain " + (p.aktivni ? "b-ok" : "b-closed") }, p.aktivni ? "Aktivní" : "Neaktivní") },
        { key: "akce", label: "", sort: false, cls: "right", render: (p) => (c.editovatelny ? UI.btn(p.aktivni ? "Deaktivovat" : "Aktivovat", { sm: true, disabled: !can, title: why, onClick: () => act(D.ciselnikPolozka(c.id, p.kod, !p.aktivni), "Položka byla " + (p.aktivni ? "deaktivována." : "aktivována.")) }) : null) }
      ] });
      detailBox.append(
        h("div", { class: "card-pad stack", style: { gap: "var(--sp-sm)" } }, h("div", { class: "row" }, h("span", { class: "chip" }, c.zdroj === "NSESSS" ? "Spravuje NSESSS" : "Spravuje úřad"), c.editovatelny ? h("span", { class: "badge b-ok plain" }, "Lze upravovat") : h("span", { class: "badge b-closed plain" }, ic("lock"), "Jen ke čtení")), h("h2", { class: "h-md" }, c.nazev), h("div", { class: "muted body-sm" }, c.popis + " Poslední aktualizace " + U.fmtDate(c.aktualizace) + ".")),
        items.el,
        c.editovatelny ? h("div", { class: "card-pad row", style: { alignItems: "flex-end" } }, h("div", { class: "field" }, h("label", null, "Kód"), kod), h("div", { class: "field grow" }, h("label", null, "Název"), naz), UI.btn("Přidat položku", { icon: "plus", kind: "primary", disabled: !edit, title: why, onClick: () => { if (act(D.ciselnikPridej(c.id, { kod: kod.value, nazev: naz.value }), "Položka byla přidána.")) return; naz.focus(); } }))
          : h("div", { class: "card-pad" }, h("div", { class: "note" }, ic("info"), h("div", null, c.zdroj === "NSESSS" ? "Obsah číselníku je dán standardem NSESSS (VMV č. 85/2024) a v systému jej nelze měnit." : "Číselník je součástí systému a nelze jej měnit."))));
    }
    drawDetail();
    return h("div", { class: "split" }, h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("list"), "Systémové číselníky", h("span", { class: "chip" }, list.length))), tbl.el), detailBox);
  }

  /* ---------- záložka: systém a integrace ---------- */
  function tabSystem(can, why) {
    const I = st.state.integrace;
    const cards = Object.keys(I).map((k) => {
      const i = I[k];
      const dny = D.certifikatDny(k);
      const btn = UI.btn("Otestovat spojení", { sm: true, icon: "wifi", disabled: !can, title: why, onClick: () => {
        btn.disabled = true; btn.querySelector("span").textContent = "Probíhá test…";
        setTimeout(() => { act(D.testIntegrace(k), i.nazev + ": spojení v pořádku (simulace)."); }, 700);
      } });
      return h("section", { class: "card card-pad stack", style: { gap: "var(--sp-sm)" } },
        h("div", { class: "row between", style: { flexWrap: "nowrap", alignItems: "flex-start" } }, h("h3", { class: "h-md" }, i.nazev), h("span", { class: "badge " + (i.stav === "online" ? "b-ok" : "b-danger") }, i.stav === "online" ? "Online" : "Nedostupné")),
        h("div", { class: "muted body-sm" }, i.popis),
        UI.kv([["Identifikátor", i.identifikator], ["Certifikát platný do", U.fmtDate(i.certifikatDo) + " (za " + U.num(dny) + " " + U.plural(dny, "den", "dny", "dní") + ")"], ["Poslední spojení", U.fmtDateTime(i.posledniSpojeni)]]),
        h("div", null, btn));
    });
    const max = UI.input({ type: "number", min: 1, max: 200, value: st.state.nastaveni.maxVelikostMB, "aria-label": "Maximální velikost souboru (MB)", style: { maxWidth: "140px" } });
    const boxes = D.FORMATY.map((f) => ({ f, c: UI.check(f, { checked: st.state.nastaveni.prijimaneFormaty.indexOf(f) >= 0, disabled: !can }) }));
    const err = UI.errBox();
    max.disabled = !can;
    const form = h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("sliders"), "Parametry příjmu dokumentů")),
      h("div", { class: "card-pad stack", style: { gap: "var(--sp-md)" } },
        UI.field("Maximální velikost jednoho souboru (MB)", max, { help: "Použije se při příjmu dokumentu i při kontrole před uzavřením spisu." }),
        h("div", { class: "field" }, h("div", { class: "lbl" }, "Přijímané formáty komponent"), h("div", { class: "check-grid" }, boxes.map((b) => b.c))),
        err,
        h("div", null, UI.btn("Uložit parametry", { icon: "save", kind: "primary", disabled: !can, title: why, onClick: () => {
          const r = D.ulozNastaveni({ maxVelikostMB: max.value, formaty: boxes.filter((b) => b.c.querySelector("input").checked).map((b) => b.f) });
          if (!r.ok) { err.textContent = r.error; return; }
          err.textContent = ""; UI.toast(r.zmeny.length ? "Parametry byly uloženy." : "Parametry se nezměnily.", r.zmeny.length ? "ok" : "info"); C.reload();
        } }))));
    const info = h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("info"), "O systému")), h("div", { class: "card-pad" }, UI.kv([["Verze systému", "Spisobot v4.2 (demo)"], ["Původce", "Městský úřad Horní Lhota"], ["Standard", "NSESSS – VMV č. 85/2024"], ["Časová zóna", "Europe/Prague"], ["Demonstrační čas", U.fmtDateTime(st.nowIso())], ["Hash transakčního protokolu", h("span", { class: "mono" }, st.state.logHeadHash.slice(0, 20) + "…")]])));
    return h("div", { class: "stack", style: { gap: "var(--gutter)" } },
      h("div", { class: "note" }, ic("info"), h("div", null, "Integrace jsou v demu simulované, ke skutečným systémům se nepřipojuje.")),
      h("div", { class: "grid", style: { gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" } }, cards),
      h("div", { class: "split" }, form, info));
  }

  /* ---------- stránka ---------- */
  function render() {
    const can = R.can("admin.manage");
    const why = can ? "" : R.denyReason("admin.manage");
    const users = st.state.users;
    const aktivni = users.filter(D.uzivatelAktivni).length;
    const novi = users.filter((u) => u.vytvoreno && U.diffDays(u.vytvoreno, st.today()) <= 30 && D.uzivatelAktivni(u)).length;
    const uzlyAkt = st.state.uzly.filter((x) => x.aktivni).length, uzlyZav = st.state.uzly.length - uzlyAkt;
    const I = st.state.integrace;
    const online = I.isds.stav === "online" && I.rob.stav === "online";
    const cert = I.isds.certifikatDo < I.rob.certifikatDo ? I.isds.certifikatDo : I.rob.certifikatDo;
    const kpi = (lbl, val, hint, ico, hintCls) => h("div", { class: "card kpi" }, h("div", null, h("div", { class: "lbl" }, lbl), h("div", { class: "val" + (hintCls === "ok" ? "" : "") }, val), h("div", { class: "hint " + (hintCls === "up" ? "link" : "muted") }, hint)), iconBox(ico));
    const tabs = UI.tabs([
      { id: "uziv", label: "Uživatelé a role", render: () => tabUzivatele(can, why) },
      { id: "uzly", label: "Spisové uzly", render: () => tabUzly(can, why) },
      { id: "cis", label: "Číselníky", render: () => tabCiselniky(can, why) },
      { id: "sys", label: "Systém a ISDS", render: () => tabSystem(can, why) }
    ], ui.tab, (id) => { ui.tab = id; });
    return h("div", { class: "page" },
      UI.pageHead({ eyebrow: "SYSTÉMOVÁ SPRÁVA", title: "Administrace", sub: "Správa uživatelů, rolí, spisových uzlů, číselníků a systémových parametrů Spisobotu.",
        tools: [UI.btn("Export konfigurace", { icon: "download", disabled: !can, title: why, onClick: () => { U.download("essl_konfigurace.json", "application/json", D.exportKonfigurace()); st.log("Konfigurace", "Administrace", "Export konfigurace systému (JSON)."); st.commit(); UI.toast("Konfigurace byla exportována.", "ok"); } }),
          UI.btn("Nový uživatel", { icon: "userPlus", kind: "primary", disabled: !can, title: why, onClick: () => userDialog(null) })] }),
      can ? null : UI.banner("info", "Zobrazení pouze pro čtení", "Administraci systému smí provádět pouze Správce spisové služby. Pro provedení změn je nutné mít přidělenou tuto roli."),
      h("div", { class: "grid g-4" },
        kpi("Aktivní uživatelé", String(aktivni), novi ? "+" + novi + " za poslední měsíc" : "bez nových za poslední měsíc", "users", novi ? "up" : ""),
        kpi("Spisové uzly", String(uzlyAkt), uzlyZav ? uzlyZav + " uzavřeno" : "Všechny odbory aktivní", "network"),
        kpi("Aktivní číselníky", String(st.state.ciselniky.length), "Aktualizace NSESSS 2024", "list"),
        kpi("Napojení ISDS / ROB", online ? "Online" : "Výpadek", "Certifikát platný do " + U.fmtDate(cert), "shieldCheck", online ? "up" : "")),
      tabs.el);
  }
  E.pages.administrace = { render };
})(window.ESSL);





