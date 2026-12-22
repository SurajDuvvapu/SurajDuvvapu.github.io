// ============================================================
// Homepage: hero, experience timeline and engineering showcase on one 3D stage.
//
// One renderer, one camera and one world for the whole section. The scroll
// position decides the stage state through the hero and the timeline; at the end
// the stage hands over to the showcase, whose chapters change by themselves
// (holding on any interaction) or by the arrows, the chapter list and swipes.
//
// Every move is an interpolation from the state on screen to the next one, so a
// new request during a move simply continues from where the models are: there
// is nothing to wait for and no way to stop between two scenes.
//
// Static by default: without WebGL, without JS or with reduced motion the
// section shows a still of the three models and all its text.
// ============================================================
import { lerpState, smooth, clamp, webglOK, reduce, placeLabels, VERSION } from "./story.js?v=ccc024c8";

const MOVE = 0.7;                 // seconds for a chapter change
const DWELL = [7, 12, 9, 9];      // seconds on each chapter before moving on
const SPLIT = 6.5;                // Formula SAE: driving, then the parts lift off
const HOLD = 15;                  // seconds an interaction holds the current chapter
const DESK = 1000;                // below this the stage is a panel under the text
const ramp = (v, a, b) => smooth(clamp((v - a) / (b - a)));

class Journey {
  constructor(el) {
    this.el = el; el.__journey = this;
    this.stage = el.querySelector(".j-stage"); this.canvas = el.querySelector(".story-canvas");
    this.keys = [...el.querySelectorAll("[data-key]")].sort((a, b) => a.dataset.key - b.dataset.key);
    this.steps = [...el.querySelectorAll(".j-step")];
    this.bars = [...el.querySelectorAll(".j-axis [data-step]")];
    this.beats = [...el.querySelectorAll(".j-beat")]; this.tabs = [...el.querySelectorAll(".deck-tab")];
    this.labels = [...el.querySelectorAll(".story-label")].map((l) => ({ el: l, anchor: l.dataset.anchor, beats: l.dataset.beats.split(",") }));
    this.btn = el.querySelector(".deck-play"); this.list = el.querySelector(".j-show"); this.live = el.querySelector(".j-beats");
    this.ch = 0; this.sub = 0; this.ctime = 0; this.cstate = null; this.tween = null;
    this.playing = true; this.hold = 0; this.visible = false; this.onStage = false; this.running = false;
    this.p = 0; this.slow = 0; this.vars = {};
  }

  async load() {
    try {
      this.mod = await import(`./scenes/showcase.js?v=${VERSION}`);
      this.mobile = innerWidth < DESK;
      this.scene = await this.mod.create(this.canvas, { mobile: this.mobile });
    } catch (err) { console.warn("[journey] stayed static:", err); this.el.classList.remove("is-armed"); return; }
    this.useLayouts(this.scene.layouts);
    this.bind(); this.resize(); this.mark();
    this.el.classList.add("is-live");
    this.measureSafe();               // the axis and the controls only have a size once live
    this.kick();
  }

  useLayouts(L) {
    this.L = L;
    this.tl = [L.hero, L.intro, L.fsae, L.collins, L.tesla];
    this.chapters = [[L.ov], [L.drive, L.apart], [L.cell], [L.tool]];
    this.cstate = this.chapters[this.ch][this.sub]; this.tween = null;
  }

  // ---------- where the scroll is: 0 hero, 1 timeline intro, 2-4 entries, 5 showcase ----------
  measure() {
    const y = scrollY;
    this.centers = this.keys.map((k) => { const r = k.getBoundingClientRect(); return y + r.top + r.height / 2; });
    const nav = 56, sh = this.stage.getBoundingClientRect().height;
    this.line = nav + (innerHeight - nav - (innerWidth < DESK ? sh : 0)) / 2;
  }
  progress() {
    const c = this.centers, v = scrollY + this.line;
    if (v <= c[0]) return 0;
    for (let k = 0; k < c.length - 1; k++) if (v < c[k + 1]) return k + (v - c[k]) / (c[k + 1] - c[k]);
    return c.length - 1;
  }
  get inShow() { return this.p > 4.98; }

  // the stage state for scroll position p; each entry rests a while before the next move
  stateAt(p) {
    if (p >= 5) return this.cstate;
    const k = Math.floor(p), t = smooth(clamp((p - k - 0.18) / 0.64));
    return this.scene.blend(this.tl[k], k < 4 ? this.tl[k + 1] : this.cstate, t, lerpState);
  }

  // ---------- showcase chapters ----------
  touch() { this.hold = HOLD; this.ctime = Math.min(this.ctime, this.sub ? SPLIT : 0); this.showTime(); }
  step(d, auto = false) { this.go((this.ch + d + 4) % 4, auto); }
  go(i, auto = false) {
    if (!auto) this.touch();
    if (!this.scene || (i === this.ch && !this.tween)) return;
    // announce chapters the visitor asked for, not the automatic ones
    this.live.setAttribute("aria-live", auto ? "off" : "polite");
    this.ch = i; this.sub = 0; this.ctime = 0;
    this.moveTo(this.chapters[i][0], this.inShow ? MOVE : 0);
    this.mark(); this.kick();
  }
  // from whatever is on screen now, so a change during a change just turns around
  moveTo(to, dur) {
    if (dur <= 0) { this.cstate = to; this.tween = null; return; }
    this.tween = { from: this.cstate, to, t: 0, dur };
  }
  showTime() {
    const on = this.playing && this.hold <= 0;
    this.tabs[this.ch].style.setProperty("--p", on ? (this.ctime / DWELL[this.ch]).toFixed(3) : 1);
  }
  mark() {
    this.beats.forEach((b, k) => b.classList.toggle("is-on", k === this.ch));
    this.tabs.forEach((b, k) => b.setAttribute("aria-current", k === this.ch ? "step" : "false"));
    this.btn.classList.toggle("is-playing", this.playing);
    this.btn.setAttribute("aria-label", this.playing ? "Pause motion" : "Play motion");
    this.showTime();
  }

  bind() {
    this.tabs.forEach((b, i) => b.addEventListener("click", () => this.go(i)));
    this.el.querySelectorAll(".j-show [data-chapter]").forEach((b) => b.addEventListener("click", () => this.go(+b.dataset.chapter)));
    // "Open in the showcase" from a timeline entry: that chapter waits at the end of the scroll
    this.el.querySelectorAll(".j-line [data-chapter]").forEach((a) => a.addEventListener("click", () => { this.keep = true; this.go(+a.dataset.chapter); }));
    this.el.querySelector(".deck-prev").addEventListener("click", () => this.step(-1));
    this.el.querySelector(".deck-next").addEventListener("click", () => this.step(1));
    this.btn.addEventListener("click", () => { this.playing = !this.playing; this.hold = 0; this.mark(); this.kick(); });
    this.list.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") this.step(-1); else if (e.key === "ArrowRight") this.step(1); else { if (e.key === "Tab") this.touch(); return; }
      e.preventDefault();
    });
    this.list.addEventListener("pointermove", () => { if (this.playing && this.inShow) this.touch(); });
    document.addEventListener("visibilitychange", () => { this.last = performance.now(); this.kick(); });
    // horizontal swipe on the stage in the showcase; vertical drags stay with the page
    let x0 = null;
    this.stage.addEventListener("pointerdown", (e) => { x0 = e.pointerType === "mouse" ? null : e.clientX; });
    this.stage.addEventListener("pointerup", (e) => { if (x0 !== null && this.p > 4.5 && Math.abs(e.clientX - x0) > 40) this.step(e.clientX < x0 ? 1 : -1); x0 = null; });
    this.stage.addEventListener("pointercancel", () => { x0 = null; });
    addEventListener("resize", () => this.resize());
    new ResizeObserver(() => { this.measureSafe(); this.measure(); }).observe(this.el);
  }

  resize() {
    if (!this.scene) return;
    const m = innerWidth < DESK;
    if (m !== this.mobile) { this.mobile = m; this.useLayouts(this.mod.layouts(m)); }
    const r = this.stage.getBoundingClientRect();
    if (Math.round(r.width) !== this.w || Math.round(r.height) !== this.h) {
      this.w = Math.round(r.width); this.h = Math.round(r.height);
      this.scene.resize(this.w, this.h, m);
    }
    this.measureSafe(); this.measure(); this.dirty = true; this.kick();
  }

  // Where the models may be drawn, in canvas fractions: clear of the text column
  // (desktop), the time axis while it shows (tl 0..1) and the stage's controls.
  // Measured from the page, so it follows the layout at every width.
  measureSafe() {
    const st = this.stage.getBoundingClientRect(), w = st.width, h = st.height;
    if (!w || !h) return;
    const rel = (e) => { const r = e.getBoundingClientRect(); return { l: r.left - st.left, r: r.right - st.left, t: r.top - st.top, b: r.bottom - st.top }; };
    const axis = rel(this.el.querySelector(".j-axis")), play = rel(this.btn), note = rel(this.el.querySelector(".j-note"));
    // the models stay inside the graphite viewer panel, clear of its edges and controls
    const vw = rel(this.el.querySelector(".j-viewer"));
    if (!this.mobile) {
      const col = rel(this.el.querySelector(".j-copy"));
      this.zone = { l: Math.max(col.r + 48, vw.l + 24) / w, r: (vw.r - 40) / w, t: Math.max(play.b + 12, vw.t + 20) / h, b: (vw.b - 24) / h, bAxis: (axis.t - 16) / h, tAxis: null };
    } else {
      this.zone = { l: (vw.l + 12) / w, r: (vw.r - 12) / w, t: (vw.t + 12) / h, b: (Math.min(play.t, note.t, vw.b) - 8) / h, tAxis: (axis.b + 10) / h, bAxis: null };
    }
  }
  safeAt(tl) {
    const z = this.zone; if (!z) return null;
    tl = Math.min(1, tl * 4);          // clear of the axis well before it is fully shown
    const mix = (a, b) => (b === null ? a : a + (Math.max(a, b) - a) * tl);
    return { l: z.l, r: z.r, t: z.tAxis === null ? z.t : mix(z.t, z.tAxis), b: z.bAxis === null ? z.b : z.b + (Math.min(z.b, z.bAxis) - z.b) * tl };
  }

  kick() {
    if (this.running || !this.scene || !this.visible || document.hidden) return;
    this.running = true; this.last = performance.now();
    requestAnimationFrame((t) => this.tick(t));
  }

  setVar(k, v) { if (Math.abs((this.vars[k] ?? -1) - v) > 0.002) { this.vars[k] = v; this.el.style.setProperty(k, v.toFixed(3)); } }

  tick(now) {
    if (!this.scene || !this.visible || document.hidden) { this.running = false; return; }
    const raw = (now - this.last) / 1000, dt = clamp(raw, 0, 0.05); this.last = now;
    // a device that cannot keep up gets a lower resolution, then no idle motion
    this.slow = raw > 0.07 && raw < 1 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 25) { this.slow = 0; if (!this.reduced) { this.reduced = true; this.scene.slower(); this.scene.resize(this.w, this.h, this.mobile); } else if (this.playing) { this.playing = false; this.mark(); } }

    const p = this.progress(), moved = p !== this.p; this.p = p;
    // back in the timeline, the showcase starts again from the overview
    if (p < 3.5 && !this.keep && (this.ch || this.sub)) { this.ch = 0; this.sub = 0; this.ctime = 0; this.moveTo(this.chapters[0][0], 0); this.mark(); }
    if (this.inShow) {
      this.keep = false;
      if (this.playing && !this.tween && this.onStage && !this.list.contains(document.activeElement)) {
        if (this.hold > 0) this.hold -= dt; else this.ctime += dt;
        if (this.ch === 1 && !this.sub && this.ctime >= SPLIT) { this.sub = 1; this.moveTo(this.chapters[1][1], 1.2); }
        if (this.ctime >= DWELL[this.ch]) this.step(1, true); else this.showTime();
      }
    }
    if (this.tween) {
      const w = this.tween; w.t = Math.min(1, w.t + dt / w.dur);
      this.cstate = this.scene.blend(w.from, w.to, smooth(w.t), lerpState);
      if (w.t >= 1) { this.cstate = w.to; this.tween = null; }
    }
    const s = this.stateAt(p);
    if (this.playing) this.scene.advance(dt, s);
    if (this.playing || moved || this.dirty || this.tween) { this.draw(s); this.dirty = false; }
    requestAnimationFrame((t) => this.tick(t));
  }

  draw(s) {
    const p = this.p, tl = ramp(p, 0.55, 0.95) * (1 - ramp(p, 4.3, 4.7));
    this.scene.setSafe(this.safeAt(tl));
    this.scene.apply(s); this.scene.render();
    // the hero panel opens to the full window, the time axis shows during the timeline
    this.setVar("--tl", tl);
    this.setVar("--sh", ramp(p, 4.4, 4.9));
    const a = p > 0.5 && p < 4.5 ? Math.round(p) : 0;
    if (a !== this.active) {
      this.active = a;
      this.steps.forEach((e, k) => e.classList.toggle("is-active", k + 1 === a));
      this.bars.forEach((b) => b.classList.toggle("is-active", +b.dataset.step === a));
    }
    const k = Math.round(p), rest = Math.abs(p - k) < 0.2;
    const key = this.inShow ? (this.tween ? "" : "c" + this.ch + (this.ch === 1 ? (this.sub ? "b" : "a") : "")) : rest && k < 5 ? "t" + k : "";
    placeLabels(this.labels, this.scene, key, this.stage);
  }
}

const el = document.querySelector("[data-journey]");
if (el && !reduce && webglOK()) {
  const j = new Journey(el);
  el.classList.add("is-armed");                         // final layout from the start, so nothing moves when the scene arrives
  j.load();
  new IntersectionObserver((en) => { const e = en[en.length - 1]; j.visible = e.isIntersecting; j.onStage = e.intersectionRatio >= 0.5; j.kick(); }, { threshold: [0, 0.5] }).observe(j.stage);
}
