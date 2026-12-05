/* Doménová logika předání spisu do spisovny.
   Stavy spisu: Uzavřený (uzavrena) → Předán do spisovny (predana, čeká na převzetí) → Ve spisovně (vespisovne).
   Zpět do stavu Uzavřený vede akce „Vrátit ze spisovny“. Dokumenty ve spisu si svůj stav ponechávají (uzavřený). */
(function (E) {
  "use strict";
  const U = E.util, st = E.store, D = E.domain, R = E.rbac;
  const ok = D.ok, fail = D.fail;
  const S = () => st.state;

  D.SPIS_STAVY_SPISOVNA = { predana: "Předán do spisovny", vespisovne: "Ve spisovně" };

  D.spisyPredane = () => S().spisy.filter((s) => s.stav === "predana").sort((a, b) => ((a.spisovna || {}).predano || {}).datum < ((b.spisovna || {}).predano || {}).datum ? -1 : 1);
  D.spisyVeSpisovne = () => S().spisy.filter((s) => s.stav === "vespisovne");

  /* Spis zařazený do probíhajícího skartačního řízení nelze vrátit ze spisovny. */
  D.spisVRizeni = function (s) {
    const key = "s:" + s.id;
    return (D.rizeniBezi ? D.rizeniBezi() : []).find((rz) => rz.polozky.some((p) => !p.mimo && p.key === key)) || null;
  };

  /* Důvod, proč spis nelze předat, nebo prázdný řetězec. */
  D.whyNotPredat = function (s) {
    if (!R.can("spis.predat")) return R.denyReason("spis.predat");
    if (!R.isOwner(s)) return "Spis předává jeho zpracovatel (" + st.userName(s.zpracovatelId) + ") nebo správce.";
    if (s.znepristupneno) return "Znepřístupněný spis nelze předat.";
    if (s.stav === "predana") return "Spis je již předán do spisovny a čeká na převzetí.";
    if (s.stav === "vespisovne") return "Spis je již ve spisovně.";
    if (s.stav !== "uzavrena") return "Do spisovny lze předat pouze uzavřený spis.";
    return "";
  };

  D.predejDoSpisovny = function (id) {
    const s = D.spis(id);
    if (!s) return fail("Spis neexistuje.");
    const why = D.whyNotPredat(s);
    if (why) return fail(why);
    s.stav = "predana";
    s.spisovna = { predano: { datum: st.today(), uzivatelId: st.user().id }, prevzato: null, umisteni: "" };
    s.posledniZmena = st.today();
    st.log("Předání do spisovny", s.znacka, "Spis předán do spisovny (čeká na převzetí). Stav změněn z „Uzavřený“ na „Předán do spisovny“.");
    st.commit();
    return ok();
  };

  D.prevezmiVeSpisovne = function (id, f) {
    f = f || {};
    const s = D.spis(id);
    if (!s) return fail("Spis neexistuje.");
    if (!R.can("spis.prevzit")) return fail(R.denyReason("spis.prevzit"));
    if (s.stav !== "predana") return fail("Převzít lze pouze spis ve stavu „Předán do spisovny“.");
    const um = String(f.umisteni || "").trim();
    if (um.length < 3) return fail("Zadejte fyzické umístění spisu ve spisovně.", { pole: "umisteni" });
    if (um.length > 200) return fail("Fyzické umístění je příliš dlouhé (nejvýše 200 znaků).", { pole: "umisteni" });
    s.stav = "vespisovne";
    s.spisovna = Object.assign({}, s.spisovna, { prevzato: { datum: st.today(), uzivatelId: st.user().id }, umisteni: um });
    s.posledniZmena = st.today();
    st.log("Převzetí ve spisovně", s.znacka, "Spis převzat ve spisovně, umístění: " + um + ". Stav změněn na „Ve spisovně“.");
    st.commit();
    return ok();
  };

  /* Vrácení ze spisovny do stavu Uzavřený. Provádí pracovník spisovny; zrušit vlastní předání před převzetím smí i zpracovatel či správce. */
  D.whyNotVratit = function (s) {
    if (s.stav !== "predana" && s.stav !== "vespisovne") return "Spis není ve spisovně ani předán do spisovny.";
    const spisovna = R.can("spis.vratit");
    const puvodce = s.stav === "predana" && R.can("spis.predat") && R.isOwner(s);
    if (!spisovna && !puvodce) return s.stav === "predana" ? "Předání může zrušit zpracovatel spisu, správce nebo pracovník spisovny." : R.denyReason("spis.vratit");
    const rz = D.spisVRizeni(s);
    if (rz) return "Spis je zařazen do skartačního řízení " + rz.id + ".";
    return "";
  };

  D.vratZeSpisovny = function (id, duvod) {
    const s = D.spis(id);
    if (!s) return fail("Spis neexistuje.");
    const why = D.whyNotVratit(s);
    if (why) return fail(why);
    if (!duvod || duvod.trim().length < 5) return fail("Uveďte důvod vrácení (alespoň 5 znaků).", { pole: "duvod" });
    const z = D.SPIS_STAVY_SPISOVNA[s.stav];
    s.stav = "uzavrena";
    s.spisovna = null;
    s.posledniZmena = st.today();
    st.log("Vrácení ze spisovny", s.znacka, "Spis vrácen ze stavu „" + z + "“ do stavu „Uzavřený“. Důvod: " + duvod.trim() + ".");
    st.commit();
    return ok();
  };
})(window.ESSL = window.ESSL || {});
