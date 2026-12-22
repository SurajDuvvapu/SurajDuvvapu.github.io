// Conceptual airflow for the Formula SAE car, shared by the homepage showcase
// and the undertray story. The paths are drawn by hand to follow the car's
// surfaces; they are not CFD streamlines.
//
// Each path is a list of [x, y, z] points running front (-x) to rear (+x) in
// the car's own coordinates. Stripes travel at the car's speed in free air and
// speed up where the passage under the car narrows.
import { THREE, COLORS, flowTube } from "./common.js?v=ccc024c8";
import { UT, roof, outer, diffRoof } from "./car.js?v=ccc024c8";

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// under the wing and nose, down the inlet ramp, through the venturi throat and
// out over the diffuser's outboard edge. s: side, f: 0 inner wall to 1 outer wall
export function tunnelPath(s, f, x0 = -1.0, x1 = 0.95) {
  const pts = [], N = 40, wing = 0.034;
  for (let i = 0; i <= N; i++) {
    const x = lerp(x0, x1, i / N);
    const y = x < -1.2 ? wing : x < UT.X0 ? lerp(wing, roof(UT.X0) * 0.55, (x + 1.2) / (UT.X0 + 1.2))
      : x > UT.XT ? roof(UT.XT) * 0.5 + Math.min(x - UT.XT, 0.33) * 0.02 + Math.max(0, x - UT.XT - 0.33) * 0.2   // below the rear suspension arms, then up
      : roof(x) * lerp(0.55, 0.5, clamp((x - UT.X0) / 1.1));
    pts.push([x, y, s * lerp(UT.ZI, outer(clamp(x, UT.X0, UT.XT)), f)]);
  }
  return pts;
}
// under the flat floor and up through the centre of the diffuser
export function floorPath(z, x0 = -0.95, x1 = 1.1) {
  const pts = [], N = 40;
  for (let i = 0; i <= N; i++) {
    const x = lerp(x0, x1, i / N);
    pts.push([x, x < -1.0 ? lerp(0.03, 0.014, clamp((x + 1.6) / 0.6)) : x < UT.XD ? 0.014
      : x > UT.X1 ? diffRoof(UT.X1) * 0.55 + (x - UT.X1) * 0.18 : lerp(0.014, diffRoof(x) * 0.55, (x - UT.XD) / (UT.X1 - UT.XD)), z]);
  }
  return pts;
}
// how much faster than free stream the air moves at x under the car: the
// passage area shrinks to the throat and opens again to the diffuser exit
const under = (x) => {
  if (x < -1.1 || x > 1.0) return 1;
  const h = x < UT.X0 ? lerp(0.13, roof(UT.X0), (x + 1.1) / 0.3) : x < UT.XT ? roof(x) : 0.2;
  return clamp(Math.pow(0.12 / h, 0.8), 0.8, 2.1);
};

// around the body: over the nose, cover and helmet, along the shoulders, over the front wheels
const BODY = [
  [[-2.35, 0.33, 0.045], [-1.85, 0.32, 0.045], [-1.55, 0.325, 0.045], [-1.4, 0.405, 0.045], [-1.2, 0.435, 0.045], [-0.95, 0.5, 0.045], [-0.7, 0.57, 0.045], [-0.45, 0.61, 0.045], [-0.2, 0.68, 0.045], [0.03, 0.715, 0.045], [0.2, 0.69, 0.045], [0.38, 0.615, 0.045], [0.55, 0.57, 0.045], [0.78, 0.62, 0.045], [0.98, 0.76, 0.045], [1.2, 0.97, 0.045], [1.5, 1.2, 0.045]],
  [[-2.35, 0.24, 0.1], [-1.85, 0.24, 0.1], [-1.55, 0.25, 0.13], [-1.3, 0.3, 0.2], [-1.05, 0.355, 0.235], [-0.8, 0.375, 0.262], [-0.5, 0.385, 0.275], [-0.2, 0.39, 0.275], [0.1, 0.385, 0.27], [0.4, 0.385, 0.262], [0.8, 0.4, 0.26], [1.1, 0.44, 0.255], [1.5, 0.52, 0.25]],
  [[-2.35, 0.15, 0.36], [-1.8, 0.15, 0.36], [-1.5, 0.17, 0.36], [-1.3, 0.24, 0.36], [-1.15, 0.34, 0.37], [-0.946, 0.39, 0.39], [-0.72, 0.36, 0.4], [-0.45, 0.31, 0.41], [-0.1, 0.3, 0.42], [0.2, 0.34, 0.425], [0.51, 0.385, 0.43], [0.8, 0.39, 0.43], [1.5, 0.42, 0.43]],
];
export const carPaths = () => {
  const out = [];
  for (const s of [-1, 1]) {
    for (const p of BODY) out.push({ pts: p.map(([x, y, z]) => [x, y, z * s]), under: false });
    for (const f of [0.35, 0.72]) out.push({ pts: tunnelPath(s, f, -2.35, 1.55), under: true });
    out.push({ pts: floorPath(s * 0.05, -2.35, 1.55), under: true });
  }
  return out;
};

export function carFlow(root) {
  const group = new THREE.Group(); root.add(group);
  let body = 0;
  const tubes = carPaths().map((p) => {
    const t = flowTube(p.pts, p.under ? 0.0042 : 0.0036, p.under ? under : () => 1);
    // copper under the car; around the body every third streak is copper, the rest light steel
    if (p.under) t.material.uniforms.uColor.value.copy(COLORS.accent).lerp(new THREE.Color("#c6bba9"), 0.25);
    else if (body++ % 3 === 1) t.material.uniforms.uColor.value.copy(COLORS.accent).lerp(new THREE.Color("#c6bba9"), 0.15);
    t.renderOrder = 3; group.add(t); return { t, under: p.under };
  });
  return {
    group,
    // dist: how far the car has travelled; a: overall strength; x: extra strength under the car
    set(dist, a, x = 0) {
      group.visible = a > 0.005;
      for (const { t, under: u } of tubes) { t.material.uniforms.uOffset.value = dist; t.material.uniforms.uAlpha.value = a * (u ? 0.55 + 0.45 * x : 0.5 - 0.3 * x); }
    },
  };
}

// the track surface, passing under the car: fine aggregate and two edge lines
export function road(root) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uDist: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uDist; uniform float uAlpha; varying vec2 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){
        vec2 p = vec2(vP.x - uDist, vP.y);
        float fade = 1.0 - smoothstep(0.25, 1.0, length(vP / vec2(3.1, 1.9)));
        float grain = step(0.95, hash(floor(p * vec2(14.0, 70.0))));
        float px = fwidth(vP.y);
        float line = 1.0 - smoothstep(0.012, 0.012 + px * 1.5, abs(abs(vP.y) - 0.92));
        float dash = line * step(fract(p.x / 1.1), 0.55);
        vec2 q = (vP - vec2(-0.25, 0.0)) / vec2(1.2, 0.5);
        float shadow = 1.0 - smoothstep(0.55, 1.25, length(q));
        vec3 c = vec3(0.215, 0.215, 0.205) + grain * 0.06;        // a step lighter than the graphite viewer
        c = mix(c, vec3(0.52, 0.51, 0.48), dash * 0.7) * (1.0 - 0.8 * shadow);
        gl_FragColor = vec4(c, fade * uAlpha);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4).rotateX(-Math.PI / 2), mat); m.position.x = -0.25; m.renderOrder = -1;
  root.add(m);
  return { set(dist, a) { m.visible = a > 0.005; mat.uniforms.uDist.value = dist % 1100; mat.uniforms.uAlpha.value = a; } };
}
