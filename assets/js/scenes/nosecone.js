// Nosecone animation (Formula SAE page): the simplified car from car.js, with
// the nosecone coming off, turning on its own, and going back on.
import { COLORS, part, V } from "./common.js?v=0225642b";
import { partScene, NOSE } from "./car.js?v=0225642b";

const base = { cam: [-2.75, 0.95, 1.75], tgt: [-1.0, 0.24, 0], fov: 30, hi: 0, dim: 0.5, car: 1, damp: 0, nose: [0, 0], cover: [0, 0], turn: 0, bolt: 0, ghost: 0 };

export const create = (canvas, opts) => partScene(canvas, opts, {
  base, focus: ["nose", "bolts"], k: 1.15,
  states: {
    installed: { hi: 0.55, cam: [-3.0, 1.15, 2.2], tgt: [-0.78, 0.36, 0] },
    separate: { cam: [-2.7, 0.8, 1.85], tgt: [-1.3, 0.26, 0], nose: [-0.36, 0.02], hi: 0.25, dim: 0.6, bolt: 1 },
    isolated: { cam: [-2.35, 0.55, 0.75], tgt: [-1.76, 0.25, 0], nose: [-0.36, 0.02], car: 0, turn: 1 },
    detail: { cam: [-1.95, 0.34, 0.92], tgt: [-1.76, 0.26, 0], nose: [-0.36, 0.02], car: 0, ghost: 1 },
    result: { cam: [-3.0, 0.95, 2.1], tgt: [-0.8, 0.36, 0], hi: 0.55, dim: 0.35 },
  },
  build(root, car) {
    // the rejected 14 in tip, drawn as an outline over the chosen 13 in one
    const alt = part("alt", COLORS.accent, { transparent: true, opacity: 0.12, edgeOpacity: 0.9 });
    car.noseGeo(alt, NOSE.TIP_Y + 0.0203, NOSE.TIP_W);
    alt.mat.visible = false;      // outline only
    root.add(alt.group);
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
      },
    };
  },
  anchors: {
    nose: (P) => V(-1.42, 0.34, 0.09).add(P.nose.group.position),
    bolts: (P) => V(-1.258, 0.27, 0.16).add(P.bolts.group.position),
    low: (P) => V(NOSE.XT, NOSE.TIP_Y - 0.02, 0).add(P.nose.group.position),
    high: (P) => V(NOSE.XT + 0.02, NOSE.TIP_Y + 0.045, 0).add(P.nose.group.position),
    wing: () => V(-1.44, 0.075, 0.4),
  },
});
