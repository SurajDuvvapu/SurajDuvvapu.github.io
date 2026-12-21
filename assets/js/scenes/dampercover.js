// Front damper cover animation (Formula SAE page): the simplified car from
// car.js, with the cover lifting off the dampers and going back on.
import { THREE, COLORS, V } from "./common.js?v=0225642b";
import { partScene, COVER } from "./car.js?v=0225642b";

const base = { cam: [-2.0, 1.25, 1.6], tgt: [-0.92, 0.36, 0], fov: 30, hi: 0, dim: 0.5, car: 1, damp: 0, nose: [0, 0], cover: [0, 0], sight: 0 };

export const create = (canvas, opts) => partScene(canvas, opts, {
  base, focus: ["cover"], k: 1.2,
  states: {
    installed: { hi: 0.55, cam: [-2.75, 1.4, 2.15], tgt: [-0.68, 0.38, 0] },
    separate: { cam: [-2.15, 1.35, 1.8], tgt: [-0.92, 0.48, 0], cover: [0, 0.36], hi: 0.1, damp: 1, dim: 0.6 },
    isolated: { cam: [-1.62, 1.22, 0.98], tgt: [-0.94, 0.78, 0], cover: [0, 0.36], car: 0 },
    detail: { cam: [-1.25, 0.72, 1.15], tgt: [-0.9, 0.4, 0], hi: 0.25, dim: 0.5 },
    sightline: { cam: [-0.5, 0.72, 3.15], tgt: [-0.5, 0.42, 0], hi: 0.55, dim: 0.5, sight: 1 },
    result: { cam: [-2.65, 1.2, 2.1], tgt: [-0.68, 0.38, 0], hi: 0.55, dim: 0.35 },
  },
  build(root) {
    // the driver's sightline grazes the top of the cover
    const mat = new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: 0 });
    const a = V(0.0, COVER.Y1 + 0.012, 0), b = V(-1.95, COVER.Y1 + 0.004, 0);
    const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.003, 8), mat);
    root.add(line);
    return { apply(s) { mat.opacity = s.sight; line.visible = s.sight > 0.01; } };
  },
  anchors: {
    cover: (P) => V(-0.95, 0.46, 0.09).add(P.cover.group.position),
    dampers: () => V(-0.79, 0.43, 0.08),
    edge: () => V(-0.98, 0.335, 0.2),
    eye: () => V(0.03, 0.66, 0),
    sight: () => V(-1.6, COVER.Y1, 0),
  },
});
