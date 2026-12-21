// ============================================================
// Scroll stories: a pinned visual whose state follows the scroll,
// with text beats that change beside it.
//
// Markup (see IMPLEMENTATION_NOTES.md):
//   <section class="story" data-story="undertray" style="--beats:7">
//     <div class="story-sticky">
//       <div class="story-stage"><img class="story-poster" ...><canvas class="story-canvas"></canvas>
//         <span class="story-label" data-anchor="inlet" data-beats="1">Inlet</span></div>
//       <ol class="story-beats"><li class="story-beat" data-state="intro">...</li>...</ol>
//     </div>
//   </section>
//
// The page works without this file: the story shows its poster and every
// beat as plain text. Live (pinned, 3D) mode only switches on once the
// scene module has loaded and WebGL works (2D scenes marked data-story-2d
// skip that check), and never with reduced motion.
//
// Player mode: add data-player (and use class "deck" instead of "story") for a
// story that sits in the page like a video. Its position comes from a play
// button, step buttons and a scrubber instead of the scroll position.
// ============================================================

export const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// the page's ?v= stamp (see stamp.py), passed on so browsers fetch matching scene modules
export const VERSION = new URL(import.meta.url).searchParams.get("v") || "0";

export function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) { return false; }
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t) => t * t * (3 - 2 * t);

// generic numeric lerp over numbers, arrays and plain objects
export function lerpState(a, b, t) {
  if (typeof a === "number") return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((v, i) => lerpState(v, b[i], t));
  const out = {};
  for (const k in a) out[k] = k in b ? lerpState(a[k], b[k], t) : a[k];
  return out;
}

// labels follow their anchors; near the right edge they flip to the left side of the point
export function placeLabels(labels, scene, active, stage) {
  const w = stage.clientWidth, shown = [];
  for (const l of labels) {
    const p = l.beats.includes(active) && scene.project(l.anchor);
    if (!p || !p.visible) { l.el.classList.remove("is-on"); continue; }
    const lw = l.el.offsetWidth, flip = p.x + lw > w - 8, x = flip ? p.x - lw : p.x;
    // on small screens labels can land on each other: the first one listed wins
    const clash = shown.some((q) => Math.abs(q.y - p.y) < 22 && x < q.x + q.lw && q.x < x + lw);
    if (!clash) shown.push({ x, y: p.y, lw });
    l.el.classList.toggle("is-on", !clash);
    l.el.classList.toggle("is-flipped", flip);
    l.el.style.transform = `translate(${(flip ? x + 16 : x).toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  }
}

const SECONDS_PER_STEP = 5;      // player mode

class Story {
  constructor(el) {
    this.el = el;
    el.__story = this;   // for debugging in the console
    this.name = el.dataset.story;
    this.canvas = el.querySelector(".story-canvas");
    this.stage = el.querySelector(".story-stage");
    this.sticky = el.querySelector(".story-sticky");
    this.beats = [...el.querySelectorAll(".story-beat")];
    this.labels = [...el.querySelectorAll(".story-label")].map((l) => ({
      el: l, anchor: l.dataset.anchor, beats: (l.dataset.beats || "").split(",").filter(Boolean).map(Number)
    }));
    this.navButtons = [...el.querySelectorAll(".story-nav button")];
    this.scene = null;
    this.target = 0; this.current = 0; this.active = -1;
    this.visible = false; this.running = false;
    this.onScroll = () => {
      // scroll is the source of truth for visibility too; observers can lag behind layout changes
      const r = this.el.getBoundingClientRect();
      this.visible = r.bottom > 0 && r.top < window.innerHeight;
      this.target = this.progress();
      this.kick();
    };
    this.onResize = () => this.resize();
    this.player = el.hasAttribute("data-player");
    this.head = 0; this.playing = false;
    if (this.player) {
      const $ = (c) => el.querySelector(c);
      this.playBtn = $(".deck-play"); this.scrub = $(".deck-scrub"); this.count = $(".deck-count");
      this.playBtn.addEventListener("click", () => this.play(!this.playing));
      $(".deck-prev").addEventListener("click", () => this.goTo(Math.max(0, Math.ceil(this.head * (this.beats.length - 1) - 0.01) - 1)));
      $(".deck-next").addEventListener("click", () => this.goTo(Math.min(this.beats.length - 1, Math.floor(this.head * (this.beats.length - 1) + 0.01) + 1)));
      this.scrub.addEventListener("input", () => { this.play(false); this.head = this.target = this.scrub.value / 1000; this.kick(); });
    }
    this.navButtons.forEach((b, i) => b.addEventListener("click", () => this.goTo(i)));
    // players take their final size right away, so section links stay accurate
    if (this.player && getComputedStyle(this.canvas).display === "none") el.classList.add("is-armed");
  }

  play(on) {
    if (on && this.head >= 0.999) { this.head = this.target = this.current = 0; }
    this.playing = on;
    this.playBtn.classList.toggle("is-playing", on);
    this.playBtn.setAttribute("aria-label", on ? "Pause" : "Play");
    this.kick();
  }

  async load() {
    this.cancelled = false;
    if (this.scene || this.loading) return;
    // the story styles hide the canvas until live; if it shows, the stylesheet
    // is stale or missing, so stay with the static poster rather than break the layout
    if (getComputedStyle(this.canvas).display !== "none") return;
    this.loading = true;
    try {
      const mod = await import(`./scenes/${this.name}.js?v=${VERSION}`);
      const scene = await mod.create(this.canvas, { mobile: window.innerWidth <= 760, fit: this.player ? 1.78 : 0 });
      // the story may have scrolled far away while the module was loading
      if (this.cancelled) { scene.dispose(); this.freshCanvas(); this.loading = false; this.cancelled = false; return; }
      this.scene = scene;
    } catch (err) {
      console.warn(`[story] ${this.name} stayed static:`, err);
      this.loading = false;
      this.el.classList.remove("is-armed");
      return;
    }
    this.loading = false;
    // switch layouts without the beats fading out from their static, all-visible state
    this.el.classList.add("is-live", "is-booting");
    setTimeout(() => this.el.classList.remove("is-booting"), 60);
    this.resize();
    this.target = this.current = this.progress();
    window.addEventListener("scroll", this.onScroll, { passive: true });
    window.addEventListener("resize", this.onResize);
    this.frame(true);
  }

  unload() {
    if (this.loading) { this.cancelled = true; return; }
    if (!this.scene) return;
    window.removeEventListener("scroll", this.onScroll);
    window.removeEventListener("resize", this.onResize);
    this.scene.dispose();
    this.scene = null;
    if (this.player) this.play(false);
    this.freshCanvas();
    this.el.classList.remove("is-live");
    this.active = -1;
  }

  // a disposed canvas has lost its WebGL context for good; swap in a new one
  freshCanvas() { const c = this.canvas.cloneNode(); this.canvas.replaceWith(c); this.canvas = c; }

  span() { return Math.max(1, this.el.offsetHeight - this.sticky.offsetHeight); }
  progress() {
    // test hook: lets automated screenshots pin a story's progress without scrolling
    if (typeof window.__storyForce === "number") return window.__storyForce;
    if (this.player) return this.head;
    // hold the first and last beats a little longer at either end of the section
    return clamp((-this.el.getBoundingClientRect().top / this.span() - 0.03) / 0.87);
  }

  goTo(i) {
    const n = this.beats.length;
    if (this.player) { this.play(false); this.head = this.target = i / (n - 1); this.kick(); return; }
    const top = this.el.getBoundingClientRect().top + window.scrollY + this.span() * (0.03 + 0.87 * (i / (n - 1)));
    window.scrollTo({ top: top + 2, behavior: "smooth" });
  }

  resize() {
    if (!this.scene) return;
    const r = this.stage.getBoundingClientRect();
    this.scene.resize(Math.round(r.width), Math.round(r.height), window.innerWidth <= 760);
    this.frame(true);
  }

  kick() {
    if (!this.running && this.visible && this.scene) {
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame((t) => this.tick(t));
    }
  }

  tick(now) {
    if (!this.scene) { this.running = false; return; }
    if (this.playing) {
      this.head = Math.min(1, this.head + Math.min(0.05, Math.max(0, now - this.last) / 1000) / SECONDS_PER_STEP / (this.beats.length - 1));
      this.target = this.current = this.head;
      if (this.head >= 1) this.play(false);
    }
    this.last = now;
    const d = this.target - this.current;
    this.current = Math.abs(d) < 0.0005 ? this.target : this.current + d * 0.14;
    this.frame(false);
    if ((this.playing || this.current !== this.target) && this.visible) requestAnimationFrame((t) => this.tick(t));
    else this.running = false;
  }

  frame(force) {
    const s = this.scene; if (!s) return;
    const n = this.beats.length;
    const f = this.current * (n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    const t = f - i;
    // each beat holds its state for the first and last 30% of its segment
    const e = smooth(clamp((t - 0.3) / 0.4));
    const a = s.states[this.beats[i].dataset.state];
    const b = s.states[this.beats[i + 1].dataset.state];
    s.apply(lerpState(a, b, e), this.current);
    s.render();

    const act = Math.round(f);
    if (act !== this.active || force) {
      this.active = act;
      this.beats.forEach((el, k) => el.classList.toggle("is-on", k === act));
      this.navButtons.forEach((el, k) => el.setAttribute("aria-current", k === act ? "step" : "false"));
    }
    if (this.player) {
      if (document.activeElement !== this.scrub || this.playing) this.scrub.value = Math.round(this.head * 1000);
      this.scrub.style.setProperty("--at", `${(this.current * 100).toFixed(1)}%`);
      this.scrub.setAttribute("aria-valuetext", `Step ${act + 1} of ${n}`);
      this.count.textContent = `${act + 1} / ${n}`;
    }
    // hide labels while the parts they point at are still moving into place
    placeLabels(this.labels, s, Math.abs(f - act) < 0.36 ? act : -1, this.stage);
  }
}

function init() {
  const els = document.querySelectorAll("[data-story]");
  if (!els.length || reduce) return;
  const gl = webglOK();
  els.forEach((el) => {
    // 2D scenes (data-story-2d) run without WebGL; 3D ones stay static without it
    if (!gl && !el.hasAttribute("data-story-2d")) return;
    const story = new Story(el);
    // load as the story approaches, unload when it is far away
    // entries can queue up during a layout change: only the latest one counts
    new IntersectionObserver((entries) => {
      if (entries[entries.length - 1].isIntersecting) story.load(); else story.unload();
    }, { rootMargin: story.player ? "60% 0px" : "200% 0px" }).observe(el);
    // render only while on screen
    new IntersectionObserver((entries) => {
      story.visible = entries[entries.length - 1].isIntersecting;
      if (story.visible) { story.target = story.progress(); story.kick(); }
    }).observe(el);
  });
}

init();
