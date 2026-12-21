// ============================================================
// Homepage showcase: five chapters on one 3D stage, moved by the visitor
// (arrows, chapter buttons, swipe, arrow keys). It never advances by itself
// and never touches page scrolling. The motion inside a chapter has a pause
// button, and stops when the stage is off screen.
//
// Static by default, like the scroll stories: without WebGL, without JS or
// with reduced motion the page shows the poster and all five chapters as text.
// ============================================================
import { lerpState, smooth, clamp, webglOK, reduce, placeLabels, VERSION } from "./story.js?v=0225642b";

class Showcase {
  constructor(el) {
    this.el = el; el.__showcase = this;                  // for debugging in the console
    this.stage = el.querySelector(".story-stage"); this.canvas = el.querySelector(".story-canvas");
    this.beats = [...el.querySelectorAll(".story-beat")]; this.tabs = [...el.querySelectorAll(".deck-tab")];
    this.labels = [...el.querySelectorAll(".story-label")].map((l) => ({ el: l, anchor: l.dataset.anchor, beats: l.dataset.beats.split(",").map(Number) }));
    this.btn = el.querySelector(".deck-play");
    this.i = 0; this.playing = true; this.visible = false; this.running = false; this.tween = null; this.slow = 0; this.want = 0;
    this.onResize = () => this.resize();
  }

  async load() {
    this.wanted = true;
    if (this.scene || this.loading || getComputedStyle(this.canvas).display !== "none") return;
    this.loading = true;
    try {
      const mod = await import(`./scenes/showcase.js?v=${VERSION}`);
      this.scene = await mod.create(this.canvas, { mobile: window.innerWidth <= 760 });
    } catch (err) { console.warn("[showcase] stayed static:", err); this.el.classList.remove("is-armed"); return; } finally { this.loading = false; }
    if (!this.wanted) return this.unload();
    this.state = this.scene.chapters[this.i].state; this.names = this.scene.chapters[this.i].shows;
    this.el.classList.add("is-live");
    if (!this.bound) this.bind();
    window.addEventListener("resize", this.onResize);
    this.mark(); this.resize(); this.kick();
    // the other two exhibits load once the first chapter is on screen
    const later = window.requestIdleCallback || ((f) => setTimeout(f, 400));
    later(async () => { try { await this.scene?.load("cell"); await this.scene?.load("tool"); this.draw(); } catch (e) { console.warn("[showcase]", e); } });
  }

  unload() {
    this.wanted = false;
    if (!this.scene) return;
    window.removeEventListener("resize", this.onResize);
    this.scene.dispose(); this.scene = null; this.tween = null;
    // a disposed canvas cannot be reused, so put a fresh one in its place
    const c = this.canvas.cloneNode(); this.canvas.replaceWith(c); this.canvas = c;
    this.el.classList.remove("is-live");
  }

  bind() {
    this.bound = true;
    this.tabs.forEach((b, i) => b.addEventListener("click", () => this.go(i)));
    const step = (d) => this.go((this.want + d + this.beats.length) % this.beats.length);
    this.el.querySelector(".deck-prev").addEventListener("click", () => step(-1));
    this.el.querySelector(".deck-next").addEventListener("click", () => step(1));
    this.btn.addEventListener("click", () => { this.playing = !this.playing; this.mark(); this.kick(); });
    this.el.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowRight") step(1); else return;
      e.preventDefault();
    });
    // horizontal swipe; vertical drags stay with the page (touch-action: pan-y)
    let x0 = null;
    this.stage.addEventListener("pointerdown", (e) => { x0 = e.pointerType === "mouse" ? null : e.clientX; });
    this.stage.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) step(e.clientX < x0 ? 1 : -1); x0 = null; });
    this.stage.addEventListener("pointercancel", () => { x0 = null; });
  }

  async go(i) {
    if (!this.scene || i === this.want) return;
    this.want = i; this.mark();
    const next = this.scene.chapters[i];
    try { await Promise.all(next.shows.filter((n) => n !== "car").map((n) => this.scene.load(n))); } catch (e) { console.warn("[showcase]", e); }
    if (this.want !== i || !this.scene) return;          // the visitor has moved on
    // staying with the same exhibit moves the parts; changing exhibit goes through dark
    const same = next.shows.length === this.names.length && next.shows.every((n) => this.names.includes(n));
    if (!same) this.scene.restart(next.shows.filter((n) => !this.names.includes(n)));
    this.tween = { from: this.state, to: next.state, a: this.names, b: next.shows, t: 0, dur: same ? 1.6 : 1.3, same };
    this.i = i; this.kick();
  }

  mark() {
    this.beats.forEach((b, k) => b.classList.toggle("is-on", k === this.want));
    this.tabs.forEach((b, k) => b.setAttribute("aria-current", k === this.want ? "step" : "false"));
    this.btn.classList.toggle("is-playing", this.playing);
    this.btn.setAttribute("aria-label", this.playing ? "Pause motion" : "Play motion");
  }

  resize() {
    if (!this.scene) return;
    const r = this.stage.getBoundingClientRect();
    this.scene.resize(Math.round(r.width), Math.round(r.height), window.innerWidth <= 760);
    this.draw();
  }

  kick() {
    if (this.running || !this.scene || !this.visible || !(this.playing || this.tween)) return;
    this.running = true; this.last = performance.now();
    requestAnimationFrame((t) => this.tick(t));
  }

  tick(now) {
    if (!this.scene || !this.visible || !(this.playing || this.tween)) { this.running = false; return; }
    const raw = (now - this.last) / 1000, dt = clamp(raw, 0, 0.05); this.last = now;
    // a device that cannot keep up gets a lower resolution, then no idle motion
    this.slow = raw > 0.07 && raw < 1 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 25) { this.slow = 0; if (!this.reduced) { this.reduced = true; this.scene.slower(); this.resize(); } else if (this.playing) { this.playing = false; this.mark(); } }
    if (this.playing) this.scene.advance(dt, this.names);
    if (this.tween) this.tween.t = Math.min(1, this.tween.t + dt / this.tween.dur);
    this.draw();
    requestAnimationFrame((t) => this.tick(t));
  }

  draw() {
    const s = this.scene; if (!s) return;
    let dip = 0;
    const w = this.tween;
    if (w && w.same) { this.state = lerpState(w.from, w.to, smooth(w.t)); }
    else if (w) {
      // half out on the old exhibit with a slow push, half in on the new one
      const out = w.t < 0.5, e = out ? w.t * 2 : 2 - w.t * 2;
      dip = smooth(clamp(e * 1.15));
      const c = out ? w.from : w.to, k = out ? 1 - 0.1 * smooth(e) : 1 + 0.12 * smooth(e);
      this.state = { ...c, cam: c.cam.map((v, j) => c.tgt[j] + (v - c.tgt[j]) * k) };
      this.names = out ? w.a : w.b;
    }
    s.apply(this.state, this.names, dip); s.render();
    if (w && w.t >= 1) { this.state = w.to; this.names = w.b; this.tween = null; }
    placeLabels(this.labels, s, this.tween ? -1 : this.i, this.stage);
  }
}

const el = document.querySelector("[data-showcase]");
if (el && !reduce && webglOK()) {
  const s = new Showcase(el);
  if (getComputedStyle(s.canvas).display === "none") el.classList.add("is-armed");   // final size from the start
  new IntersectionObserver((en) => { if (en[en.length - 1].isIntersecting) s.load(); else s.unload(); }, { rootMargin: "120% 0px" }).observe(el);
  new IntersectionObserver((en) => { s.visible = en[en.length - 1].isIntersecting; s.kick(); }).observe(s.stage);
}
