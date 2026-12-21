// Collins C-17 actuator crimping tool: a simplified illustrative model built
// for this site from the written description (a rail around the actuator's
// diameter, a screw that drives the actuator into a snap-fit punch tip).
// The layout is inferred; it is not the released Collins design.
//
// Axes: x runs along the rail (+x toward the punch tip), y is up, z is across.
// Units are scene units (roughly metres at an arbitrary scale); nothing here
// is a real dimension.
//
// One shared crimp point. CRIMP_LOCAL is a point on the actuator, the centre
// of the collar's front face, in the actuator's own frame. CRIMP_POSE is where
// the actuator sits at the moment of the crimp. Both methods take their
// contact from that pair: the fixture's punch tip is built so that its point
// lands on crimpWorld at full stroke, and the hand punch is placed with its
// point on crimpWorld along the same axis. The actuator pose is identical in
// the hand-tool beat and at full stroke, so the two methods mark the same spot.
import { THREE, COLORS, host, part, V } from "./common.js?v=d45d1776";

const AX = 0.226;         // actuator axis height (body clears the carriage block)
const R = 0.075;          // actuator body radius
const SY = 0.113;         // lead-screw axis height, through the carriage block
const SL = 0.82;          // lead-screw length
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));

const CRIMP_LOCAL = V(0.36, 0, 0);       // collar front face, actuator frame
const CRIMP_NORMAL = V(1, 0, 0);         // outward surface normal there, actuator frame
const CRIMP_POSE = V(0.19, AX, 0);       // actuator group position at the crimp
const crimpWorld = CRIMP_POSE.clone().add(CRIMP_LOCAL);   // actuator is not rotated
const ACT_TO_CARRIAGE = 0.05;            // actuator sits this far ahead of the carriage centre
// stroke 0..1: the actuator travels TRAVEL along -x back from the crimp pose.
// TRAVEL is limited so the clevis stays clear of the rear plate at stroke 0.
const TRAVEL = 0.41;
const actuatorX = (s) => CRIMP_POSE.x - (1 - s) * TRAVEL;
const PUNCH_LEN = 0.16;                  // hand punch, point to striking end

function cylX(r, len, seg = 40, r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, len, seg, 1);
  g.rotateZ(-Math.PI / 2);     // axis along +x, r at -x end
  return g;
}

export async function create(canvas, opts) {
  const h0 = host(canvas, opts, 28), st = h0.st, root = h0.root;
  const alu = COLORS.metal, dark = new THREE.Color("#5c6267");
  const M = { metalness: 0.55, roughness: 0.38 };

  const rail = part("rail", alu, M), carriage = part("carriage", alu, M), screw = part("screw", COLORS.steel, { metalness: 0.75, roughness: 0.3 });
  const plates = part("plates", alu, M), tip = part("tip", COLORS.steel.clone().offsetHSL(0, 0, 0.08), { metalness: 0.8, roughness: 0.25 });
  const actuator = part("actuator", dark, { metalness: 0.5, roughness: 0.4 });
  const hammer = part("hammer", COLORS.steel, { metalness: 0.6, roughness: 0.4 });
  const parts = { rail, carriage, screw, plates, tip, actuator, hammer };
  Object.values(parts).forEach((p) => root.add(p.group));

  // base and the two rail guides the carriage rides on
  rail.add(new THREE.BoxGeometry(1.56, 0.05, 0.22).translate(0, 0.025, 0));
  for (const z of [-0.07, 0.07]) rail.add(new THREE.BoxGeometry(1.3, 0.028, 0.03).translate(0.02, 0.064, z));

  // end plates: the rear one carries the screw nut, the front one the tip
  plates.add(new THREE.BoxGeometry(0.06, 0.29, 0.22).translate(-0.75, 0.195, 0));        // both stand on the base
  plates.add(new THREE.BoxGeometry(0.06, 0.29, 0.22).translate(0.75, 0.195, 0));
  plates.add(cylX(0.04, 0.05).translate(-0.8, SY, 0));                       // nut boss

  // carriage: a block on the guides with a saddle sized to the actuator
  carriage.add(new THREE.BoxGeometry(0.26, 0.07, 0.2).translate(0, 0.113, 0));
  for (const z of [-0.07, 0.07]) carriage.add(new THREE.BoxGeometry(0.26, 0.03, 0.045).translate(0, 0.07, z), false);
  const sad = new THREE.CylinderGeometry(R + 0.022, R + 0.022, 0.24, 40, 1, true, Math.PI, Math.PI);
  sad.rotateZ(Math.PI / 2); sad.translate(0, AX, 0); carriage.add(sad, true, 40);
  for (const s of [-1, 1]) carriage.add(new THREE.BoxGeometry(0.24, 0.07, 0.02).translate(0, 0.17, s * (R + 0.03)), true);
  carriage.add(cylX(0.03, 0.02).translate(-0.14, SY, 0));                      // thrust pad the screw bears on

  // lead screw (a helix over a core) and its T-handle
  const screwRot = new THREE.Group(); screw.group.add(screwRot);
  const core = cylX(0.02, SL); const coreMesh = new THREE.Mesh(core, screw.mat); screwRot.add(coreMesh);
  const helix = [];
  // the thread stops short of each end so its tube does not poke past the core
  for (let i = 0; i <= 600; i++) { const t = i / 600, a = t * Math.PI * 2 * 30; helix.push(V((t - 0.5) * (SL - 0.016), Math.cos(a) * 0.022, Math.sin(a) * 0.022)); }
  screwRot.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 1200, 0.005, 5, false), screw.mat));
  const handle = new THREE.Group(); screw.group.add(handle);
  handle.add(new THREE.Mesh(cylX(0.03, 0.06), screw.mat));
  const bar = new THREE.CylinderGeometry(0.011, 0.011, 0.26, 16); handle.add(new THREE.Mesh(bar, screw.mat));
  for (const s of [-1, 1]) handle.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12).translate(0, s * 0.13, 0), screw.mat));

  // snap-fit punch tip in the front plate. Built from the crimp point: the
  // punch's point is crimpWorld, its axis is the crimp normal (here +x).
  const cX = crimpWorld.x, cY = crimpWorld.y;
  tip.add(new THREE.BoxGeometry(0.06, 0.12, 0.12).translate(cX + 0.14, cY, 0));          // tip carrier, seats on the front plate
  tip.add(cylX(0.05, 0.05).translate(cX + 0.09, cY, 0));
  tip.add(cylX(0.014, 0.07, 32, 0.04).translate(cX + 0.035, cY, 0));                     // punch, point at crimpWorld
  for (const s of [-1, 1]) tip.add(new THREE.BoxGeometry(0.05, 0.012, 0.03).translate(cX + 0.14, cY + s * 0.066, 0), false); // snap tabs
  const tipPoint = new THREE.Object3D(); tipPoint.position.copy(crimpWorld); tip.group.add(tipPoint);

  // actuator (generic): body, gland, rod and clevis; crimp collar at the nose
  const act = new THREE.Group(); actuator.group.add(act);
  const addA = (g, e = true) => { const m = new THREE.Mesh(g, actuator.mat); act.add(m); if (e) act.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), actuator.lines)); };
  addA(cylX(R, 0.5).translate(0, 0, 0));
  addA(cylX(R * 0.82, 0.06).translate(0.28, 0, 0));
  addA(cylX(0.045, 0.05).translate(0.335, 0, 0));                 // collar that takes the crimp
  addA(cylX(0.028, 0.18).translate(-0.34, 0, 0));
  addA(new THREE.BoxGeometry(0.05, 0.07, 0.05).translate(-0.45, 0, 0));
  const ringMat = new THREE.MeshStandardMaterial({ color: COLORS.accent, emissive: COLORS.accent, emissiveIntensity: 0.35, transparent: true, opacity: 0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.005, 10, 48).rotateY(Math.PI / 2).translate(CRIMP_LOCAL.x, 0, 0), ringMat); act.add(ring);
  // the indentation left at the crimp point, shown once either method has struck
  const markMat = new THREE.MeshStandardMaterial({ color: COLORS.accent, emissive: COLORS.accent, emissiveIntensity: 0.3, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.011, 24).rotateY(Math.PI / 2), markMat);
  mark.position.copy(CRIMP_LOCAL).addScaledVector(CRIMP_NORMAL, 0.0008); act.add(mark);
  const crimpTarget = new THREE.Object3D(); crimpTarget.name = "crimpTarget"; crimpTarget.position.copy(CRIMP_LOCAL); act.add(crimpTarget);

  // hammer and loose punch, the method the tool replaced. The punch is held on
  // the crimp axis with its point on crimpWorld; the hammer swings about the
  // hand so that at impact its face is square to the punch's striking end.
  const punch = new THREE.Group(); hammer.group.add(punch);
  const pg = cylX(0.008, PUNCH_LEN, 20, 0.016).translate(PUNCH_LEN / 2, 0, 0);            // point at the group origin, along +x
  punch.add(new THREE.Mesh(pg, hammer.mat)); punch.add(new THREE.LineSegments(new THREE.EdgesGeometry(pg, 30), hammer.lines));
  punch.position.copy(crimpWorld);
  punch.quaternion.setFromUnitVectors(V(1, 0, 0), CRIMP_NORMAL);
  const punchPoint = new THREE.Object3D(); punch.add(punchPoint);                          // the point that touches the actuator
  const punchEnd = new THREE.Object3D(); punchEnd.position.x = PUNCH_LEN; punch.add(punchEnd);
  const HEAD = 0.17, GRIP = 0.36, LEAN = 0.4;                                             // head length, head-centre to hand, handle lean
  const strikeAt = crimpWorld.clone().addScaledVector(CRIMP_NORMAL, PUNCH_LEN);           // striking end of the punch
  const headC = strikeAt.clone().add(V(HEAD / 2, 0, 0));                                  // head centre at impact
  const toHand = V(Math.sin(LEAN), Math.cos(LEAN), 0).multiplyScalar(GRIP);               // handle leans back, away from the punch
  const ham = new THREE.Group(); hammer.group.add(ham);                                    // pivot at the hand
  ham.position.copy(headC).add(toHand);
  const hmesh = (g) => { ham.add(new THREE.Mesh(g, hammer.mat)); ham.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), hammer.lines)); };
  hmesh(new THREE.BoxGeometry(HEAD, 0.06, 0.06).translate(-toHand.x, -toHand.y, 0));      // head, face at -x
  hmesh(new THREE.CylinderGeometry(0.014, 0.017, GRIP + 0.06, 16).translate(0, -GRIP / 2 + 0.03, 0).rotateZ(-LEAN));
  const hamFace = new THREE.Object3D(); hamFace.position.set(-toHand.x - HEAD / 2, -toHand.y, 0); ham.add(hamFace);

  const base = { cam: [-1.05, 0.78, 1.75], tgt: [0, 0.16, 0], fov: 28, tool: 1, hammer: 0, rail: 0, screw: 0, tip: 0, actuator: 0, stroke: 1, explode: 0, tipOut: 0, ring: 0, dim: 0, lift: 0 };
  const S = (o, k = 1.7) => {
    const r = Object.assign({}, base, o);
    r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k);
    return r;
  };
  const states = {
    // the hand method and the tool's first view share stroke 1: same actuator pose
    before: S({ cam: [0.0, 0.66, 1.5], tgt: [0.46, 0.36, 0], tool: 0, hammer: 1 }, 1.6),
    tool: S({}),
    rail: S({ cam: [-0.85, 0.62, 1.3], tgt: [-0.15, 0.2, 0], rail: 1, stroke: 0 }),
    screw: S({ cam: [-1.15, 0.6, 1.25], tgt: [-0.15, 0.18, 0], screw: 1, stroke: 0.6 }),
    crimp: S({ cam: [0.05, 0.42, 0.95], tgt: [0.5, 0.2, 0], stroke: 1, ring: 1 }),
    tip: S({ cam: [0.95, 0.45, 0.95], tgt: [0.4, 0.2, 0], tip: 1, stroke: 0.85, ring: 1, tipOut: 0.6 }),
    explode: S({ cam: [-1.3, 1.15, 2.15], tgt: [0, 0.22, 0], explode: 1, stroke: 0.3 }),
    result: S({ cam: [-1.0, 0.68, 1.7], tgt: [0.02, 0.16, 0], stroke: 1, ring: 1 }),
  };

  // the carriage holds the actuator, so it follows the actuator's stroke
  const carriageX = (s) => actuatorX(s) - ACT_TO_CARRIAGE;
  let cx = 0;
  const bump = (x, a, b, c, d) => { const e = (t) => t * t * (3 - 2 * t); return e(clamp((x - a) / (b - a))) - e(clamp((x - c) / (d - c))); };
  const LAST = 7;                          // index of the last step in the story
  const anchors = {
    rail: () => V(0.48, 0.08, 0.11), carriage: () => V(cx, 0.2, R + 0.04), screw: () => V(lerp(-0.72, cx - 0.14, 0.5), SY + 0.03, 0.02),
    tip: () => V(crimpWorld.x + 0.05, AX + 0.05, 0.04), actuator: () => V(cx + 0.1, AX + R, 0.02), hammer: () => V(crimpWorld.x + 0.1, AX + 0.07, 0.02),
  };

  return {
    states,
    apply(s, progress) {
      h0.look(s);
      const f = progress * LAST;             // position in the story, in steps
      const hs = { rail: s.rail, carriage: s.rail, screw: s.screw, tip: s.tip, plates: 0, actuator: s.actuator, hammer: 0 };
      const maxH = Math.max(s.rail, s.screw, s.tip);
      // the hand tools and the fixture never show at once: one fades out over the
      // first half of the change, the other fades in over the second half
      const seq = (v) => clamp(v * 2 - 1);
      for (const k in parts) {
        const h = hs[k] || 0, d = Math.max(0, maxH - h, s.dim);
        const o = k === "hammer" ? seq(s.hammer) : k === "actuator" ? 1 : seq(s.tool);
        parts[k].set(h, k === "actuator" ? d * 0.6 : d, o);
      }
      const e = s.explode;
      cx = carriageX(s.stroke);
      carriage.group.position.set(cx, 0.22 * e, 0);
      // as the rail step arrives the actuator is lifted off the saddle and lowered
      // back onto it, straight down with the carriage fully back
      const lift = Math.max(s.lift, bump(f, 1.45, 1.75, 1.95, 2.35));
      actuator.group.position.set(actuatorX(s.stroke), AX + 0.42 * e + 0.3 * lift, 0);
      // screw: its front end follows the carriage, one turn per 1/34 of travel
      const sx = cx - 0.15;                               // front end of the screw
      screw.group.position.set(-0.36 * e, -0.1 * e, 0);
      screwRot.position.set(sx - SL / 2, SY, 0);
      screwRot.rotation.x = -s.stroke * 18 * Math.PI * 2;
      handle.position.set(sx - SL - 0.03, SY, 0);
      handle.rotation.x = screwRot.rotation.x;
      rail.group.position.set(0, -0.14 * e, 0);
      // the tip comes off its seat toward the actuator (tipOut) and lifts clear of
      // the front plate when the parts separate (explode); it never moves into the plate
      tip.group.position.set(-0.05 * s.tipOut * (1 - e) - 0.06 * e, 0.2 * e, 0);
      ringMat.opacity = s.ring * (1 - e);
      // three hand blows of unequal swing as the first step is scrolled; every one
      // lands on the punch, and the hammer holds at the last impact
      const u = clamp(f / 0.3), swing = [[0, 0.2, 0.65], [0.2, 0.6, 0.34], [0.6, 1, 0.5]].reduce((a, [p, q, amp], i) => {
        if (u < p || u > q) return a;
        const t = (u - p) / (q - p);
        return amp * (i ? Math.sin(Math.PI * t) : 1 - t * t);
      }, 0);
      ham.rotation.z = Math.max(0, swing);
      markMat.opacity = Math.max(s.mark ?? s.ring * (1 - e), seq(s.hammer) * clamp((u - 0.2) * 50));
    },
    // world-space anchors, read by the test harness to check contact
    inspect: () => ({ THREE, scene: st.scene, root, parts, ham, crimpTarget, punchPoint, punchEnd, hamFace, tipPoint, actuator: actuator.group, crimpWorld, CRIMP_NORMAL }),
    project(name) { const f = anchors[name]; if (!f) return null; const v = f(); if (name === "actuator") v.y += actuator.group.position.y - AX; return h0.project(v); },
    resize: (w, h, isMobile) => st.resize(w, h, isMobile, 0.22),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };
}
