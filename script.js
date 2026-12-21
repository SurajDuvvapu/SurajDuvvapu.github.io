// ============================================================
// Motion for the portfolio. Everything here answers the scroll:
//  - the hero scene steps the model from full car to undertray
//    to the five-piece split, and zooms it slightly as you go
//  - figure graphics draw in once, when they reach the viewport
//  - numbers count up to their real value
//  - models on detail pages ease from 90% to full size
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

  // ---------- hero scroll scene ----------
  var scene = document.querySelector(".scene");
  var frames = scene ? scene.querySelectorAll(".hero-frame") : [];
  var steps = scene ? scene.querySelectorAll(".hero-step") : [];
  var readout = scene ? scene.querySelector(".hero-readout") : null;
  var copy = scene ? scene.querySelector(".hero-copy") : null;
  var current = -1;

  function setFrame(i) {
    if (i === current) return;
    current = i;
    frames.forEach(function (f, n) { f.classList.toggle("is-on", n === i); });
    steps.forEach(function (s, n) { s.classList.toggle("is-on", n === i); });
    if (readout && frames[i]) readout.textContent = frames[i].getAttribute("data-readout") || "";
  }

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
    if (scene && frames.length && getComputedStyle(scene).height !== "auto" && window.innerWidth > 760) {
      var r = scene.getBoundingClientRect();
      var span = Math.max(1, r.height - vh);
      var p = Math.min(1, Math.max(0, -r.top / span));
      setFrame(Math.min(frames.length - 1, Math.floor(p * frames.length * 0.999)));
      scene.style.setProperty("--zoom", (1 + p * 0.08).toFixed(4));
      if (copy) {
        copy.style.opacity = String(Math.max(0.35, 1 - p * 1.6));
        copy.style.transform = "translateY(" + (-p * 24).toFixed(1) + "px)";
      }
    }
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
  if (scene || zooms.length || scrollies.length) {
    if (frames.length) setFrame(0);
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  }
})();
