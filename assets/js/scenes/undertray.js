// Formula SAE undertray animation: the undertray from the shared car model
// (car.js) with a ghosted car for context, plus a conceptual airflow layer.
// Simplified and illustrative, not the team's CAD; the airflow is drawn by
// hand and is not CFD output.
import { THREE, COLORS, host, flowTube, V } from "./common.js?v=0225642b";
import { buildCar, UT, roof, outer, diffRoof } from "./car.js?v=0225642b";

const lerp = (a, b, t) => a + (b - a) * t;

export async function create(canvas, opts) {
  const h = host(canvas, opts, 30), root = h.root, car = buildCar(root), P = car.parts;

  // pre-loaded steel cables from the skirts up to the monocoque
  const cableMat = new THREE.MeshStandardMaterial({ color: COLORS.metal, metalness: 0.7, roughness: 0.3, transparent: true });
  const cables = new THREE.Group(); root.add(cables);
  for (const s of [-1, 1]) for (const [xa, xb] of [[-0.22, -0.22], [0.2, 0.02]]) {
    cables.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V(xa, 0.028, s * 0.52), V(xb, 0.33, s * 0.236)), 1, 0.004, 6), cableMat));
  }

  // conceptual airflow: through each tunnel, and under the floor into the diffuser
  const flows = new THREE.Group(); root.add(flows);
  const tunnel = (s, f) => {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const x = lerp(-1.0, 0.95, i / 28);
      const y = x < UT.X0 ? lerp(0.09, roof(UT.X0) * 0.55, (x + 1) / 0.2) : x > UT.XT ? roof(UT.XT) * 0.6 + (x - UT.XT) * 0.16 : roof(x) * 0.6 - 0.002;
      pts.push([x, y, s * lerp(UT.ZI, outer(Math.max(UT.X0, Math.min(UT.XT, x))), f)]);
    }
    return pts;
  };
  const under = (z) => {
    const pts = [];
    for (let i = 0; i <= 28; i++) { const x = lerp(-0.95, 1.1, i / 28); pts.push([x, x < UT.XD ? 0.014 : x > UT.X1 ? diffRoof(UT.X1) * 0.55 + (x - UT.X1) * 0.18 : lerp(0.014, diffRoof(x) * 0.55, (x - UT.XD) / (UT.X1 - UT.XD)), z]); }
    return pts;
  };
  const tubes = [];
  for (const s of [-1, 1]) for (const f of [0.22, 0.5, 0.78]) tubes.push(flowTube(tunnel(s, f), 0.0042));
  for (const z of [-0.12, -0.04, 0.04, 0.12]) tubes.push(flowTube(under(z), 0.0035));
  tubes.forEach((t) => flows.add(t));

  const base = { cam: [-1.75, -0.8, 1.65], tgt: [0, 0.09, 0], fov: 30, inlet: 0, venturi: 0, diffuser: 0, strakes: 0, cables: 1, mono: 1, rest: 0, explode: 0, flow: 0, dim: 0 };
  // pull every camera back along its line of sight (k > 1 is farther)
  const S = (o, k = 1.45) => { const r = { ...base, ...o }; r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k); return r; };
  const states = {
    intro: S({ cam: [-1.9, 0.85, 1.75], tgt: [-0.15, 0.22, 0], rest: 1 }, 1.45),
    inlet: S({ cam: [-1.55, -0.42, 1.05], tgt: [-0.5, 0.08, 0.15], inlet: 1 }, 1.35),
    venturi: S({ cam: [-0.75, -1.0, 1.35], tgt: [0, 0.08, 0.15], venturi: 1 }, 1.4),
    diffuser: S({ cam: [1.7, -0.6, 0.95], tgt: [0.45, 0.08, 0.05], diffuser: 1, strakes: 1 }, 1.25),
    flow: S({ cam: [-1.4, -0.95, 1.7], tgt: [0.05, 0.08, 0], flow: 1, dim: 0.55, mono: 0.5 }),
    explode: S({ cam: [-1.5, 1.7, 1.75], tgt: [0.08, 0.02, 0], explode: 1, mono: 0.35, cables: 0 }, 1.35),
    result: S({ cam: [-1.7, 1.0, 1.7], tgt: [-0.1, 0.18, 0], rest: 1 }, 1.45),
  };

  let ex = 0;
  const anchors = {
    inlet: () => V(-0.62, 0.12, 0.33), venturi: () => V(0.18, 0.02, 0.37), diffuser: () => V(0.72, 0.1, 0.24), strakes: () => V(0.7, 0.03, 0.075),
    flow: () => V(0.05, 0.03, 0.3), mono: () => V(-0.2, 0.33, 0.24), cables: () => V(-0.22, 0.16, 0.39), throat: () => V(-0.3, 0.02, 0.3),
    pv: () => V(0.05, 0.1, 0.36 + 0.26 * ex), pv2: () => V(0.05, 0.16, -0.36 - 0.26 * ex), pd: () => V(0.65 + 0.3 * ex, 0.07, 0.25 + 0.13 * ex), pc: () => V(0.7 + 0.3 * ex, 0.09, 0),
  };
  const UTK = ["inlet", "venturi", "diffuser", "strakes"];
  return {
    states,
    apply(s, progress) {
      h.look(s);
      const maxH = Math.max(...UTK.map((k) => s[k]));
      for (const k in P) {
        if (UTK.includes(k)) P[k].set(s[k], Math.max(0, maxH - s[k], s.dim));
        else if (k === "floor") P[k].set(0, Math.max(maxH, s.dim) * 0.7, 1 - s.explode);
        else if (k === "mono") P[k].set(0, 0, 0.1 * s.mono, 0.45 * s.mono);
        else P[k].set(0, 0, 0.07 * s.rest, 0.4 * s.rest);          // the rest of the car, as a ghost
      }
      ex = s.explode;
      car.explodeUndertray(ex);
      cableMat.opacity = s.cables; cables.visible = s.cables > 0.01;
      for (const t of tubes) { t.material.uniforms.uAlpha.value = s.flow; t.material.uniforms.uOffset.value = progress * 18; }
      flows.visible = s.flow > 0.01;
    },
    inspect: () => ({ THREE, scene: h.st.scene, root, parts: P }),
    project: (n) => (anchors[n] ? h.project(anchors[n]()) : null),
    resize: (w, hh, m) => h.st.resize(w, hh, m),
    render: () => h.st.render(),
    dispose: () => h.st.dispose(),
  };
}
