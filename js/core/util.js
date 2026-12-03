/* Pomocné funkce: tvorba DOM, formát data (D. M. RRRR), SHA-256, export, validace IČO. */
(function (E) {
  "use strict";
  const U = (E.util = {});

  /* ---------- DOM ---------- */
  // h("div", {class:"x", onclick:fn, dataset:{a:1}}, "text", child, [children])
  U.h = function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === "value" || k === "checked" || k === "disabled" || k === "selected" || k === "hidden" || k === "readOnly") el[k] = v;
        else el.setAttribute(k, v === true ? "" : v);
      }
    }
    for (let i = 2; i < arguments.length; i++) U.append(el, arguments[i]);
    return el;
  };
  U.append = function (el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach((x) => U.append(el, x));
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  };
  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------- text ---------- */
  U.fold = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  U.collator = new Intl.Collator("cs", { numeric: true, sensitivity: "base" });
  U.pad = (n, w) => String(n).padStart(w || 2, "0");
  U.plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
  U.num = (n) => Number(n).toLocaleString("cs-CZ");
  U.bytes = (n) => (n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " kB" : (n / 1048576).toFixed(2).replace(".", ",") + " MB");

  /* ---------- datum a čas (uložené jako ISO řetězce bez časové zóny) ---------- */
  U.isoDate = (d) => d.getFullYear() + "-" + U.pad(d.getMonth() + 1) + "-" + U.pad(d.getDate());
  U.isoDateTime = (d) => U.isoDate(d) + "T" + U.pad(d.getHours()) + ":" + U.pad(d.getMinutes()) + ":" + U.pad(d.getSeconds());
  U.parse = (s) => {
    if (!s) return null;
    const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):?(\d{2})?)?/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
  };
  U.fmtDate = (s) => { const d = U.parse(s); return d ? d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear() : "–"; };
  U.fmtDateTime = (s, sec) => {
    const d = U.parse(s);
    return d ? U.fmtDate(s) + " " + U.pad(d.getHours()) + ":" + U.pad(d.getMinutes()) + (sec ? ":" + U.pad(d.getSeconds()) : "") : "–";
  };
  // "14. 5. 2025" nebo "14.5.2025" -> "2025-05-14", jinak null
  U.parseCz = (s) => {
    const m = String(s || "").trim().match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    if (d.getFullYear() !== +m[3] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[1]) return null;
    return U.isoDate(d);
  };
  U.addDays = (iso, n) => { const d = U.parse(iso); d.setDate(d.getDate() + n); return U.isoDate(d); };
  U.diffDays = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 86400000);
  U.year = (iso) => (iso ? +String(iso).slice(0, 4) : null);

  /* ---------- SHA-256 (synchronní, pro řetězec transakčního protokolu a hash komponent) ---------- */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  U.sha256 = function (input) {
    const data = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
    const len = data.length;
    const total = (((len + 9 + 63) >> 6) << 6);
    const buf = new Uint8Array(total);
    buf.set(data);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, Math.floor((len * 8) / 4294967296));
    dv.setUint32(total - 4, (len * 8) >>> 0);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const mj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + mj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += hh;
    }
    return Array.from(H, (x) => x.toString(16).padStart(8, "0")).join("");
  };

  /* ---------- export ---------- */
  U.download = function (filename, mime, content) {
    const blob = new Blob([content], { type: mime + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  U.csv = function (rows) {
    const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    return "\ufeff" + rows.map((r) => r.map(q).join(";")).join("\r\n");
  };
  U.xmlEsc = (s) => String(s == null ? "" : s).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));

  /* ---------- validace ---------- */
  // IČO: 8 číslic, kontrolní číslice podle modulo 11
  U.icoCheckDigit = function (first7) {
    let s = 0;
    for (let i = 0; i < 7; i++) s += +first7[i] * (8 - i);
    const m = s % 11;
    return (11 - m) % 10 === 0 && m === 1 ? 0 : (11 - m) % 10;
  };
  U.icoValid = function (ico) {
    if (!/^\d{8}$/.test(ico)) return false;
    return U.icoCheckDigit(ico.slice(0, 7)) === +ico[7];
  };
  U.icoComplete = (first7) => first7 + U.icoCheckDigit(first7);
  U.dsValid = (id) => /^[a-z0-9]{7}$/.test(id);

  /* ---------- ostatní ---------- */
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.uid = (p) => (p || "x") + Math.random().toString(36).slice(2, 8);
  U.clone = (o) => JSON.parse(JSON.stringify(o));
})(window.ESSL = window.ESSL || {});
