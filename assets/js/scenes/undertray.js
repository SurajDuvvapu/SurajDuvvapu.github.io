// Formula SAE undertray: a simplified illustrative model built for this
// site from the written design description. Not the team's CAD; the
// proportions are chosen for legibility, not taken from drawings.
//
// Axes: x runs front (-) to rear (+), y is up, z is lateral.
import { THREE, COLORS, makeStage, part, surface, flowTube, V } from "./common.js";

const X0 = -0.8, XI = -0.42, XT = 0.18, X1 = 0.8;   // front, end of inlet, end of throat, rear
const ZI = 0.2;                                     // inner tunnel wall (monocoque side)
const FLOOR = 0.03, SKIRT = 0.022;                  // monocoque floor and skirt bottom heights

// tunnel roof height along the car: inlet ramp, throat, diffuser
function roof(x) {
  if (x < XI) { const t = (x - X0) / (XI - X0); return 0.06 + 0.12 * (0.5 + 0.5 * Math.cos(Math.PI * t)); }
  if (x < XT) return 0.06;
  const t = (x - XT) / (X1 - XT); return 0.06 + 0.13 * Math.pow(t, 1.35);
}
// outer skirt line: the inlet narrows toward the front to clear the A-arms
function zo(x) { return 0.58 - 0.07 * Math.max(0, (XI - x) / (XI - X0)) ** 1.5; }
const arch = (v) => 0.018 * Math.sin(Math.PI * v);
const lerp = (a, b, t) => a + (b - a) * t;

function tunnelPieces(p, xa, xb, n) {
  for (const s of [-1, 1]) {
    // roof
    p.add(surface((u, v) => { const x = lerp(xa, xb, u); const z = s * lerp(ZI, zo(x), v); return [x, roof(x) + arch(v), z]; }, n, 10));
    // outer skirt
    p.add(surface((u, v) => { const x = lerp(xa, xb, u); return [x, lerp(SKIRT, roof(x), v), s * zo(x)]; }, n, 1));
    // inner wall against the monocoque
    p.add(surface((u, v) => { const x = lerp(xa, xb, u); return [x, lerp(FLOOR, roof(x), v), s * ZI]; }, n, 1));
  }
}

function strake(p, s, frac, xa, xb, depth) {
  p.add(surface((u, v) => {
    const x = lerp(xa, xb, u); const z = s * lerp(ZI, zo(x), frac);
    const top = roof(x) + arch(frac); const bot = lerp(top, SKIRT, depth);
    return [x, lerp(bot, top, v), z];
  }, 24, 1));
}

export async function create(canvas, { mobile, zoom = 1 }) {
  const st = makeStage(canvas, { mobile, fov: 30, zoom });
  const root = new THREE.Group(); st.scene.add(root);

  const inlet = part("inlet"), venturi = part("venturi"), diffuser = part("diffuser");
  const strakes = part("strakes", COLORS.carbon.clone().offsetHSL(0, 0, 0.04));
  const floor = part("floor", COLORS.carbon.clone().offsetHSL(0, 0, -0.03));
  const mono = part("mono", COLORS.ghost, { transparent: true, opacity: 0.1, edgeOpacity: 0.32, roughness: 0.3 });
  const cables = part("cables", COLORS.steel, { metalness: 0.8, roughness: 0.3, edgeOpacity: 0 });
  const parts = { inlet, venturi, diffuser, strakes, floor, mono, cables };
  Object.values(parts).forEach((p) => root.add(p.group));

  tunnelPieces(inlet, X0, XI, 18);
  tunnelPieces(venturi, XI, XT, 16);
  tunnelPieces(diffuser, XT, X1, 22);

  // centre: the monocoque is the floor, then a ramp into the diffuser behind it
  floor.add(surface((u, v) => [lerp(X0, 0.55, u), FLOOR, lerp(-ZI, ZI, v)], 1, 1));
  diffuser.add(surface((u, v) => { const x = lerp(0.55, X1, u); const t = u; return [x, FLOOR + 0.12 * t * t, lerp(-ZI, ZI, v)]; }, 12, 1));

  // full strakes span the diffuser; partial strakes sit between them
  for (const s of [-1, 1]) {
    for (const f of [0.28, 0.56, 0.84]) strake(strakes, s, f, XT + 0.08, X1, 0.92);
    for (const f of [0.42, 0.7]) strake(strakes, s, f, 0.5, X1, 0.45);
    // vortex generator: a half-round running the length of the skirt
    const pts = []; for (let i = 0; i <= 30; i++) { const x = lerp(X0 + 0.06, X1 - 0.04, i / 30); pts.push(V(x, SKIRT + 0.006, s * (zo(x) - 0.012))); }
    strakes.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.009, 8, false), false);
  }

  // monocoque, shown as a ghost for context: taper toward the nose
  const box = new THREE.BoxGeometry(1.35, 0.34, 0.4, 8, 1, 1);
  const pa = box.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), t = (x + 0.675) / 1.35;           // 0 at nose, 1 at rear
    pa.setZ(i, pa.getZ(i) * lerp(0.62, 1, Math.min(1, t * 1.6)));
    if (pa.getY(i) > 0) pa.setY(i, lerp(0.05, 0.17, Math.min(1, t * 1.8)));
    pa.setX(i, x - 0.125);
  }
  box.computeVertexNormals(); box.translate(0, FLOOR + 0.176, 0);
  mono.add(box, true, 20);

  // pre-loaded steel cables from the outboard venturi up to the monocoque
  for (const s of [-1, 1]) for (const [xa, xb] of [[-0.3, -0.48], [0.08, -0.02]]) {
    const a = V(xa, roof(xa) + 0.02, s * 0.5), b = V(xb, FLOOR + 0.32, s * 0.19);
    cables.add(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.0045, 6, false), false);
  }

  // conceptual airflow: streamlines through each tunnel and under the floor
  const flows = new THREE.Group(); root.add(flows);
  const flowPath = (z0, under) => {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const x = lerp(-0.98, 1.25, i / 26);
      let y;
      if (under) y = x < 0.55 ? 0.012 : 0.012 + 0.07 * Math.min(1, (x - 0.55) / 0.25) ** 2 + Math.max(0, x - X1) * 0.18;
      else if (x < X0) y = lerp(0.12, roof(X0) * 0.55, (x + 0.98) / (X0 + 0.98));
      else if (x > X1) y = roof(X1) * 0.62 + (x - X1) * 0.22;
      else y = roof(x) * (x > XT ? 0.62 : 0.55) + 0.004;
      const z = under ? z0 : z0 * (x < XI ? lerp(0.92, 1, Math.max(0, (x - X0) / (XI - X0))) : 1);
      pts.push([x, y, z]);
    }
    return pts;
  };
  const tubes = [];
  for (const s of [-1, 1]) for (const z of [0.29, 0.39, 0.49]) tubes.push(flowTube(flowPath(s * z, false), 0.0042));
  for (const z of [-0.1, 0, 0.1]) tubes.push(flowTube(flowPath(z, true), 0.0035));
  tubes.forEach((t) => flows.add(t));

  root.rotation.y = 0;
  const base = { cam: [-1.85, -0.75, 1.75], tgt: [0, 0.09, 0], fov: 30, inlet: 0, venturi: 0, diffuser: 0, strakes: 0, mono: 0, cables: 1, ghost: 1, explode: 0, flow: 0, dim: 0 };
  // pull every camera back along its line of sight (k > 1 is farther)
  const S = (o, k = 1.32) => {
    const r = Object.assign({}, base, o);
    r.cam = r.cam.map((c, i) => r.tgt[i] + (c - r.tgt[i]) * k * 1.22);
    return r;
  };
  const states = {
    intro: S({}, 1.12),
    inlet: S({ cam: [-1.55, -0.42, 1.05], tgt: [-0.45, 0.1, 0.18], inlet: 1 }, 1.25),
    venturi: S({ cam: [-0.45, -1.3, 1.25], tgt: [-0.12, 0.07, 0.12], venturi: 1 }, 1.55),
    diffuser: S({ cam: [1.7, -0.42, 1.05], tgt: [0.38, 0.11, 0.15], diffuser: 1, strakes: 1 }, 1.32),
    flow: S({ cam: [-1.4, -0.95, 1.9], tgt: [0.1, 0.08, 0], flow: 1, dim: 0.55, ghost: 0.5 }),
    explode: S({ cam: [-1.95, -1.25, 2.35], tgt: [0, -0.02, 0], explode: 1, ghost: 0.25, cables: 0 }),
    result: S({ cam: [-1.75, -0.55, 1.9], tgt: [0, 0.1, 0] }, 1.12),
  };

  const anchors = {
    inlet: V(-0.66, 0.16, 0.5), venturi: V(-0.12, 0.07, 0.52), diffuser: V(0.66, 0.19, 0.42),
    strakes: V(0.7, 0.07, 0.3), flow: V(0.25, 0.03, 0.39), mono: V(-0.2, 0.36, 0.12), cables: V(-0.2, 0.25, 0.36),
  };

  let explode = 0;
  return {
    states,
    apply(s, progress) {
      st.look(s.cam, s.tgt, s.fov);
      const hs = { inlet: s.inlet, venturi: s.venturi, diffuser: s.diffuser, strakes: s.strakes, floor: 0, mono: s.mono, cables: 0 };
      const maxH = Math.max(s.inlet, s.venturi, s.diffuser, s.strakes, s.mono);
      for (const k in parts) {
        const h = hs[k] || 0;
        const d = Math.max(0, maxH - h, s.dim);
        const o = k === "mono" ? s.ghost : k === "cables" ? s.cables : 1;
        parts[k].set(h, d, o);
      }
      explode = s.explode;
      const e = explode;
      inlet.group.position.set(-0.32 * e, -0.07 * e, 0);
      venturi.group.position.set(0, -0.13 * e, 0);
      diffuser.group.position.set(0.32 * e, -0.03 * e, 0);
      strakes.group.position.set(0.36 * e, -0.24 * e, 0);
      mono.group.position.set(0, 0.22 * e, 0);
      for (const t of tubes) { t.material.uniforms.uAlpha.value = s.flow; t.material.uniforms.uOffset.value = progress * 18; }
      flows.visible = s.flow > 0.01;
    },
    project(name) {
      const a = anchors[name]; if (!a) return null;
      const v = a.clone();
      if (name === "inlet") v.add(inlet.group.position);
      if (name === "venturi") v.add(venturi.group.position);
      if (name === "diffuser") v.add(diffuser.group.position);
      if (name === "strakes") v.add(strakes.group.position);
      return st.project(v);
    },
    resize: (w, h, isMobile) => st.resize(w, h, isMobile, 0.2),
    render: () => st.render(),
    dispose: () => st.dispose(),
  };
}
