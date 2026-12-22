// Nosecone story: installed, off the car, its size, the tip-height comparison,
// how it mounts, and back on. Simplified and illustrative, not the team's CAD.
import { THREE, COLORS, part, V } from "./common.js?v=ccc024c8";
import { partScene, NOSE } from "./car.js?v=ccc024c8";

const base = { cam: [-2.75, 0.95, 1.75], tgt: [-1.0, 0.24, 0], fov: 30, hi: 0, dim: 0.5, car: 1, damp: 0, nose: [0, 0], cover: [0, 0], turn: 0, bolt: 0, ghost: 0, size: 0 };
const OFF = [-0.42, 0.02];

export const create = (canvas, opts) => partScene(canvas, opts, {
  base, focus: ["nose", "bolts"], k: 1.3,
  states: {
    installed: { hi: 0.55, cam: [-3.0, 1.15, 2.2], tgt: [-0.55, 0.38, 0] },
    separate: { cam: [-2.7, 0.8, 1.85], tgt: [-1.25, 0.26, 0], nose: OFF, hi: 0.25, dim: 0.6 },
    isolated: { cam: [-2.45, 0.5, 0.85], tgt: [-1.82, 0.23, 0], nose: OFF, car: 0, turn: 1 },
    profile: { cam: [-2.05, 0.36, 1.05], tgt: [-1.83, 0.2, 0], nose: OFF, car: 0, size: 1 },
    compare: { cam: [-2.05, 0.33, 0.95], tgt: [-1.83, 0.23, 0], nose: OFF, car: 0, ghost: 1 },
    mount: { cam: [-1.95, 0.72, 0.95], tgt: [-1.3, 0.23, 0], nose: [-0.16, 0], dim: 0.35, bolt: 1 },
    result: { cam: [-3.0, 0.95, 2.1], tgt: [-0.55, 0.38, 0], hi: 0.55, dim: 0.35 },
  },
  build(root, car) {
    // the 14 in tip from the height study, drawn as an outline over the chosen 13 in one
    const alt = part("alt", COLORS.accent, { transparent: true, opacity: 0.12, edgeOpacity: 0.9 });
    car.noseGeo(alt, NOSE.TIP_Y + 0.0203, NOSE.TIP_W);
    alt.mat.visible = false;      // outline only
    root.add(alt.group);
    // dimension lines: tip height above the ground, and length to the bulkhead
    const dims = new THREE.Group(); root.add(dims);
    const mat = new THREE.LineBasicMaterial({ color: COLORS.accent, transparent: true, opacity: 0 });
    const seg = [], L = (...p) => seg.push(...p.map((q) => V(...q)));
    const x = NOSE.XT - 0.045, y = 0.045, t = 0.012;
    L([x, 0, 0], [x, NOSE.TIP_Y, 0], [x - t, 0, 0], [x + t, 0, 0], [x - t, NOSE.TIP_Y, 0], [NOSE.XT, NOSE.TIP_Y, 0]);
    L([NOSE.XT, y, 0.17], [NOSE.XB, y, 0.17], [NOSE.XT, y - t, 0.17], [NOSE.XT, y + t, 0.17], [NOSE.XB, y - t, 0.17], [NOSE.XB, y + t, 0.17]);
    L([x - 0.1, 0, 0], [NOSE.XB + 0.05, 0, 0]);          // ground
    dims.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), mat));
    const { nose, bolts } = car.parts;
    return {
      apply(s) {
        // turn about the part's own middle, so it stays put on screen
        const a = -0.5 * s.turn, cx = -1.4;
        for (const p of [nose, bolts]) {
          p.group.rotation.y = a;
          p.group.position.set(s.nose[0] + cx - cx * Math.cos(a), s.nose[1], cx * Math.sin(a));
        }
        bolts.set(s.bolt, 0, 1);
        alt.group.position.copy(nose.group.position);
        alt.set(1, 0, s.ghost);
        dims.position.copy(nose.group.position); mat.opacity = s.size; dims.visible = s.size > 0.01;
      },
    };
  },
  anchors: {
    nose: (P) => V(-1.42, 0.34, 0.09).add(P.nose.group.position),
    bolts: (P) => V(-1.258, 0.27, 0.16).add(P.bolts.group.position),
    face: () => V(-1.24, 0.17, 0.12),
    low: (P) => V(NOSE.XT, NOSE.TIP_Y - 0.02, 0).add(P.nose.group.position),
    high: (P) => V(NOSE.XT + 0.02, NOSE.TIP_Y + 0.045, 0).add(P.nose.group.position),
    height: (P) => V(NOSE.XT - 0.045, 0.13, 0).add(P.nose.group.position),
    length: (P) => V(-1.4, 0.045, 0.17).add(P.nose.group.position),
    tip: (P) => V(NOSE.XT + 0.004, NOSE.TIP_Y, 0.008).add(P.nose.group.position),
    wing: () => V(-1.44, 0.075, 0.4),
  },
});
