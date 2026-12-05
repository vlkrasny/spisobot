/* Sdílené UI prvky: toast, modální okna, tabulka s řazením a stránkováním, formulářové pomocníky, našeptávač. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain;
  const UI = (E.ui = {});
  const ic = (n, c) => E.icon(n, c);
  UI.ic = ic;

  /* ---------- toasty ---------- */
  let toasts;
  UI.toast = function (msg, kind) {
    kind = kind || "ok";
    if (!toasts) { toasts = h("div", { class: "toasts", role: "status", "aria-live": "polite", popover: "manual" }); document.body.appendChild(toasts); }
    const icon = { ok: "checkCircle", err: "alertCircle", warn: "alertTriangle", info: "info" }[kind] || "info";
    const t = h("div", { class: "toast " + kind }, ic(icon), h("div", null, msg));
    toasts.appendChild(t);
    /* Popover se zobrazí ve vrchní vrstvě, takže hlášení je vidět i nad otevřeným dialogem. */
    try { if (toasts.showPopover) { if (toasts.matches(":popover-open")) toasts.hidePopover(); toasts.showPopover(); } } catch (e) { /* starší prohlížeč */ }
    setTimeout(() => { t.remove(); if (!toasts.children.length) { try { toasts.hidePopover(); } catch (e) { /* ignoruj */ } } }, kind === "err" ? 7000 : 4200);
  };
  UI.result = function (r, okMsg) {
    if (r && r.ok) { if (okMsg) UI.toast(okMsg, "ok"); return true; }
    UI.toast((r && r.error) || "Operaci se nepodařilo provést.", "err");
    return false;
  };

  /* ---------- modální okna ---------- */
  let modalSeq = 0;
  UI.modal = function (o) {
    const id = "mdl" + ++modalSeq;
    const dlg = h("dialog", { class: "modal " + (o.size || ""), "aria-labelledby": id });
    const body = h("div", { class: "modal-body" }, o.body);
    const ctl = { el: dlg, body, closed: false };
    ctl.close = (v) => { if (ctl.closed) return; ctl.closed = true; if (dlg.open) dlg.close(); dlg.remove(); if (o.onClose) o.onClose(v); };
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); ctl.close(null); });
    dlg.addEventListener("mousedown", (e) => { if (e.target === dlg) ctl.close(null); });
    const head = h("div", { class: "modal-head" }, h("h2", { id }, o.title), h("button", { class: "icon-btn", type: "button", "aria-label": "Zavřít", onclick: () => ctl.close(null) }, ic("x")));
    const foot = h("div", { class: "modal-foot" });
    ctl.buttons = {};
    (o.buttons || []).forEach((b) => {
      const btn = UI.btn(b.label, { kind: b.kind || "secondary", icon: b.icon, disabled: b.disabled, onClick: () => {
        const r = b.onClick ? b.onClick(ctl) : undefined;
        if (r === false) return;
        if (r && typeof r.then === "function") { r.then((x) => { if (x !== false) ctl.close(b.value); }); return; }
        ctl.close(b.value === undefined ? true : b.value);
      } });
      ctl.buttons[b.id || b.label] = btn;
      foot.appendChild(btn);
    });
    dlg.append(head, body);
    if ((o.buttons || []).length) dlg.appendChild(foot);
    document.body.appendChild(dlg);
    dlg.showModal();
    const first = dlg.querySelector("input:not([type=hidden]),select,textarea");
    if (first && o.autofocus !== false) first.focus();
    return ctl;
  };
  UI.confirm = function (o) {
    return new Promise((res) => {
      UI.modal({ title: o.title, size: "narrow", body: [h("p", null, o.text), o.extra], onClose: (v) => res(v === true),
        buttons: [{ label: "Zrušit", kind: "secondary", value: false }, { label: o.okLabel || "Potvrdit", kind: o.danger ? "danger-solid" : "primary", icon: o.icon, value: true }] });
    });
  };
  /* ---------- detail entity v dialogu nad stránkou ----------
     Jeden otevřený detail najednou. Při překreslení stránky (např. po akci) se obsah dialogu
     obnoví na místě, aniž by dialog blikl nebo ztratil pozici posuvníku. Směrovač po každém
     vykreslení stránky zavolá UI.detail.end(); pokud stránka detail nepožadovala, dialog se zavře. */
  let det = null, detSeen = false, detPage = null;
  const fill = (rec, build) => {
    const sc = [rec.ctl.el, rec.ctl.body].map((e) => e.scrollTop);
    rec.ctl.body.replaceChildren(build());
    [rec.ctl.el, rec.ctl.body].forEach((e, i) => { e.scrollTop = sc[i]; });
  };
  const fillAll = () => { fill(det, det.build); det.stack.slice().forEach((r) => fill(r, r.build)); };
  UI.detail = {
    begin(pageId) { detSeen = false; detPage = pageId || null; },
    /* Detail otevřený „natrvalo“ (sticky) z jiné než seznamové stránky (např. z Přehledu) přežije
       překreslení téže stránky; při přechodu na jinou obrazovku se zavře. */
    end() {
      if (detSeen || !det) { if (det && detSeen) det.stack.slice().forEach((r) => fill(r, r.build)); return; }
      if (det.sticky && det.page === detPage) fillAll(); else UI.detail.hide();
    },
    isOpen: () => !!det,
    hide() {
      if (!det) return;
      const d = det; det = null;
      d.stack.slice().forEach((r) => { r.dead = true; r.ctl.close(null); });
      d.stack.length = 0;
      d.ctl.close(null);
    },
    /* key – identita entity; build() vrací obsah; o.title, o.onClose (volá se jen při zavření uživatelem) */
    show(key, build, o) {
      o = o || {};
      detSeen = true;
      if (det && det.key === key) {
        det.onClose = o.onClose; det.build = build; det.sticky = !!o.sticky; det.page = detPage;
        fill(det, build);
        return det.ctl;
      }
      UI.detail.hide();
      const rec = { key, onClose: o.onClose, ctl: null, build, sticky: !!o.sticky, page: detPage, stack: [] };
      rec.ctl = UI.modal({ title: o.title || "Detail", size: "detail", autofocus: false, body: [build()], onClose: () => {
        if (det !== rec) return;
        det = null;
        rec.stack.slice().forEach((r) => { r.dead = true; r.ctl.close(null); }); rec.stack.length = 0;
        if (rec.onClose) rec.onClose();
      } });
      det = rec;
      return rec.ctl;
    },
    /* Další detail otevřený nad již otevřeným (např. dokument nad spisem). Odkaz na entitu, která
       je v zásobníku, zavře vše nad ní. Po překreslení stránky se obsah všech dialogů obnoví. */
    push(key, build, o) {
      o = o || {};
      if (!det) return UI.detail.show(key, build, o);
      if (det.key === key) { det.stack.slice().forEach((r) => { r.dead = true; r.ctl.close(null); }); return det.ctl; }
      const at = det.stack.findIndex((r) => r.key === key);
      if (at >= 0) { det.stack.slice(at + 1).forEach((r) => { r.dead = true; r.ctl.close(null); }); fill(det.stack[at], build); return det.stack[at].ctl; }
      const rec = { key, build, ctl: null, dead: false };
      rec.ctl = UI.modal({ title: o.title || "Detail", size: "detail", autofocus: false, body: [build()], onClose: () => {
        if (!det) return;
        const k = det.stack.indexOf(rec);
        if (k >= 0) det.stack.splice(k, 1);
        if (!rec.dead) { det.stack.slice(k).forEach((r) => { r.dead = true; r.ctl.close(null); }); det.stack.length = Math.min(det.stack.length, Math.max(k, 0)); }
      } });
      det.stack.push(rec);
      return rec.ctl;
    }
  };

  /* Dotaz na důvod (např. znepřístupnění, pozastavení). */
  UI.askReason = function (o) {
    return new Promise((res) => {
      const ta = h("textarea", { class: "textarea", id: "reason-ta", placeholder: o.placeholder || "", rows: 3 });
      const err = h("div", { class: "err", role: "alert" });
      UI.modal({ title: o.title, size: "narrow", body: [o.text ? h("p", null, o.text) : null, UI.field(o.label || "Důvod", ta, { req: true, err }), o.note ? h("div", { class: "note" }, ic("info"), h("div", null, o.note)) : null],
        onClose: (v) => res(typeof v === "string" ? v : null),
        buttons: [{ label: "Zrušit", value: null }, { label: o.okLabel || "Potvrdit", kind: o.danger ? "danger-solid" : "primary", icon: o.icon, onClick: (c) => {
          const v = ta.value.trim();
          if (v.length < (o.minLen || 5)) { err.textContent = "Uveďte důvod (nejméně " + (o.minLen || 5) + " znaků)."; ta.setAttribute("aria-invalid", "true"); ta.focus(); return false; }
          c.close(v); return false;
        } }] });
    });
  };

  /* ---------- tlačítka a drobnosti ---------- */
  UI.btn = function (label, o) {
    o = o || {};
    const b = h("button", { class: "btn btn-" + (o.kind || "secondary") + (o.sm ? " btn-sm" : "") + (o.lg ? " btn-lg" : "") + (o.block ? " btn-block" : "") + (o.cls ? " " + o.cls : ""), type: o.type || "button", title: o.title, disabled: !!o.disabled, "aria-label": o.aria, onclick: o.onClick }, o.icon ? ic(o.icon) : null, label ? h("span", null, label) : null);
    return b;
  };
  UI.iconBtn = (icon, label, onClick) => h("button", { class: "icon-btn", type: "button", "aria-label": label, title: label, onclick: onClick }, ic(icon));
  UI.link = (text, href, cls) => h("a", { class: cls || "id", href }, text);
  /* Uvnitř otevřeného detailu se entita otevře v dalším dialogu nad ním; jinde odkaz přejde na stránku. */
  UI.stackedClick = (page, id) => (ev) => {
    if (!UI.detail.isOpen() || !ev.currentTarget.closest("dialog")) return;
    const pg = E.pages[page];
    if (!pg || !pg.openStacked) return;
    ev.preventDefault();
    pg.openStacked(id);
  };
  UI.docLink = (d) => h("a", { class: "id", href: "#/dokumenty/" + d.id, onclick: UI.stackedClick("dokumenty", d.id) }, d.cj);
  UI.spisLink = (s) => h("a", { class: "id", href: "#/spisy/" + s.id, onclick: UI.stackedClick("spisy", s.id) }, s.znacka);

  const STAV = { otevrena: ["b-open", "Otevřený"], vyrizena: ["b-done", "Vyřízený"], uzavrena: ["b-closed", "Uzavřený"], predana: ["b-warn", "Předán do spisovny"], vespisovne: ["b-primary", "Ve spisovně"], znicena: ["b-destroyed", "Zničený"], prenesena: ["b-destroyed", "Předaný archivu"] };
  UI.stavBadge = function (e) {
    if (E.rbac.hidden(e)) return h("span", { class: "badge b-destroyed" }, "Zničený");
    const s = STAV[e.stav] || ["b-closed", e.stav];
    return h("span", { class: "badge " + s[0] }, s[1]);
  };
  /* Druh dokumentu: doručený (příchozí) × vlastní (vzniká v úřadu, včetně odchozích zásilek). */
  UI.druhDokumentu = (d) => (d.smer === "prichozi" ? "dorucene" : "vlastni");
  UI.druhBadge = function (d) {
    if (E.rbac.hidden(d)) return h("span", { class: "badge b-closed plain" }, "–");
    const dor = d.smer === "prichozi";
    return h("span", { class: "badge plain " + (dor ? "b-druh-dor" : "b-druh-vl"), title: dor ? "Doručený dokument (přijatý od odesílatele)" : d.smer === "odchozi" ? "Vlastní dokument vypravený adresátovi (odchozí)" : "Vlastní dokument (vznikl v úřadu)" }, ic(dor ? "inbox" : "fileText"), dor ? "Doručený" : d.smer === "odchozi" ? "Vlastní · odchozí" : "Vlastní");
  };
  UI.podobaBadge = (d) => h("span", { class: "chip", title: d.podoba === "analogova" ? "Listinný dokument bez komponent (souborů)" : "Elektronický dokument s komponentami (soubory)" }, d.podoba === "analogova" ? "Analogový" : "Digitální");
  UI.extraBadges = function (e) {
    const out = [];
    if (e.znepristupneno && E.rbac.hidden(e) === false) out.push(h("span", { class: "badge b-danger", title: "Znepřístupněno: " + e.znepristupneno.duvod }, "Znepřístupněno"));
    if (e.pozastaveni) out.push(h("span", { class: "badge b-warn", title: e.pozastaveni.duvod }, "Pozastaveno"));
    if (e.pristup && e.pristup.rezim === "omezeny") out.push(h("span", { class: "badge b-info plain", title: "Omezený přístup (5.1.2)" }, ic("lock"), "Omezený přístup"));
    return out;
  };
  UI.rezimChip = function (view) {
    if (!view) return h("span", { class: "chip" }, "–");
    const cls = "chip regime regime-" + (view.znak || "S");
    return h("span", { class: cls, title: view.text || "" }, view.label);
  };
  UI.rezimChipOf = (r) => h("span", { class: "chip regime regime-" + r.znak, title: D.rezimLong(r) }, D.rezimLabel(r));

  UI.banner = function (kind, title, text, actions) {
    const icon = { warn: "alertTriangle", danger: "alertCircle", info: "info" }[kind] || "info";
    return h("div", { class: "banner " + kind, role: kind === "info" ? "status" : "alert" }, ic(icon), h("div", { class: "grow" }, h("div", { class: "t" }, title), text ? h("div", { class: "sub" }, text) : null), actions || null);
  };

  UI.pageHead = function (o) {
    return h("div", { class: "page-head" },
      h("div", null, o.eyebrow ? h("div", { class: "eyebrow" }, o.icon ? ic(o.icon) : null, o.eyebrow) : null, h("h1", { class: "h-lg" }, o.title), o.sub ? h("p", { class: "sub body-sm" }, o.sub) : null),
      h("div", { class: "tools" }, o.tools || null));
  };
  UI.card = function (title, icon, body, tools, cls) {
    return h("section", { class: "card " + (cls || "") }, title ? h("div", { class: "card-head" }, h("h2", null, icon ? ic(icon) : null, title), tools ? h("div", { class: "row" }, tools) : null) : null, body);
  };
  UI.kv = function (rows) {
    const dl = h("dl", { class: "kv" });
    rows.forEach((r) => { if (!r) return; dl.append(h("dt", null, r[0]), h("dd", null, r[1] == null || r[1] === "" ? "–" : r[1])); });
    return dl;
  };
  UI.empty = (text, icon) => h("div", { class: "tbl-empty" }, ic(icon || "search"), h("div", null, text));

  /* ---------- formuláře ---------- */
  let fid = 0;
  UI.field = function (label, control, o) {
    o = o || {};
    const target = /^(INPUT|SELECT|TEXTAREA)$/.test(control.tagName) ? control : control.querySelector("input,select,textarea") || control;
    const id = target.id || (target.id = "f" + ++fid);
    const f = h("div", { class: "field" }, h("label", { for: id }, label, o.req ? h("span", { class: "req", "aria-hidden": "true" }, " *") : null), control, o.help ? h("div", { class: "help" }, o.help) : null, o.err || null);
    if (o.err) { o.err.id = o.err.id || id + "-err"; target.setAttribute("aria-describedby", o.err.id); }
    return f;
  };
  UI.errBox = () => h("div", { class: "err", role: "alert" });
  UI.setErr = function (control, errEl, msg) {
    errEl.textContent = msg || "";
    if (msg) { control.setAttribute("aria-invalid", "true"); errEl.prepend && null; } else control.removeAttribute("aria-invalid");
  };
  UI.input = (o) => h("input", Object.assign({ class: "input", type: "text" }, o || {}));
  UI.select = function (options, value, o) {
    const s = h("select", Object.assign({ class: "select" }, o || {}), options.map((x) => h("option", { value: x.v, selected: x.v === value }, x.l)));
    if (value !== undefined) s.value = value;
    return s;
  };
  UI.check = (label, o) => { const i = h("input", Object.assign({ type: "checkbox" }, o || {})); return h("label", { class: "check" }, i, label); };

  /* ---------- našeptávač ---------- */
  UI.typeahead = function (o) {
    let items = [], active = -1, picked = o.value || null;
    const input = h("input", { class: "input", type: "text", role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", placeholder: o.placeholder || "", autocomplete: "off", id: o.id || "ta" + ++fid });
    const list = h("ul", { class: "typeahead-list", role: "listbox", hidden: true });
    const wrap = h("div", { class: "typeahead" }, input, list);
    const hide = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); active = -1; };
    const draw = () => {
      U.clear(list);
      items.forEach((it, i) => list.appendChild(h("li", { role: "option", "aria-selected": i === active ? "true" : "false", onmousedown: (e) => { e.preventDefault(); pick(it); } }, h("div", null, it.label), it.sub ? h("div", { class: "muted body-sm" }, it.sub) : null)));
      if (!items.length) list.appendChild(h("li", { class: "muted", "aria-disabled": "true" }, o.emptyText || "Nic nenalezeno"));
      list.hidden = false; input.setAttribute("aria-expanded", "true");
    };
    const pick = (it) => { picked = it; input.value = it.label; hide(); if (o.onPick) o.onPick(it); };
    const run = () => { items = o.search(input.value.trim()).slice(0, 8); active = items.length ? 0 : -1; draw(); };
    input.addEventListener("input", () => { if (picked) { picked = null; if (o.onPick) o.onPick(null); } run(); });
    input.addEventListener("focus", () => { if (!picked) run(); });
    input.addEventListener("blur", () => setTimeout(hide, 120));
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); if (list.hidden) run(); else { active = Math.min(items.length - 1, active + 1); draw(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(0, active - 1); draw(); }
      else if (e.key === "Enter" && !list.hidden && items[active]) { e.preventDefault(); pick(items[active]); }
      else if (e.key === "Escape" && !list.hidden) { e.stopPropagation(); e.preventDefault(); hide(); }
    });
    return { el: wrap, input, get: () => picked, set: (it) => { picked = it; input.value = it ? it.label : ""; }, focus: () => input.focus() };
  };

  /* ---------- tabulka ---------- */
  UI.table = function (o) {
    let rows = o.rows || [];
    let sortKey = o.sortKey || null, sortDir = o.sortDir || 1, page = 1;
    const size = o.pageSize || 10;
    const selected = new Set();
    const cols = o.columns;
    const wrap = h("div", null);
    const tw = h("div", { class: "table-wrap" });
    const pager = h("div", { class: "pager" });
    wrap.appendChild(tw); if (!o.noPager) wrap.appendChild(pager);

    const val = (c, r) => (c.val ? c.val(r) : r[c.key]);
    const sorted = () => {
      if (!sortKey) return rows.slice();
      const c = cols.find((x) => x.key === sortKey);
      if (!c) return rows.slice();
      return rows.slice().sort((a, b) => {
        if (c.cmp) return c.cmp(a, b) * sortDir;
        const x = val(c, a), y = val(c, b);
        if (typeof x === "number" && typeof y === "number") return (x - y) * sortDir;
        return U.collator.compare(String(x == null ? "" : x), String(y == null ? "" : y)) * sortDir;
      });
    };
    const selectable = (r) => (o.isSelectable ? o.isSelectable(r) : true);
    const keyOf = (r) => (o.rowKey ? o.rowKey(r) : r.id);
    const notify = () => { if (o.onSelect) o.onSelect(selected); };

    function draw() {
      const all = sorted();
      const pages = o.noPager ? 1 : Math.max(1, Math.ceil(all.length / size));
      if (page > pages) page = pages;
      const view = o.noPager ? all : all.slice((page - 1) * size, page * size);
      const table = h("table", { class: "tbl" });
      if (o.caption) table.appendChild(h("caption", { class: "sr-only" }, o.caption));
      const tr = h("tr");
      if (o.selectable) {
        const selectables = all.filter(selectable);
        const chk = h("input", { type: "checkbox", "aria-label": "Vybrat vše", checked: selectables.length > 0 && selectables.every((r) => selected.has(keyOf(r))), onchange: (e) => { selectables.forEach((r) => (e.target.checked ? selected.add(keyOf(r)) : selected.delete(keyOf(r)))); draw(); notify(); } });
        tr.appendChild(h("th", { class: "w-chk", scope: "col" }, chk));
      }
      cols.forEach((c) => {
        const th = h("th", { scope: "col", class: c.thCls || "", "aria-sort": sortKey === c.key ? (sortDir === 1 ? "ascending" : "descending") : (c.sort === false ? null : "none") });
        if (c.sort === false) th.textContent = c.label;
        else th.appendChild(h("button", { type: "button", onclick: () => { if (sortKey === c.key) sortDir = -sortDir; else { sortKey = c.key; sortDir = 1; } page = 1; draw(); } }, c.label, sortKey === c.key ? ic(sortDir === 1 ? "chevronUp" : "chevronDown") : null));
        tr.appendChild(th);
      });
      table.appendChild(h("thead", null, tr));
      const tb = h("tbody");
      view.forEach((r) => {
        const k = keyOf(r);
        const row = h("tr", { class: (selected.has(k) ? "sel " : "") + (o.onRow ? "clickable " : "") + (o.rowClass ? o.rowClass(r) || "" : ""), tabindex: o.onRow ? "0" : null });
        if (o.onRow) {
          row.addEventListener("click", (e) => { if (e.target.closest("a,button,input,select,label")) return; o.onRow(r); });
          row.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.target.closest("a,button,input,select")) o.onRow(r); });
        }
        if (o.selectable) {
          const can = selectable(r);
          row.appendChild(h("td", { class: "w-chk" }, h("input", { type: "checkbox", disabled: !can, checked: selected.has(k), "aria-label": (can ? "Vybrat " : "Nelze vybrat ") + (o.rowLabel ? o.rowLabel(r) : k), onchange: (e) => { if (e.target.checked) selected.add(k); else selected.delete(k); draw(); notify(); } })));
        }
        cols.forEach((c) => row.appendChild(h("td", { class: c.cls || "" }, c.render ? c.render(r) : val(c, r))));
        tb.appendChild(row);
      });
      table.appendChild(tb);
      U.clear(tw);
      if (!all.length) tw.appendChild(UI.empty((o.empty && o.empty.text) || "Žádné záznamy neodpovídají zadaným podmínkám.", o.empty && o.empty.icon));
      else tw.appendChild(table);
      U.clear(pager);
      if (!o.noPager) {
        const from = all.length ? (page - 1) * size + 1 : 0, to = Math.min(all.length, page * size);
        pager.appendChild(h("div", { "aria-live": "polite" }, all.length ? "Zobrazeno " + from + "–" + to + " z " + U.num(all.length) : "Žádné záznamy"));
        if (pages > 1) {
          const pg = h("div", { class: "pg", role: "navigation", "aria-label": "Stránkování" });
          pg.appendChild(h("button", { type: "button", disabled: page === 1, "aria-label": "Předchozí stránka", onclick: () => { page--; draw(); } }, ic("chevronLeft")));
          const nums = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
          let last = 0;
          nums.forEach((n) => { if (n - last > 1) pg.appendChild(h("span", { class: "muted", style: { padding: "4px 2px" } }, "…")); pg.appendChild(h("button", { type: "button", "aria-current": n === page ? "true" : null, "aria-label": "Stránka " + n, onclick: () => { page = n; draw(); } }, String(n))); last = n; });
          pg.appendChild(h("button", { type: "button", disabled: page === pages, "aria-label": "Další stránka", onclick: () => { page++; draw(); } }, ic("chevronRight")));
          pager.appendChild(pg);
        }
      }
    }
    draw();
    return {
      el: wrap, selected,
      setRows: (r) => { rows = r; page = 1; const keys = new Set(r.map(keyOf)); Array.from(selected).forEach((k) => { if (!keys.has(k)) selected.delete(k); }); draw(); notify(); },
      redraw: draw,
      select: (keys) => { selected.clear(); keys.forEach((k) => selected.add(k)); draw(); notify(); },
      all: () => rows
    };
  };

  /* ---------- záložky ---------- */
  UI.tabs = function (items, active, onChange) {
    const bar = h("div", { class: "tabs", role: "tablist" });
    const panels = h("div");
    const btns = [];
    const cache = {};
    function show(id) {
      active = id;
      btns.forEach((b) => b.setAttribute("aria-selected", b.dataset.id === id ? "true" : "false"));
      U.clear(panels);
      const it = items.find((x) => x.id === id);
      panels.appendChild(h("div", { class: "tab-panel", role: "tabpanel", "aria-labelledby": "tab-" + id }, it.render()));
      if (onChange) onChange(id);
    }
    items.forEach((it) => {
      const b = h("button", { type: "button", role: "tab", id: "tab-" + it.id, "aria-selected": "false", dataset: { id: it.id }, onclick: () => show(it.id), onkeydown: (e) => {
        const i = btns.indexOf(b);
        if (e.key === "ArrowRight") { btns[(i + 1) % btns.length].focus(); btns[(i + 1) % btns.length].click(); }
        if (e.key === "ArrowLeft") { btns[(i - 1 + btns.length) % btns.length].focus(); btns[(i - 1 + btns.length) % btns.length].click(); }
      } }, it.label, it.count ? h("span", { class: "count" }, it.count) : null);
      btns.push(b); bar.appendChild(b);
    });
    show(active || items[0].id);
    return { el: h("div", null, bar, panels), show };
  };

  UI.dateIn = (o) => h("input", Object.assign({ class: "input", type: "date" }, o || {}));
  UI.fmtOsoba = (id) => { const o = D.osoba(id); return o ? D.osobaNazev(o) : "–"; };
  UI.osobaLink = (id) => { const o = D.osoba(id); return o ? h("a", { href: "#/rejstrik/" + o.id }, D.osobaNazev(o)) : "–"; };
  UI.dnuText = function (dnu) {
    if (dnu < 0) return "po lhůtě o " + (-dnu) + " " + U.plural(-dnu, "den", "dny", "dní");
    if (dnu === 0) return "dnes";
    return "za " + dnu + " " + U.plural(dnu, "den", "dny", "dní");
  };
})(window.ESSL = window.ESSL || {});


