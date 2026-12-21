// Generic automation cell: an extrusion frame with a two-axis gantry, a
// conveyor carrying trays of parts, and a six-axis arm with a tray gripper.
// Illustrative only. It is not Tesla equipment and shows no real line layout,
// configuration or cycle time.
//
// Axes: x runs along the conveyor (+x downstream, toward the arm), y is up,
// z is across the cell (+z toward the default camera). Scene units, not real
// dimensions.
//
// The motion is a pure function of scroll progress, so scrolling back replays
// it exactly. The story runs CYCLES work cycles. In cycle k:
//   - the gantry lifts one part out of tray k (waiting at station G) and sets
//     it in pocket k+1 of the fixture on the table;
//   - the arm lifts tray k-1 (waiting at station R) off the belt and stacks it
//     on the outfeed stand, layer k;
//   - then the belt indexes every tray one pitch downstream.
// Pick poses are computed from the product objects' own rest transforms, and
// a carried product follows its gripper with the offset it had at the moment
// of the grasp, so it cannot drift or pop at either end of the carry.
import { THREE, COLORS, makeStage, part, V } from "./common.js";

const TOP = 0.45;                         // table surface
const FRAME_H = 1.2;                      // top of the gantry frame
const CYCLES = 3;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ez = (t) => t * t * (3 - 2 * t);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// conveyor and products
const CZ = 0.12, CL = 2.2;                // belt centre line (z) and length
const BELT = TOP + 0.085;                 // belt top surface
const TRAY = { w: 0.24, d: 0.2, h: 0.025 };
const PART = { r: 0.018, h: 0.03 };
const PICK_SLOT = V(0, 0, -0.04);         // the slot the gantry empties, tray frame
const X_G = 0.25, PITCH = 0.4;            // gantry station on the belt, tray pitch
const TRAY_IDS = [-1, 0, 1, 2, 3];        // tray -1 starts at station R, already emptied
// fixture on the table that receives the gantry's parts
const NEST = { x0: -0.25, dx: 0.12, z: -0.2, top: BELT + TRAY.h };
// outfeed stand past the end of the belt, on the far side of the arm from the frame; trays stack on it
const STAND = { x: 1.36, z: CZ, top: BELT, layer: TRAY.h + PART.h };
// arm
const RB = V(0.98, 0, -0.18);             // pedestal on the floor, outside the frame
const SH = TOP + 0.2;                     // shoulder height
const L1 = 0.44, L2 = 0.38;               // upper arm, forearm
const TOOL_LEN = 0.04 + 0.14;             // wrist centre to the tool centre point
const JAW_OPEN = 0.146, JAW_SHUT = TRAY.w / 2 + 0.006;
const FINGER_OPEN = 0.03, FINGER_SHUT = PART.r + 0.006;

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

  // table and extrusion frame (fixed)
  table.add(box(1.3, 0.04, 0.86, 0, TOP - 0.02, 0));
  for (const x of [-0.62, 0.62]) for (const z of [-0.4, 0.4]) {
    frame.add(box(0.04, TOP - 0.04, 0.04, x, (TOP - 0.04) / 2, z));               // legs
    frame.add(box(0.04, FRAME_H - TOP, 0.04, x, (FRAME_H + TOP) / 2, z));          // posts
  }
  for (const z of [-0.4, 0.4]) frame.add(box(1.28, 0.05, 0.05, 0, FRAME_H, z));    // X rails
  for (const x of [-0.62, 0.62]) frame.add(box(0.04, 0.04, 0.84, x, FRAME_H, 0));

  // part fixture on a riser, and the outfeed stand
  const nestX = (j) => NEST.x0 + j * NEST.dx;
  table.add(box(0.52, NEST.top - TOP, 0.1, NEST.x0 + 1.5 * NEST.dx, (NEST.top + TOP) / 2, NEST.z));
  for (let j = 0; j < 4; j++) table.add(new THREE.CylinderGeometry(0.022, 0.022, 0.002, 24).translate(nestX(j), NEST.top + 0.001, NEST.z), false);
  table.add(box(0.26, 0.03, 0.22, STAND.x, STAND.top - 0.015, STAND.z));
  for (const dx of [-0.11, 0.11]) for (const dz of [-0.09, 0.09]) table.add(box(0.03, STAND.top - 0.03, 0.03, STAND.x + dx, (STAND.top - 0.03) / 2, STAND.z + dz));

  // gantry: a beam rides the X rails, a carriage rides the beam, a Z slide drops
  const beam = new THREE.Group(); gantry.group.add(beam);
  const addG = (grp, g) => { grp.add(new THREE.Mesh(g, gantry.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), gantry.lines)); };
  addG(beam, box(0.08, 0.07, 0.9, 0, FRAME_H + 0.06, 0));
  for (const z of [-0.4, 0.4]) addG(beam, box(0.12, 0.04, 0.08, 0, FRAME_H + 0.045, z));
  const car = new THREE.Group(); beam.add(car);
  addG(car, box(0.12, 0.12, 0.1, 0.06, FRAME_H + 0.06, 0));
  const zs = new THREE.Group(); car.add(zs);
  addG(zs, box(0.04, 0.6, 0.04, 0.1, FRAME_H - 0.1, 0));
  const grip = new THREE.Group(); zs.add(grip);
  const addE = (grp, g) => { grp.add(new THREE.Mesh(g, eoat.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), eoat.lines)); };
  addE(grip, box(0.06, 0.03, 0.1, 0.1, FRAME_H - 0.41, 0));
  // two fingers that close across z onto one part
  const fingers = [];
  for (const s of [-1, 1]) { const f = new THREE.Group(); addE(f, box(0.04, 0.07, 0.012, 0, FRAME_H - 0.46, 0)); f.userData.s = s; grip.add(f); fingers.push(f); }
  // grasp point between the fingers, at the height of a gripped part's centre
  const GRIP_TCP_Y = FRAME_H - 0.484;
  const gripTcp = new THREE.Object3D(); gripTcp.position.set(0.1, GRIP_TCP_Y, 0); zs.add(gripTcp);

  // conveyor running through the cell, with legs at each end
  conveyor.add(box(CL, 0.05, 0.24, 0, TOP + 0.06, CZ));
  for (const s of [-1, 1]) conveyor.add(box(CL, 0.03, 0.015, 0, TOP + 0.095, CZ + s * 0.125));
  for (const x of [-1.05, 1.05]) for (const s of [-1, 1]) conveyor.add(box(0.04, TOP + 0.04, 0.04, x, (TOP + 0.04) / 2, CZ + s * 0.1));

  // trays: a 3 x 2 grid of parts. The part in PICK_SLOT is its own object so
  // the gantry can take it; the other five stay with the tray.
  const partMat = new THREE.MeshStandardMaterial({ color: "#cfc8bc", metalness: 0.3, roughness: 0.5 });
  const partGeo = new THREE.CylinderGeometry(PART.r, PART.r, PART.h, 16);
  const trayObj = {}, pickPart = {};
  for (const id of TRAY_IDS) {
    const t = new THREE.Group(); t.name = `tray${id}`; t.matrixAutoUpdate = false; trays.group.add(t);
    const g = box(TRAY.w, TRAY.h, TRAY.d, 0, TRAY.h / 2, 0);           // tray origin: centre of its underside
    t.add(new THREE.Mesh(g, trays.mat)); t.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), trays.lines));
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) {
      const at = V(-0.06 + a * 0.06, TRAY.h + PART.h / 2, -0.04 + b * 0.08);
      if (Math.abs(at.x - PICK_SLOT.x) < 1e-6 && Math.abs(at.z - PICK_SLOT.z) < 1e-6) continue;
      const m = new THREE.Mesh(partGeo, partMat); m.position.copy(at); t.add(m);
    }
    trayObj[id] = t;
    const p = new THREE.Mesh(partGeo, partMat); p.name = `part${id}`; p.matrixAutoUpdate = false; trays.group.add(p);
    pickPart[id] = p;
  }

  // generic six-axis arm on a pedestal beside the cell
  const addR = (grp, g) => { grp.add(new THREE.Mesh(g, robot.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), robot.lines)); };
  const ped = new THREE.Group(); robot.group.add(ped); ped.position.copy(RB);
  addR(ped, new THREE.CylinderGeometry(0.11, 0.13, TOP, 24).translate(0, TOP / 2, 0));
  const j1 = new THREE.Group(); j1.position.y = TOP; ped.add(j1);
  addR(j1, new THREE.CylinderGeometry(0.1, 0.11, 0.12, 24).translate(0, 0.06, 0));
  const j2 = new THREE.Group(); j2.position.y = SH - TOP; j1.add(j2);
  addR(j2, new THREE.CylinderGeometry(0.07, 0.07, 0.16, 24).rotateX(Math.PI / 2));
  addR(j2, box(0.09, L1, 0.09, 0, L1 / 2, 0));
  const j3 = new THREE.Group(); j3.position.y = L1; j2.add(j3);
  addR(j3, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 24).rotateX(Math.PI / 2));
  addR(j3, box(0.07, L2, 0.07, 0, L2 / 2, 0));
  const j5 = new THREE.Group(); j5.position.y = L2; j3.add(j5);
  addR(j5, new THREE.CylinderGeometry(0.04, 0.04, 0.1, 20).rotateX(Math.PI / 2));
  // tool: wrist roll carrying a plate with two jaws that close on the tray ends
  const tool = new THREE.Group(); tool.position.y = 0.04; j5.add(tool);
  addE(tool, box(0.04, 0.08, 0.04, 0, 0.04, 0));
  addE(tool, box(0.32, 0.02, 0.14, 0, 0.09, 0));
  const jaws = [];
  for (const s of [-1, 1]) { const f = new THREE.Group(); addE(f, box(0.012, 0.062, 0.12, 0, 0.131, 0)); f.userData.s = s; tool.add(f); jaws.push(f); }
  const toolTcp = new THREE.Object3D(); toolTcp.position.y = 0.14; tool.add(toolTcp);   // centre of a gripped tray's top face

  const base = { cam: [-1.7, 1.55, 2.3], tgt: [0.15, 0.62, 0], fov: 30, frame: 0, gantry: 0, conveyor: 0, trays: 0, robot: 0, eoat: 0, dim: 0, speed: 1, mass: 0 };
  const S = (o, k = 1.2) => { const r = Object.assign({}, base, o); r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k); return r; };
  const states = {
    intro: S({}),
    gantry: S({ cam: [-0.9, 1.75, 1.45], tgt: [0, 0.85, 0], gantry: 1 }, 1.7),
    eoat: S({ cam: [0.35, 1.15, 1.35], tgt: [0.75, 0.8, -0.1], robot: 0.5, eoat: 1 }, 1.8),
    conveyor: S({ cam: [-1.6, 0.95, 1.5], tgt: [0.1, 0.6, 0.1], conveyor: 1, trays: 0.5 }, 1.65),
    validate: S({ cam: [-1.1, 1.45, 1.7], tgt: [0.3, 0.85, 0], mass: 1, dim: 0.35 }),
    timing: S({ cam: [-1.75, 1.3, 2.0], tgt: [0.15, 0.7, 0], speed: 1 }),
    result: S({ cam: [-1.7, 1.55, 2.3], tgt: [0.15, 0.62, 0] }, 1.08),
  };

  // ---------- rest poses of the products (world frame) ----------
  const m4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const trayOnBelt = (id, offset) => m4(X_G + (offset - id) * PITCH, BELT, CZ);   // tray id, belt indexed `offset` times
  const pickPartIn = (trayM) => trayM.clone().multiply(m4(PICK_SLOT.x, TRAY.h + PART.h / 2, PICK_SLOT.z));
  const nestPose = (j) => m4(nestX(j), NEST.top + PART.h / 2, NEST.z);
  const standPose = (layer) => m4(STAND.x, STAND.top + layer * STAND.layer, STAND.z);
  const posOf = (m) => new THREE.Vector3().setFromMatrixPosition(m);

  // ---------- cycle timing (fractions of one cycle) ----------
  const T = {
    g: { go: [0, 0.12], down: [0.12, 0.2], shut: [0.2, 0.24], up: [0.24, 0.32], move: [0.32, 0.46], lower: [0.46, 0.54], open: [0.54, 0.58], rise: [0.58, 0.64], home: [0.64, 0.8] },
    r: { go: [0, 0.1], down: [0.1, 0.18], shut: [0.18, 0.2], up: [0.2, 0.3], swing: [0.3, 0.46], lower: [0.46, 0.54], open: [0.54, 0.56], rise: [0.56, 0.62], home: [0.62, 0.8] },
    index: [0.66, 0.84],                  // both machines are clear of the belt by then
  };
  const seg = (c, [a, b]) => clamp((c - a) / (b - a));
  const GRASP_G = T.g.shut[1], RELEASE_G = T.g.open[0];
  const GRASP_R = T.r.shut[1], RELEASE_R = T.r.open[0];
  const beltOffset = (k, c) => k + ez(seg(c, T.index));

  // ---------- gantry: targets come from the part objects ----------
  const G_HOME = { x: 0.05, z: -0.05 };
  const gantryPickTarget = (k) => posOf(pickPartIn(trayOnBelt(k, k)));   // the pick part of tray k, at station G
  const gantryPlaceTarget = (k) => posOf(nestPose(k + 1));
  function gantryPose(k, c) {
    const a = gantryPickTarget(k), b = gantryPlaceTarget(k), g = T.g;
    let x, z, drop = 0;
    if (c < g.down[0]) { const t = ez(seg(c, g.go)); x = lerp(G_HOME.x, a.x, t); z = lerp(G_HOME.z, a.z, t); }
    else if (c < g.up[0]) { x = a.x; z = a.z; drop = ez(seg(c, g.down)); }
    else if (c < g.move[0]) { x = a.x; z = a.z; drop = 1 - ez(seg(c, g.up)); }
    else if (c < g.lower[0]) { const t = ez(seg(c, g.move)); x = lerp(a.x, b.x, t); z = lerp(a.z, b.z, t); }
    else if (c < g.rise[0]) { x = b.x; z = b.z; drop = ez(seg(c, g.lower)); }
    else if (c < g.home[0]) { x = b.x; z = b.z; drop = 1 - ez(seg(c, g.rise)); }
    else { const t = ez(seg(c, g.home)); x = lerp(b.x, G_HOME.x, t); z = lerp(b.z, G_HOME.z, t); }
    const depth = (c < g.move[0] ? a.y : b.y) - GRIP_TCP_Y;          // slide travel that puts the grasp point on the part
    const shut = c < g.shut[0] ? 0 : c < g.open[0] ? ez(seg(c, g.shut)) : 1 - ez(seg(c, g.open));
    return { gx: x - 0.1, gz: z, gy: depth * drop, shut };
  }

  // ---------- arm: inverse kinematics for a tool that always points down ----------
  // A target is (phi, r, y): the bearing of the tool point around the pedestal
  // (atan2 of dz, dx), its horizontal distance from the pedestal axis, and its height.
  const cyl = (p) => ({ phi: Math.atan2(p.z - RB.z, p.x - RB.x), r: Math.hypot(p.x - RB.x, p.z - RB.z), y: p.y });
  const LIFT = 0.84;                                      // tool-point height for every transfer
  const R_HOME = { phi: 2.1, r: 0.4, y: 0.92 };              // parked above station R, clear of the belt
  const robotPickTarget = (k) => posOf(trayOnBelt(k - 1, k)).add(V(0, TRAY.h, 0));   // top centre of tray k-1 at station R
  const robotPlaceTarget = (k) => posOf(standPose(k)).add(V(0, TRAY.h, 0));
  function ik({ phi, r, y }) {
    const wy = y + TOOL_LEN - SH;                         // wrist centre height above the shoulder
    const d = Math.min(L1 + L2 - 1e-4, Math.hypot(r, wy));
    const gamma = Math.atan2(r, wy);
    const beta = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const a2 = gamma - beta;                              // elbow up
    const er = L1 * Math.sin(a2), ey = L1 * Math.cos(a2);
    const a23 = Math.atan2(r - er, wy - ey);
    const theta = Math.PI - phi;                          // j1 turns the arm's -x toward the bearing
    return { theta, a2, a3: a23 - a2, a5: Math.PI - a23, roll: theta };   // roll keeps the tool square to world x
  }
  const mixC = (p, q, t) => ({ phi: lerp(p.phi, q.phi, t), r: lerp(p.r, q.r, t), y: lerp(p.y, q.y, t) });
  function robotPath(k, c) {
    const P = cyl(robotPickTarget(k)), D = cyl(robotPlaceTarget(k));
    // pick (bearing ~138 deg) to stand (~38 deg) swings through +z, away from the frame posts
    while (D.phi > P.phi) D.phi -= Math.PI * 2;
    const Pu = { ...P, y: LIFT }, Du = { ...D, y: LIFT };
    const H = R_HOME;                     // the return retraces the swing
    const r = T.r;
    if (c < r.down[0]) return mixC(H, Pu, ez(seg(c, r.go)));
    if (c < r.up[0]) return mixC(Pu, P, ez(seg(c, r.down)));
    if (c < r.swing[0]) return mixC(P, Pu, ez(seg(c, r.up)));
    if (c < r.lower[0]) return mixC(Pu, Du, ez(seg(c, r.swing)));
    if (c < r.rise[0]) return mixC(Du, D, ez(seg(c, r.lower)));
    if (c < r.home[0]) return mixC(D, Du, ez(seg(c, r.rise)));
    return mixC(Du, H, ez(seg(c, r.home)));
  }
  const robotShut = (c) => (c < T.r.shut[0] ? 0 : c < T.r.open[0] ? ez(seg(c, T.r.shut)) : 1 - ez(seg(c, T.r.open)));

  // ---------- apply a pose to the scene graph ----------
  function setGantry(p) {
    beam.position.x = p.gx; car.position.z = p.gz; zs.position.y = p.gy;
    fingers.forEach((f) => f.position.set(0.1, 0, f.userData.s * lerp(FINGER_OPEN, FINGER_SHUT, p.shut)));
  }
  function setRobot(target, shut) {
    const q = ik(target);
    j1.rotation.y = q.theta; j2.rotation.z = q.a2; j3.rotation.z = q.a3; j5.rotation.z = q.a5; tool.rotation.y = q.roll;
    jaws.forEach((f) => f.position.set(f.userData.s * lerp(JAW_OPEN, JAW_SHUT, shut), 0, 0));
  }
  const worldOf = (o) => { o.updateWorldMatrix(true, false); return o.matrixWorld.clone(); };

  // gripper frames at each grasp and release, and the carry offsets they give.
  // Computed once, from the same pose functions that drive the animation.
  const carry = { g: [], r: [] };
  for (let k = 0; k < CYCLES; k++) {
    setGantry(gantryPose(k, GRASP_G));
    const gOff = worldOf(gripTcp).invert().multiply(pickPartIn(trayOnBelt(k, k)));
    setGantry(gantryPose(k, RELEASE_G));
    carry.g[k] = { off: gOff, placed: worldOf(gripTcp).multiply(gOff) };
    setRobot(robotPath(k, GRASP_R), 1);
    const rOff = worldOf(toolTcp).invert().multiply(trayOnBelt(k - 1, k));
    setRobot(robotPath(k, RELEASE_R), 1);
    carry.r[k] = { off: rOff, placed: worldOf(toolTcp).multiply(rOff) };
  }

  const prePlaced = nestPose(0);          // the part taken from tray -1 before the story opens
  let pose = { k: 0, c: 0 };
  function update(progress) {
    const ph = clamp(progress) * CYCLES;
    const k = Math.min(CYCLES - 1, Math.floor(ph)), c = ph - k;
    const off = beltOffset(k, c);
    setGantry(gantryPose(k, c));
    setRobot(robotPath(k, c), robotShut(c));
    pose = { k, c };
    root.updateMatrixWorld(true);
    const gTcp = gripTcp.matrixWorld, rTcp = toolTcp.matrixWorld;

    for (const id of TRAY_IDS) {
      const kr = id + 1;                  // the arm lifts tray id in cycle id+1
      let m;
      if (kr < k || (kr === k && c >= RELEASE_R)) m = carry.r[kr].placed;
      else if (kr === k && c >= GRASP_R) m = rTcp.clone().multiply(carry.r[kr].off);
      else m = trayOnBelt(id, off);
      trayObj[id].matrix.copy(m); trayObj[id].matrixWorldNeedsUpdate = true;
      let pm;                             // the gantry lifts its pick part in cycle id
      if (id < 0) pm = prePlaced;
      else if (id < k || (id === k && c >= RELEASE_G)) pm = carry.g[id].placed;
      else if (id === k && c >= GRASP_G) pm = gTcp.clone().multiply(carry.g[id].off);
      else pm = pickPartIn(m);
      pickPart[id].matrix.copy(pm); pickPart[id].matrixWorldNeedsUpdate = true;
    }
  }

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
      update(progress);
    },
    // named objects and pose functions, read by the test harness
    inspect: () => ({
      THREE, scene: st.scene, root, parts, CYCLES, T, trayObj, pickPart, gripTcp, toolTcp, fingers, jaws, beam, car, zs, j1, j2, j3, j5, tool,
      gantryPickTarget, gantryPlaceTarget, robotPickTarget, robotPlaceTarget, nestPose, standPose, carry, pose: () => pose,
    }),
    project(name) { const f = anchors[name]; return f ? st.project(f()) : null; },
    resize: (w, h, isMobile) => st.resize(w, h, isMobile, 0.2),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };
}
