/* Aplikační rámec (postranní menu, horní lišta, role, motiv, rychlé hledání) a hash směrovač. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac;
  const ic = (n) => E.icon(n);
  const router = (E.router = { current: null });
  E.pages = E.pages || {};
  let shell = {};
  let lastBlocked = "";

  const TITLES = { prehled: "Přehled", dokumenty: "Dokumenty", spisy: "Spisy", prijem: "Podatelna", vypravna: "Výpravna", denik: "Podací deník", plan: "Spisový a skartační plán", vyhledavani: "Vyhledávání", spisovna: "Spisovna", skartace: "Skartační řízení", rejstrik: "Jmenný rejstřík", protokol: "Transakční protokol", administrace: "Administrace" };

  function parse() {
    const raw = (location.hash || "#/prehled").replace(/^#\/?/, "");
    const [path, q] = raw.split("?");
    const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
    const query = {};
    (q || "").split("&").filter(Boolean).forEach((kv) => { const [k, v] = kv.split("="); query[decodeURIComponent(k)] = decodeURIComponent(v || ""); });
    return { id: parts[0] || "prehled", param: parts[1] || null, query };
  }
  router.go = (hash) => { if (location.hash === hash) router.refresh(); else location.hash = hash; };
  router.refresh = () => render(true);

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", st.ui.theme);
    const fav = document.getElementById("favicon");
    if (fav) fav.setAttribute("href", "assets/img/favicon_" + (st.ui.theme === "light" ? "svetly" : "tmavy") + ".png");
    if (shell.themeBtn) { shell.themeBtn.replaceChildren(ic(st.ui.theme === "dark" ? "sun" : "moon")); shell.themeBtn.setAttribute("aria-label", st.ui.theme === "dark" ? "Přepnout na světlý motiv" : "Přepnout na tmavý motiv"); }
  }

  /* ---------- rámec ---------- */
  function buildShell(root) {
    const nav = h("nav", { class: "nav", "aria-label": "Hlavní navigace" });
    const sidebar = h("aside", { class: "sidebar", id: "sidebar" },
      h("div", { class: "sidebar-top" }, h("div", { class: "brand" }, ic("landmark"), h("span", null, "Spisobot")), nav),
      h("div", { class: "role-box" }, h("div", { class: "k" }, "Přihlášený uživatel"), h("div", { class: "v" }, h("span", { class: "dot" }), h("span", { id: "user-name" })), h("div", { class: "muted body-sm", id: "user-role", style: { marginTop: "2px" } })));
    const crumbs = h("nav", { class: "crumbs", "aria-label": "Drobečková navigace" });
    const themeBtn = h("button", { class: "icon-btn", type: "button", onclick: () => { st.ui.theme = st.ui.theme === "dark" ? "light" : "dark"; st.saveUi(); applyTheme(); } });
    const reset = h("button", { class: "icon-btn", type: "button", "aria-label": "Obnovit výchozí demo data", title: "Obnovit výchozí demo data", onclick: async () => {
      if (await UI.confirm({ title: "Obnovit demo data", text: "Všechny změny provedené v demu budou zahozeny a data se vrátí do výchozího stavu.", okLabel: "Obnovit", icon: "rotate" })) { st.reset(); UI.toast("Demo data byla obnovena.", "ok"); router.refresh(); }
    } }, ic("rotate"));
    const topbar = h("header", { class: "topbar" },
      h("div", { class: "row", style: { minWidth: 0, flexWrap: "nowrap" } }, h("button", { class: "icon-btn menu-btn", type: "button", "aria-label": "Otevřít menu", "aria-controls": "sidebar", onclick: () => sidebar.classList.toggle("open") }, ic("menu")), crumbs),
      h("div", { class: "topbar-actions" },
        h("button", { class: "quick-search", type: "button", onclick: openPalette, "aria-label": "Rychlé vyhledávání (Ctrl+K)" }, ic("search"), h("span", null, "Hledat…"), h("kbd", null, "Ctrl K")),
        themeBtn, reset, h("span", { class: "avatar", "aria-hidden": "true" }, ic("user"))));
    const main = h("main", { id: "main", tabindex: "-1" });
    root.append(h("a", { class: "skip-link", href: "#main", onclick: (e) => { e.preventDefault(); main.focus(); } }, "Přejít na obsah"), sidebar, h("div", { class: "main-wrap" }, topbar, main));
    shell = { nav, crumbs, main, sidebar, themeBtn };
    document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); } });
    main.addEventListener("click", () => sidebar.classList.remove("open"));
    nav.addEventListener("click", () => sidebar.classList.remove("open"));
    applyTheme();
  }

  function drawNav(activeId) {
    U.clear(shell.nav);
    R.menu().forEach((m) => shell.nav.appendChild(h("a", { href: m.path, "aria-current": m.id === activeId ? "page" : null }, ic(m.icon), h("span", null, m.label))));
    const u = st.user();
    U.$("#user-name", document).textContent = u.jmeno;
    const rs = R.roles(); U.$("#user-role", document).textContent = (rs.length >= 5 ? "Všechny role" : rs.map((r) => st.roleName(r)).join(", ")) + " · " + u.uzel;
  }

  function drawCrumbs(items) {
    U.clear(shell.crumbs);
    shell.crumbs.appendChild(h("a", { href: "#/prehled", "aria-label": "Domů" }, ic("home")));
    items.forEach((c, i) => {
      shell.crumbs.appendChild(ic("chevronRight"));
      const last = i === items.length - 1;
      shell.crumbs.appendChild(c.href && !last ? h("a", { href: c.href }, c.label) : h("span", { class: last ? "cur" : "", "aria-current": last ? "page" : null }, c.label));
    });
  }

  /* ---------- upozornění na demonstrační charakter (po potvrzení se již nezobrazuje) ---------- */
  function demoNotice() {
    const box = h("section", { class: "banner warn demo-notice", role: "region", "aria-label": "Upozornění na demonstrační verzi" },
      ic("alertTriangle"),
      h("div", { class: "grow" },
        h("div", { class: "t" }, "Upozornění: demonstrační verze systému"),
        h("p", { class: "sub" }, "Tento systém je pouze ukázkovou (demonstrační) verzí elektronického systému spisové služby a je určen výhradně k prezentačním a zkušebním účelům. Veškerá zobrazená data, zejména dokumenty, spisy, osoby, organizace, čísla jednací, identifikátory a uživatelské účty, jsou fiktivní a nevztahují se k žádné skutečné osobě ani organizaci."),
        h("p", { class: "sub" }, "Systém nenahrazuje úřední evidenci a nesmí být používán pro výkon spisové služby. Nevkládejte do něj prosím žádné skutečné, zejména osobní údaje. Provedené změny jsou uloženy pouze v tomto internetovém prohlížeči.")),
      h("button", { class: "btn btn-primary demo-notice-ok", type: "button", onclick: () => {
        st.ui.demoAck = true; st.saveUi();
        box.remove();
        shell.main.focus({ preventScroll: true });
      } }, "Beru na vědomí"));
    return box;
  }

  /* ---------- vykreslení stránky ---------- */
  function forbidden(id) {
    const key = id + "|" + R.roles().join(",");
    if (lastBlocked !== key) {
      lastBlocked = key;
      st.log("Přístup", TITLES[id] || id, "Pokus o otevření obrazovky „" + (TITLES[id] || id) + "“ bez oprávnění rolí " + R.roles().map((r) => st.roleName(r)).join(", ") + ".", "Blokováno");
      st.commit();
    }
    return h("div", { class: "page" }, UI.pageHead({ title: "Nedostatečná oprávnění", eyebrow: "Přístup odepřen", icon: "ban" }),
      UI.banner("danger", "Tuto obrazovku nemůžete v aktuálních rolích („" + R.roles().map((r) => st.roleName(r)).join(", ") + "“) otevřít.", "Pokus byl zapsán do transakčního protokolu. Vraťte se na přehled nebo požádejte správce o přidělení příslušné role.", h("a", { class: "btn btn-secondary", href: "#/prehled" }, "Přejít na přehled")));
  }

  function render(force) {
    const r = parse();
    let id = r.id;
    if (!TITLES[id]) id = "prehled";
    const page = E.pages[id];
    UI.detail.begin(id);
    drawNav(id);
    let node, crumbs = [{ label: TITLES[id] }];
    if (!R.canRoute(id)) { node = forbidden(id); }
    else {
      lastBlocked = "";
      try {
        const out = page.render({ param: r.param, query: r.query });
        node = out.node || out;
        if (out.crumbs) crumbs = out.crumbs;
      } catch (err) {
        console.error(err);
        node = h("div", { class: "page" }, UI.banner("danger", "Při zobrazení stránky došlo k chybě.", String(err && err.message ? err.message : err)));
      }
    }
    drawCrumbs(crumbs);
    U.clear(shell.main);
    if (!st.ui.demoAck) shell.main.appendChild(demoNotice());
    shell.main.appendChild(node);
    UI.detail.end();
    document.title = crumbs[crumbs.length - 1].label + " – Spisobot (demo)";
    if (!force || router.current !== id + "/" + (r.param || "")) { window.scrollTo(0, 0); shell.main.focus({ preventScroll: true }); }
    router.current = id + "/" + (r.param || "");
  }

  /* ---------- rychlé hledání (Ctrl+K) ---------- */
  function openPalette() {
    const dlg = h("dialog", { class: "palette", "aria-label": "Rychlé vyhledávání" });
    const input = h("input", { type: "text", placeholder: "Hledat dokumenty, spisy, osoby a obrazovky…", "aria-label": "Hledat", role: "combobox", "aria-expanded": "true", "aria-controls": "pal-list", autocomplete: "off" });
    const list = h("ul", { class: "palette-list", id: "pal-list", role: "listbox" });
    dlg.append(h("div", { class: "palette-input" }, ic("search"), input), list, h("div", { class: "palette-foot" }, "↑↓ výběr · Enter otevřít · Esc zavřít"));
    document.body.appendChild(dlg);
    let items = [], active = 0;
    const go = (it) => { dlg.close(); dlg.remove(); location.hash = it.href; };
    const draw = () => {
      U.clear(list);
      let grp = "";
      items.forEach((it, i) => {
        if (it.grp !== grp) { grp = it.grp; list.appendChild(h("li", { class: "grp", role: "presentation" }, grp)); }
        list.appendChild(h("li", { role: "option", "aria-selected": i === active ? "true" : "false", onclick: () => go(it) }, ic(it.icon), h("div", { style: { minWidth: 0 } }, h("div", { class: "trunc" }, it.label), it.sub ? h("div", { class: "muted body-sm trunc" }, it.sub) : null)));
      });
      if (!items.length) list.appendChild(h("li", { class: "grp", role: "presentation" }, "Nic nenalezeno"));
      const sel = list.querySelector("[aria-selected=true]");
      if (sel) sel.scrollIntoView({ block: "nearest" });
    };
    const search = () => {
      const q = U.fold(input.value.trim());
      items = [];
      R.menu().forEach((m) => { if (!q || U.fold(m.label).indexOf(q) >= 0) items.push({ grp: "Obrazovky", icon: m.icon, label: m.label, href: m.path }); });
      if (q.length >= 2) {
        let n = 0;
        st.state.docs.forEach((d) => { if (n < 6 && !R.hidden(d) && (U.fold(d.cj + " " + d.vec + " " + d.jid).indexOf(q) >= 0)) { n++; items.push({ grp: "Dokumenty", icon: "file", label: d.cj + " – " + d.vec, sub: D.docStavLabel[d.stav], href: "#/dokumenty/" + d.id }); } });
        n = 0;
        st.state.spisy.forEach((s) => { if (n < 6 && !R.hidden(s) && U.fold(s.znacka + " " + s.nazev).indexOf(q) >= 0) { n++; items.push({ grp: "Spisy", icon: "folder", label: s.znacka + " – " + s.nazev, sub: D.spisStavLabel[s.stav], href: "#/spisy/" + s.id }); } });
        n = 0;
        if (R.canRoute("rejstrik")) st.state.osoby.forEach((o) => { if (n < 5 && !o.slouceno && U.fold(D.osobaNazev(o) + " " + o.ico + " " + o.id).indexOf(q) >= 0) { n++; items.push({ grp: "Jmenný rejstřík", icon: "contact", label: D.osobaNazev(o), sub: o.id + (o.ico ? " · IČO " + o.ico : ""), href: "#/rejstrik/" + o.id }); } });
      }
      active = 0; draw();
    };
    input.addEventListener("input", search);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(items.length - 1, active + 1); draw(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(0, active - 1); draw(); }
      else if (e.key === "Enter" && items[active]) { e.preventDefault(); go(items[active]); }
    });
    dlg.addEventListener("close", () => dlg.remove());
    dlg.addEventListener("mousedown", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.showModal(); search(); input.focus();
  }

  router.start = function (root) {
    buildShell(root);
    window.addEventListener("hashchange", () => render(false));
    render(false);
  };
})(window.ESSL = window.ESSL || {});










