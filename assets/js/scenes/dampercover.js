// Front damper cover story: installed, off the car, its shape and seat, the
// clearance around the dampers, the driver's sightline, and back on.
// Simplified and illustrative, not the team's CAD; no mounting hardware is shown.
import { THREE, COLORS, V } from "./common.js?v=9e991420";
import { partScene, COVER } from "./car.js?v=9e991420";

const base = { cam: [-2.0, 1.25, 1.6], tgt: [-0.92, 0.36, 0], fov: 30, hi: 0, dim: 0.5, car: 1, damp: 0, nose: [0, 0], cover: [0, 0], sight: 0, shell: 1, sweep: 0 };
export const TRAVEL = [[-0.03, 0], [-0.015, 0.012], [0.015, 0.012], [0.03, 0]];   // drawn positions of the damper package, x and y

export const create = (canvas, opts) => partScene(canvas, opts, {
  base, focus: ["cover"], k: 1.35,
  states: {
    installed: { hi: 0.55, cam: [-2.75, 1.4, 2.15], tgt: [-0.45, 0.4, 0] },
    separate: { cam: [-2.15, 1.35, 1.8], tgt: [-0.88, 0.5, 0], cover: [0, 0.36], hi: 0.1, damp: 1, dim: 0.6 },
    isolated: { cam: [-1.62, 1.22, 0.98], tgt: [-0.94, 0.78, 0], cover: [0, 0.36], car: 0 },
    detail: { cam: [-1.35, 0.8, 1.15], tgt: [-0.9, 0.4, 0], hi: 0.25, dim: 0.5 },
    clearance: { cam: [-1.5, 0.95, 0.95], tgt: [-0.83, 0.42, 0], damp: 1, dim: 0.7, shell: 0, sweep: 1 },
    sightline: { cam: [-0.45, 0.72, 3.15], tgt: [-0.45, 0.42, 0], hi: 0.55, dim: 0.5, sight: 1 },
    result: { cam: [-2.65, 1.2, 2.1], tgt: [-0.45, 0.4, 0], hi: 0.55, dim: 0.35 },
  },
  build(root, car) {
    // the driver's sightline grazes the top of the cover
    const mat = new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: 0 });
    const a = V(0.0, COVER.Y1 + 0.012, 0), b = V(-1.95, COVER.Y1 + 0.004, 0);
    const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.003, 8), mat);
    root.add(line);
    // the space the damper package sweeps: the same dampers at several drawn positions
    const ghost = new THREE.MeshBasicMaterial({ color: COLORS.accent, transparent: true, opacity: 0, depthWrite: false });
    const sweep = new THREE.Group(); root.add(sweep);
    const meshes = []; car.parts.dampers.group.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const [x, y] of TRAVEL) for (const m of meshes) { const g = new THREE.Mesh(m.geometry, ghost); g.position.set(x, y, 0); sweep.add(g); }
    return {
      sweep,
      apply(s) {
        mat.opacity = s.sight; line.visible = s.sight > 0.01;
        ghost.opacity = 0.16 * s.sweep; sweep.visible = s.sweep > 0.01;
        if (s.shell < 0.999) car.parts.cover.set(s.hi, 0, 0.1 + 0.9 * s.shell, 1);   // see-through, edges kept
      },
    };
  },
  anchors: {
    cover: (P) => V(-0.95, 0.46, 0.09).add(P.cover.group.position),
    dampers: () => V(-0.79, 0.43, 0.08),
    edge: () => V(-0.98, 0.335, 0.2),
    shell: () => V(-0.72, 0.5, 0.1),
    sight: () => V(-1.6, COVER.Y1, 0),
  },
});
