// Tab router. Addresses: #en/word, #fr/verb, #ipa (old #word links open the English tab)
(function () {
  "use strict";
  var tabs = ["en", "fr", "ipa"];
  var panels = ["en", "th", "fr", "ipa"];
  var current = "en";
  var SEARCH = { en: "q", th: "th-q", fr: "fr-q", ipa: "ipa-text" };

  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    var tab = "en", arg = "";
    var m = h.match(/^(en|th|fr|ipa)(?:\/(.*))?$/);
    if (m) { tab = m[1]; arg = m[2] || ""; }
    else if (h) { arg = h; }

    panels.forEach(function (p) { document.getElementById("panel-" + p).hidden = p !== tab; });
    var top = tab === "th" ? "en" : tab;
    tabs.forEach(function (t) {
      var a = document.querySelector('[data-tab="' + t + '"]');
      a.classList.toggle("on", t === top);
      a.setAttribute("aria-selected", t === top ? "true" : "false");
    });
    // switching between dictionary and thesaurus keeps the word
    if (tab === "en" || tab === "th") {
      document.querySelectorAll(".subtabs a").forEach(function (a) {
        a.href = "#" + a.getAttribute("data-sub") + (arg ? "/" + encodeURIComponent(arg) : "");
      });
      document.querySelector('[data-tab="en"]').href = "#" + tab + (arg ? "/" + encodeURIComponent(arg) : "");
    }

    // the French tab also remembers its last word, so 2 brings it back
    if (tab === "fr") document.querySelector('[data-tab="fr"]').href = "#fr" + (arg ? "/" + encodeURIComponent(arg) : "");
    current = tab;
    // leaving a tab: release a search box that is now hidden
    var ae = document.activeElement;
    if (ae && ae !== document.body && !ae.getClientRects().length) ae.blur();

    if (tab === "en") window.EN.show(arg);
    if (tab === "th") window.TH.show(arg);
    if (tab === "fr") window.FR.show(arg);
  }

  window.addEventListener("hashchange", function () { route(); window.scrollTo(0, 0); });

  /* Keyboard shortcuts: / focuses the search box, 1 2 3 switch tabs, Esc leaves a box.
     After a search the box gives up the cursor, so the shortcuts work straight away. */
  function visible(el) { return !!(el && el.getClientRects().length); }

  function typingIn(el) {
    if (!el || el === document.body) return false;
    var tag = el.tagName;
    if (!(tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable)) return false;
    // a box in a tab that is now hidden still holds the cursor in some browsers: release it
    if (!visible(el)) { el.blur(); return false; }
    return true;
  }

  // the key, even when a Korean (or other) keyboard layout is active
  function keyOf(e) {
    var map = { Slash: "/", NumpadDivide: "/", Digit1: "1", Digit2: "2", Digit3: "3", Numpad1: "1", Numpad2: "2", Numpad3: "3" };
    if (e.key === "/" || e.key === "1" || e.key === "2" || e.key === "3") return e.key;
    return map[e.code] || e.key;
  }

  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = document.activeElement;
    if (typingIn(t)) {
      if (e.key === "Escape") t.blur();
      return;
    }
    var k = keyOf(e);
    if (k === "/") {
      var el = document.getElementById(SEARCH[current]);
      if (el) {
        e.preventDefault();
        el.focus();
        if (el.select) el.select();
        window.scrollTo(0, 0);
      }
    } else if (k === "1" || k === "2" || k === "3") {
      var a = document.querySelector('[data-tab="' + tabs[+k - 1] + '"]');
      if (a) { e.preventDefault(); location.hash = a.getAttribute("href"); }
    }
  });

  // after Search, take the cursor out of the box (also hides the phone keyboard)
  document.addEventListener("submit", function (e) {
    if (/^(search|th-search|fr-search)$/.test(e.target.id)) {
      var el = document.activeElement;
      if (el && el.blur) el.blur();
    }
  });

  route();
})();
