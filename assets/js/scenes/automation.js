// Generic automation cell: an extrusion frame with a two-axis gantry, a
// conveyor carrying trays, and a six-axis arm with a suction end effector.
// Illustrative only. It is not Tesla equipment and shows no real line layout,
// configuration or cycle time.
import { THREE, COLORS, makeStage, part, V } from "./common.js";

const TOP = 0.45;                         // table surface
const FRAME_H = 1.2;                      // top of the gantry frame
const lerp = (a, b, t) => a + (b - a) * t;
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export async function create(canvas, { mobile, zoom = 1 }) {
  const st = makeStage(canvas, { mobile, fov: 30, zoom });
  const root = new THREE.Group(); st.scene.add(root);
  const M = { metalness: 0.55, roughness: 0.4 };
  const frame = part("frame", COLORS.metal, M), gantry = part("gantry", COLORS.metal.clone().offsetHSL(0, 0, 0.05), M);
  const conveyor = part("conveyor", new THREE.Color("#4a4641"), { metalness: 0.3, roughness: 0.6 });
  const trays = part("trays", new THREE.Color("#8a847a"), { metalness: 0.2, roughness: 0.6 });
  const robot = part("robot", new THREE.Color("#d6d0c6"), { metalness: 0.25, roughness: 0.45 });
  const eoat = part("eoat", COLORS.steel, { metalness: 0.7, roughness: 0.3 });
  const table = part("table", new THREE.Color("#3d3a36"), { metalness: 0.2, roughness: 0.7 });
  const parts = { frame, gantry, conveyor, trays, robot, eoat, table };
  Object.values(parts).forEach((p) => root.add(p.group));

  // table and extrusion frame
  table.add(box(1.3, 0.04, 0.86, 0, TOP - 0.02, 0));
  for (const x of [-0.62, 0.62]) for (const z of [-0.4, 0.4]) {
    frame.add(box(0.04, TOP - 0.04, 0.04, x, (TOP - 0.04) / 2, z));               // legs
    frame.add(box(0.04, FRAME_H - TOP, 0.04, x, (FRAME_H + TOP) / 2, z));          // posts
  }
  for (const z of [-0.4, 0.4]) frame.add(box(1.28, 0.05, 0.05, 0, FRAME_H, z));    // X rails
  for (const x of [-0.62, 0.62]) frame.add(box(0.04, 0.04, 0.84, x, FRAME_H, 0));

  // gantry: Y beam rides the X rails, a carriage rides the beam, a Z slide drops
  const beam = new THREE.Group(); gantry.group.add(beam);
  const addG = (grp, g) => { grp.add(new THREE.Mesh(g, gantry.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), gantry.lines)); };
  addG(beam, box(0.08, 0.07, 0.9, 0, FRAME_H + 0.06, 0));
  for (const z of [-0.4, 0.4]) addG(beam, box(0.12, 0.04, 0.08, 0, FRAME_H + 0.045, z));
  const car = new THREE.Group(); beam.add(car);
  addG(car, box(0.12, 0.12, 0.1, 0.06, FRAME_H + 0.06, 0));
  const zs = new THREE.Group(); car.add(zs);
  addG(zs, box(0.04, 0.44, 0.04, 0.1, FRAME_H - 0.18, 0));
  const grip = new THREE.Group(); zs.add(grip);
  const addE = (grp, g) => { grp.add(new THREE.Mesh(g, eoat.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), eoat.lines)); };
  addE(grip, box(0.1, 0.03, 0.06, 0.1, FRAME_H - 0.41, 0));
  const fingers = [];
  for (const s of [-1, 1]) { const f = new THREE.Group(); addE(f, box(0.012, 0.07, 0.04, 0, FRAME_H - 0.46, 0)); f.userData.s = s; grip.add(f); fingers.push(f); }

  // conveyor running through the cell, with rollers at each end
  const CZ = 0.12, CL = 2.2;
  conveyor.add(box(CL, 0.05, 0.24, 0, TOP + 0.06, CZ));
  for (const s of [-1, 1]) conveyor.add(box(CL, 0.03, 0.015, 0, TOP + 0.095, CZ + s * 0.125));
  for (const x of [-1.05, 1.05]) for (const s of [-1, 1]) conveyor.add(box(0.04, TOP + 0.04, 0.04, x, (TOP + 0.04) / 2, CZ + s * 0.1));
  // trays with a 3 x 2 grid of parts, recycled along the belt
  const partMat = new THREE.MeshStandardMaterial({ color: "#cfc8bc", metalness: 0.3, roughness: 0.5 });
  const trayList = [];
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Group(); trays.group.add(t);
    const g = box(0.2, 0.025, 0.17, 0, 0, 0); t.add(new THREE.Mesh(g, trays.mat)); t.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), trays.lines));
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) {
      const pg = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16).translate(-0.06 + a * 0.06, 0.025, -0.04 + b * 0.08);
      t.add(new THREE.Mesh(pg, partMat));
    }
    t.position.set(0, TOP + 0.098, CZ); trayList.push(t);
  }

  // generic six-axis arm on a pedestal beside the cell
  const RB = V(0.98, 0, -0.18);
  const addR = (grp, g) => { grp.add(new THREE.Mesh(g, robot.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), robot.lines)); };
  const ped = new THREE.Group(); robot.group.add(ped); ped.position.copy(RB);
  addR(ped, new THREE.CylinderGeometry(0.11, 0.13, TOP, 24).translate(0, TOP / 2, 0));
  const j1 = new THREE.Group(); j1.position.y = TOP; ped.add(j1);
  addR(j1, new THREE.CylinderGeometry(0.1, 0.11, 0.12, 24).translate(0, 0.06, 0));
  const j2 = new THREE.Group(); j2.position.y = 0.2; j1.add(j2);
  addR(j2, new THREE.CylinderGeometry(0.07, 0.07, 0.16, 24).rotateX(Math.PI / 2));
  addR(j2, box(0.09, 0.44, 0.09, 0, 0.22, 0));
  const j3 = new THREE.Group(); j3.position.y = 0.44; j2.add(j3);
  addR(j3, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 24).rotateX(Math.PI / 2));
  addR(j3, box(0.07, 0.38, 0.07, 0, 0.19, 0));
  const j5 = new THREE.Group(); j5.position.y = 0.38; j3.add(j5);
  addR(j5, new THREE.CylinderGeometry(0.04, 0.04, 0.1, 20).rotateX(Math.PI / 2));
  const tool = new THREE.Group(); tool.position.y = 0.04; j5.add(tool);
  addE(tool, box(0.04, 0.08, 0.04, 0, 0.04, 0));
  addE(tool, box(0.16, 0.02, 0.1, 0, 0.09, 0));
  for (const x of [-0.05, 0.05]) for (const z of [-0.03, 0.03]) addE(tool, new THREE.CylinderGeometry(0.012, 0.016, 0.03, 12).translate(x, 0.115, z));

  const base = { cam: [-1.7, 1.55, 2.3], tgt: [0.15, 0.62, 0], fov: 30, frame: 0, gantry: 0, conveyor: 0, trays: 0, robot: 0, eoat: 0, dim: 0, speed: 1, mass: 0 };
  const S = (o, k = 1.12) => { const r = Object.assign({}, base, o); r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k); return r; };
  const states = {
    intro: S({}),
    gantry: S({ cam: [-0.9, 1.75, 1.45], tgt: [0, 0.95, 0], gantry: 1 }, 1.35),
    eoat: S({ cam: [0.35, 1.15, 1.35], tgt: [0.85, 0.85, -0.1], robot: 0.5, eoat: 1 }, 1.4),
    conveyor: S({ cam: [-1.6, 0.95, 1.5], tgt: [0.1, 0.55, 0.1], conveyor: 1, trays: 0.5 }, 1.3),
    validate: S({ cam: [-1.1, 1.45, 1.7], tgt: [0.3, 0.85, 0], mass: 1, dim: 0.35 }),
    timing: S({ cam: [-1.75, 1.3, 2.0], tgt: [0.15, 0.7, 0], speed: 1 }),
    result: S({ cam: [-1.7, 1.55, 2.3], tgt: [0.15, 0.62, 0] }, 1.08),
  };

  // motion cycle: a phase that advances with scroll, so nothing moves on its own
  let pose = { gx: 0, gz: 0, gy: 0, grip: 0 };
  const anchors = {
    gantry: () => V(beam.position.x, FRAME_H + 0.1, 0.42), eoat: () => tool.getWorldPosition(V(0, 0, 0)).add(V(0, 0.02, 0)),
    conveyor: () => V(-0.85, TOP + 0.1, CZ + 0.13), robot: () => j3.getWorldPosition(V(0, 0, 0)),
    frame: () => V(-0.62, FRAME_H - 0.15, 0.4), mass: () => V(beam.position.x + 0.1, FRAME_H - 0.1, car.position.z),
  };

  return {
    states,
    apply(s, progress) {
      st.look(s.cam, s.tgt, s.fov);
      const hs = { table: 0, frame: s.frame, gantry: Math.max(s.gantry, s.mass), conveyor: s.conveyor, trays: s.trays, robot: Math.max(s.robot, s.mass * 0.8), eoat: Math.max(s.eoat, s.mass) };
      const maxH = Math.max(...Object.values(hs));
      for (const k in parts) parts[k].set(hs[k], Math.max(0, (maxH - hs[k]) * 0.8, s.dim), 1);

      const ph = progress * 6 * s.speed;              // six pick cycles across the whole story
      const c = ph % 1;
      // gantry: travel over the tray, drop, close, lift, travel back
      const seg = (a, b) => Math.min(1, Math.max(0, (c - a) / (b - a)));
      const ez = (t) => t * t * (3 - 2 * t);
      const travel = ez(seg(0, 0.3)) - ez(seg(0.55, 0.85));
      pose.gx = lerp(-0.35, 0.25, travel);
      pose.gz = lerp(-0.22, CZ, travel);
      pose.gy = -0.12 * (ez(seg(0.3, 0.4)) - ez(seg(0.45, 0.55)));
      pose.grip = ez(seg(0.38, 0.42)) - ez(seg(0.88, 0.95));
      beam.position.x = pose.gx; car.position.z = pose.gz; zs.position.y = pose.gy;
      fingers.forEach((f) => { f.position.set(0.1 + f.userData.s * lerp(0.04, 0.022, pose.grip), 0, 0); });

      // conveyor: trays index forward with each cycle
      trayList.forEach((t, i) => { t.position.x = -1.0 + (((i * 0.44 + ph * 0.22) % 2.2) + 2.2) % 2.2 - 0.05; t.visible = t.position.x < 1.0; });

      // arm: swing between the conveyor end and a place position
      const r = 0.5 + 0.5 * Math.sin(ph * Math.PI * 2 + 1.2);
      j1.rotation.y = lerp(0.35, -0.9, r);
      j2.rotation.z = lerp(0.55, 0.85, r);
      j3.rotation.z = lerp(1.55, 1.2, r);
      j5.rotation.z = lerp(0.9, 1.0, r);
    },
    project(name) { const f = anchors[name]; return f ? st.project(f()) : null; },
    resize: (w, h, isMobile) => st.resize(w, h, isMobile, 0.2),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };
}
