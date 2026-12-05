/* Úložiště stavu demonstrace v LocalStorage, demonstrační hodiny, transakční protokol s řetězením SHA-256. */
(function (E) {
  "use strict";
  const U = E.util;
  const KEY = "essl.demo.v1";
  const UIKEY = "essl.demo.ui";
  const listeners = [];

  const store = (E.store = {
    state: null,
    ui: { role: "zpracovatel", theme: "dark" },
    idx: {},
    persistError: false
  });

  function loadUi() {
    try { Object.assign(store.ui, JSON.parse(localStorage.getItem(UIKEY)) || {}); } catch (e) { /* výchozí */ }
  }
  store.saveUi = function () { try { localStorage.setItem(UIKEY, JSON.stringify(store.ui)); } catch (e) { /* ignoruj */ } };

  store.init = function () {
    loadUi();
    let st = null;
    try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) { st = null; }
    if (!st || st.v !== 13 || !st.users) st = E.seed.build();
    store.state = st;
    if (st.clock.offset === undefined) st.clock.offset = U.parse(E.seed.NOW).getTime() - Date.now();
    store.reindex();
    store.save();
  };

  store.reset = function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignoruj */ }
    store.state = E.seed.build();
    store.state.clock.offset = U.parse(E.seed.NOW).getTime() - Date.now();
    store.reindex();
    store.save();
  };

  store.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(store.state)); store.persistError = false; }
    catch (e) { store.persistError = true; }
  };

  store.reindex = function () {
    const s = store.state;
    const m = (arr) => { const o = {}; arr.forEach((x) => (o[x.id] = x)); return o; };
    store.idx = {
      users: m(s.users), vs: m(s.vs), rezimy: m(s.rezimy), spisy: m(s.spisy), docs: m(s.docs),
      osoby: m(s.osoby), ts: m(s.typSpisy), dily: m(s.dily), druhy: m(s.druhy)
    };
    store.idx.dokByCj = {};
    s.docs.forEach((d) => { store.idx.dokByCj[d.cj] = d; });
    store.idx.spisByZnacka = {};
    s.spisy.forEach((x) => { store.idx.spisByZnacka[x.znacka] = x; });
  };

  store.commit = function () {
    store.reindex();
    store.save();
    listeners.forEach((fn) => fn());
  };
  store.onChange = (fn) => listeners.push(fn);

  /* ---------- čas ---------- */
  store.now = () => new Date(Date.now() + store.state.clock.offset);
  store.today = () => U.isoDate(store.now());
  store.nowIso = () => U.isoDateTime(store.now());

  /* ---------- aktuální uživatel ---------- */
  store.user = () => {
    const us = store.state.users.filter((u) => u.stav !== "neaktivni");
    return us.find((u) => u.role === store.ui.role) || us.find((u) => (u.roles || [u.role]).indexOf(store.ui.role) >= 0) || us[0] || store.state.users[0];
  };
  store.userById = (id) => store.idx.users[id];
  store.userName = (id) => (store.idx.users[id] ? store.idx.users[id].jmeno : id || "–");
  store.ROLE_NAMES = { zpracovatel: "Zpracovatel", podatelna: "Podatelna", spravce: "Správce spisové služby", posuzovatel: "Posuzovatel skartační operace", pracovnik_spisovny: "Pracovník spisovny" };
  store.roleName = (r) => store.ROLE_NAMES[r] || r;

  /* ---------- transakční protokol (jen přidávání, řetězení hash) ---------- */
  function rowHash(prev, r) {
    return U.sha256(prev + "|" + [r.ts, r.userId, r.typ, r.entita, r.popis, r.vysledek].join("|"));
  }
  store.log = function (typ, entita, popis, vysledek, userId) {
    const s = store.state;
    const r = { id: s.log.length + 1, ts: store.nowIso(), userId: userId || store.user().id, typ, entita: entita || "", popis, vysledek: vysledek || "Úspěch", prev: s.logHeadHash };
    r.hash = rowHash(r.prev, r);
    s.log.push(r);
    s.logHeadHash = r.hash;
    return r;
  };
  store.verifyLog = function () {
    const s = store.state;
    let prev = "0".repeat(64);
    for (let i = 0; i < s.log.length; i++) {
      const r = s.log[i];
      if (r.prev !== prev || rowHash(prev, r) !== r.hash) return { ok: false, index: i, id: r.id, total: s.log.length };
      prev = r.hash;
    }
    return { ok: prev === s.logHeadHash, total: s.log.length, head: prev };
  };

  /* ---------- čítače ---------- */
  store.nextCj = function (year) {
    const c = store.state.counters.cj;
    c[year] = (c[year] || 0) + 1;
    return { poradi: c[year], cj: "ČJ-" + year + "/" + U.pad(c[year], 5) };
  };
  store.nextSpis = function (year) {
    const c = store.state.counters.spis;
    c[year] = (c[year] || 0) + 1;
    return "SP-" + year + "/" + U.pad(c[year], 5);
  };
  store.nextSub = function (year) {
    const n = store.state.counters.sub++;
    return "SUB-" + year + "-" + U.pad(n, 5);
  };
  store.nextJid = function (year, pref) {
    const n = (store.state.counters.jid = (store.state.counters.jid || 995100) + 3 + Math.floor(Math.random() * 11));
    return "ESSL-" + (pref ? pref + "-" : "") + year + "-" + n;
  };
})(window.ESSL = window.ESSL || {});


