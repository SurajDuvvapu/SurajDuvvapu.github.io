// Shared plumbing for the procedural scenes: renderer, studio lighting,
// highlightable materials, label projection and disposal.
import * as THREE from "../../vendor/three.module.min.js";
export { THREE };

export const COLORS = {
  // materials as they are on the hardware: carbon composite, machined
  // aluminium, steel; Illini orange marks the part being discussed
  carbon: new THREE.Color("#262726"),     // dark carbon: a silhouette against the graphite viewer, picked out by the rim
  metal: new THREE.Color("#b7bcbf"),
  steel: new THREE.Color("#80878c"),
  ghost: new THREE.Color("#d4d7d6"),
  accent: new THREE.Color("#a85a37"),     // close to copper #B66A45 after tone mapping
  edge: new THREE.Color("#939ca2"),
  dim: new THREE.Color("#2a2b29"),       // what a dimmed part fades toward, just under the graphite viewer
};

// A product-photography studio, prefiltered once per renderer, for the models to
// reflect: a dark floor, a mid-grey cyclorama, a large softbox front-left (on the key
// light's side), a strip light behind for the rim and a soft panel overhead. It gives
// metal, carbon and painted parts a surface response that flat lights alone cannot.
const envs = new WeakMap();
function studioEnv(renderer) {
  if (envs.has(renderer)) return envs.get(renderer);
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vP; void main(){ vec3 c = mix(vec3(0.035, 0.038, 0.04), vec3(0.26, 0.26, 0.25), smoothstep(-0.15, 0.55, vP.y)); gl_FragColor = vec4(c, 1.0); }",
  })));
  const panel = (w, h, i, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(5, 3.2, 2.4, [-4.5, 4.5, 4.5]);   // key softbox
  panel(9, 1.0, 1.4, [4, 1.8, -6.5]);     // rim strip
  panel(5, 5, 0.7, [0, 8, 0]);            // overhead
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.04).texture; pm.dispose();
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  envs.set(renderer, tex); return tex;
}

// A soft contact shadow for a model that stands on nothing: a radial falloff on a
// flat plane, w by d in the model's own units, laid at height y. It does not count
// toward a model's extent (userData.flat).
let shadowTex = null;
export function contactShadow(w, d, y = 0, opacity = 0.55) {
  if (!shadowTex) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,1)"); grad.addColorStop(0.45, "rgba(0,0,0,0.55)"); grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, color: 0x000000, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -1; m.userData.flat = true;
  return m;
}

export function makeStage(canvas, { mobile = false, fov = 30, zoom = 1, fit = 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 50);

  // neutral studio light: the studio's reflections, soft fill from above and below,
  // a key from the front left, a rim
  scene.environment = studioEnv(renderer);
  scene.add(new THREE.HemisphereLight(0xf1f3f4, 0x4b5052, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.5); key.position.set(-3, 4, 3); scene.add(key);
  const under = new THREE.DirectionalLight(0xe6e9eb, 1.9); under.position.set(-1, -4, 2.5); scene.add(under);
  const rim = new THREE.DirectionalLight(0xdfe6f0, 2.2); rim.position.set(3, 1.5, -4); scene.add(rim);

  const stage = {
    renderer, scene, camera, w: 1, h: 1, shift: 0, target: new THREE.Vector3(),
    // fit: the width/height a shot is framed for; narrower stages step back until it fits
    fit,
    // horizontal shift of the subject, as a fraction of width (positive moves it right)
    resize(w, h, isMobile, shift = 0.14) {
      stage.w = w; stage.h = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      stage.shift = 0; void shift;   // the stage sits beside the copy, so the subject stays centred
      if (stage.shift) camera.setViewOffset(w, h, -stage.shift * w, 0, w, h); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    look(pos, tgt, fovv) {
      // on tall, narrow stages pull back so the subject still fits across
      const k = zoom * (stage.fit ? Math.max(1, stage.fit / camera.aspect) : camera.aspect < 1.5 ? Math.min(1.6, Math.pow(1.5 / camera.aspect, 0.8)) : 1);
      camera.position.set(tgt[0] + (pos[0] - tgt[0]) * k, tgt[1] + (pos[1] - tgt[1]) * k, tgt[2] + (pos[2] - tgt[2]) * k);
      stage.target.set(tgt[0], tgt[1], tgt[2]);
      camera.lookAt(stage.target);
      if (fovv && Math.abs(camera.fov - fovv) > 0.01) { camera.fov = fovv; camera.updateProjectionMatrix(); }
    },
    project(v) {
      const p = v.clone().project(camera);
      return { x: (p.x * 0.5 + 0.5) * stage.w, y: (-p.y * 0.5 + 0.5) * stage.h, visible: p.z < 1 && p.z > -1 };
    },
    render() { renderer.render(scene, camera); },
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  return stage;
}

// Where a scene lives: on its own stage (a detail page), or as one exhibit on
// a stage shared with others (the homepage showcase passes stage and parent).
// Scenes work in root-local coordinates, so they do not care which.
export function host(canvas, { mobile, zoom = 1, fit, stage, parent }, fov) {
  const st = stage || makeStage(canvas, { mobile, fov, zoom, fit });
  const root = new THREE.Group();
  (parent || st.scene).add(root);
  return {
    st, root,
    // aims the camera only when this scene owns the stage
    look(s) { if (!stage) st.look(s.cam, s.tgt, s.fov); },
    project(v) { root.updateWorldMatrix(true, false); return st.project(root.localToWorld(v.clone())); },
    // position of an object in root coordinates
    at(o) { return root.worldToLocal(o.getWorldPosition(new THREE.Vector3())); },
  };
}

// A part group whose material can be highlighted (accent) or dimmed
export function part(name, base = COLORS.carbon, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: base.clone(), metalness: opts.metalness ?? 0.32, roughness: opts.roughness ?? 0.44,
    side: THREE.DoubleSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
    depthWrite: !opts.transparent, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  const lines = new THREE.LineBasicMaterial({ color: COLORS.edge.clone(), transparent: true, opacity: opts.edgeOpacity ?? 0.55 });
  const group = new THREE.Group(); group.name = name;
  const subs = {};
  const p = {
    name, group, mat, lines, base: base.clone(), baseEdge: opts.edgeOpacity ?? 0.55,
    add(geo, withEdges = true, angle = 28) {
      const m = new THREE.Mesh(geo, mat); group.add(m);
      if (withEdges) group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), lines));
      return m;
    },
    // a named child group that shares this part's material, for pieces that move apart
    sub(key) {
      if (!subs[key]) {
        const g = new THREE.Group(); g.name = `${name}.${key}`; group.add(g);
        subs[key] = { group: g, add(geo, withEdges = true, angle = 28) {
          g.add(new THREE.Mesh(geo, mat));
          if (withEdges) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), lines));
        } };
      }
      return subs[key];
    },
    // h: highlight 0..1, d: dim 0..1, o: opacity, eo: edge opacity (follows o unless given)
    set(h = 0, d = 0, o = 1, eo = o) {
      mat.color.copy(p.base).lerp(COLORS.dim, d * 0.55).lerp(COLORS.accent, h * 0.78);   // a highlight tints the part, it does not repaint it
      mat.emissive.copy(COLORS.accent).multiplyScalar(h * 0.05);
      lines.color.copy(COLORS.edge).lerp(COLORS.accent, h);
      lines.opacity = p.baseEdge * (1 - d * 0.6) * eo + h * 0.3 * Math.min(1, o * 4);
      const baseO = opts.opacity ?? 1;
      mat.opacity = baseO * o;
      mat.transparent = !!opts.transparent || o < 0.999;
      mat.depthWrite = !mat.transparent;
      group.visible = o > 0.005;
    },
  };
  return p;
}

// Grid surface from a function (u, v) -> [x, y, z]
export function surface(fn, nu, nv) {
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...fn(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Streamline tube with stripes that travel along it. By default there are seven
// stripes per tube. Pass speed(x) for stripes that move at a given pace through
// space instead: uOffset is then a distance, and stripes stretch and hurry
// wherever speed(x) is above 1.
export function flowTube(points, radius = 0.004, speed = null) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, 160, radius, 6, false);
  const N = 160, phase = new Float32Array((N + 1) * 7);
  let time = 0, prev = null;
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    if (speed && prev) time += p.distanceTo(prev) / speed((p.x + prev.x) / 2);
    prev = p; phase.fill(speed ? time * 2.2 : 7 * i / N, i * 7, i * 7 + 7);
  }
  geo.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOffset: { value: 0 }, uRate: { value: speed ? 2.2 : 1 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color("#b4bab9") } },
    vertexShader: "attribute float phase; varying float vS; varying vec2 vUv; void main(){ vUv = uv; vS = phase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform float uOffset; uniform float uAlpha; uniform float uRate; uniform vec3 uColor; varying float vS; varying vec2 vUv;" +
      "void main(){ float s = fract(vS - uOffset * uRate); float a = smoothstep(0.0, 0.25, s) * (1.0 - smoothstep(0.35, 0.6, s));" +
      "float ends = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));" +
      "gl_FragColor = vec4(uColor, (0.18 + a * 0.82) * ends * uAlpha); }",
  });
  return new THREE.Mesh(geo, mat);
}

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
