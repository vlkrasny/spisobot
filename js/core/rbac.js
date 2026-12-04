/* Role, oprávnění a viditelnost entit (NSESSS 5.1 – řízení přístupu). */
(function (E) {
  "use strict";
  const st = E.store;
  const R = (E.rbac = {});

  R.MENU = [
    { id: "prehled", label: "Přehled", icon: "dashboard", path: "#/prehled" },
    { id: "dokumenty", label: "Dokumenty", icon: "file", path: "#/dokumenty" },
    { id: "spisy", label: "Spisy", icon: "folder", path: "#/spisy" },
    { id: "prijem", label: "Podatelna", icon: "inbox", path: "#/prijem" },
    { id: "vypravna", label: "Výpravna", icon: "send", path: "#/vypravna" },
    { id: "denik", label: "Podací deník", icon: "bookOpen", path: "#/denik" },
    { id: "plan", label: "Spisový a skartační plán", icon: "network", path: "#/plan" },
    { id: "vyhledavani", label: "Vyhledávání", icon: "search", path: "#/vyhledavani" },
    { id: "spisovna", label: "Spisovna", icon: "archive", path: "#/spisovna" },
    { id: "skartace", label: "Skartační řízení", icon: "gavel", path: "#/skartace" },
    { id: "rejstrik", label: "Jmenný rejstřík", icon: "contact", path: "#/rejstrik" },
    { id: "protokol", label: "Transakční protokol", icon: "history", path: "#/protokol" },
    { id: "administrace", label: "Administrace", icon: "settings", path: "#/administrace" }
  ];

  const ROLE_MENU = {
    zpracovatel: ["prehled", "dokumenty", "spisy", "prijem", "vypravna", "denik", "plan", "vyhledavani", "spisovna", "skartace", "rejstrik", "administrace"],
    podatelna: ["prehled", "dokumenty", "spisy", "prijem", "vypravna", "denik", "plan", "vyhledavani", "spisovna", "skartace", "rejstrik", "administrace"],
    spravce: ["prehled", "dokumenty", "spisy", "vypravna", "denik", "plan", "vyhledavani", "spisovna", "skartace", "rejstrik", "protokol", "administrace"],
    posuzovatel: ["prehled", "dokumenty", "spisy", "vypravna", "denik", "plan", "vyhledavani", "spisovna", "skartace", "rejstrik", "protokol", "administrace"]
  };

  const ACTIONS = {
    "doc.create": ["zpracovatel", "podatelna"],
    "doc.edit": ["zpracovatel", "podatelna", "spravce"],
    "vypravna.manage": ["zpracovatel", "podatelna"],
    "spis.create": ["zpracovatel", "spravce"],
    "spis.edit": ["zpracovatel", "spravce"],
    "plan.edit": ["spravce"],
    "rejstrik.create": ["zpracovatel", "podatelna", "spravce"],
    "rejstrik.merge": ["podatelna", "spravce"],
    "rejstrik.destroy": ["spravce"],
    "skartace.manage": ["posuzovatel"],
    "skartace.view": ["zpracovatel", "podatelna", "spravce", "posuzovatel"],
    "admin.manage": ["spravce"],
    "protokol.view": ["spravce", "posuzovatel"],
    "znepristupnit.zpristupnit": ["posuzovatel"]
  };

  const DENY = {
    "plan.edit": "Spisový a skartační plán spravuje pouze Správce spisové služby.",
    "skartace.manage": "Skartační operace smí provádět pouze role Posuzovatel skartační operace.",
    "admin.manage": "Administraci systému smí provádět pouze Správce spisové služby.",
    "protokol.view": "Transakční protokol je dostupný správci a posuzovateli.",
    "doc.create": "Zaevidovat dokument smí podatelna nebo zpracovatel.",
    "vypravna.manage": "Zásilky ve Výpravně vypravuje podatelna nebo zpracovatel; ostatní role mají zobrazení pouze pro čtení.",
    "rejstrik.merge": "Sloučit záznamy smí podatelna nebo správce.",
    "rejstrik.destroy": "Zničit záznam jmenného rejstříku smí pouze správce.",
    "znepristupnit.zpristupnit": "Zpřístupnit entitu smí pouze posuzovatel skartační operace."
  };

  R.role = () => st.ui.role;
  R.menu = () => R.MENU.filter((m) => ROLE_MENU[st.ui.role].indexOf(m.id) >= 0);
  R.canRoute = (id) => ROLE_MENU[st.ui.role].indexOf(id) >= 0;
  R.can = (action) => (ACTIONS[action] || []).indexOf(st.ui.role) >= 0;
  R.denyReason = (action) => DENY[action] || "Pro tuto akci nemáte v aktuální roli oprávnění.";

  /* Vlastník: zpracovatel dokumentu/spisu, případně správce. */
  R.isOwner = (e) => !!e && (e.zpracovatelId === st.user().id || st.ui.role === "spravce");

  /* Úroveň přístupu k entitě (5.1.2): "plny" | "identifikace" */
  R.access = function (e) {
    if (!e || !e.pristup || e.pristup.rezim !== "omezeny") return "plny";
    const u = st.user();
    if (u.role === "posuzovatel") return "plny";
    return (e.pristup.povoleno || []).indexOf(u.id) >= 0 || e.zpracovatelId === u.id ? "plny" : "identifikace";
  };
  R.hidden = function (e) {
    // znepřístupněná entita se uživatelům jeví jako zničená (7.2.14)
    return !!(e && e.znepristupneno) && st.ui.role !== "posuzovatel";
  };
})(window.ESSL = window.ESSL || {});






