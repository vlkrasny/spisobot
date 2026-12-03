/* Spuštění aplikace. */
(function (E) {
  "use strict";
  document.addEventListener("DOMContentLoaded", function () {
    E.store.init();
    E.router.start(document.getElementById("app"));
  });
})(window.ESSL);
