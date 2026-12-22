// ============================================================
// Motion for the portfolio. Everything here answers the scroll:
//  - figure graphics draw in once, when they reach the viewport
//  - numbers count up to their real value
//  - models on detail pages ease from 90% to full size
//  - multi-image figures pin and step through their frames
// Reduced motion: every element is shown in its final state.
// ============================================================
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // footer year
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // nav: hairline once scrolled, mobile menu
  var nav = document.getElementById("nav");
  if (nav) {
    var onNav = function () { nav.classList.toggle("scrolled", window.scrollY > 8); };
    onNav();
    window.addEventListener("scroll", onNav, { passive: true });
    var btn = nav.querySelector(".nav-toggle");
    if (btn) {
      btn.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      nav.querySelectorAll(".nav-links a").forEach(function (a) {
        a.addEventListener("click", function () {
          nav.classList.remove("open");
          btn.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  // ---------- number tweens ----------
  function format(n, decimals) {
    return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  function countUp(el) {
    var to = parseFloat(el.getAttribute("data-count"));
    var from = parseFloat(el.getAttribute("data-from") || "0");
    var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
    if (reduce) { el.textContent = format(to, decimals); return; }
    var start = null, dur = 1400;
    function frame(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = format(from + (to - from) * e, decimals);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    setTimeout(function () { el.textContent = format(to, decimals); }, dur + 200);
  }

  // ---------- section links under a page header: mark the current one ----------
  var subLinks = Array.prototype.slice.call(document.querySelectorAll('.subnav a[href^="#"]'));
  if (subLinks.length) {
    var marks = subLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var queued = false, lit = null;
    var markSection = function () {
      queued = false;
      var now = null;
      marks.forEach(function (m, i) { if (m && m.getBoundingClientRect().top < window.innerHeight * 0.35) now = subLinks[i]; });
      if (now === lit) return;
      if (lit) lit.removeAttribute("aria-current");
      if (now) now.setAttribute("aria-current", "true");
      lit = now;
    };
    window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(markSection); } }, { passive: true });
    markSection();
  }

  // ---------- main navigation: a copper mark on the section you are in ----------
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-links a"));
  var navFor = function (id) { return navLinks.filter(function (a) { return a.getAttribute("href").split("#")[1] === id; })[0]; };
  if (document.body.classList.contains("home")) {
    // on the homepage it follows the scroll; the industry cards below the timeline still count as Experience
    var spots = [["experience", "experience"], ["work", "experience"], ["formula-sae", "formula-sae"], ["research", "research"], ["projects", "projects"], ["about", "about"], ["contact", "contact"]]
      .map(function (p) { return [document.getElementById(p[0]), navFor(p[1])]; }).filter(function (p) { return p[0] && p[1]; });
    var navQueued = false, navLit = null;
    var markNav = function () {
      navQueued = false;
      var now = null;
      spots.forEach(function (p) { if (p[0].getBoundingClientRect().top < window.innerHeight * 0.4) now = p[1]; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) now = navFor("contact") || now;
      if (now === navLit) return;
      if (navLit) navLit.removeAttribute("aria-current");
      if (now) now.setAttribute("aria-current", "true");
      navLit = now;
    };
    window.addEventListener("scroll", function () { if (!navQueued) { navQueued = true; requestAnimationFrame(markNav); } }, { passive: true });
    markNav();
  } else {
    // on a detail page it marks the homepage section the page belongs to
    var path = location.pathname;
    var owner = /formula-sae/.test(path) ? "formula-sae" : /baur-research/.test(path) ? "research" : /\/projects\//.test(path) ? "projects" : /\/experience\//.test(path) ? "work" : null;
    var own = owner && navFor(owner);
    if (own) own.setAttribute("aria-current", "true");
  }

  // ---------- reveal + graphics on entering the viewport ----------
  var autoReveal = [
    ".section-head", ".about-grid", ".card", ".proj", ".footer-top",
    ".results-head", ".panel", ".media-gallery figure", ".prose h2",
    ".prose figure.report-figure:not(.scrolly)", ".sidebar", ".detail-model", ".results-inline .panel"
  ];
  document.querySelectorAll(autoReveal.join(",")).forEach(function (el) { el.classList.add("reveal"); });

  var watch = document.querySelectorAll(".reveal, [data-fig], .uav-wrap");
  function enter(el) {
    el.classList.add("is-in");
    el.querySelectorAll("[data-count]").forEach(countUp);
    if (el.hasAttribute("data-count")) countUp(el);
  }
  if (reduce || !("IntersectionObserver" in window)) {
    watch.forEach(enter);
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        enter(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -60px 0px" });
    watch.forEach(function (el) { io.observe(el); });
  }

  if (reduce) return;

  // ---------- zoom models on detail pages ----------
  var zooms = document.querySelectorAll(".zoom-on-scroll");

  // ---------- scroll scenes inside articles ----------
  var scrollies = Array.prototype.map.call(document.querySelectorAll(".scrolly"), function (el) {
    return {
      track: el.querySelector(".scrolly-track"),
      sticky: el.querySelector(".scrolly-sticky"),
      frames: el.querySelectorAll(".scrolly-frame"),
      steps: el.querySelectorAll(".scrolly-steps span"),
      current: -1
    };
  });
  function updateScrolly(s, vh) {
    if (window.innerWidth <= 760) return;
    var r = s.track.getBoundingClientRect();
    var top = 56 + 32;
    var span = Math.max(1, r.height - s.sticky.offsetHeight);
    var p = Math.min(1, Math.max(0, (top - r.top) / span));
    var n = s.frames.length;
    var idx = Math.min(n - 1, Math.floor(p * n * 0.999));
    if (idx !== s.current) {
      s.current = idx;
      s.frames.forEach(function (f, k) { f.classList.toggle("is-on", k === idx); });
      s.steps.forEach(function (st, k) { st.classList.toggle("is-on", k === idx); });
    }
    s.steps.forEach(function (st, k) {
      var fill = Math.min(1, Math.max(0, p * n - k));
      st.querySelector("i").style.setProperty("--fill", fill.toFixed(3));
    });
  }

  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    scrollies.forEach(function (sc) { updateScrolly(sc, vh); });
    zooms.forEach(function (el) {
      var b = el.getBoundingClientRect();
      var t = Math.min(1, Math.max(0, (vh - b.top) / (vh * 0.9)));
      el.style.setProperty("--zoom", (0.9 + t * 0.1).toFixed(4));
    });
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  if (zooms.length || scrollies.length) {
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  }
  // ---------- in-page links: land on the target even if the page grew on the way ----------
  // A scroll story further up expands to its full height once its 3D scene starts, which can
  // leave a smooth scroll short of its target. Once the scroll settles, check and correct.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href").length < 2) return;
    var t = document.getElementById(a.getAttribute("href").slice(1));
    if (!t) return;
    var tries = 0;
    function settle() {
      var want = parseFloat(getComputedStyle(t).scrollMarginTop) || 0;
      if (Math.abs(t.getBoundingClientRect().top - want) > 24 && tries++ < 3) {
        t.scrollIntoView({ behavior: "instant", block: "start" });
        setTimeout(settle, 400);
      }
    }
    setTimeout(settle, 1200);
  });
})();
