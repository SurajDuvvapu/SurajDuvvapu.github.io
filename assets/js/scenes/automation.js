// Generic automation cell, following the workflow in the page's own write-up:
// a double-axis gantry lifts a tray of product off the infeed conveyor, takes
// the individual parts out of their packaging tray, loads them into an oven,
// and unloads them once they have baked; a conveyor carries them out, and a
// six-axis arm with its own end-of-arm tooling moves them to the next station.
// Illustrative only. It is not Tesla equipment and shows no real line layout,
// configuration or cycle time.
//
// Axes: x runs along the line (+x downstream, toward the arm), y is up, z is
// across it (+z toward the default camera). Scene units, not real dimensions.
//
// All motion is a pure function of one clock, t. The page maps scroll progress
// to t, the homepage showcase maps elapsed time to t, so playing backwards or
// jumping lands on exactly the same frame. The gantry has two axes only (x and
// vertical), so every station it serves sits on the line z = 0. Pick and place
// heights come from the products' own rest poses, and a carried product keeps
// the offset from its gripper that it had at the moment of the grasp.
import { THREE, COLORS, host, part, V } from "./common.js?v=76c4d50f";

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ez = (t) => t * t * (3 - 2 * t);
const ramp = (t, a, b) => ez(clamp((t - a) / (b - a)));
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const TOP = 0.45, BELT = 0.535, FRAME_H = 1.2, FX = 0.75, FZ = 0.4;   // table top, working height, frame
const CYCLES = 2, N = 3, GAP = 0.07;                                 // cycles in the story, parts per tray, part pitch
const TRAY = { w: 0.24, d: 0.12, base: 0.008, wall: 0.028 };
const PART = { r: 0.018, h: 0.05 };
// stations along the line
const XA = -0.55, XB = -0.22, XC = 0.14, XD = 0.5, XR = 0.95, XS = 1.5;   // infeed, unpacking nest, oven drawer, outfeed, robot pick, next station
const INDEX = 0.4;                                                       // infeed pitch
const DRAWER_IN = -0.29;                                                 // drawer travel into the oven (z)
const slot = (i) => (i - 1) * GAP;
// gripper: finger centre offsets for each job, and the grasp point above the finger tips
const W = { trayOpen: 0.085, trayShut: TRAY.d / 2 + 0.006, partOpen: 0.036, partShut: PART.r + 0.006 };
const FINGER = 0.085, TIP = 0.012, UP = 0.2;                             // finger length, tip to grasp point, travel height above the belt
const yTray = BELT + TIP + 0.004;                                        // grasp heights
const partY = { tray: BELT + TRAY.base + PART.h / 2, flat: BELT + PART.h / 2 };
const gripY = (py) => py + 0.008;
// arm
const RB = V(1.15, 0, -0.34), SH = TOP + 0.2, L1 = 0.44, L2 = 0.38, TCP = 0.11, TOOL_LEN = 0.04 + TCP;

// ---------- schedule ----------
// Gantry keyframes [t, x, y, finger offset] and the grasp and release times
// of every product, built once by walking through the cycle.
const HI = BELT + UP;
function schedule() {
  const keys = [[0, XA + 0.12, HI, W.trayOpen]], cyc = [];
  let t = 0;
  const go = (dt, x, y, w) => { t += dt; const l = keys[keys.length - 1]; keys.push([t, x ?? l[1], y ?? l[2], w ?? l[3]]); };
  for (let k = 0; k < CYCLES; k++) {
    const c = { t0: t, load: [], unload: [] };
    go(1.4, XA, HI, W.trayOpen);
    go(0.6, null, yTray); go(0.3, null, null, W.trayShut); c.trayUp = t;
    go(0.6, null, HI); go(0.9, XB); go(0.6, null, yTray); c.trayDown = t; go(0.3, null, null, W.trayOpen);
    go(0.6, null, HI); c.unpack = t;
    const move = (list, from, yf, to) => {
      for (const i of [2, 1, 0]) {
        go(0.55, from + slot(i), HI, W.partOpen); go(0.45, null, gripY(yf)); go(0.25, null, null, W.partShut); const a = t;
        go(0.45, null, HI); go(0.65, to + slot(i)); go(0.45, null, gripY(partY.flat)); const b = t; go(0.25, null, null, W.partOpen); go(0.45, null, HI);
        list[i] = [a, b];
      }
    };
    move(c.load, XB, partY.tray, XC);
    c.push = c.load[0][0] + 1.0;                      // the empty tray leaves once the gripper is clear of it
    c.bake = t; go(4.6, XC, HI, W.partOpen);          // drawer in, door shut, bake, door open, drawer out
    move(c.unload, XC, partY.flat, XD);
    c.out = t;                                        // outfeed belt indexes, then the arm picks
    cyc.push(c);
  }
  return { keys, cyc, end: t + 6.4 };
}
const PLAN = schedule();
const DR = { in: [0, 0.8], shut: [0.8, 1.2], hot: [1.3, 2.2], open: [3.2, 3.6], out: [3.6, 4.5] };       // from c.bake
const RT = { go: [0.6, 1.4], down: [1.4, 1.9], grip: 2.0, up: [2.1, 2.6], swing: [2.6, 3.9], lower: [3.9, 4.4], drop: 4.5, rise: [4.6, 5.1], home: [5.1, 6.2] };   // from c.out

export async function create(canvas, opts) {
  const h = host(canvas, opts, 30), root = h.root;
  const M = { metalness: 0.55, roughness: 0.4 };
  const frame = part("frame", COLORS.metal, M), gantry = part("gantry", COLORS.metal.clone().offsetHSL(0, 0, 0.05), M);
  const conveyor = part("conveyor", new THREE.Color("#2c3034"), { metalness: 0.05, roughness: 0.85 });
  const trays = part("trays", new THREE.Color("#6e767c"), { metalness: 0.2, roughness: 0.6 });
  const robot = part("robot", new THREE.Color("#d2d5d3"), { metalness: 0.25, roughness: 0.45 });
  const eoat = part("eoat", COLORS.steel, { metalness: 0.7, roughness: 0.3 });
  const table = part("table", new THREE.Color("#3a3f43"), { metalness: 0.05, roughness: 0.85 });
  const oven = part("oven", new THREE.Color("#7d858b"), { metalness: 0.1, roughness: 0.8 });
  const parts = { frame, gantry, conveyor, trays, robot, eoat, table, oven };
  Object.values(parts).forEach((p) => root.add(p.group));
  const add = (p, grp, g) => { grp.add(new THREE.Mesh(g, p.mat)); grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), p.lines)); };

  // ---------- fixed structure ----------
  for (const x of [-FX, FX]) for (const z of [-FZ, FZ]) frame.add(box(0.04, FRAME_H, 0.04, x, FRAME_H / 2, z));
  for (const z of [-FZ, FZ]) frame.add(box(2 * FX - 0.04, 0.04, 0.04, 0, FRAME_H - 0.02, z));
  for (const x of [-FX, FX]) frame.add(box(0.04, 0.04, 2 * FZ - 0.04, x, FRAME_H - 0.02, 0));
  for (const x of [-FX, FX]) frame.add(box(0.04, 0.04, 2 * FZ - 0.04, x, 0.12, 0));                          // low ties
  frame.add(box(2 * FX - 0.04, 0.04, 0.04, 0, 0.12, -FZ));
  gantry.add(box(2 * FX + 0.04, 0.09, 0.07, 0, FRAME_H + 0.045, -0.09));                                       // the X axis

  table.add(box(0.74, 0.04, 0.6, -0.03, TOP - 0.02, -0.16));
  for (const x of [-0.37, 0.31]) for (const z of [-0.43, 0.11]) table.add(box(0.04, TOP - 0.04, 0.04, x, (TOP - 0.04) / 2, z));
  table.add(box(0.2, BELT - TOP, 0.12, XB, (BELT + TOP) / 2, 0));                                               // unpacking nest
  for (const s of [-1, 1]) table.add(box(0.02, 0.07, 0.21, XC + s * 0.09, TOP + 0.035, -0.035));               // drawer slides
  // chute and bin for the emptied trays
  const CH = { z0: 0.08, y0: 0.53, z1: 0.42, y1: 0.26 }, chA = Math.atan2(CH.y0 - CH.y1, CH.z1 - CH.z0), chL = Math.hypot(CH.z1 - CH.z0, CH.y0 - CH.y1);
  const chute = (w, t, x, dy) => box(w, t, chL, x, dy, 0).rotateX(chA).translate(XB, (CH.y0 + CH.y1) / 2, (CH.z0 + CH.z1) / 2);
  table.add(chute(0.28, 0.008, 0, -0.004));
  for (const s of [-1, 1]) table.add(chute(0.008, 0.035, s * 0.144, 0.0135));
  for (const [w, hh, d, x, y, z] of [[0.34, 0.012, 0.28, 0, 0.006, 0.6], [0.34, 0.13, 0.012, 0, 0.077, 0.466], [0.34, 0.13, 0.012, 0, 0.077, 0.734], [0.012, 0.13, 0.256, -0.164, 0.077, 0.6], [0.012, 0.13, 0.256, 0.164, 0.077, 0.6]]) table.add(box(w, hh, d, XB + x, y, z));

  // conveyors: infeed ends short of the nest, outfeed starts past the oven
  for (const [xa, xb] of [[-1.52, -0.41], [0.36, 1.1]]) {
    const c = (xa + xb) / 2, l = xb - xa;
    conveyor.add(box(l, 0.05, 0.2, c, BELT - 0.025, 0));
    for (const s of [-1, 1]) conveyor.add(box(l, 0.03, 0.012, c, BELT, s * 0.106));
    for (const x of [xa + 0.05, xb - 0.05]) for (const s of [-1, 1]) conveyor.add(box(0.03, BELT - 0.05, 0.03, x, (BELT - 0.05) / 2, s * 0.08));
  }
  // next station
  table.add(box(0.28, 0.03, 0.24, XS, BELT - 0.015, 0));
  for (const dx of [-0.12, 0.12]) for (const dz of [-0.1, 0.1]) table.add(box(0.03, BELT - 0.03, 0.03, XS + dx, (BELT - 0.03) / 2, dz));

  // oven: a box with a front slot, a lifting door and a drawer that carries the parts
  const OZ = -0.3;
  oven.add(box(0.36, 0.06, 0.3, XC, TOP + 0.03, OZ));
  oven.add(box(0.36, 0.19, 0.3, XC, 0.61 + 0.095, OZ));
  for (const s of [-1, 1]) oven.add(box(0.035, 0.1, 0.3, XC + s * 0.1625, 0.56, OZ));
  oven.add(box(0.29, 0.1, 0.02, XC, 0.56, OZ - 0.14));
  const door = new THREE.Group(); oven.group.add(door);
  add(oven, door, box(0.31, 0.11, 0.01, XC, 0.56, -0.143));
  const glowMat = new THREE.MeshBasicMaterial({ color: "#e8a45c", transparent: true, opacity: 0 });
  door.add(new THREE.Mesh(box(0.22, 0.045, 0.002, XC, 0.565, -0.1365), glowMat));
  const drawer = new THREE.Group(); oven.group.add(drawer);
  add(oven, drawer, box(0.25, 0.014, 0.13, XC, BELT - 0.007, 0));

  // pusher that clears the empty tray off the nest onto the chute
  const pusher = new THREE.Group(); table.group.add(pusher);
  table.add(box(0.06, 0.05, 0.1, XB, BELT + 0.02, -0.16)); table.add(box(0.05, 0.05, 0.08, XB, TOP + 0.025, -0.16));
  add(table, pusher, box(0.02, 0.012, 0.13, XB, BELT + 0.018, -0.175));
  add(table, pusher, box(0.14, 0.026, 0.01, XB, BELT + 0.017, -0.105));

  // ---------- gantry carriage and gripper ----------
  const car = new THREE.Group(); gantry.group.add(car);
  add(gantry, car, box(0.13, 0.15, 0.03, 0, FRAME_H + 0.04, -0.04));
  const zs = new THREE.Group(); car.add(zs);                                   // origin at the grasp point
  const palm = FINGER - TIP;
  add(gantry, zs, box(0.045, 0.62, 0.045, 0, palm + 0.025 + 0.31, 0));
  add(eoat, zs, box(0.05, 0.025, 0.19, 0, palm + 0.0125, 0));
  const fingers = [-1, 1].map((s) => { const f = new THREE.Group(); add(eoat, f, box(0.034, FINGER, 0.012, 0, palm - FINGER / 2, 0)); f.userData.s = s; zs.add(f); return f; });

  // ---------- six-axis arm ----------
  const ped = new THREE.Group(); robot.group.add(ped); ped.position.copy(RB);
  const cyl = (r1, r2, l, s = 24) => new THREE.CylinderGeometry(r1, r2, l, s);
  add(robot, ped, cyl(0.11, 0.13, TOP).translate(0, TOP / 2, 0));
  const j1 = new THREE.Group(); j1.position.y = TOP; ped.add(j1);
  add(robot, j1, cyl(0.1, 0.11, 0.12).translate(0, 0.06, 0));
  const j2 = new THREE.Group(); j2.position.y = SH - TOP; j1.add(j2);
  add(robot, j2, cyl(0.07, 0.07, 0.16).rotateX(Math.PI / 2)); add(robot, j2, box(0.09, L1, 0.09, 0, L1 / 2, 0));
  const j3 = new THREE.Group(); j3.position.y = L1; j2.add(j3);
  add(robot, j3, cyl(0.06, 0.06, 0.14).rotateX(Math.PI / 2)); add(robot, j3, box(0.07, L2, 0.07, 0, L2 / 2, 0));
  const j5 = new THREE.Group(); j5.position.y = L2; j3.add(j5);
  add(robot, j5, cyl(0.04, 0.04, 0.1, 20).rotateX(Math.PI / 2));
  // its end-of-arm tool: a plate with one cup per part
  const tool = new THREE.Group(); tool.position.y = 0.04; j5.add(tool);
  add(eoat, tool, cyl(0.022, 0.022, 0.06, 18).translate(0, 0.03, 0)); add(eoat, tool, box(0.2, 0.014, 0.05, 0, 0.067, 0));
  for (let i = 0; i < N; i++) add(eoat, tool, cyl(0.013, 0.008, TCP - 0.074, 16).translate(slot(i), 0.074 + (TCP - 0.074) / 2, 0));
  const toolTcp = new THREE.Object3D(); toolTcp.position.y = TCP; tool.add(toolTcp);
  const cyl3 = (x, y, z) => ({ phi: Math.atan2(z - RB.z, x - RB.x), r: Math.hypot(x - RB.x, z - RB.z), y });
  const LIFT = 0.82, HOME = { phi: 1.95, r: 0.36, y: 0.92 };
  // inverse kinematics for a tool that always points down; phi is the bearing around the pedestal
  function setRobot({ phi, r, y }) {
    const wy = y + TOOL_LEN - SH, d = Math.min(L1 + L2 - 1e-4, Math.hypot(r, wy));
    const a2 = Math.atan2(r, wy) - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));   // elbow up
    const a23 = Math.atan2(r - L1 * Math.sin(a2), wy - L1 * Math.cos(a2)), theta = Math.PI - phi;
    j1.rotation.y = theta; j2.rotation.z = a2; j3.rotation.z = a23 - a2; j5.rotation.z = Math.PI - a23; tool.rotation.y = theta;   // roll keeps the tool square to the line
  }
  const rowZ = (k) => (k ? 0.05 : -0.05);
  const pickAt = cyl3(XR, BELT + PART.h, 0), placeAt = (k) => cyl3(XS, BELT + PART.h, rowZ(k));
  const mix = (p, q, t) => ({ phi: lerp(p.phi, q.phi, t), r: lerp(p.r, q.r, t), y: lerp(p.y, q.y, t) });
  function robotTarget(t) {
    let k = 0; for (let i = 0; i < CYCLES; i++) if (t >= PLAN.cyc[i].out) k = i;
    const u = t - PLAN.cyc[k].out, P = pickAt, D = placeAt(k), Pu = { ...P, y: LIFT }, Du = { ...D, y: LIFT }, s = ([a, b]) => ramp(u, a, b);
    if (u < RT.down[0]) return mix(HOME, Pu, s(RT.go));
    if (u < RT.up[0]) return mix(Pu, P, s(RT.down));
    if (u < RT.swing[0]) return mix(P, Pu, s(RT.up));
    if (u < RT.lower[0]) return mix(Pu, Du, s(RT.swing));        // swings through +z, on the side away from the frame
    if (u < RT.rise[0]) return mix(Du, D, s(RT.lower));
    if (u < RT.home[0]) return mix(D, Du, s(RT.rise));
    return mix(Du, HOME, s(RT.home));
  }

  // ---------- products ----------
  const trayObj = [], partObj = [];
  const cold = new THREE.Color("#d6d9d8"), baked = new THREE.Color("#b98a5a");
  const partGeo = cyl(PART.r, PART.r, PART.h, 20), capGeo = cyl(PART.r * 0.55, PART.r * 0.55, 0.002, 16).translate(0, PART.h / 2, 0);
  for (let k = 0; k < CYCLES; k++) {
    const g = new THREE.Group(); g.name = `tray${k}`; trays.group.add(g); trayObj.push(g);         // origin: centre of its underside
    add(trays, g, box(TRAY.w, TRAY.base, TRAY.d, 0, TRAY.base / 2, 0));
    const hh = TRAY.wall - TRAY.base, y = TRAY.base + hh / 2;
    for (const s of [-1, 1]) { add(trays, g, box(TRAY.w, hh, 0.005, 0, y, s * (TRAY.d / 2 - 0.0025))); add(trays, g, box(0.005, hh, TRAY.d - 0.01, s * (TRAY.w / 2 - 0.0025), y, 0)); }
    partObj.push([0, 1, 2].map((i) => {
      const mat = new THREE.MeshStandardMaterial({ color: cold.clone(), metalness: 0.25, roughness: 0.5 });
      const m = new THREE.Mesh(partGeo, mat); m.name = `part${k}${i}`; m.add(new THREE.Mesh(capGeo, eoat.mat)); trays.group.add(m); return m;
    }));
  }

  // ---------- pose at time t ----------
  const gk = PLAN.keys;
  function gantryAt(t) {
    let i = 0; while (i < gk.length - 2 && t >= gk[i + 1][0]) i++;
    const a = gk[i], b = gk[i + 1], e = ramp(t, a[0], b[0]);
    return { x: lerp(a[1], b[1], e), y: lerp(a[2], b[2], e), w: lerp(a[3], b[3], e) };
  }
  const drawerZ = (t) => PLAN.cyc.reduce((z, c) => z + DRAWER_IN * (ramp(t - c.bake, ...DR.in) - ramp(t - c.bake, ...DR.out)), 0);
  const PUSH = 0.1, REST = 0.04;                               // tray travel to the chute's lip; pusher stands off so the fingers clear it
  const pushAt = (t) => PLAN.cyc.reduce((z, c) => z + (PUSH + REST) * (ramp(t - c.push, 0, 0.5) - ramp(t - c.push, 0.9, 1.5)), 0);
  // tray k: on the infeed belt, carried, on the nest, then down the chute into the bin
  function trayPose(k, t) {
    const c = PLAN.cyc[k];
    if (t < c.trayUp) return { x: XA - INDEX * (k + 1 - PLAN.cyc.reduce((n, q) => n + ramp(t - q.t0, 0, 1.3), 0)), y: BELT, z: 0, a: 0 };
    if (t < c.trayDown) { const g = gantryAt(t); return { x: g.x, y: g.y - (yTray - BELT), z: 0, a: 0 }; }
    const u = t - c.push, q = clamp;
    if (u < 0.5) return { x: XB, y: BELT, z: Math.max(0, pushAt(t) - REST), a: 0 };
    const on = (z) => CH.y0 - (z - CH.z0) * Math.tan(chA) + 0.002;                                           // chute surface height
    if (u < 0.8) { const e = q((u - 0.5) / 0.3); return { x: XB, y: lerp(BELT, on(0.17), e * e) + 0.012 * Math.sin(Math.PI * e), z: lerp(PUSH, 0.17, e), a: chA * e }; }
    if (u < 1.15) { const e = q((u - 0.8) / 0.35), z = lerp(0.17, 0.37, e * e); return { x: XB, y: on(z), z, a: chA }; }
    const e = q((u - 1.15) / 0.4); return { x: XB, y: lerp(on(0.37), 0.012 + k * 0.03, e * e), z: lerp(0.37, 0.6, e), a: chA * (1 - e) };
  }
  const m4 = new THREE.Matrix4(), inv = new THREE.Matrix4();
  const rel = (o) => { o.updateWorldMatrix(true, false); return inv.copy(root.matrixWorld).invert().multiply(o.matrixWorld).clone(); };   // object frame in root coordinates
  function poseRobot(t) { setRobot(robotTarget(t)); root.updateMatrixWorld(true); }
  // offset of each part from the cup frame at the grasp, computed once
  const beltX = (i) => XR + slot(i);
  const hold = [];
  for (let k = 0; k < CYCLES; k++) {
    poseRobot(PLAN.cyc[k].out + RT.grip);
    const g = rel(toolTcp).invert();
    hold[k] = [0, 1, 2].map((i) => g.clone().multiply(m4.makeTranslation(beltX(i), partY.flat, 0)));
  }
  function partPose(k, i, t, tool4) {
    const c = PLAN.cyc[k], [a1, b1] = c.load[i], [a2, b2] = c.unload[i], g = gantryAt(t);
    if (t < a1) { const q = trayPose(k, t); return [q.x + slot(i), q.y + TRAY.base + PART.h / 2, q.z]; }
    if (t < b1 || (t >= a2 && t < b2)) return [g.x, g.y - 0.008, 0];
    if (t < a2) return [XC + slot(i), partY.flat, drawerZ(t)];
    const u = t - c.out;
    if (u < RT.grip) return [XD + slot(i) + (XR - XD) * ramp(u, 0, 1.2), partY.flat, 0];
    if (u < RT.drop) { const p = new THREE.Vector3().setFromMatrixPosition(m4.multiplyMatrices(tool4, hold[k][i])); return [p.x, p.y, p.z]; }
    return [XS + slot(i), partY.flat, rowZ(k)];
  }
  let now = 0;
  function update(t) {
    now = t = Math.max(0, Math.min(PLAN.end, t));
    const g = gantryAt(t);
    car.position.x = g.x; zs.position.y = g.y;
    fingers.forEach((f) => { f.position.z = f.userData.s * g.w; });
    drawer.position.z = drawerZ(t); pusher.position.z = pushAt(t);
    let shut = 0, hot = 0;
    for (const c of PLAN.cyc) { const u = t - c.bake; shut += ramp(u, ...DR.shut) - ramp(u, ...DR.open); hot += ramp(u, ...DR.hot) - ramp(u, 2.9, 3.6); }
    door.position.y = 0.118 * (1 - shut); glowMat.opacity = 0.08 + 0.8 * hot;
    poseRobot(t);
    const tool4 = rel(toolTcp);
    for (let k = 0; k < CYCLES; k++) {
      const q = trayPose(k, t), done = ramp(t - PLAN.cyc[k].bake, 1.4, 3);
      trayObj[k].position.set(q.x, q.y, q.z); trayObj[k].rotation.x = q.a;
      partObj[k].forEach((m, i) => { m.position.set(...partPose(k, i, t, tool4)); m.material.color.copy(cold).lerp(baked, done); });
    }
  }

  // ---------- endless loop (homepage) ----------
  // One full cycle, repeated without a jump. The window starts and ends at the
  // same point of a cycle (gantry at rest over the first part, arm at home), so
  // the gantry, drawer, door and arm meet themselves exactly. The tray and parts
  // of the cycle before then leave the bin and the next station and come back,
  // faded, as the tray waiting on the infeed: the same picture as the start.
  const LW = PLAN.cyc[0].unpack + 1.0, LT = PLAN.cyc[1].t0 - PLAN.cyc[0].t0;
  const fadeMats = new Map();
  const fade = (obj, v) => obj.traverse((o) => {
    if (!o.material) { o.visible = v > 0.01; return; }
    let m = fadeMats.get(o);
    if (!m) { m = { own: o.material.clone(), base: o.material }; fadeMats.set(o, m); }
    const use = v < 0.999;
    if (use) { m.own.color.copy(m.base.color); if (m.own.emissive) m.own.emissive.copy(m.base.emissive); m.own.opacity = (m.base.opacity ?? 1) * v; m.own.transparent = true; m.own.depthWrite = false; }
    o.material = use ? m.own : m.base;
    o.visible = v > 0.01;
  });
  function loopAt(u) {
    const e = ((u % LT) + LT) % LT, t = LW + e;
    fade(trayObj[0], 1); partObj[0].forEach((m) => fade(m, 1));      // update() writes the shared materials
    update(t);
    let v = 1;
    if (t >= LT) {                                       // cycle 0's products are now the previous ones
      const out = ramp(e, LT - 1.5, LT - 0.9), back = ramp(e, LT - 0.7, LT - 0.1);
      v = out < 1 ? 1 - out : back;
      if (out >= 1) {
        const x = XA - INDEX;
        trayObj[0].position.set(x, BELT, 0); trayObj[0].rotation.x = 0;
        partObj[0].forEach((m, i) => { m.position.set(x + slot(i), BELT + TRAY.base + PART.h / 2, 0); m.material.color.copy(cold); });
      }
    }
    fade(trayObj[0], v); partObj[0].forEach((m) => fade(m, v));
  }

  // scroll beat (0 to 8) to clock: each step of the story covers its own part of the cycle
  const [c0, c1] = PLAN.cyc;
  const MAP = [[0, 0.2], [0.5, 1.2], [1.5, c0.unpack], [2.5, c0.bake - 0.4], [3.5, c0.bake + 4.5], [4.5, c0.out + 0.9], [5.5, c0.out + 6.2], [6.6, c1.bake], [8, PLAN.end]];
  const clock = (p) => { const f = clamp(p) * 8; let i = 0; while (i < MAP.length - 2 && f > MAP[i + 1][0]) i++; const [a, ta] = MAP[i], [b, tb] = MAP[i + 1]; return lerp(ta, tb, (f - a) / (b - a)); };

  const base = { cam: [-1.15, 1.4, 2.8], tgt: [0.12, 0.58, 0], fov: 30, frame: 0, gantry: 0, conveyor: 0, trays: 0, robot: 0, eoat: 0, oven: 0, dim: 0, mass: 0 };
  const S = (o, k = 1.2) => { const r = { ...base, ...o }; r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k); return r; };
  const states = {
    intro: S({}, 1.25),
    gantry: S({ cam: [-1.35, 1.3, 1.75], tgt: [-0.35, 0.78, 0], gantry: 0.8, trays: 0.35 }, 1.25),
    unpack: S({ cam: [-0.85, 1.15, 1.45], tgt: [-0.05, 0.64, 0], trays: 0.7 }, 1.12),
    oven: S({ cam: [-0.55, 1.05, 1.55], tgt: [0.12, 0.6, -0.05], oven: 0.7 }, 1.12),
    conveyor: S({ cam: [-0.35, 1.2, 1.9], tgt: [0.55, 0.6, 0], conveyor: 0.8 }, 1.2),
    eoat: S({ cam: [0.45, 1.3, 1.9], tgt: [1.15, 0.7, -0.05], eoat: 0.9, robot: 0.25 }, 1.2),
    validate: S({ cam: [-0.55, 1.5, 2.5], tgt: [0.3, 0.72, 0], mass: 1, dim: 0.35 }, 1.15),
    timing: S({ cam: [-1.3, 1.2, 2.75], tgt: [0.12, 0.58, 0] }, 1.25),
    result: S({}, 1.25),
  };
  const anchors = {
    gantry: () => V(car.position.x + 0.05, FRAME_H + 0.08, 0), slide: () => V(car.position.x, 1.0, 0.02), eoat: () => h.at(tool).add(V(0.08, -0.06, 0)),
    conveyor: () => V(0.62, BELT, 0.11), infeed: () => V(-1.1, BELT, 0.11), robot: () => h.at(j3), frame: () => V(-FX, FRAME_H - 0.15, FZ),
    oven: () => V(XC + 0.1, 0.76, -0.15), tray: () => V(XB - 0.1, BELT + 0.02, 0.06), chute: () => V(XB, 0.4, 0.26), next: () => V(XS, BELT, 0.12),
  };

  return {
    states, duration: PLAN.end, firstCycle: c0.out + 6.2, plan: PLAN, loopLength: LT, loopAt,
    // the cycle at half way through its fade, so its see-through materials can be compiled ahead
    warmFade: () => loopAt(LT - 1.2),
    // t overrides the clock (the showcase runs on elapsed time instead of scroll)
    apply(s, progress, t, looped) {
      h.look(s);
      const hs = { table: 0, frame: s.frame, gantry: Math.max(s.gantry, s.mass), conveyor: s.conveyor, trays: s.trays, robot: Math.max(s.robot, s.mass * 0.8), eoat: Math.max(s.eoat, s.mass), oven: s.oven };
      const maxH = Math.max(...Object.values(hs));
      for (const k in parts) parts[k].set(hs[k], Math.max(0, (maxH - hs[k]) * 0.7, s.dim), 1);
      if (looped) loopAt(t); else update(t === undefined ? clock(progress) : t);
    },
    inspect: () => ({ THREE, scene: h.st.scene, root, parts, PLAN, RT, trayObj, partObj, fingers, zs, car, tool, toolTcp, ped, drawer, door, pusher, update, clock, time: () => now }),
    project: (n) => (anchors[n] ? h.project(anchors[n]()) : null),
    resize: (w, hh, m) => h.st.resize(w, hh, m),
    render: () => h.st.render(),
    dispose: () => h.st.dispose(),
  };
}
