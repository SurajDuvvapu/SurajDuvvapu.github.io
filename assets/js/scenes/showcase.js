// The homepage stage: the Formula SAE car, the automation cell and the crimping
// tool standing in one world, drawn by one renderer for the hero, the experience
// timeline and the showcase chapters (assets/js/journey.js drives it).
//
// A state places all three models (position, scale, yaw, dim) and the camera.
// Moving from one state to the next is a plain interpolation, so the models
// walk between their places instead of cutting or fading through black.
//
// Every material is compiled before the first frame. Drawing a model for the
// first time used to compile its shaders mid-transition, which froze the old
// showcase for 70-300 ms on the way into Tesla and into Collins.
//
// Motion has two layers that always run together. Ambient: the car rolls with
// conceptual airflow, the cell repeats its whole cycle, the crimping tool
// drives its actuator to the tip and back every few seconds. Detailed: a state
// can weight in a model's fuller sequence (act), the car's see-through pass
// (xr) or stronger airflow (air); since states blend, so do the two layers, and
// nothing stops or restarts when a chapter starts or ends.
import { THREE, makeStage, V } from "./common.js?v=01d2e457";
import { buildCar } from "./car.js?v=01d2e457";
import { carFlow, road } from "./airflow.js?v=01d2e457";

const Q = new URL(import.meta.url).search;            // keep the page's version stamp on the other scene modules
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ez = (t) => t * t * (3 - 2 * t);
const ramp = (t, a, b) => ez(clamp((t - a) / (b - a)));

// Placement in screen terms. Every model is drawn to be seen from the front left,
// so the camera always looks along F; r moves a model right on screen, d moves it
// away from the camera, y lifts it.
const R = [0.78, 0.62], F = [0.62, -0.78];
const at = (r, d, y = 0) => [r * R[0] + d * F[0], y, r * R[1] + d * F[1]];
// a model: place, scale, yaw, dim (0 full, 1 pushed into the background)
const M = (r, d, s = 1, yaw = 0, dim = 0, y = 0) => [...at(r, d, y), s, yaw, dim];
// the camera, looking at (r, d, y) from dist away and h above
const view = (r, d, y, dist, h) => { const t = at(r, d, y); return { tgt: t, cam: [t[0] - F[0] * dist, t[1] + h, t[2] - F[1] * dist] }; };

// frame: [centre x, centre y, width, height] of the part of the canvas the shot is
// composed for, as fractions; wide: the width/height that shot needs
// drive: rolling speed (1 = full); air, road: airflow and road strength; xr: the car's see-through pass;
// act: weight of the detailed sequence for [cell, tool]
const base = { fov: 30, wide: 2, depth: 6, frame: [0.5, 0.5, 1, 1], drive: 1, air: 0.8, road: 0.45, xr: 0, apart: 0, sway: 0.1, act: [0, 0] };
const S = (o) => ({ ...base, ...o });

// Moving between two states. Models that would meet halfway at a similar depth
// swing apart sideways on an arc and come back to their exact places, so no
// model passes through another whichever two states are joined.
const HW = { car: 1.5, cell: 1.35, tool: 0.85 };                // rough half widths on screen
const rOf = (m) => m[0] * R[0] + m[2] * R[1], dOf = (m) => m[0] * F[0] + m[2] * F[1];
const shift = (m, o) => { const c = m.slice(); c[0] += R[0] * o; c[2] += R[1] * o; return c; };
export function blend(a, b, t, lerpState) {
  const s = lerpState(a, b, t);
  if (t <= 0 || t >= 1) return s;
  const N = ["car", "cell", "tool"], k = Math.sin(Math.PI * t);
  const mid = N.map((n) => lerpState(a[n], b[n], 0.5));
  const moves = N.map((n) => Math.hypot(a[n][0] - b[n][0], a[n][2] - b[n][2]) > 0.5);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    if (!moves[i] && !moves[j]) continue;
    const mi = mid[i], mj = mid[j];
    if (Math.abs(dOf(mi) - dOf(mj)) > 2.2) continue;              // one passes well behind the other
    const dr = rOf(mi) - rOf(mj), need = HW[N[i]] * mi[3] + HW[N[j]] * mj[3] - Math.abs(dr);
    if (need <= 0) continue;
    const o = (need / 2) * k * (dr >= 0 ? 1 : -1);
    s[N[i]] = shift(s[N[i]], o); s[N[j]] = shift(s[N[j]], -o);
  }
  return s;
}

export function layouts(mobile) {
  // desktop: the hero shot sits in the panel right of the intro text, the timeline
  // and the showcase in the space right of their text column
  const H = mobile ? [0.5, 0.5, 1, 1] : [0.74, 0.5, 0.52, 1];
  const T = mobile ? [0.5, 0.6, 1, 0.75] : [0.71, 0.43, 0.56, 0.8];
  const C = mobile ? [0.5, 0.5, 1, 1] : [0.71, 0.5, 0.56, 0.86];
  const L = {
    // all three together, the car in front
    hero: S({ ...view(0.15, 0.6, 0.2, 6.2, 2.4), wide: 1.42, depth: 10, frame: H,
      car: M(-0.4, -0.4), cell: M(1.2, 3.4, 0.92), tool: M(0.95, -2.3, 0.92, 0.25) }),
    intro: S({ ...view(0.25, 0.6, 0.42, 6.0, 1.8), wide: 1.5, depth: 9, frame: T, sway: 0.2,
      car: M(-1.0, 0.1), cell: M(1.5, 1.6, 0.95), tool: M(1.55, -1.2, 0.95, 0.25) }),
    // one at a time: the subject steps forward, the other two step back, up and dim.
    // A model leaving the front goes to the side opposite the one the next subject
    // comes from, so no two models ever travel the same line.
    fsae: S({ ...view(0.05, 0.8, 0.4, 5.6, 2.0), wide: 1.55, depth: 7, frame: T, apart: 1, air: 0.25,
      car: M(-0.15, -0.3), cell: M(2.2, 4.6, 0.75, 0, 0.55), tool: M(2.5, 2.0, 0.8, 0.25, 0.55) }),
    collins: S({ ...view(0.12, 0.8, 0.34, 4.1, 1.7), wide: 1.5, depth: 7, frame: T, act: [0, 1],
      car: M(-1.6, 4.8, 0.85, 0, 0.55), cell: M(1.7, 7.0, 0.75, 0, 0.55), tool: M(0.15, 0.3, 1.6, 0.2, 0, 0.12) }),
    tesla: S({ ...view(0.2, 0.8, 0.6, 5.2, 1.8), wide: 1.55, depth: 7, frame: T, act: [1, 0],
      car: M(-1.0, 7.6, 0.85, 0, 0.55), cell: M(0.25, -0.2, 1.1), tool: M(-2.0, 3.9, 0.8, 0.25, 0.55) }),
    // showcase chapters: the other two walk back into the fog
    ov: S({ ...view(0.2, 0.5, 0.42, 6.0, 1.8), wide: 1.45, depth: 9, frame: C,
      car: M(-0.75, -0.2), cell: M(1.35, 2.0, 0.92), tool: M(1.45, -1.3, 0.92, 0.25) }),
    drive: S({ ...view(-0.35, 0.1, 0.36, 3.9, 1.0), wide: 1.9, depth: 4.5, frame: C, air: 0.85, road: 1, xr: 1,
      car: M(0, 0), cell: M(2.4, 10, 0.9, 0, 0.6), tool: M(-2.0, 10, 0.9, 0.25, 0.6) }),
    apart: S({ ...view(-0.4, 0.05, 0.24, 4.5, 1.3), wide: 1.6, depth: 4.5, frame: C, apart: 1, air: 0.3,
      car: M(0, 0), cell: M(2.4, 10, 0.9, 0, 0.6), tool: M(-2.0, 10, 0.9, 0.25, 0.6) }),
    cell: S({ ...view(0.15, 0.1, 0.6, 3.35, 1.1), wide: 1.95, depth: 4, frame: C, act: [1, 0],
      car: M(-2.0, 10, 1, 0, 0.6), cell: M(0, 0), tool: M(2.2, 10, 0.9, 0.25, 0.6) }),
    tool: S({ ...view(0.02, 0.05, 0.2, 1.95, 0.6), wide: 1.6, depth: 2.4, frame: C, act: [0, 1],
      car: M(-2.0, 8, 1, 0, 0.6), cell: M(2.0, 8.5, 0.9, 0, 0.6), tool: M(0, 0, 1, 0.2) }),
  };
  // a phone stage is nearly square and short: every shot steps back a little
  if (mobile) for (const k in L) L[k].wide *= k === "hero" || k === "intro" || k === "ov" ? 1.45 : 1.2;
  return L;
}

export async function create(canvas, { mobile }) {
  const st = makeStage(canvas, { mobile, fov: 30 });
  // the stage can fill the window, so it never renders above 1.5x
  st.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  // fog is mixed before the output colour conversion, so it is given as a normal
  // (sRGB) colour; fully fogged parts then match the graphite behind the canvas exactly
  st.scene.fog = new THREE.Fog(new THREE.Color(0x1b1f23), 1, 100);

  const groups = { car: new THREE.Group(), cell: new THREE.Group(), tool: new THREE.Group() };
  Object.values(groups).forEach((g) => st.scene.add(g));
  const CX = -0.33;                                   // the car turns about its own middle
  const pivot = new THREE.Group(), body = new THREE.Group(); groups.car.add(pivot); pivot.add(body); body.position.x = -CX; pivot.position.x = CX;
  const car = buildCar(body), P = car.parts, air = carFlow(body), ground = road(body);
  const [cm, tm] = await Promise.all([import(`./automation.js${Q}`), import(`./crimp.js${Q}`)]);
  const cell = await cm.create(null, { stage: st, parent: groups.cell });
  const tool = await tm.create(null, { stage: st, parent: groups.tool });

  // Rolling: distance travelled drives the wheels, the road and the air together.
  // Partway through each pass the body turns see-through for a few seconds, so
  // the flow in the undertray tunnels can be seen.
  const SPEED = 1.5, PASS = 10;                       // scene units per second; seconds
  let dist = 0, pass = 0, xray = 0;
  const xrayAt = (t) => ramp(t, 2.8, 3.8) - ramp(t, 6.6, 7.5);
  const SHELL = ["mono", "nose", "cover", "inlet", "venturi", "diffuser", "floor", "bolts", "dampers"];
  const FOCUS = ["nose", "bolts", "cover", "inlet", "venturi", "diffuser", "strakes"];

  // fixed starting poses, so the first view is the same on every visit
  const clock = { car: 0, cell: 0, tool: 0, toolA: 0 };

  // Crimping tool. Ambient, 6.2 s: turning the screw drives the carriage and the
  // actuator along the rail into the punch tip, a short hold, back, a pause.
  // Detailed, 13 s: the actuator is lowered onto the rail first, and the screw and
  // the tip are picked out as each does its work. The screw's turn is tied to the
  // stroke inside crimp.js, so both always move together.
  const TA = 6.2, TD = 13;
  const toolAmbient = (t) => { const u = t % TA; return { lift: 0, stroke: ramp(u, 0.4, 2.6) - ramp(u, 3.4, 5.4), mark: ramp(u, 2.5, 2.7) * (1 - ramp(u, 4.6, 5.4)), ring: ramp(u, 2.3, 2.7) * (1 - ramp(u, 3.4, 3.9)), screw: 0, tip: 0 }; };
  const toolDetail = (t) => { const u = t % TD; return {
    lift: 1 - ramp(u, 0.2, 1.8) + ramp(u, 11.6, TD), stroke: ramp(u, 2.2, 6.2) - ramp(u, 8.2, 11.2),
    mark: ramp(u, 6.1, 6.3) * (1 - ramp(u, 11.8, 12.8)), ring: ramp(u, 5.8, 6.3) * (1 - ramp(u, 8, 8.6)),
    screw: 0.7 * (ramp(u, 2, 2.6) - ramp(u, 6, 6.6)), tip: 0.7 * (ramp(u, 5.6, 6.3) - ramp(u, 7.8, 8.6)) }; };
  function poseTool(w, dim) {
    const a = toolAmbient(clock.tool), d = toolDetail(clock.toolA), s = { ...tool.states.tool, dim };
    for (const k in a) s[k] = lerp(a[k], d[k], w);
    tool.apply(s, 1);
  }

  function look(s) {
    const cam = st.camera, W = st.w, Hh = st.h, [cx, cy, fw, fh] = s.frame;
    const k = (1 / fh) * Math.max(1, s.wide / ((fw * W) / (fh * Hh)));
    cam.position.set(...s.tgt.map((t, i) => t + (s.cam[i] - t) * k));
    st.target.set(...s.tgt); cam.lookAt(st.target);
    cam.fov = s.fov;
    // put the target at the frame's centre instead of the canvas centre
    cam.setViewOffset(W, Hh, (0.5 - cx) * W, (0.5 - cy) * Hh, W, Hh);
    cam.updateProjectionMatrix();
  }

  const anchors = {
    car: () => [body, V(-0.15, 0.95, 0)],
    tunnel: () => (xray > 0.6 ? [body, V(-0.3, 0.05, 0.3)] : null),
    undertray: () => [body, V(0.2, 0.02, 0.5).add(P.venturi.group.position)],
    nose: () => [body, V(-1.42, 0.3, 0.09).add(P.nose.group.position)],
    cover: () => [body, V(-0.9, 0.47, 0.1).add(P.cover.group.position)],
  };

  const api = {
    layouts: layouts(mobile),
    blend,
    // dt: seconds of motion to add (0 when paused)
    advance(dt, s) {
      clock.car += dt;
      dist += dt * SPEED * s.drive; pass = s.xr > 0.99 ? pass + dt : 0;
      // the cell's cycle never stops; it slows a little when it is the subject, to be followed
      clock.cell += dt * lerp(2.4, 1.6, s.act[0]);
      clock.tool += dt;
      // the detailed sequence starts from its beginning each time it is weighted in
      clock.toolA = s.act[1] < 0.01 ? 0 : clock.toolA + dt * 1.5;
    },
    apply(s) {
      for (const n in groups) { const m = s[n]; groups[n].position.set(m[0], m[1], m[2]); groups[n].scale.setScalar(m[3]); }
      pivot.rotation.y = s.car[4] + s.sway * 0.42 * Math.sin(clock.car * 0.28);
      groups.cell.rotation.y = s.cell[4]; groups.tool.rotation.y = s.tool[4];
      const a = ez(clamp(s.apart)), cd = s.car[5];
      look(s);
      // a model fully inside the fog is neither drawn nor posed
      const f = st.scene.fog, d = st.camera.position.distanceTo(st.target);
      f.near = d + s.depth * 0.45; f.far = d + s.depth * 1.6;
      const seen = {};
      for (const n in groups) { seen[n] = st.camera.position.distanceTo(groups[n].position) - 2.2 * s[n][3] < f.far; groups[n].visible = seen[n]; }
      car.separate(a);
      xray = xrayAt(pass % PASS) * ez(clamp(s.xr));
      for (const n in P) {
        const o = SHELL.includes(n) ? 1 - 0.86 * xray : 1;
        P[n].set(FOCUS.includes(n) ? 0.45 * a * (1 - cd) : 0, Math.max(cd * 0.8, FOCUS.includes(n) ? 0 : 0.75 * a), o, 1 - 0.35 * (1 - o));
      }
      car.roll(dist);
      air.set(dist, seen.car ? s.air * (1 - cd) : 0, xray); ground.set(dist, seen.car ? s.road * (1 - cd) : 0);
      if (seen.cell) cell.apply({ ...cell.states.intro, dim: s.cell[5] * 0.8 }, 0, clock.cell, true);
      if (seen.tool) poseTool(clamp(s.act[1]), s.tool[5] * 0.8);
    },
    project(name) {
      if (anchors[name]) { const r = anchors[name](); if (!r) return null; const [o, v] = r; o.updateWorldMatrix(true, false); return st.project(o.localToWorld(v)); }
      const [who, n] = name.split(":");
      return (who === "cell" ? cell : tool).project(n);
    },
    slower() { st.renderer.setPixelRatio(1); },
    inspect: () => ({ THREE, st, groups, car, cell, tool, clock, body, parts: P, air, get dist() { return dist; }, get xray() { return xray; } }),
    resize: (w, h, m) => st.resize(w, h, m),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };

  // Compile everything now: every object shown, and the car's see-through shell
  // too, since a transparent material is a different shader.
  api.apply(api.layouts.hero);
  st.resize(64, 64, mobile);
  cell.warmFade();
  const hidden = [];
  st.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  try {
    st.renderer.compile(st.scene, st.camera);
    for (const n of SHELL) P[n].set(0, 0, 0.5, 0.8);
    st.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    st.renderer.compile(st.scene, st.camera);
  } catch (e) { console.warn("[showcase] precompile skipped:", e); }
  hidden.forEach((o) => { o.visible = false; });
  api.apply(api.layouts.hero);
  return api;
}
