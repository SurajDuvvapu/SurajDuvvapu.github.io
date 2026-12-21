// Collins C-17 actuator crimping tool: a simplified illustrative model built
// for this site from the written description (a rail around the actuator's
// diameter, a screw that drives the actuator into a snap-fit punch tip).
// The layout is inferred; it is not the released Collins design.
//
// Axes: x runs along the rail, y is up, z is across.
import { THREE, COLORS, makeStage, part, V } from "./common.js";

const AX = 0.22;          // actuator axis height
const R = 0.075;          // actuator body radius
const SY = 0.113;         // lead-screw axis height, through the carriage block
const SL = 0.82;          // lead-screw length
const lerp = (a, b, t) => a + (b - a) * t;

function cylX(r, len, seg = 40, r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, len, seg, 1);
  g.rotateZ(-Math.PI / 2);     // axis along +x, r at -x end
  return g;
}

export async function create(canvas, { mobile, zoom = 1 }) {
  const st = makeStage(canvas, { mobile, fov: 28, zoom });
  const root = new THREE.Group(); st.scene.add(root);
  const alu = COLORS.metal, dark = new THREE.Color("#6d6964");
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
  plates.add(new THREE.BoxGeometry(0.06, 0.34, 0.22).translate(-0.75, 0.17, 0));
  plates.add(new THREE.BoxGeometry(0.06, 0.34, 0.22).translate(0.75, 0.17, 0));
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
  for (let i = 0; i <= 600; i++) { const t = i / 600, a = t * Math.PI * 2 * 30; helix.push(V((t - 0.5) * SL, Math.cos(a) * 0.022, Math.sin(a) * 0.022)); }
  screwRot.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 1200, 0.005, 5, false), screw.mat));
  const handle = new THREE.Group(); screw.group.add(handle);
  handle.add(new THREE.Mesh(cylX(0.03, 0.06), screw.mat));
  const bar = new THREE.CylinderGeometry(0.011, 0.011, 0.26, 16); handle.add(new THREE.Mesh(bar, screw.mat));
  for (const s of [-1, 1]) handle.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12).translate(0, s * 0.13, 0), screw.mat));

  // snap-fit punch tip in the front plate
  tip.add(new THREE.BoxGeometry(0.06, 0.12, 0.12).translate(0.69, AX, 0));                // tip carrier
  tip.add(cylX(0.05, 0.05).translate(0.64, AX, 0));
  tip.add(cylX(0.014, 0.07, 32, 0.04).translate(0.585, AX, 0));                           // punch, narrow end facing the part
  for (const s of [-1, 1]) tip.add(new THREE.BoxGeometry(0.05, 0.012, 0.03).translate(0.69, AX + s * 0.066, 0), false); // snap tabs

  // actuator (generic): body, gland, rod and clevis; crimp collar at the nose
  const act = new THREE.Group(); actuator.group.add(act);
  const addA = (g, e = true) => { const m = new THREE.Mesh(g, actuator.mat); act.add(m); if (e) act.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), actuator.lines)); };
  addA(cylX(R, 0.5).translate(0, 0, 0));
  addA(cylX(R * 0.82, 0.06).translate(0.28, 0, 0));
  addA(cylX(0.045, 0.05).translate(0.335, 0, 0));                 // collar that takes the crimp
  addA(cylX(0.028, 0.18).translate(-0.34, 0, 0));
  addA(new THREE.BoxGeometry(0.05, 0.07, 0.05).translate(-0.45, 0, 0));
  const ringMat = new THREE.MeshStandardMaterial({ color: COLORS.accent, emissive: COLORS.accent, emissiveIntensity: 0.6, transparent: true, opacity: 0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.005, 10, 48).rotateY(Math.PI / 2).translate(0.36, 0, 0), ringMat); act.add(ring);

  // hammer and loose punch, the method the tool replaced
  const ham = new THREE.Group(); hammer.group.add(ham);
  const hmesh = (g) => { ham.add(new THREE.Mesh(g, hammer.mat)); ham.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), hammer.lines)); };
  hmesh(new THREE.BoxGeometry(0.07, 0.07, 0.2));                                          // head
  hmesh(new THREE.CylinderGeometry(0.014, 0.017, 0.42, 16).rotateZ(-Math.PI / 2).translate(0.24, 0, 0));
  const punch = new THREE.Group(); hammer.group.add(punch);
  const pg = cylX(0.008, 0.16, 20, 0.016); punch.add(new THREE.Mesh(pg, hammer.mat)); punch.add(new THREE.LineSegments(new THREE.EdgesGeometry(pg, 30), hammer.lines));

  const base = { cam: [-1.05, 0.78, 1.75], tgt: [0, 0.16, 0], fov: 28, tool: 1, hammer: 0, rail: 0, screw: 0, tip: 0, actuator: 0, stroke: 0, explode: 0, tipOut: 0, ring: 0, dim: 0 };
  const S = (o, k = 1.7) => {
    const r = Object.assign({}, base, o);
    r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k);
    return r;
  };
  const states = {
    before: S({ cam: [-0.4, 0.62, 1.4], tgt: [0.08, 0.34, 0], tool: 0, hammer: 1 }, 1.2),
    tool: S({}),
    rail: S({ cam: [-0.8, 0.5, 1.2], tgt: [-0.15, 0.13, 0], rail: 1, stroke: 0.15 }),
    screw: S({ cam: [-1.35, 0.55, 0.95], tgt: [-0.35, 0.2, 0], screw: 1, stroke: 0.75 }),
    tip: S({ cam: [0.95, 0.45, 0.95], tgt: [0.4, 0.2, 0], tip: 1, stroke: 1, ring: 1, tipOut: 0.6 }),
    explode: S({ cam: [-1.3, 1.15, 2.15], tgt: [0, 0.22, 0], explode: 1, stroke: 0.3 }),
    result: S({ cam: [-1.0, 0.68, 1.7], tgt: [0.02, 0.16, 0], stroke: 1, ring: 1 }),
  };

  // stroke range: the actuator nose travels from clear of the tip to contact
  const carriageX = (s) => lerp(-0.4, 0.14, s);
  let cx = 0;
  const anchors = {
    rail: () => V(0.48, 0.08, 0.11), carriage: () => V(cx, 0.2, R + 0.04), screw: () => V(lerp(-0.72, cx - 0.14, 0.5), SY + 0.03, 0.02),
    tip: () => V(0.6, AX + 0.05, 0.04), actuator: () => V(cx + 0.1, AX + R, 0.02), hammer: () => V(cx + 0.385, AX + 0.2, 0.02),
  };

  return {
    states,
    apply(s, progress) {
      st.look(s.cam, s.tgt, s.fov);
      const hs = { rail: s.rail, carriage: s.rail, screw: s.screw, tip: s.tip, plates: 0, actuator: s.actuator, hammer: 0 };
      const maxH = Math.max(s.rail, s.screw, s.tip);
      for (const k in parts) {
        const h = hs[k] || 0, d = Math.max(0, maxH - h, s.dim);
        const o = k === "hammer" ? s.hammer : k === "actuator" ? 1 : s.tool;
        parts[k].set(h, k === "actuator" ? d * 0.6 : d, o);
      }
      const e = s.explode;
      cx = carriageX(s.stroke);
      carriage.group.position.set(cx, 0.22 * e, 0);
      actuator.group.position.set(cx + 0.05, AX + 0.42 * e, 0);
      // screw: its front end follows the carriage, one turn per 1/34 of travel
      const sx = cx - 0.15;                               // front end of the screw
      screw.group.position.set(-0.36 * e, -0.1 * e, 0);
      screwRot.position.set(sx - SL / 2, SY, 0);
      screwRot.rotation.x = -s.stroke * 18 * Math.PI * 2;
      handle.position.set(sx - SL - 0.03, SY, 0);
      handle.rotation.x = screwRot.rotation.x;
      rail.group.position.set(0, -0.14 * e, 0);
      tip.group.position.set(0.28 * e + 0.05 * s.tipOut * (1 - e), 0.04 * e, 0);
      ringMat.opacity = s.ring * (1 - e);
      // hammer poised over a loose punch at the collar
      const collar = cx + 0.05 + 0.335;
      punch.position.set(collar, AX + 0.045 + 0.085, 0); punch.rotation.set(0, 0, Math.PI / 2);
      ham.position.set(collar, AX + 0.36, 0); ham.rotation.set(0, 0, -0.25);
      void progress;
    },
    project(name) { const f = anchors[name]; if (!f) return null; const v = f(); if (name === "actuator") v.y += actuator.group.position.y - AX; return st.project(v); },
    resize: (w, h, isMobile) => st.resize(w, h, isMobile, 0.22),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };
}
