/* Pokročilé vyhledávání: sestavovač podmínek (AND / OR / NOT, skupiny), uložené dotazy. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac, C = E.common;
  const ic = (n) => E.icon(n);

  const FIELDS = {
    text: { label: "Věc / Název", type: "text" },
    ident: { label: "Číslo jednací / spisová značka", type: "text" },
    klic: { label: "Klíčové slovo", type: "text" },
    obsah: { label: "Obsah komponent (fulltext)", type: "text" },
    subjekt: { label: "Odesílatel / adresát / subjekt", type: "text" },
    vs: { label: "Věcná skupina", type: "vs" },
    datum: { label: "Datum doručení / založení", type: "date" },
    stav: { label: "Stav", type: "stav" },
    znak: { label: "Skartační znak", type: "znak" },
    zprac: { label: "Zpracovatel", type: "user" },
    rok: { label: "Rok vyřazení", type: "num" }
  };
  const OPS = {
    text: ["obsahuje", "rovná se", "začíná na", "neobsahuje"], vs: ["rovná se", "nerovná se"], date: ["od–do", "před", "po"], stav: ["rovná se", "nerovná se"], znak: ["rovná se", "nerovná se"], user: ["rovná se", "nerovná se"], num: ["rovná se", "≤", "≥"]
  };

  const mkCond = () => ({ t: "c", join: "AND", field: "text", op: "obsahuje", v1: "", v2: "" });
  const mkGroup = () => ({ t: "g", join: "AND", items: [mkCond()] });

  function wild(str) { const esc = U.fold(str).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*"); return esc; }
  function textMatch(hay, op, q) {
    const v = U.fold(hay), w = wild(q);
    if (op === "rovná se") return new RegExp("^" + w + "$").test(v);
    if (op === "začíná na") return new RegExp("^" + w).test(v);
    if (op === "neobsahuje") return !new RegExp(w).test(v);
    return new RegExp(w).test(v);
  }

  function evalCond(c, r) {
    const e = r.e, spis = r.kind === "spis";
    const f = c.field, op = c.op;
    if (f === "text") return textMatch(spis ? e.nazev : e.vec, op, c.v1);
    if (f === "ident") return textMatch(D.ident(e), op, c.v1);
    if (f === "klic") { const kw = e.klicovaSlova || []; return op === "neobsahuje" ? !kw.some((x) => textMatch(x, "obsahuje", c.v1)) : kw.some((x) => textMatch(x, op, c.v1)); }
    if (f === "obsah") return textMatch(spis ? D.docsOf(e.id).map((d) => d.komponenty.map((k) => k.text).join(" ")).join(" ") : e.komponenty.map((k) => k.text + " " + k.nazev).join(" "), op, c.v1);
    if (f === "subjekt") {
      const ids = spis ? [].concat(e.jineOsoby || [], D.docsOf(e.id).map((d) => d.odesilatelId || d.adresatId)) : [e.odesilatelId, e.adresatId].concat(e.jineOsoby || []);
      const txt = ids.filter(Boolean).map((id) => { const o = D.osoba(id); return o ? D.osobaNazev(o) + " " + o.ico : ""; }).join(" ");
      return textMatch(txt, op, c.v1);
    }
    if (f === "vs") { const sub = [c.v1]; st.state.vs.forEach((v) => { if (D.vsPath(v.id).some((p) => p.id === c.v1)) sub.push(v.id); }); const m = sub.indexOf(e.vsId) >= 0; return op === "nerovná se" ? !m : m; }
    if (f === "stav") { const m = e.stav === c.v1; return op === "nerovná se" ? !m : m; }
    if (f === "znak") { const m = D.rezimView(e).znak === c.v1; return op === "nerovná se" ? !m : m; }
    if (f === "zprac") { const m = e.zpracovatelId === c.v1; return op === "nerovná se" ? !m : m; }
    if (f === "datum") {
      const dt = spis ? e.datumZalozeni : e.datumDoruceni || e.datumVytvoreni;
      if (!dt) return false;
      if (op === "před") return dt < c.v1;
      if (op === "po") return dt > c.v1;
      return (!c.v1 || dt >= c.v1) && (!c.v2 || dt <= c.v2);
    }
    if (f === "rok") { const rk = D.rokVyrazeni(e); if (rk == null) return false; const n = parseInt(c.v1, 10); return op === "≤" ? rk <= n : op === "≥" ? rk >= n : rk === n; }
    return true;
  }
  function condValid(c) {
    if (c.field === "datum") return c.op === "od–do" ? !!(c.v1 || c.v2) : !!c.v1;
    if (c.field === "rok") return /^\d{4}$/.test(c.v1);
    return !!String(c.v1).trim();
  }
  function evalGroup(g, r) {
    let res = null;
    g.items.forEach((it) => {
      const x = it.t === "g" ? evalGroup(it, r) : evalCond(it, r);
      if (res === null) res = x;
      else if (it.join === "OR") res = res || x;
      else if (it.join === "NOT") res = res && !x;
      else res = res && x;
    });
    return res === null ? true : res;
  }
  const allValid = (g) => g.items.every((it) => (it.t === "g" ? allValid(it) : condValid(it)));
  const hasActive = (g) => g.items.some((it) => (it.t === "g" ? hasActive(it) : condValid(it)));

  function render() {
    let root = mkGroup();
    root.items = [Object.assign(mkCond(), { field: "text", op: "obsahuje", v1: "" })];
    const filt = { typ: "all", stav: "all", razeni: "newest" };
    const results = [];
    st.state.docs.forEach((d) => { if (!R.hidden(d)) results.push({ kind: "dokument", e: d }); });
    st.state.spisy.forEach((s) => { if (!R.hidden(s)) results.push({ kind: "spis", e: s }); });

    const builder = h("div", { class: "stack", style: { gap: "var(--sp-sm)" } });
    const validBadge = h("span", { class: "badge b-ok plain" }, "Syntaxe validní");
    const btnSearch = UI.btn("Vyhledat", { icon: "search", kind: "primary", lg: true, onClick: () => { drawResults(true); } });
    const tblBox = h("div"), countChip = h("span", { class: "chip" }, ""), histo = h("div", { class: "bars", "aria-hidden": "true" });
    const saved = h("div", { class: "row" });
    const valueInput = (c, onChange) => {
      const t = FIELDS[c.field].type;
      const upd = (k) => (e) => { c[k] = e.target.value; onChange(); };
      if (t === "vs") return UI.select([{ v: "", l: "Vyberte…" }].concat(st.state.vs.slice().sort((a, b) => U.collator.compare(a.znak, b.znak)).map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev }))), c.v1, { "aria-label": "Hodnota", onchange: upd("v1") });
      if (t === "stav") return UI.select([{ v: "", l: "Vyberte…" }, { v: "otevrena", l: "Otevřená" }, { v: "vyrizena", l: "Vyřízená" }, { v: "uzavrena", l: "Uzavřená" }, { v: "predana", l: "Předaná do spisovny" }, { v: "vespisovne", l: "Ve spisovně" }, { v: "znicena", l: "Zničená" }], c.v1, { "aria-label": "Hodnota", onchange: upd("v1") });
      if (t === "znak") return UI.select([{ v: "", l: "Vyberte…" }, { v: "A", l: "A – archivovat" }, { v: "S", l: "S – skartovat" }], c.v1, { "aria-label": "Hodnota", onchange: upd("v1") });
      if (t === "user") return UI.select([{ v: "", l: "Vyberte…" }].concat(C.userOptions()), c.v1, { "aria-label": "Hodnota", onchange: upd("v1") });
      if (t === "date") return c.op === "od–do" ? h("div", { class: "row", style: { flexWrap: "nowrap" } }, UI.dateIn({ value: c.v1, "aria-label": "Datum od", onchange: upd("v1") }), "–", UI.dateIn({ value: c.v2, "aria-label": "Datum do", onchange: upd("v2") })) : UI.dateIn({ value: c.v1, "aria-label": "Datum", onchange: upd("v1") });
      return UI.input({ value: c.v1, placeholder: t === "num" ? "RRRR" : "Hodnota (* = zástupný znak)", "aria-label": "Hodnota", oninput: upd("v1") });
    };

    function drawGroup(g, host, depth) {
      U.clear(host);
      g.items.forEach((it, i) => {
        if (i > 0) {
          const seg = h("div", { class: "seg", role: "group", "aria-label": "Logická vazba" });
          ["AND", "OR", "NOT"].forEach((j) => { const b = h("button", { type: "button", "aria-pressed": it.join === j ? "true" : "false", onclick: () => { it.join = j; drawAll(); } }, j); seg.appendChild(b); });
          host.appendChild(h("div", { class: "joiner" }, seg, h("span", null, "Logická vazba k předchozí podmínce")));
        }
        if (it.t === "g") {
          const inner = h("div", { class: "stack", style: { gap: "var(--sp-sm)" } });
          drawGroup(it, inner, depth + 1);
          const box = h("div", { class: "cond-group" }, h("div", { class: "row between" }, h("span", { class: "label-md muted" }, "Skupina podmínek"), h("div", { class: "row" }, UI.btn("Podmínka", { icon: "plus", sm: true, onClick: () => { it.items.push(mkCond()); drawAll(); } }), UI.iconBtn("trash", "Odebrat skupinu", () => { g.items.splice(i, 1); if (!g.items.length) g.items.push(mkCond()); drawAll(); }))), inner);
          host.appendChild(box);
        } else {
          const fSel = UI.select(Object.keys(FIELDS).map((k) => ({ v: k, l: FIELDS[k].label })), it.field, { "aria-label": "Pole", onchange: (e) => { it.field = e.target.value; it.op = OPS[FIELDS[it.field].type][0]; it.v1 = ""; it.v2 = ""; drawAll(); } });
          const oSel = UI.select(OPS[FIELDS[it.field].type].map((o) => ({ v: o, l: o })), it.op, { "aria-label": "Operátor", onchange: (e) => { it.op = e.target.value; drawAll(); } });
          const val = valueInput(it, () => { updateState(); });
          const row = h("div", { class: "cond" }, UI.field("Pole", fSel), UI.field("Operátor", oSel), h("div", { class: "field" }, h("div", { class: "lbl" }, "Hodnota"), val), UI.iconBtn("trash", "Odebrat podmínku", () => { g.items.splice(i, 1); if (!g.items.length) g.items.push(mkCond()); drawAll(); }));
          host.appendChild(row);
        }
      });
    }
    function drawAll() { drawGroup(root, builder, 0); updateState(); }

    function rows() {
      let out = results.filter((r) => (filt.typ === "all" || (filt.typ === "dokument") === (r.kind === "dokument")) && (filt.stav === "all" || r.e.stav === filt.stav));
      if (hasActive(root)) out = out.filter((r) => evalGroup(prune(root), r));
      const dt = (r) => (r.kind === "spis" ? r.e.datumZalozeni : r.e.datumDoruceni || r.e.datumVytvoreni) || "";
      if (filt.razeni === "newest") out.sort((a, b) => dt(b).localeCompare(dt(a)));
      else if (filt.razeni === "cj") out.sort((a, b) => U.collator.compare(D.ident(a.e), D.ident(b.e)));
      else out.sort((a, b) => (a.e.lhutaVyrizeni || "9999").localeCompare(b.e.lhutaVyrizeni || "9999"));
      return out;
    }
    // vynechání nevyplněných podmínek z vyhodnocení
    function prune(g) { return { t: "g", join: g.join, items: g.items.filter((it) => (it.t === "g" ? hasActive(it) : condValid(it))).map((it) => (it.t === "g" ? prune(it) : it)) }; }

    const tbl = UI.table({ rows: [], pageSize: 10, caption: "Výsledky vyhledávání", empty: { text: "Žádná entita neodpovídá zadaným podmínkám.", icon: "search" }, rowKey: (r) => r.kind + r.e.id, columns: [
      { key: "id", label: "ČJ / spisová značka", val: (r) => D.ident(r.e), render: (r) => (r.kind === "spis" ? UI.spisLink(r.e) : UI.docLink(r.e)) },
      { key: "nazev", label: "Název / věc", val: (r) => (r.kind === "spis" ? r.e.nazev : r.e.vec), render: (r) => (R.access(r.e) === "identifikace" ? h("span", { class: "muted" }, "(omezený přístup)") : r.kind === "spis" ? r.e.nazev : r.e.vec) },
      { key: "typ", label: "Typ entity", val: (r) => r.kind, render: (r) => h("span", { class: "row", style: { gap: "6px", flexWrap: "nowrap" } }, ic(r.kind === "spis" ? "folder" : "file"), r.kind === "spis" ? "Spis" : "Dokument") },
      { key: "vs", label: "Věcná skupina", val: (r) => D.vsLabel(r.e.vsId), render: (r) => D.vsLabel(r.e.vsId) },
      { key: "stav", label: "Stav", val: (r) => r.e.stav, render: (r) => UI.stavBadge(r.e) },
      { key: "dat", label: "Datum", cls: "right nowrap", thCls: "right", val: (r) => (r.kind === "spis" ? r.e.datumZalozeni : r.e.datumDoruceni || r.e.datumVytvoreni) || "", render: (r) => U.fmtDate(r.kind === "spis" ? r.e.datumZalozeni : r.e.datumDoruceni || r.e.datumVytvoreni) }
    ] });
    tblBox.appendChild(tbl.el);

    function updateState() {
      const valid = allValid(root) || !hasActive(root) ? true : false;
      validBadge.className = "badge plain " + (allValid(root) ? "b-ok" : "b-warn");
      validBadge.textContent = allValid(root) ? "Syntaxe validní" : "Nevyplněné podmínky se ignorují";
      const r = rows();
      btnSearch.querySelector("span").textContent = "Vyhledat (" + r.length + " " + U.plural(r.length, "výsledek", "výsledky", "výsledků") + ")";
      return r;
    }
    function drawResults(focus) {
      const r = updateState();
      tbl.setRows(r);
      countChip.textContent = r.length + " záznamů";
      // rozložení v čase (posledních 8 měsíců)
      U.clear(histo);
      const base = U.parse(st.today()); const buckets = [];
      for (let i = 7; i >= 0; i--) { const d = new Date(base.getFullYear(), base.getMonth() - i, 1); buckets.push({ key: d.getFullYear() + "-" + U.pad(d.getMonth() + 1), n: 0 }); }
      r.forEach((x) => { const dt = (x.kind === "spis" ? x.e.datumZalozeni : x.e.datumDoruceni || x.e.datumVytvoreni) || ""; const b = buckets.find((k) => dt.slice(0, 7) === k.key); if (b) b.n++; });
      const mx = Math.max(1, ...buckets.map((b) => b.n));
      buckets.forEach((b) => histo.appendChild(h("span", { title: b.key + ": " + b.n, style: { height: Math.max(3, Math.round((b.n / mx) * 22)) + "px" } })));
      if (focus) tblBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const segFilter = (label, key, items) => {
      const seg = h("div", { class: "seg", role: "group", "aria-label": label });
      items.forEach(([v, l]) => { const b = h("button", { type: "button", "aria-pressed": filt[key] === v ? "true" : "false", onclick: () => { filt[key] = v; U.$$("button", seg).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); drawResults(); } }, l); seg.appendChild(b); });
      return h("div", { class: "field" }, h("div", { class: "lbl upper label-sm" }, label), seg);
    };
    function drawSaved() {
      U.clear(saved);
      const list = st.state.ulozeneDotazy;
      if (!list.length) { saved.appendChild(h("span", { class: "muted body-sm" }, "Zatím nemáte žádné uložené dotazy.")); return; }
      saved.appendChild(h("span", { class: "label-md muted" }, "Uložené dotazy:"));
      list.forEach((q, i) => saved.appendChild(h("span", { class: "row", style: { gap: 0, flexWrap: "nowrap" } }, UI.btn(q.nazev, { icon: "bookmark", sm: true, kind: "ghost", onClick: () => { root = U.clone(q.root); Object.assign(filt, q.filt); drawAll(); drawResults(); UI.toast("Načten dotaz „" + q.nazev + "“.", "info"); } }), UI.iconBtn("x", "Smazat uložený dotaz " + q.nazev, () => { list.splice(i, 1); st.commit(); drawSaved(); }))));
    }
    drawAll(); drawResults(); drawSaved();

    const saveBtn = UI.btn("Uložit dotaz", { icon: "bookmark", onClick: async () => {
      if (!hasActive(root)) { UI.toast("Nejprve vyplňte alespoň jednu podmínku.", "warn"); return; }
      const nm = await UI.askReason({ title: "Uložit dotaz", label: "Název dotazu", minLen: 2, okLabel: "Uložit", icon: "bookmark", placeholder: "Např. Smlouvy po lhůtě" });
      if (!nm) return;
      st.state.ulozeneDotazy.push({ nazev: nm.slice(0, 40), root: U.clone(root), filt: Object.assign({}, filt) }); st.commit(); drawSaved(); UI.toast("Dotaz byl uložen.", "ok");
    } });
    const clearBtn = UI.btn("Vymazat podmínky", { icon: "rotate", onClick: () => { root = mkGroup(); Object.assign(filt, { typ: "all", stav: "all", razeni: "newest" }); E.router.refresh(); } });
    const csvBtn = UI.btn("Export CSV", { icon: "download", sm: true, onClick: () => { const rr = rows(); C.csv("vysledky_vyhledavani.csv", [["ČJ / značka", "Název / věc", "Typ", "Věcná skupina", "Stav", "Datum"]].concat(rr.map((r) => [D.ident(r.e), r.kind === "spis" ? r.e.nazev : r.e.vec, r.kind, D.vsLabel(r.e.vsId), r.e.stav, r.kind === "spis" ? r.e.datumZalozeni : r.e.datumDoruceni || r.e.datumVytvoreni]))); } });

    return {
      crumbs: [{ label: "Vyhledávání" }],
      node: h("div", { class: "page" },
        UI.pageHead({ eyebrow: "Vyhledávání · indexovaný fond: " + (st.state.docs.length + st.state.spisy.length) + " záznamů", title: "Pokročilé vyhledávání", tools: [saveBtn, clearBtn] }),
        h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, ic("sliders"), "Sestavovač podmínek"), h("div", { class: "row" }, h("span", { class: "muted body-sm" }, "Vyhodnocení zleva doprava"), validBadge)),
          h("div", { class: "card-pad stack" }, builder,
            h("div", { class: "row between" }, h("div", { class: "row" }, UI.btn("Přidat podmínku", { icon: "plus", onClick: () => { root.items.push(mkCond()); drawAll(); } }), UI.btn("Přidat skupinu", { icon: "layers", onClick: () => { root.items.push(mkGroup()); drawAll(); } })), h("span", { class: "muted body-sm" }, "Tip: použijte * jako zástupný znak")),
            h("div", { class: "tile", style: { display: "flex", flexWrap: "wrap", gap: "var(--sp-lg)", alignItems: "flex-end", justifyContent: "space-between" } },
              h("div", { class: "row", style: { gap: "var(--sp-lg)", alignItems: "flex-end" } }, segFilter("Typ entity", "typ", [["all", "Vše"], ["dokument", "Dokument"], ["spis", "Spis"]]), segFilter("Stav", "stav", [["all", "Vše"], ["otevrena", "Otevřená"], ["vyrizena", "Vyřízená"], ["uzavrena", "Uzavřená"]]), segFilter("Řazení", "razeni", [["newest", "Nejnovější"], ["cj", "Podle ČJ"], ["lhuta", "Podle lhůty"]])), btnSearch),
            saved)),
        h("section", { class: "stack", style: { gap: "var(--sp-md)" }, "aria-live": "polite" }, h("div", { class: "row between" }, h("h2", { class: "h-md row" }, "Výsledky vyhledávání", countChip), h("div", { class: "row" }, h("span", { class: "label-md muted" }, "Rozložení v čase:"), histo, csvBtn)), h("div", { class: "card" }, tblBox)))
    };
  }
  E.pages.vyhledavani = { render };
})(window.ESSL);
