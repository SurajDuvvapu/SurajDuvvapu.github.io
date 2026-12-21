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
// ============================================================

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// bumped by the page generator so browsers fetch updated scene modules
const VERSION = "d9ebde09";

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) { return false; }
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

// generic numeric lerp over numbers, arrays and plain objects
function lerpState(a, b, t) {
  if (typeof a === "number") return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((v, i) => lerpState(v, b[i], t));
  const out = {};
  for (const k in a) out[k] = k in b ? lerpState(a[k], b[k], t) : a[k];
  return out;
}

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
      const scene = await mod.create(this.canvas, { mobile: window.innerWidth <= 760 });
      // the story may have scrolled far away while the module was loading
      if (this.cancelled) { scene.dispose(); this.loading = false; this.cancelled = false; return; }
      this.scene = scene;
    } catch (err) {
      console.warn(`[story] ${this.name} stayed static:`, err);
      this.loading = false;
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
    this.navButtons.forEach((b, i) => b.addEventListener("click", () => this.goTo(i)));
    this.frame(true);
  }

  unload() {
    if (this.loading) { this.cancelled = true; return; }
    if (!this.scene) return;
    window.removeEventListener("scroll", this.onScroll);
    window.removeEventListener("resize", this.onResize);
    this.scene.dispose();
    this.scene = null;
    this.el.classList.remove("is-live");
    this.active = -1;
  }

  span() { return Math.max(1, this.el.offsetHeight - this.sticky.offsetHeight); }
  progress() {
    // test hook: lets automated screenshots pin a story's progress without scrolling
    if (typeof window.__storyForce === "number") return window.__storyForce;
    // hold the first and last beats a little longer at either end of the section
    return clamp((-this.el.getBoundingClientRect().top / this.span() - 0.03) / 0.87);
  }

  goTo(i) {
    const n = this.beats.length;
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
      requestAnimationFrame(() => this.tick());
    }
  }

  tick() {
    if (!this.scene) { this.running = false; return; }
    const d = this.target - this.current;
    this.current = Math.abs(d) < 0.0005 ? this.target : this.current + d * 0.14;
    this.frame(false);
    if (this.current !== this.target && this.visible) requestAnimationFrame(() => this.tick());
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
    for (const l of this.labels) {
      const on = l.beats.includes(act);
      const p = on && s.project(l.anchor);
      l.el.classList.toggle("is-on", !!(p && p.visible));
      if (p) l.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    }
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
    }, { rootMargin: "200% 0px" }).observe(el);
    // render only while on screen
    new IntersectionObserver((entries) => {
      story.visible = entries[entries.length - 1].isIntersecting;
      if (story.visible) { story.target = story.progress(); story.kick(); }
    }).observe(el);
  });
}

init();
