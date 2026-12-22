(function () {
  function version() {
    return location.pathname.split("/")[2];
  }

  var versionsData;
  var searchData = {};

  // Highlights content marked with edition="enterprise". A marked heading and its section, up
  // to the next heading of the same or a higher level, are wrapped into one block.
  function markEnterprise() {
    var article = document.querySelector(".docs-main article");
    if (!article || article.dataset.editionReady) return;
    article.dataset.editionReady = "1";
    article.querySelectorAll(':is(h1, h2, h3, h4, h5, h6)[edition="enterprise"]').forEach(function (h) {
      var level = +h.tagName[1];
      var block = document.createElement("div");
      block.className = "ee-block";
      h.before(block);
      for (var n = h; n; ) {
        var next = n.nextElementSibling;
        block.appendChild(n);
        if (!next || (/^H[1-6]$/.test(next.tagName) && +next.tagName[1] <= level)) break;
        n = next;
      }
    });
  }

  function initVersion() {
    function fill(data) {
      var sel = document.createElement("select");
      sel.className = "docs-version";
      sel.setAttribute("aria-label", "Version");
      data.versions.forEach(function (v) {
        var o = document.createElement("option");
        o.value = v;
        o.textContent = v;
        o.selected = v === version();
        sel.appendChild(o);
      });
      sel.onchange = function () {
        var p = location.pathname.split("/");
        p[2] = sel.value;
        var href = p.join("/") + location.search + location.hash;
        if (window.navigate) window.navigate(href);
        else location.href = href;
      };
      var slot = document.querySelector(".docs-version-slot");
      if (!slot) return;
      var label = document.createElement("label");
      label.className = "docs-version-label";
      label.appendChild(document.createTextNode("Version"));
      label.appendChild(sel);
      slot.replaceChildren(label);
      var panel = document.querySelector(".docs-version-panel");
      if (!panel) return;
      panel.replaceChildren();
      data.versions.forEach(function (v) {
        var a = document.createElement("a");
        var p = location.pathname.split("/");
        p[2] = v;
        a.href = p.join("/") + location.search + location.hash;
        a.textContent = v;
        if (v === version()) a.className = "active";
        panel.appendChild(a);
      });
    }
    if (versionsData) { fill(versionsData); return; }
    fetch("/docs/versions.json").then(function (r) { return r.json(); }).then(function (data) {
      versionsData = data;
      fill(data);
    });
  }

  function initSearch() {
    var root = document.querySelector(".docs-search");
    var input = root && root.querySelector("input");
    var list = root && root.querySelector(".docs-search-list");
    if (!input) return;
    var pages = [];
    function esc(s) {
      return s.replace(/[&<>"]/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
      });
    }
    function run() {
      var words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      list.innerHTML = "";
      if (!words.length) { list.hidden = true; return; }
      list.hidden = false;
      var hits = pages.filter(function (p) {
        var hay = (p.t + " " + p.s).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) !== -1; });
      }).sort(function (a, b) {
        function score(p) {
          var t = p.t.toLowerCase();
          return words.reduce(function (n, w) { return n + (t.indexOf(w) !== -1 ? 1 : 0); }, 0);
        }
        return score(b) - score(a);
      }).slice(0, 12);
      if (!hits.length) {
        list.innerHTML = '<div class="docs-search-empty">No results</div>';
        return;
      }
      var re = new RegExp(words.map(function (w) {
        return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }).join("|"), "ig");
      function mark(s) { return esc(s).replace(re, "<mark>$&</mark>"); }
      hits.forEach(function (p) {
        var low = p.s.toLowerCase();
        var at = -1;
        words.some(function (w) { at = low.indexOf(w); return at !== -1; });
        var start = Math.max(0, at - 36);
        var snip = (start ? "…" : "") + p.s.slice(start, start + 140);
        var a = document.createElement("a");
        a.href = p.u;
        a.innerHTML = "<strong>" + mark(p.t) + "</strong><span>" + mark(snip) + "</span>";
        list.appendChild(a);
      });
    }
    input.addEventListener("input", run);
    input.addEventListener("focus", function () { if (input.value.trim()) run(); });
    input.addEventListener("keydown", function (e) {
      var links = [].slice.call(list.querySelectorAll("a"));
      var i = links.findIndex(function (a) { return a.classList.contains("active"); });
      if (e.key === "Escape") { list.hidden = true; return; }
      if (!links.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter")) return;
      e.preventDefault();
      if (e.key === "Enter") {
        var href = (links[i] || links[0]).href;
        if (window.navigate) window.navigate(href);
        else location.href = href;
        return;
      }
      if (i >= 0) links[i].classList.remove("active");
      i = e.key === "ArrowDown" ? (i + 1) % links.length : (i - 1 + links.length) % links.length;
      links[i].classList.add("active");
      links[i].scrollIntoView({ block: "nearest" });
    });
    var ver = version();
    function use(data) {
      pages = data;
      if (input.value.trim()) run();
    }
    if (searchData[ver]) { use(searchData[ver]); return; }
    fetch("/docs/" + ver + "/search.json").then(function (r) { return r.json(); }).then(function (data) {
      searchData[ver] = data;
      use(data);
    });
  }

  document.addEventListener("click", function (e) {
    var root = document.querySelector(".docs-search");
    var list = root && root.querySelector(".docs-search-list");
    if (!root || !list || root.contains(e.target)) return;
    list.hidden = true;
  });

  var tip;
  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  document.addEventListener("mouseover", function (e) {
    var a = e.target.closest && e.target.closest(".docs-toc a");
    hideTip();
    if (!a || a.scrollWidth <= a.clientWidth) return;
    var r = a.getBoundingClientRect();
    tip = document.createElement("div");
    tip.className = "docs-toc-tip";
    tip.textContent = a.textContent;
    tip.style.left = r.left + "px";
    tip.style.top = r.top + "px";
    document.body.appendChild(tip);
    if (r.left + tip.offsetWidth > innerWidth - 8) {
      tip.style.whiteSpace = "normal";
      tip.style.maxWidth = (innerWidth - r.left - 8) + "px";
    }
  });
  document.addEventListener("scroll", hideTip, true);

  function updateToc() {
    var toc = document.querySelector(".docs-toc");
    if (!toc) return;
    var links = [].slice.call(toc.querySelectorAll("a[href^='#']"));
    var header = document.querySelector(".header");
    var line = (header ? header.offsetHeight : 71) + 32;
    var current = null;
    links.some(function (a) {
      var el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!el || !el.getClientRects().length) return;
      if (el.getBoundingClientRect().top > line) return true;
      current = a;
    });
    if (!current) current = links.find(function (a) {
      var el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      return el && el.getClientRects().length;
    }) || null;
    if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      for (var i = links.length - 1; i >= 0; i--) {
        var last = document.getElementById(decodeURIComponent(links[i].hash.slice(1)));
        if (last && last.getClientRects().length) { current = links[i]; break; }
      }
    }
    links.forEach(function (a) { a.classList.toggle("active", a === current); });
    if (!current) return;
    var box = toc.getBoundingClientRect();
    var r = current.getBoundingClientRect();
    if (box.height && (r.top < box.top || r.bottom > box.bottom))
      toc.scrollTop += r.top - box.top - (box.height - r.height) / 2;
  }

  function fitSides() {
    var boxes = document.querySelectorAll(".docs-nav, .docs-side");
    if (!boxes.length) return;
    if (innerWidth <= 1100) {
      boxes.forEach(function (el) { el.style.top = el.style.height = ""; });
      return;
    }
    var header = document.querySelector(".header");
    var footer = document.querySelector(".footer");
    var top = (header ? header.offsetHeight : 71) + 16;
    var footerH = footer ? footer.offsetHeight : 0;
    var main = document.querySelector(".docs-main");
    var article = main && main.querySelector("article");
    var pad = 0;
    if (main) {
      var cs = getComputedStyle(main);
      pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    }
    var content = (article ? article.offsetHeight : 0) + pad;
    var headerH = header ? header.offsetHeight : 71;
    var edge = innerHeight;
    if (content + footerH + headerH <= innerHeight) edge = innerHeight - footerH - 1;
    else if (footer) edge = Math.min(innerHeight, footer.getBoundingClientRect().top);
    var h = Math.max(0, edge - top - 16);
    boxes.forEach(function (el) {
      el.style.top = top + "px";
      el.style.height = h + "px";
    });
  }
  function onView() { fitSides(); updateToc(); }
  document.addEventListener("scroll", function (e) {
    if (e.target.closest && e.target.closest(".docs-toc")) return;
    onView();
  }, { capture: true, passive: true });
  window.addEventListener("resize", onView);
  window.addEventListener("load", onView);
  onView();

  function initNav() {
    var nav = document.querySelector(".docs-nav");
    if (!nav || nav.dataset.ready) return;
    nav.dataset.ready = "1";
    var key = "docs-nav:" + version();
    function path(d) {
      var parts = [], n = d;
      while (n && n !== nav) {
        if (n.tagName === "DETAILS") parts.unshift(n.querySelector(":scope > summary").textContent);
        n = n.parentElement;
      }
      return parts.join("\n");
    }
    var saved = JSON.parse(sessionStorage.getItem(key) || "{}");
    nav.querySelectorAll("details").forEach(function (d) {
      if (path(d) in saved) d.open = saved[path(d)];
      if (d.querySelector("a.active")) d.open = true;
    });
    function store() {
      var state = {};
      nav.querySelectorAll("details").forEach(function (d) { state[path(d)] = d.open; });
      sessionStorage.setItem(key, JSON.stringify(state));
    }
    store();
    nav.addEventListener("toggle", store, true);
  }

  window.initDocs = function () {
    var page = document.querySelector(".docs-page");
    if (!page || page.dataset.docsReady) return;
    page.dataset.docsReady = "1";
    markEnterprise();
    initVersion();
    initSearch();
    initNav();
    onView();
  };
  if (document.querySelector(".docs-page")) window.initDocs();
})();
