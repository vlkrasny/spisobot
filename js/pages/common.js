/* Sdílené dialogy a prvky používané více obrazovkami. */
(function (E) {
  "use strict";
  const U = E.util, h = U.h, st = E.store, D = E.domain, UI = E.ui, R = E.rbac;
  const ic = (n) => E.icon(n);
  const C = (E.common = {});

  C.reload = () => E.router.refresh();
  /* Údaje o zařazení entity do skartačního řízení (zařazen do výběru, rozhodnutí archivu, IdentifikatorDA). */
  C.vyberText = (v) => "Návrh " + v.navrhId + (v.operace ? " · operace „" + v.operace + "“" : "") + (v.skartacniRizeniId ? " · identifikátor řízení " + v.skartacniRizeniId : "") + (v.idDA ? " · IdentifikatorDA " + v.idDA : "");

  /* Údaje o vyřazení entity (zničení nebo přenos do digitálního archivu) jako dvojice [název, hodnota]. */
  C.vyrazeniPolozky = (e) => {
    const v = e && e.vyrazeni; if (!v) return [];
    const predano = e.stav === "prenesena";
    return [
      [predano ? "Datum přenosu do digitálního archivu" : "Datum zničení", U.fmtDate(v.datum)],
      ["Operace", v.operace || "–"],
      ["Důvod vyřazení", v.duvod || "–"],
      predano ? ["Identifikátor v digitálním archivu", v.idDA || "–"] : null,
      ["Identifikace rozhodnutí archivu", v.skartacniRizeniId || "–"],
      predano ? ["Identifikátor přejímky", v.prejimkaId || "–"] : null,
      ["Skartační řízení (návrh)", v.navrhId || "–"]
    ].filter(Boolean);
  };

  /* Metadata komponenty (příloha č. 8 VMV 85/2024) jako rozbalovací blok. */
  C.komponentaMeta = (d, k) => {
    const ln = (t) => h("div", { class: "body-sm" }, t);
    const puvodni = k.zPuvodni ? d.komponenty.find((x) => x.id === k.zPuvodni) : null;
    const odvozene = d.komponenty.filter((x) => x.zPuvodni === k.id);
    const zp = (k.zajistovaciPrvky || []).map((p, i) => h("div", { class: "stack", style: { gap: "2px", marginTop: "6px" } },
      h("div", { class: "label-md" }, "Zajišťovací prvek " + (i + 1) + ": " + p.typ + (p.uroven ? " (" + p.uroven + ")" : "")),
      UI.kv([["Poskytovatel", p.poskytovatel], ["Podepisující", p.podepisujici], ["Identifikace certifikátu", p.certifikatId || "–"], ["Platnost certifikátu", U.fmtDate(p.platnostOd) + " – " + U.fmtDate(p.platnostDo)],
        ["Rozhodný okamžik ověření", p.rozhodnyOkamzik ? U.fmtDateTime(p.rozhodnyOkamzik, true) : "–"], ["Ověřeno", U.fmtDateTime(p.overeno, true)], ["Způsob ověření", p.overeniZpusob || "–"],
        ["Výsledek ověření", h("span", { class: p.vysledek === "platný" ? "ok-text" : "danger-text" }, p.vysledek)], ["Zneplatnění certifikátu", p.zneplatneni ? U.fmtDate(p.zneplatneni) : "nezneplatněn"]])));
    return h("details", { class: "komp-meta", style: { marginTop: "4px" } }, h("summary", { class: "body-sm link", style: { cursor: "pointer" } }, "Metadata komponenty"),
      h("div", { style: { marginTop: "6px" } }, UI.kv([
        ["Identifikátor komponenty", h("span", { class: "mono" }, k.id)], ["Název souboru", k.nazev], ["Formát", k.format], ["Verze", String(k.verze || 1)], ["Velikost", U.bytes(k.velikost)],
        ["Typ komponenty", k.typ === "puvodni" ? "původní" : k.typ === "vedlejsi" ? "vedlejší" : "hlavní"],
        ["Hash (" + (k.hashAlgo || "SHA-256") + ")", h("span", { class: "hash" }, k.hash || "–")],
        ["Stav schválení", k.schvaleno ? "Schváleno (1)" : "Neschváleno (0)"],
        ["Datum poslední změny", k.datumZmeny ? U.fmtDate(k.datumZmeny) : "–"],
        k.datumZniceni ? ["Datum zničení komponenty", U.fmtDate(k.datumZniceni)] : null,
        puvodni ? ["Související komponenta", "Vznikla konverzí z „" + puvodni.nazev + "“ (" + puvodni.id + ")"] : null,
        odvozene.length ? ["Související komponenty", odvozene.map((x) => "„" + x.nazev + "“ (" + x.id + ")").join(", ")] : null,
        ["Zajišťovací prvky", (k.zajistovaciPrvky || []).length ? String(k.zajistovaciPrvky.length) : "žádné"]
      ]), zp.length ? h("div", { class: "stack", style: { gap: "4px" } }, zp) : null));
  };

  C.userOptions = (roles) => st.state.users.filter((u) => D.uzivatelAktivni(u) && (!roles || D.rolesOf(u).some((r) => roles.indexOf(r) >= 0))).map((u) => ({ v: u.id, l: u.jmeno + " – " + u.uzel }));

  /* ---------- časová osa z transakčního protokolu ---------- */
  C.historie = function (idents) {
    const set = new Set(idents.filter(Boolean));
    const rows = st.state.log.filter((r) => set.has(r.entita)).slice().reverse();
    if (!rows.length) return h("div", { class: "empty" }, "K entitě zatím nejsou v transakčním protokolu žádné záznamy.");
    return h("ol", { class: "timeline" }, rows.map((r) => h("li", null, h("time", null, U.fmtDateTime(r.ts)), h("div", null, h("div", null, h("span", { class: "chip" }, r.typ), " ", h("span", { class: "muted" }, st.userName(r.userId))), h("div", null, r.popis), r.vysledek !== "Úspěch" ? h("span", { class: "badge b-danger plain" }, r.vysledek) : null))));
  };

  /* ---------- stažení komponenty (demo obsah) ---------- */
  C.stahni = function (d, k) {
    const txt = "DEMO – obsah komponenty není součástí ukázkových dat.\n\nSoubor: " + k.nazev + "\nFormát: " + k.format + "\nVerze: " + k.verze + "\nSHA-256: " + k.hash + "\nDokument: " + d.cj + "\nVěc: " + d.vec + "\n";
    U.download(k.nazev.replace(/\.[^.]+$/, "") + "_demo.txt", "text/plain", txt);
    st.log("Přístup", d.cj, "Stažení komponenty „" + k.nazev + "“ (verze " + k.verze + ").");
    st.commit();
    UI.toast("Staženo demo-náhradu souboru „" + k.nazev + "“.", "info");
  };

  /* ---------- klíčová slova entity (spis / dokument) ---------- */
  C.klicovaSlova = function (key, why) {
    const e = D.byKey(key);
    const words = (e && e.klicovaSlova) || [];
    const row = h("div", { class: "kw-row" }, h("span", { class: "label-sm upper muted" }, ic("tag"), " Klíčová slova"));
    words.forEach((w) => row.appendChild(h("span", { class: "chip kw" }, w, why ? null : h("button", { type: "button", class: "kw-x", "aria-label": "Odebrat klíčové slovo " + w, title: "Odebrat", onclick: () => { if (UI.result(D.odeberKlicoveSlovo(key, w), "Klíčové slovo bylo odebráno.")) C.reload(); } }, ic("x")))));
    if (!words.length) row.appendChild(h("span", { class: "muted body-sm" }, "žádná"));
    if (why) return row;
    const inp = UI.input({ placeholder: "Nové klíčové slovo…", "aria-label": "Nové klíčové slovo", maxlength: 120, class: "input kw-input" });
    const add = () => {
      if (!inp.value.trim()) { inp.focus(); return; }
      const r = D.pridejKlicovaSlova(key, inp.value);
      if (UI.result(r, r.ok ? "Přidáno klíčových slov: " + r.pridano.length + (r.duplicitni.length ? " (již existující vynechána: " + r.duplicitni.length + ")" : "") + "." : "")) C.reload();
    };
    inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); add(); } });
    row.appendChild(h("span", { class: "kw-add" }, inp, UI.btn("Přidat", { icon: "plus", sm: true, onClick: add })));
    return row;
  };

  /* ---------- nahrávání komponent (přetažení / výběr / ukázkový soubor) ---------- */
  function pdfIsA(buf) {
    const u = new Uint8Array(buf);
    const slice = (a, b) => { let s = ""; for (let i = a; i < b; i++) s += String.fromCharCode(u[i]); return s; };
    const head = slice(0, Math.min(u.length, 200000)), tail = u.length > 200000 ? slice(Math.max(200000, u.length - 200000), u.length) : "";
    const m = (head + tail).match(/pdfaid:part(?:>|=")\s*(\d)/);
    const k = (head + tail).match(/pdfaid:conformance(?:>|=")\s*([A-Za-z])/);
    return m ? "PDF/A-" + m[1] + (k ? k[1].toLowerCase() : "b") : null;
  }
  /* Vrací { nodes, files, dz, err, check(), clear() }. files je živé pole záznamů { nazev, velikost, format, hash, stav, poznamka }. */
  C.uploader = function (opt) {
    opt = opt || {};
    const files = [];
    const id = opt.id || "f-files";
    const fileInput = h("input", { type: "file", multiple: true, class: "sr-only", id, "aria-label": "Vybrat soubory", onchange: (e) => addFiles(e.target.files) });
    const filesBox = h("div", { class: "stack", style: { gap: "var(--sp-sm)" } });
    const err = UI.errBox();
    const dz = h("div", { class: "dropzone", tabindex: "0", role: "button", "aria-label": "Přetáhněte soubor sem nebo klikněte pro výběr", onclick: () => fileInput.click(), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } },
      ondragover: (e) => { e.preventDefault(); dz.classList.add("drag"); }, ondragleave: () => dz.classList.remove("drag"), ondrop: (e) => { e.preventDefault(); dz.classList.remove("drag"); addFiles(e.dataTransfer.files); } },
      ic("upload"), h("div", { style: { fontWeight: 600 } }, "Přetáhněte soubor sem nebo klikněte pro výběr"), h("div", { class: "muted body-sm" }, "Povolené formáty: " + D.docAllowedFormats().join(", ") + " (max. " + st.state.nastaveni.maxVelikostMB + " MB)"));
    function addFiles(list) {
      Array.from(list).forEach((f) => {
        const rec = { nazev: f.name, velikost: f.size, format: D.extToFormat(f.name), hash: null, stav: "cte", poznamka: "" };
        files.push(rec); draw();
        const r = new FileReader();
        r.onload = () => {
          rec.hash = U.sha256(r.result);
          if (rec.format === "PDF/A-2b") { const a = pdfIsA(r.result); rec.format = a || "PDF"; rec.poznamka = a ? "Formát " + a + " ověřen" : "Není PDF/A – při uzavření spisu bude převedeno"; }
          else rec.poznamka = "Formát " + rec.format;
          rec.stav = "ok";
          const max = st.state.nastaveni.maxVelikostMB * 1048576;
          if (rec.velikost > max) { rec.stav = "chyba"; rec.poznamka = "Soubor překračuje limit " + st.state.nastaveni.maxVelikostMB + " MB"; }
          else if (!D.formatAllowed(rec.format)) { rec.stav = "chyba"; rec.poznamka = "Formát " + rec.format + " není přijímán"; }
          draw();
        };
        r.onerror = () => { rec.stav = "chyba"; rec.poznamka = "Soubor se nepodařilo načíst"; draw(); };
        r.readAsArrayBuffer(f);
      });
      fileInput.value = "";
    }
    function draw() {
      U.clear(filesBox);
      files.forEach((f, i) => filesBox.appendChild(h("div", { class: "file-row" }, ic("fileText"), h("div", { class: "grow" }, h("div", null, f.nazev), h("div", { class: "muted body-sm" }, U.bytes(f.velikost) + " • " + (f.stav === "cte" ? "Načítám a počítám otisk…" : f.poznamka)), f.hash ? h("div", { class: "hash" }, "SHA-256: " + f.hash) : null),
        h("span", { class: "badge " + (f.stav === "ok" ? "b-ok" : f.stav === "chyba" ? "b-danger" : "b-info") + " plain" }, f.stav === "ok" ? "Validní" : f.stav === "chyba" ? "Nepřijato" : "Zpracování"),
        UI.iconBtn("x", "Odebrat soubor " + f.nazev, () => { files.splice(i, 1); draw(); }))));
      err.textContent = "";
      if (opt.onChange) opt.onChange(files);
    }
    const demoBtn = UI.btn("Přidat ukázkový soubor (demo)", { sm: true, icon: "paperclip", onClick: () => { const n = files.length + 1; addFiles([new File(["%PDF-1.7\n<pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>\nUkázkový obsah dokumentu č. " + n + " – " + st.nowIso()], (opt.demoName || "Ukazkovy_dokument_") + n + ".pdf", { type: "application/pdf" })]); } });
    /* Vrátí text chyby (nebo ""), když soubory nejsou připraveny k odeslání. */
    function check(required) {
      let m = "";
      if (required && !files.length) m = "Připojte alespoň jednu komponentu.";
      else if (files.some((f) => f.stav === "cte")) m = "Počkejte na dokončení načtení souborů.";
      else if (files.some((f) => f.stav === "chyba")) m = "Odeberte nepřijaté soubory.";
      err.textContent = m;
      return m;
    }
    function clear() { files.length = 0; draw(); err.textContent = ""; }
    return { files, dz, err, check, clear, redraw: draw,
      nodes: [fileInput, dz, h("div", { class: "row" }, demoBtn, h("span", { class: "muted body-sm" }, "Pro vyzkoušení bez vlastního souboru.")), err, filesBox] };
  };

  /* ---------- našeptávač osob z jmenného rejstříku ---------- */
  C.osobaItem = (o) => ({ id: o.id, label: D.osobaNazev(o), sub: o.id + (o.ico ? " · IČO " + o.ico : "") + (o.idDs ? " · ID DS " + o.idDs : "") + " · " + (o.stav === "ztotozneno" ? "ztotožněno" : "neztotožněno"), osoba: o });
  C.osobaTypeahead = function (o) {
    o = o || {};
    return UI.typeahead({ placeholder: o.placeholder || "Jméno, název, IČO nebo ID datové schránky…", id: o.id, value: o.value, onPick: o.onPick, emptyText: "Subjekt nebyl nalezen. Založte nový záznam.",
      search: (q) => { const f = U.fold(q); return st.state.osoby.filter((x) => !x.slouceno && (!f || U.fold(D.osobaNazev(x) + " " + x.ico + " " + x.idDs + " " + x.id).indexOf(f) >= 0)).map(C.osobaItem); } });
  };
  C.osobaCard = function (o, tools) {
    const zt = o.stav === "ztotozneno";
    return h("div", { class: "person-card" }, h("div", { class: "avatar-sm" }, ic(zt ? "shieldCheck" : "user")),
      h("div", { class: "grow" }, h("div", null, h("a", { href: "#/rejstrik/" + o.id }, D.osobaNazev(o))), h("div", { class: "muted body-sm" }, [o.idDs ? "ID DS: " + o.idDs : null, o.ico ? "IČO: " + o.ico : null, zt ? "Ztotožněno (" + o.zdroj + ")" : "Neztotožněno"].filter(Boolean).join(" · "))),
      h("span", { class: "badge " + (zt ? "b-ok" : "b-warn") + " plain" }, zt ? "Ztotožněno" : "Neztotožněno"), tools || null);
  };

  /* ---------- formulář osoby (nový / úprava) ---------- */
  C.osobaDialog = function (opt) {
    opt = opt || {};
    const ex = opt.osoba || null;
    const data = Object.assign({ typ: "FO" }, ex || {}, opt.predvyplnit || {});
    const typSel = UI.select(Object.keys(D.OSOBA_TYPY).map((k) => ({ v: k, l: D.OSOBA_TYPY[k] })), data.typ, { disabled: !!ex });
    const F = {};
    const mk = (k, label, o2) => { const i = UI.input(Object.assign({ value: data[k] || "", name: k }, (o2 && o2.attrs) || {})); const err = UI.errBox(); F[k] = { i, err, wrap: UI.field(label, i, { req: o2 && o2.req, help: o2 && o2.help, err }) }; return F[k]; };
    mk("titul", "Titul"); mk("jmeno", "Jméno", { req: true }); mk("prijmeni", "Příjmení", { req: true });
    mk("datumNarozeni", "Datum narození", { help: "Nutné pro ztotožnění v registru obyvatel.", attrs: { type: "date" } });
    mk("nazev", "Název", { req: true }); mk("druhPodnikani", "Druh podnikání");
    mk("ico", "IČO", { help: "8 číslic, platná kontrolní číslice.", attrs: { inputmode: "numeric", maxlength: 8 } });
    mk("idDs", "ID datové schránky", { help: "7 znaků (malá písmena a číslice).", attrs: { maxlength: 7 } });
    mk("email", "E-mail", { attrs: { type: "email" } }); mk("adresa", "Adresa");
    const grid = h("div", { class: "form-grid" });
    const show = () => {
      const t = typSel.value;
      const vis = { titul: t === "FO", jmeno: t === "FO" || t === "PFO", prijmeni: t === "FO" || t === "PFO", datumNarozeni: t === "FO" || t === "PFO", nazev: t === "PO" || t === "OVM" || t === "PFO", druhPodnikani: t === "PFO", ico: t !== "FO", idDs: true, email: true, adresa: true };
      U.clear(grid);
      Object.keys(vis).forEach((k) => { if (vis[k]) grid.appendChild(F[k].wrap); });
      F.nazev.wrap.querySelector("label").firstChild.textContent = t === "PFO" ? "Obchodní jméno" : "Název";
      const req = (k, on) => { const l = F[k].wrap.querySelector("label"); const r = l.querySelector(".req"); if (on && !r) l.appendChild(h("span", { class: "req", "aria-hidden": "true" }, " *")); if (!on && r) r.remove(); };
      req("nazev", t === "PO" || t === "OVM"); req("ico", t !== "FO");
    };
    typSel.addEventListener("change", show); show();
    const dupBox = h("div");
    const body = [ex ? null : UI.field("Typ subjektu", typSel), ex ? h("div", { class: "muted body-sm" }, "Typ subjektu: " + D.OSOBA_TYPY[ex.typ]) : null, grid, dupBox];
    const collect = () => { const o = { typ: typSel.value }; Object.keys(F).forEach((k) => { o[k] = F[k].i.value.trim(); }); return o; };
    return UI.modal({ title: ex ? "Upravit záznam jmenného rejstříku" : "Nový subjekt ve jmenném rejstříku", size: "wide", body,
      buttons: [{ label: "Zrušit", value: null }, { label: ex ? "Uložit změny" : "Vytvořit záznam", kind: "primary", icon: "save", onClick: (c) => {
        const d = collect();
        Object.keys(F).forEach((k) => UI.setErr(F[k].i, F[k].err, ""));
        const errs = D.validujOsobu(d);
        if (Object.keys(errs).length) { Object.keys(errs).forEach((k) => F[k] && UI.setErr(F[k].i, F[k].err, errs[k])); const first = F[Object.keys(errs)[0]]; if (first) first.i.focus(); return false; }
        if (ex) { const r = D.upravOsobu(ex.id, d); if (!UI.result(r, "Záznam byl uložen.")) return false; if (opt.onSaved) opt.onSaved(D.osoba(ex.id)); return; }
        const dup = D.duplicity(Object.assign({ id: "" }, d));
        if (dup.length && !c.potvrzeno) {
          c.potvrzeno = true;
          U.clear(dupBox);
          dupBox.appendChild(UI.banner("warn", "Možná duplicita (" + dup.length + ")", dup.map((x) => D.osobaNazev(x) + " (" + x.id + ")").join("; ") + ". Pokud chcete přesto vytvořit nový záznam, potvrďte znovu; duplicity lze později sloučit."));
          return false;
        }
        const r = D.vytvorOsobu(d);
        if (!UI.result(r, "Záznam " + (r.osoba && r.osoba.id) + " byl vytvořen.")) return false;
        if (opt.onSaved) opt.onSaved(r.osoba);
      } }] });
  };

  /* ---------- založit spis ---------- */
  C.zalozSpisDialog = function (opt) {
    opt = opt || {};
    const leaves = D.vsLeaves().sort((a, b) => U.collator.compare(a.znak, b.znak));
    const vsSel = UI.select([{ v: "", l: "Vyberte věcnou skupinu…" }].concat(leaves.map((v) => ({ v: v.id, l: v.znak + " – " + v.nazev }))), opt.vsId || "");
    const nazev = UI.input({ placeholder: "Např. Žádost o stavební povolení – rodinný dům", maxlength: 200 });
    const nazevErr = UI.errBox(), vsErr = UI.errBox();
    const zprac = UI.select(C.userOptions(["zpracovatel", "spravce"]), st.user().role === "zpracovatel" ? st.user().id : "u1");
    const lhuta = UI.dateIn({ min: st.today() });
    const typBox = h("div", { class: "stack", style: { gap: "var(--sp-md)" } });
    const info = h("div", { class: "note" });
    let tsSel, scSel, newTs;
    const refresh = () => {
      U.clear(typBox);
      const v = D.vs(vsSel.value);
      if (!v) { info.hidden = true; return; }
      info.hidden = false;
      if (v.typove) {
        const list = st.state.typSpisy.filter((t) => t.vsId === v.id && !t.datumUzavreni);
        tsSel = UI.select(list.map((t) => ({ v: t.id, l: t.nazev })).concat([{ v: "__new", l: "+ Nový typový spis…" }]), list.length ? list[0].id : "__new");
        newTs = UI.input({ placeholder: "Název nového typového spisu (např. stavba)" });
        const newWrap = UI.field("Název nového typového spisu", newTs, { req: true });
        scSel = UI.select([]);
        const fillSc = () => {
          U.clear(scSel);
          const sab = (st.state.sablony[v.id] || { soucasti: [] }).soucasti;
          const ts = st.idx.ts[tsSel.value];
          const src = ts ? ts.soucasti.map((s) => ({ v: s.id, l: s.znak + " " + s.nazev + " (" + D.rezimLabel(D.rezim(s.rezimId)) + ")" })) : sab.map((s, i) => ({ v: "tpl" + i, l: v.znak + "." + s.znak + " " + s.nazev + " (" + D.rezimLabel(D.rezim(s.rezimId)) + ")" }));
          src.forEach((o) => scSel.appendChild(h("option", { value: o.v }, o.l)));
          newWrap.hidden = tsSel.value !== "__new";
        };
        tsSel.addEventListener("change", fillSc); fillSc();
        typBox.append(UI.field("Typový spis", tsSel, { req: true }), newWrap, UI.field("Součást typového spisu", scSel, { req: true, help: "Skartační režim se u typových spisů určuje na úrovni součásti; díl režim zdědí." }));
        info.replaceChildren(ic("info"), h("div", null, "Věcná skupina je typová – spis se zakládá jako díl součásti typového spisu."));
      } else {
        info.replaceChildren(ic("info"), h("div", null, "Skartační režim ze věcné skupiny: ", h("strong", null, D.rezimLabel(D.rezim(v.rezimId))), " – " + (D.rezim(v.rezimId) || {}).udalost + "."));
      }
    };
    vsSel.addEventListener("change", refresh); refresh();
    const body = [UI.field("Název spisu", nazev, { req: true, err: nazevErr }), UI.field("Věcná skupina", vsSel, { req: true, err: vsErr }), typBox, info,
      h("div", { class: "form-grid" }, UI.field("Zpracovatel", zprac), UI.field("Lhůta k vyřízení", lhuta))];
    return UI.modal({ title: "Založit spis", size: "wide", body, buttons: [{ label: "Zrušit", value: null }, { label: "Založit spis", kind: "primary", icon: "folderPlus", onClick: () => {
      UI.setErr(nazev, nazevErr, ""); UI.setErr(vsSel, vsErr, "");
      if (!nazev.value.trim()) { UI.setErr(nazev, nazevErr, "Zadejte název spisu."); nazev.focus(); return false; }
      const v = D.vs(vsSel.value);
      if (!v) { UI.setErr(vsSel, vsErr, "Vyberte věcnou skupinu."); vsSel.focus(); return false; }
      const f = { nazev: nazev.value, vsId: v.id, zpracovatelId: zprac.value, lhutaVyrizeni: lhuta.value || null, docId: opt.docId };
      if (v.typove) {
        let tsId = tsSel.value, soucastId = scSel.value;
        if (tsId === "__new") {
          const r0 = D.zalozTypovySpis(v.id, newTs.value);
          if (!UI.result(r0)) return false;
          tsId = r0.ts.id;
          const idx = parseInt(String(soucastId).replace("tpl", ""), 10) || 0;
          soucastId = r0.ts.soucasti[idx] ? r0.ts.soucasti[idx].id : r0.ts.soucasti[0].id;
        }
        f.tsId = tsId; f.soucastId = soucastId;
      }
      const r = D.zalozSpis(f);
      if (!UI.result(r, "Spis " + (r.spis && r.spis.znacka) + " byl založen.")) return false;
      if (r.varovani) UI.toast(r.varovani, "warn");
      if (opt.onDone) opt.onDone(r.spis); else E.router.go("#/spisy/" + r.spis.id);
    } }] });
  };

  /* ---------- vložit dokument do spisu ---------- */
  C.vlozDoSpisuDialog = function (doc, onDone) {
    let picked = null;
    const ta = UI.typeahead({ placeholder: "Spisová značka nebo název spisu…", search: (q) => { const f = U.fold(q); return st.state.spisy.filter((s) => s.stav === "otevrena" && !R.hidden(s) && (!f || U.fold(s.znacka + " " + s.nazev).indexOf(f) >= 0)).map((s) => ({ id: s.id, label: s.znacka + " – " + s.nazev, sub: D.vsLabel(s.vsId), spis: s })); }, onPick: (it) => { picked = it; } });
    const note = h("div", { class: "note" }, ic("info"), h("div", null, "Vložit lze pouze do otevřeného spisu. Dokument bude zatříděn do věcné skupiny spisu. U věcných skupin s číslem jednacím ze spisové značky se dokumentu přidělí nové číslo jednací."));
    const dlg = UI.modal({ title: "Vložit dokument do spisu", body: [h("p", null, h("strong", null, doc.cj), " – ", doc.vec), UI.field("Spis", ta.el, { req: true }), note,
      h("div", null, UI.btn("Založit nový spis…", { icon: "folderPlus", onClick: () => { C.zalozSpisDialog({ docId: doc.id, vsId: doc.vsId && D.vs(doc.vsId) && D.vsLeaf(D.vs(doc.vsId)) ? doc.vsId : "", onDone: (s) => { dlg.close(null); if (onDone) onDone(s); } }); } }))],
      buttons: [{ label: "Zrušit", value: null }, { label: "Vložit", kind: "primary", icon: "folder", onClick: (c) => {
        if (!picked) { UI.toast("Vyberte spis ze seznamu.", "warn"); return false; }
        const r = D.vlozDoSpisu(doc.id, picked.id);
        if (!UI.result(r, "Dokument byl vložen do spisu " + picked.spis.znacka + ".")) return false;
        if (onDone) onDone(picked.spis);
      } }] });
    return dlg;
  };

  /* ---------- znepřístupnění ---------- */
  C.znepristupniDialog = async function (key, done) {
    const e = D.byKey(key);
    const reason = await UI.askReason({ title: "Znepřístupnit " + (D.kindOf(e) === "spis" ? "spis " : "dokument ") + D.ident(e), label: "Důvod znepřístupnění",
      text: "Znepřístupnění se provádí jednotlivě, vždy s uvedením důvodu. Běžným uživatelům se entita jeví jako zničená; zpřístupnit ji může pouze posuzovatel skartační operace.", note: "Hromadné znepřístupnění systém neumožňuje (7.2.13).", okLabel: "Znepřístupnit", danger: true, icon: "shieldX", minLen: 10, placeholder: "Např. chybně přijatá písemnost obsahující osobní údaje třetí osoby" });
    if (!reason) return;
    const r = D.znepristupni(key, reason);
    if (UI.result(r, "Entita byla znepřístupněna.") && done) done();
  };

  /* ---------- spisovna: předání, převzetí a vrácení spisu ---------- */
  C.predejDoSpisovnyDialog = async function (s, done) {
    const why = D.whyNotPredat(s);
    if (why) { UI.toast(why, "warn"); return; }
    const ok = await UI.confirm({ title: "Předat spis do spisovny", text: "Spis " + s.znacka + " (" + s.nazev + ") bude předán do spisovny a bude čekat na převzetí. Pracovník spisovny po převzetí zapíše jeho fyzické umístění. Do předání lze spis vrátit.", okLabel: "Předat do spisovny", icon: "archive" });
    if (ok && UI.result(D.predejDoSpisovny(s.id), "Spis byl předán do spisovny.") && done) done();
  };
  C.prevezmiSpisDialog = function (s, done) {
    const um = UI.input({ placeholder: "Např. Spisovna, regál B2, box 21", maxlength: 200, value: "" });
    const err = UI.errBox();
    um.addEventListener("input", () => UI.setErr(um, err, ""));
    UI.modal({ title: "Převzít spis ve spisovně", size: "narrow", body: [h("p", null, h("strong", null, s.znacka), " – ", s.nazev), h("p", { class: "muted body-sm" }, "Předal: " + (s.spisovna && s.spisovna.predano ? st.userName(s.spisovna.predano.uzivatelId) + ", " + U.fmtDate(s.spisovna.predano.datum) : "–")), UI.field("Fyzické umístění ve spisovně", um, { req: true, err })],
      buttons: [{ label: "Zrušit", value: null }, { label: "Převzít", kind: "primary", icon: "checkCircle", onClick: () => {
        const r = D.prevezmiVeSpisovne(s.id, { umisteni: um.value });
        if (!r.ok) { if (r.pole === "umisteni") { UI.setErr(um, err, r.error); um.focus(); } else UI.toast(r.error, "err"); return false; }
        UI.toast("Spis byl převzat ve spisovně.", "ok"); if (done) done();
      } }] });
  };
  C.vratZeSpisovnyDialog = async function (s, done) {
    const why = D.whyNotVratit(s);
    if (why) { UI.toast(why, "warn"); return; }
    const d = await UI.askReason({ title: s.stav === "predana" ? "Zrušit předání do spisovny" : "Vrátit spis ze spisovny", text: "Spis " + s.znacka + " se vrátí do stavu „Uzavřený“. Důvod se zapíše do transakčního protokolu.", label: "Důvod vrácení", okLabel: "Vrátit spis", icon: "rotate", placeholder: "Např. spis je potřeba doplnit nebo znovu otevřít" });
    if (d && UI.result(D.vratZeSpisovny(s.id, d), "Spis byl vrácen do stavu Uzavřený.") && done) done();
  };
  /* ---------- tisk / export ---------- */
  C.csv = function (name, rows) { U.download(name, "text/csv", U.csv(rows)); };
})(window.ESSL);





