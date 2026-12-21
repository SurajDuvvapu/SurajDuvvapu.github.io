// Homepage showcase: the Formula SAE car, the automation cell and the crimping
// tool as three exhibits on one stage. The car is built here from car.js; the
// other two are the same scene modules their own pages use, loaded after the
// first chapter is on screen.
//
// In the first chapter the car rolls along a road through conceptual airflow.
// Exhibits stand far apart, one per chapter. Fog in the page's background colour hides whatever is not the
// subject; between exhibits it closes for a moment, so the camera never swings
// through geometry.
import { THREE, makeStage, V } from "./common.js?v=13ae29e9";
import { buildCar } from "./car.js?v=13ae29e9";
import { carFlow, road } from "./airflow.js?v=13ae29e9";

const Q = new URL(import.meta.url).search;            // keep the page's version stamp on lazy imports
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ez = (t) => t * t * (3 - 2 * t);
const ramp = (t, a, b) => ez(clamp((t - a) / (b - a)));
const BG = [27 / 255, 31 / 255, 35 / 255];            // graphite stage

export async function create(canvas, { mobile }) {
  const st = makeStage(canvas, { mobile, fov: 30 });
  // fog is mixed after tone mapping, so it takes the raw sRGB values
  st.scene.fog = new THREE.Fog(0, 1, 100);
  st.scene.fog.color.r = BG[0]; st.scene.fog.color.g = BG[1]; st.scene.fog.color.b = BG[2];

  const groups = { car: new THREE.Group(), cell: new THREE.Group(), tool: new THREE.Group() };
  Object.values(groups).forEach((g) => st.scene.add(g));
  const CX = -0.33;                                   // the car turns about its own middle
  const pivot = new THREE.Group(), body = new THREE.Group(); groups.car.add(pivot); pivot.add(body); body.position.x = -CX; pivot.position.x = CX;
  const car = buildCar(body), P = car.parts, air = carFlow(body), ground = road(body);
  let cell = null, tool = null;

  const loading = {};
  const load = (name) => (loading[name] ||= import(`./${name === "cell" ? "automation" : "crimp"}.js${Q}`)
    .then((m) => m.create(null, { stage: st, parent: groups[name] }))
    .then((s) => { if (name === "cell") cell = s; else tool = s; }));

  const base = { cam: [0, 1, 4], tgt: [0, 0.3, 0], fov: 30, car: [0, 0, 0], cell: [6, 0, 0], tool: [-6, 0, 0], toolYaw: 0, apart: 0, sway: 0, yaw: 0, drive: 0, depth: 3.2, wide: 1.6 };
  const S = (o) => ({ ...base, ...o });
  const chapters = [
    { state: S({ cam: [-2.75, 0.98, 2.75], tgt: [-0.3, 0.36, 0], drive: 1, depth: 4.5, wide: 1.9 }), shows: ["car"] },
    { state: S({ cam: [-2.75, 1.2, 3.3], tgt: [-0.42, 0.24, 0], apart: 1, sway: 0.25 }), shows: ["car"] },
    { state: S({ cam: [5.0, 1.25, 3.35], tgt: [6.12, 0.56, 0], wide: 1.95 }), shows: ["cell"] },
    { state: S({ cam: [-7.05, 0.8, 1.85], tgt: [-6.02, 0.2, 0], depth: 2, wide: 1.6 }), shows: ["tool"] },
  ];
  // all three together, for the still image shown when 3D or motion is off
  const overview = { state: S({ cam: [-0.55, 1.6, 5.1], tgt: [0.03, 0.42, 0], car: [-1.0, 0, 0.3], cell: [1.2, 0, -1.5], tool: [1.35, 0, 1.0], toolYaw: 0.2, yaw: 0.2, depth: 8, wide: 2.25 }), shows: ["car", "cell", "tool"] };

  // Rolling: distance travelled drives the wheels, the road and the air together.
  // Partway through each pass the body turns see-through for a few seconds, so
  // the flow in the undertray tunnels can be seen.
  const SPEED = 1.5, PASS = 10;                       // scene units per second; seconds
  let dist = 0, pass = 0, xray = 0;
  const xrayAt = (t) => ramp(t, 2.8, 3.8) - ramp(t, 6.6, 7.5);
  const SHELL = ["mono", "nose", "cover", "inlet", "venturi", "diffuser", "floor", "bolts", "dampers"];

  const anchors = {
    tunnel: () => (xray > 0.6 ? [body, V(-0.3, 0.05, 0.3)] : null),
    undertray: () => [body, V(0.2, 0.02, 0.5).add(P.venturi.group.position)],
    nose: () => [body, V(-1.42, 0.3, 0.09).add(P.nose.group.position)],
    cover: () => [body, V(-0.9, 0.47, 0.1).add(P.cover.group.position)],
  };
  const clock = { car: 0, cell: 0, tool: 0 };

  // crimping tool loop: lower the actuator onto the rail, drive it to the tip, hold, return
  const LOOP = 13;
  function poseTool(t) {
    const u = t % LOOP, s = { ...tool.states.tool };
    s.lift = 1 - ramp(u, 0.2, 1.8) + ramp(u, 11.6, LOOP);
    s.stroke = ramp(u, 2.2, 6.2) - ramp(u, 8.2, 11.2);
    s.mark = ramp(u, 6.1, 6.3) * (1 - ramp(u, 11.8, 12.8)); s.ring = ramp(u, 5.8, 6.3) * (1 - ramp(u, 8, 8.6));
    s.screw = 0.7 * (ramp(u, 2, 2.6) - ramp(u, 6, 6.6)); s.tip = 0.7 * (ramp(u, 5.6, 6.3) - ramp(u, 7.8, 8.6));
    tool.apply(s, 1);
  }
  // automation loop: one full cycle, then a short dip to dark before it restarts
  const cellLoop = () => cell.firstCycle + 2.5;

  return {
    chapters, overview, load,
    // which exhibits exist right now, i.e. may be shown
    has: (n) => n === "car" || !!(n === "cell" ? cell : tool),
    // dt: seconds of motion to add (0 when paused); drive: 0 standing, 1 at speed
    advance(dt, names, drive = 0) {
      for (const n of names) clock[n] += dt * { car: 1, cell: 2.4, tool: 1.5 }[n];
      if (names.includes("car")) { dist += dt * SPEED * drive; pass = drive > 0.99 ? pass + dt : 0; }
      if (cell && clock.cell > cellLoop()) clock.cell = 0;
    },
    restart(names) { for (const n of names) if (n !== "car") clock[n] = 0; },
    // s: interpolated chapter state; names: exhibits to draw; dip: 0 clear, 1 closed fog
    apply(s, names, dip = 0) {
      for (const n in groups) { groups[n].visible = names.includes(n) && this.has(n); groups[n].position.set(...s[n]); }
      groups.tool.rotation.y = s.toolYaw;
      pivot.rotation.y = s.yaw + s.sway * 0.42 * Math.sin(clock.car * 0.28);
      const a = ez(clamp(s.apart));
      car.separate(a);
      const FOCUS = ["nose", "bolts", "cover", "inlet", "venturi", "diffuser", "strakes"];
      const drive = ez(clamp(s.drive)), vis = 1 - dip;
      xray = xrayAt(pass % PASS) * drive;
      for (const n in P) {
        const o = SHELL.includes(n) ? 1 - 0.86 * xray : 1;
        P[n].set(FOCUS.includes(n) ? 0.45 * a : 0, FOCUS.includes(n) ? 0 : 0.75 * a, o, 1 - 0.35 * (1 - o));
      }
      car.roll(dist);
      air.set(dist, 0.8 * drive * vis, xray); ground.set(dist, drive * drive * vis);
      if (groups.cell.visible) {
        cell.apply({ ...cell.states.intro }, 0, clock.cell);
        if (names.length === 1) dip = Math.max(dip, ramp(clock.cell, cellLoop() - 0.8, cellLoop()), 1 - ramp(clock.cell, 0, 0.8));
      }
      if (groups.tool.visible) poseTool(clock.tool);
      st.fit = s.wide;
      st.look(s.cam, s.tgt, s.fov);
      const d = st.camera.position.distanceTo(st.target), f = st.scene.fog;
      f.near = lerp(d + s.depth * 0.45, 0, dip); f.far = lerp(d + s.depth * 1.6, 0.01, dip);
    },
    project(name) {
      if (anchors[name]) { const r = anchors[name](); if (!r) return null; const [o, v] = r; o.updateWorldMatrix(true, false); return st.project(o.localToWorld(v)); }
      const [who, n] = name.split(":"), s = who === "cell" ? cell : tool;
      return s ? s.project(n) : null;
    },
    slower() { st.renderer.setPixelRatio(1); },
    inspect: () => ({ THREE, st, groups, car, cell, tool, clock, body, parts: P, air, get dist() { return dist; }, get xray() { return xray; } }),
    resize: (w, h, m) => st.resize(w, h, m),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };
}
