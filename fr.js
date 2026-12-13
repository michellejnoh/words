(function () {
  "use strict";

  var FIGARO = "https://leconjugueur.lefigaro.fr/conjugaison/verbe/";
  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $("fr-status"), resultEl = $("fr-result"), q = $("fr-q");

  var TENSES = "PIJFCSTYGKW";
  var PRON = ["je", "tu", "il", "nous", "vous", "ils"];
  var REFL = ["me", "te", "se", "nous", "vous", "se"];
  var IMP_REFL = ["", "toi", "", "nous", "vous", ""];

  // Verbs that take être in compound tenses
  var ETRE = ("aller apparaître arriver débeller décéder devenir échoir entrer intervenir mourir naître naitre " +
    "partir parvenir provenir redevenir repartir rester resurvenir retomber revenir survenir tomber venir").split(" ");
  // Take être, or avoir when they have a direct object
  var DUAL = "descendre monter passer rentrer retourner sortir ressortir redescendre remonter repasser".split(" ");
  // Common verbs beginning with an aspirated h (no elision: je hais, not j'hais)
  var H_ASP = ("haïr hacher haleter hanter harceler harponner hasarder hâter hausser héler hennir hérisser " +
    "heurter hisser honnir hoqueter huer hululer hurler").split(" ");

  var verbs = null, byPlain = null, loading = null;

  function plain(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  function build() {
    verbs = {}; byPlain = {};
    window.FR_VERBS.split("|").forEach(function (row) {
      var p = row.split(" ");
      verbs[p[0]] = [parseInt(p[1], 10), parseInt(p[2], 36)];
      var k = plain(p[0]);
      (byPlain[k] = byPlain[k] || []).push(p[0]);
    });
  }

  function load() {
    if (verbs) return Promise.resolve();
    if (window.FR_VERBS) { build(); return Promise.resolve(); }
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "fr-verbs.js";
      s.onload = function () { build(); resolve(); };
      s.onerror = function () { loading = null; reject(new Error("load")); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function forms(verb) {
    var v = verbs[verb];
    var stem = verb.slice(0, v[0]);
    var tpl = window.FR_MODELS[v[1]].split(";");
    var out = {};
    for (var i = 0; i < TENSES.length; i++) {
      out[TENSES[i]] = tpl[i] ? tpl[i].split(",").map(function (e) { return e === "-" ? null : stem + e; }) : [];
    }
    return out;
  }

  function vowelStart(w, verb) {
    if (/^h/.test(w)) return H_ASP.indexOf(verb) < 0;
    return /^[aeiouyàâäéèêëîïôöûùüœæ]/.test(w);
  }
  // join a word that may elide (je, me, te, se, que) with the next word
  function join(a, b, verb) {
    if (/^(je|me|te|se|que)$/.test(a.split(" ").pop()) && vowelStart(b, verb)) return a.slice(0, -1) + "’" + b;
    return a + " " + b;
  }

  function agree(K, plural) {
    var m = K[0], f = K[2] || m + "e", mp = K[1] || m + "s", fp = K[3] || f + "s";
    if (!plural) return f.indexOf(m) === 0 && f !== m ? m + "(" + f.slice(m.length) + ")" : m;
    if (mp === m + "s" && fp === m + "es") return m + "(e)s";
    if (fp.indexOf(mp) === 0 && fp !== mp) return mp + "(" + fp.slice(mp.length) + ")";
    return mp;
  }

  function conjugate(verb, refl) {
    var F = forms(verb);
    var A = forms("avoir"), E = forms("être");
    var auxIsEtre = refl || ETRE.indexOf(verb) >= 0 || DUAL.indexOf(verb) >= 0;
    var X = auxIsEtre ? E : A;
    var K = F.K;
    var hasPP = K && K[0];

    function pp(i) { return auxIsEtre ? agree(K, i >= 3) : K[0]; }

    function simple(t, subj) {
      return (F[t] || []).map(function (f, i) {
        if (!f) return null;
        var s = refl ? join(PRON[i], join(REFL[i], f, verb), verb) : join(PRON[i], f, verb);
        return subj ? join("que", s, "") : s;
      });
    }
    function compound(auxT, base, subj) {
      if (!hasPP) return [];
      return (F[base] || []).map(function (f, i) {
        if (!f) return null;
        var aux = X[auxT][i];
        var s = refl ? join(PRON[i], join(REFL[i], aux, "être"), "être") : join(PRON[i], aux, "avoir");
        s += " " + pp(i);
        return subj ? join("que", s, "") : s;
      });
    }
    function imperative() {
      return (F.Y || []).map(function (f, i) {
        if (!f) return null;
        return refl ? f + "-" + IMP_REFL[i] : f;
      });
    }
    function impPast() {
      if (refl || !hasPP) return [];
      var aux = auxIsEtre ? [0, "sois", 0, "soyons", "soyez", 0] : [0, "aie", 0, "ayons", "ayez", 0];
      return (F.Y || []).map(function (f, i) { return f && aux[i] ? aux[i] + " " + pp(i) : null; });
    }
    var se = function (w) { return refl ? join("se", w, verb) : w; };
    var inf = refl ? join("se", verb, verb) : verb;
    var auxInf = auxIsEtre ? "être" : "avoir";
    var auxPart = auxIsEtre ? "étant" : "ayant";
    var ppAll = hasPP ? (auxIsEtre ? K[0] + "(e)(s)" : K[0]) : "";

    var pastPart = hasPP ? [K[0], K[2], K[1], K[3]].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(", ") : "";

    return {
      inf: inf, auxIsEtre: auxIsEtre, dual: !refl && DUAL.indexOf(verb) >= 0,
      group: verb === "être" || verb === "avoir" ? "auxiliaire" : verb === "aller" ? "3e groupe" :
        /er$/.test(verb) ? "1er groupe" : /ir$/.test(verb) && F.G[0] && /issant$/.test(F.G[0]) ? "2e groupe" : "3e groupe",
      pp: pastPart, ppr: F.G[0] || "",
      modes: [
        ["Indicatif", [
          ["Présent", simple("P")], ["Passé composé", compound("P", "P")],
          ["Imparfait", simple("I")], ["Plus-que-parfait", compound("I", "I")],
          ["Passé simple", simple("J")], ["Passé antérieur", compound("J", "J")],
          ["Futur simple", simple("F")], ["Futur antérieur", compound("F", "F")]
        ]],
        ["Subjonctif", [
          ["Présent", simple("S", true)], ["Passé", compound("S", "S", true)],
          ["Imparfait", simple("T", true)], ["Plus-que-parfait", compound("T", "T", true)]
        ]],
        ["Conditionnel", [
          ["Présent", simple("C")], ["Passé", compound("C", "C")]
        ]],
        ["Impératif", [
          ["Présent", imperative()], ["Passé", impPast()]
        ]],
        ["Participe", [
          ["Présent", F.G[0] ? [se(F.G[0])] : []],
          ["Passé", hasPP ? [pastPart, (refl ? "s’étant " : auxPart + " ") + ppAll] : []]
        ]],
        ["Infinitif", [
          ["Présent", [inf]],
          ["Passé", hasPP ? [(refl ? "s’être " : auxInf + " ") + ppAll] : []]
        ]],
        ["Gérondif", [
          ["Présent", F.G[0] ? ["en " + se(F.G[0])] : []],
          ["Passé", hasPP ? ["en " + (refl ? "s’étant " : auxPart + " ") + ppAll] : []]
        ]]
      ]
    };
  }

  /* ---------- meanings from Wiktionary (English and Korean editions) ---------- */
  var EN_API = "https://en.wiktionary.org/api/rest_v1/page/definition/";
  var KO_API = "https://ko.wiktionary.org/w/api.php?action=parse&prop=wikitext&format=json&formatversion=2&redirects=1&origin=*&page=";
  var SUGGEST_API = "https://en.wiktionary.org/w/api.php?action=opensearch&namespace=0&limit=10&format=json&origin=*&search=";
  var NAVER = "https://dict.naver.com/frkodict/#/search?query=";

  // English part-of-speech name -> Korean name
  var POS_KO = {
    noun: "명사", "proper noun": "고유명사", verb: "동사", adjective: "형용사", adverb: "부사", pronoun: "대명사",
    preposition: "전치사", conjunction: "접속사", interjection: "감탄사", article: "관사", determiner: "한정사",
    numeral: "수사", participle: "분사", prefix: "접두사", suffix: "접미사", phrase: "구", "prepositional phrase": "전치사구",
    contraction: "축약형", particle: "소사", abbreviation: "약어"
  };
  // Korean headings -> English part of speech (longest names first)
  var KO_POS = [["고유명사", "proper noun"], ["전치사구", "prepositional phrase"], ["대명동사", "verb"], ["자동사", "verb"],
    ["타동사", "verb"], ["대명사", "pronoun"], ["전치사", "preposition"], ["접속사", "conjunction"], ["감탄사", "interjection"],
    ["형용사", "adjective"], ["한정사", "determiner"], ["접두사", "prefix"], ["접미사", "suffix"], ["축약형", "contraction"],
    ["명사", "noun"], ["동사", "verb"], ["부사", "adverb"], ["관사", "article"], ["수사", "numeral"], ["분사", "participle"]];

  // Text of an HTML string, parsed in an inert document (nothing runs or loads)
  function htmlText(html) {
    var d = new DOMParser().parseFromString(String(html || ""), "text/html");
    return { text: d.body.textContent.replace(/\s+/g, " ").trim(), doc: d };
  }

  function fetchEN(word) {
    return fetch(EN_API + encodeURIComponent(word) + "?redirect=true").then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      return (d && d.fr || []).map(function (e) {
        var lemmas = [];
        var defs = (e.definitions || []).map(function (df) {
          var h = htmlText(df.definition);
          if (!h.text) return null;
          // "first-person singular present indicative of être" -> remember être
          h.doc.querySelectorAll(".form-of-definition-link a[title], .form-of-definition a[title]").forEach(function (a) {
            var t = a.getAttribute("title").replace(/#.*$/, "");
            if (t && t !== word && lemmas.indexOf(t) < 0) lemmas.push(t);
          });
          var ex = "";
          if (df.parsedExamples && df.parsedExamples[0]) {
            ex = htmlText(df.parsedExamples[0].example).text;
            var tr = df.parsedExamples[0].translation ? htmlText(df.parsedExamples[0].translation).text : "";
            if (tr) ex += " — " + tr;
          } else if (df.examples && df.examples[0]) {
            ex = htmlText(df.examples[0]).text;
          }
          return { text: h.text, ex: ex };
        }).filter(Boolean);
        return { pos: String(e.partOfSpeech || "").toLowerCase(), defs: defs, lemmas: lemmas };
      }).filter(function (e) { return e.defs.length; });
    });
  }

  function cleanWiki(s) {
    s = String(s || "");
    s = s.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "");
    var prev;
    do { // templates: keep the shown text of link templates, drop labels
      prev = s;
      s = s.replace(/\{\{([^{}]*)\}\}/g, function (_, inner) {
        var p = inner.split("|").map(function (x) { return x.trim(); });
        var name = p[0].toLowerCase();
        var pos = p.slice(1).filter(function (x) { return x.indexOf("=") < 0; });
        if (/^(l|m|링크|lang|lj|w)$/.test(name)) return pos[pos.length - 1] || "";
        return "";
      });
    } while (s !== prev);
    s = s.replace(/\[\[(?:분류|Category|파일|File|그림):[^\]]*\]\]/gi, "");
    s = s.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1").replace(/\[\[([^\]]*)\]\]/g, "$1");
    s = s.replace(/'{2,}/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    return s.replace(/^[\s,.;:·]+/, "").replace(/[\s.]+$/, "").trim();
  }

  function koPos(title) {
    for (var i = 0; i < KO_POS.length; i++) if (title.indexOf(KO_POS[i][0]) >= 0) return KO_POS[i][1];
    return null;
  }

  // Definitions in the 프랑스어 section of a Korean Wiktionary page
  function parseKO(wt) {
    var out = [], inFr = false, pos = "", byPos = {};
    String(wt || "").split("\n").forEach(function (line) {
      var h = line.match(/^(=+)\s*(.*?)\s*\1\s*$/);
      if (h) {
        if (h[1].length === 2) { inFr = /프랑스어|\bfr\b|-fr-/.test(h[2]); pos = ""; return; }
        if (inFr) { var p = koPos(cleanWiki(h[2]) || h[2]); pos = p || (/어원|발음|참조|번역|관련|파생|활용|각주|같이|유의|반의/.test(h[2]) ? "" : pos); }
        return;
      }
      if (/^\s*\{\{-fr-\}\}/.test(line)) { inFr = true; return; }
      if (!inFr) return;
      var t = line.match(/^\s*\{\{-?([^{}|-]+)-?\}\}\s*$/);
      if (t && koPos(t[1])) { pos = koPos(t[1]); return; }
      var m = line.match(/^#(?![:*#])\s*(.+)$/);
      if (!m) return;
      var d = cleanWiki(m[1]);
      if (!d) return;
      var key = pos || "other";
      if (!byPos[key]) { byPos[key] = { pos: key, defs: [] }; out.push(byPos[key]); }
      if (byPos[key].defs.indexOf(d) < 0) byPos[key].defs.push(d);
    });
    return out;
  }

  function fetchKO(word) {
    return fetch(KO_API + encodeURIComponent(word)).then(function (r) { return r.json(); }).then(function (d) {
      return d && d.parse ? parseKO(d.parse.wikitext) : [];
    });
  }

  function firstWith(cands, fn) {
    // try each spelling in turn, keep the first one that returns meanings
    var i = 0;
    function next() {
      if (i >= cands.length) return Promise.resolve({ word: cands[0], list: [] });
      var w = cands[i++];
      return fn(w).then(function (list) { return list.length ? { word: w, list: list } : next(); }, next);
    }
    return next();
  }

  /* ---------- rendering ---------- */
  function meaningsHTML(en, ko) {
    var order = [];
    en.list.forEach(function (e) { if (order.indexOf(e.pos) < 0) order.push(e.pos); });
    ko.list.forEach(function (k) { if (order.indexOf(k.pos) < 0) order.push(k.pos); });
    if (!order.length) return "";
    var html = "<section><h2>Meanings</h2>";
    order.forEach(function (pos) {
      var ens = en.list.filter(function (e) { return e.pos === pos; });
      var kos = ko.list.filter(function (k) { return k.pos === pos; });
      var label = pos === "other" ? "기타" : pos;
      html += '<div class="pos-block"><h3>' + esc(label) + (POS_KO[pos] ? ' <span class="ko-pos">' + POS_KO[pos] + "</span>" : "") + "</h3>";
      html += '<div class="langs"><div class="lang"><p class="lang-lbl">English</p>';
      var enDefs = [], lemmas = [];
      ens.forEach(function (e) { enDefs = enDefs.concat(e.defs); e.lemmas.forEach(function (l) { if (lemmas.indexOf(l) < 0) lemmas.push(l); }); });
      if (enDefs.length) {
        html += "<ol>" + enDefs.slice(0, 8).map(function (d) {
          return "<li>" + esc(d.text) + (d.ex ? '<span class="ex">' + esc(d.ex) + "</span>" : "") + "</li>";
        }).join("") + "</ol>";
        if (lemmas.length) html += '<p class="lemma">See ' + lemmas.map(function (l) {
          return '<a href="#fr/' + encodeURIComponent(l) + '">' + esc(l) + "</a>";
        }).join(", ") + "</p>";
      } else html += '<p class="none">No English meaning listed.</p>';
      html += '</div><div class="lang" lang="ko"><p class="lang-lbl">한국어</p>';
      var koDefs = [];
      kos.forEach(function (k) { koDefs = koDefs.concat(k.defs); });
      html += koDefs.length ? "<ol>" + koDefs.slice(0, 8).map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ol>"
        : '<p class="none">위키낱말사전에 한국어 뜻이 없어요.</p>';
      html += "</div></div></div>";
    });
    html += "</section>";
    return html;
  }

  function conjugationHTML(verb, refl) {
    var c = conjugate(verb, refl);
    var html = '<section class="conj"><h2>Conjugation</h2>';
    html += '<p class="meta">' + esc(c.group) + " &nbsp;·&nbsp; auxiliaire " + (c.auxIsEtre ? "être" : "avoir") +
      (c.ppr ? " &nbsp;·&nbsp; " + esc(c.ppr) : "") + (c.pp ? ", " + esc(c.pp.split(", ")[0]) : "") + "</p>";
    if (c.dual) html += '<p class="note">Takes <i>avoir</i> when it has a direct object (e.g. <i>j’ai ' + esc(forms(verb).K[0]) + " la valise</i>).</p>";
    html += '<div class="moods">';
    c.modes.forEach(function (m) {
      var tenses = m[1].filter(function (t) { return t[1] && t[1].some(Boolean); });
      if (!tenses.length) return;
      var wide = tenses.length > 2 ? " wide" : "";
      html += '<div class="mood' + wide + '"><h3 class="mood-name">' + m[0] + '</h3><div class="tenses">';
      tenses.forEach(function (t) {
        html += '<div class="tense"><h4>' + t[0] + "</h4><ul>" +
          t[1].filter(Boolean).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></div>";
      });
      html += "</div></div>";
    });
    html += '</div><p class="note"><a href="' + FIGARO + encodeURIComponent(plain(verb)) + '.html" target="_blank" rel="noopener">See this verb on Le Conjugueur (Le Figaro)</a></p></section>';
    return { html: html, info: c };
  }

  function render(display, en, ko, verb, refl) {
    var conj = verb ? conjugationHTML(verb, refl) : null;
    var posList = [];
    en.list.concat(ko.list).forEach(function (e) { if (e.pos !== "other" && posList.indexOf(e.pos) < 0) posList.push(e.pos); });
    var html = '<div class="word">' + esc(display) + "</div>";
    html += '<div class="meta">' + (posList.length ? posList.map(function (p) {
      return esc(p) + (POS_KO[p] ? " " + POS_KO[p] : "");
    }).join(" &nbsp;·&nbsp; ") : conj ? "verb 동사" : "") + "</div>";

    var mean = meaningsHTML(en, ko);
    if (!mean) mean = '<section><h2>Meanings</h2><p class="note">Wiktionary has no meanings for this word yet.</p></section>';
    mean += '<p class="note">Meanings: <a href="https://en.wiktionary.org/wiki/' + encodeURIComponent(en.word) + '#French" target="_blank" rel="noopener">Wiktionary</a> (English) and ' +
      '<a href="https://ko.wiktionary.org/wiki/' + encodeURIComponent(ko.word) + '" target="_blank" rel="noopener">위키낱말사전</a> (한국어). ' +
      '<a href="' + NAVER + encodeURIComponent(en.word) + '" target="_blank" rel="noopener">네이버 프랑스어사전에서 보기</a></p>';

    html += '<div class="fr-grid' + (conj ? " two" : "") + '"><div class="fr-mean">' + mean + "</div>" +
      (conj ? '<div class="fr-conj">' + conj.html + "</div>" : "") + "</div>";
    resultEl.innerHTML = html;
  }

  function suggest(word) {
    var p = plain(word), out = [];
    Object.keys(byPlain).forEach(function (k) { if (k.indexOf(p) === 0 && out.length < 40) out = out.concat(byPlain[k]); });
    out.sort(function (a, b) { return a.length - b.length; });
    return out.slice(0, 10);
  }

  function showNotFound(word) {
    var sug = suggest(word);
    var base = "No French entry for “" + esc(word) + "”.";
    function draw(list) {
      statusEl.innerHTML = base + (list.length ? " Did you mean:" + '<div class="suggest">' + list.map(function (w) {
        return '<button type="button" data-w="' + esc(w) + '">' + esc(w) + "</button>";
      }).join("") + "</div>" : "");
    }
    draw(sug);
    // also ask Wiktionary for close titles (it ignores accents: ecole -> école)
    fetch(SUGGEST_API + encodeURIComponent(word)).then(function (r) { return r.json(); }).then(function (d) {
      var t = (d && d[1] || []).filter(function (x) { return x.toLowerCase() !== word && !/[A-Z]/.test(x[0]); });
      var all = t.concat(sug).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 10);
      if (current === myId) draw(all);
    }).catch(function () {});
    var myId = current;
  }

  var current = 0;
  function search(input) {
    var raw = String(input || "").trim().toLowerCase().replace(/['’]/g, "’").replace(/\s+/g, " ");
    resultEl.innerHTML = "";
    q.value = raw.replace(/’/g, "'");
    if (!raw) { statusEl.innerHTML = ""; return; }
    var id = ++current;
    var refl = false, verb = raw;
    var m = raw.match(/^(se |s’)(.+)$/);
    if (m) { refl = true; verb = m[2]; }
    statusEl.textContent = "Looking up…";
    load().catch(function () { return null; }).then(function () {
      if (verbs && !verbs[verb]) {
        var alt = byPlain[plain(verb)];
        if (alt && alt.length === 1) verb = alt[0]; // preferer -> préférer
      }
      var isVerb = !!(verbs && verbs[verb]);
      var full = (refl ? (/^[aeiouyhéèêàâîôû]/.test(verb) ? "s’" : "se ") + verb : verb);
      var apos = function (w) { return w.replace(/’/g, "'"); };
      var cands = refl ? [apos(full), verb] : [apos(raw)].concat(verb !== raw ? [verb] : []);
      return Promise.all([
        firstWith(cands, fetchEN).catch(function () { return { word: cands[0], list: [] }; }),
        firstWith(cands, fetchKO).catch(function () { return { word: cands[0], list: [] }; })
      ]).then(function (r) {
        if (id !== current) return;
        var en = r[0], ko = r[1];
        if (!en.list.length && !ko.list.length && !isVerb) { statusEl.innerHTML = ""; showNotFound(raw); return; }
        statusEl.innerHTML = "";
        render(refl ? full : (isVerb ? verb : raw), en, ko, isVerb ? verb : null, refl);
      });
    }).catch(function () {
      if (id === current) statusEl.textContent = "Couldn’t reach the dictionary. Check your connection and try again.";
    });
  }

  function go(w) {
    var h = "#fr/" + encodeURIComponent(w);
    if (location.hash === h) search(w); else location.hash = h;
  }

  $("fr-search").addEventListener("submit", function (e) { e.preventDefault(); go(q.value.trim().toLowerCase()); });
  statusEl.addEventListener("click", function (e) {
    var w = e.target.getAttribute && e.target.getAttribute("data-w");
    if (w) go(w);
  });

  window.FR = {
    show: function (w) {
      if (w) search(w); else { resultEl.innerHTML = ""; statusEl.innerHTML = ""; q.value = ""; load(); }
    },
    _conjugate: function (v, r) { return load().then(function () { return conjugate(v, r); }); }
  };
})();
