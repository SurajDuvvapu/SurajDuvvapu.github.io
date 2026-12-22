// Formula SAE car: one simplified illustrative model shared by the homepage
// showcase and the undertray, nosecone and damper-cover animations. It is not
// the team's CAD. Proportions are read off the renders and CFD slices on the
// Formula SAE page; details that those images do not show are left out.
//
// Axes: x runs front (-) to rear (+), y is up from the ground, z is lateral.
// Scale: 0.244 scene units per foot.
import { THREE, COLORS, host, part, surface, V } from "./common.js?v=97e6d128";

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

// ---------- undertray ----------
export const UT = {
  X0: -0.8, XI: -0.3, XT: 0.335, XD: 0.345, X1: 0.8,   // inlet front, throat, venturi exit, diffuser start and end
  ZI: 0.2, FLOOR: 0.03, SKIRT: 0.022,                  // tunnel inner wall, monocoque floor, skirt bottom
};
// tunnel roof: the inlet ramps down to the throat, the venturi opens to its exit
export function roof(x) {
  if (x < UT.XI) return 0.045 + 0.065 * (0.5 + 0.5 * Math.cos(Math.PI * clamp((x - UT.X0) / (UT.XI - UT.X0))));
  return 0.045 + 0.183 * Math.pow(clamp((x - UT.XI) / (UT.XT - UT.XI)), 1.35);
}
// outer tunnel wall: the inlet is narrow at the front, to clear the A-arms and wheels
export const outer = (x) => lerp(0.29, 0.4, smooth(clamp((x - UT.X0) / (UT.XI - UT.X0))));
export const diffRoof = (x) => 0.035 + 0.075 * Math.pow(clamp((x - UT.XD) / (UT.X1 - UT.XD)), 1.3);
const diffHalf = (x) => lerp(0.27, 0.29, (x - UT.XD) / (UT.X1 - UT.XD));

// Five pieces, following the split in the team's five-piece render: a venturi
// section on each side (inlet, tunnel and skirt), an outboard diffuser on each
// side, and the centre of the diffuser.
function buildUndertray(root) {
  const inlet = part("inlet"), venturi = part("venturi"), diffuser = part("diffuser");
  const strakes = part("strakes", COLORS.carbon.clone().offsetHSL(0, 0, 0.05));
  const floor = part("floor", COLORS.carbon.clone().offsetHSL(0, 0, 0.03), { metalness: 0.1, roughness: 0.75 });
  const { X0, XI, XT, XD, X1, ZI, FLOOR, SKIRT } = UT;
  for (const s of [-1, 1]) {
    const side = s < 0 ? "L" : "R";
    for (const [p, xa, xb, n] of [[inlet, X0, XI, 20], [venturi, XI, XT, 20]]) {
      const q = p.sub(side), X = (u) => lerp(xa, xb, u);
      q.add(surface((u, v) => { const x = X(u); return [x, roof(x) + 0.01 * Math.sin(Math.PI * v), s * lerp(ZI, outer(x), v)]; }, n, 8));   // roof
      q.add(surface((u, v) => { const x = X(u); return [x, lerp(SKIRT, roof(x), v), s * outer(x)]; }, n, 1));                               // outer wall
      q.add(surface((u, v) => { const x = X(u); return [x, lerp(FLOOR, Math.max(FLOOR, roof(x)), v), s * ZI]; }, n, 1));                    // inner wall
    }
    // skirt plate outboard of the tunnel, with the half-round vortex generator along its edge
    const sk = venturi.sub(side);
    sk.add(new THREE.BoxGeometry(0.755, 0.008, 0.15).translate(-0.0425, SKIRT, s * 0.475));
    sk.add(new THREE.CylinderGeometry(0.01, 0.01, 0.74, 10).rotateZ(Math.PI / 2).translate(-0.0425, SKIRT - 0.004, s * 0.542), false);
    const d = diffuser.sub(side);
    d.add(surface((u, v) => { const x = lerp(XD, X1, u); return [x, diffRoof(x), s * lerp(0.2, diffHalf(x), v)]; }, 14, 3));
    d.add(surface((u, v) => { const x = lerp(XD, X1, u); return [x, lerp(SKIRT, diffRoof(x), v), s * diffHalf(x)]; }, 14, 1));
    // strakes under the diffuser: two full, two partial on each side
    for (const [z, xa, xb, depth, key] of [[0.075, XD + 0.02, X1, 0.8, "C"], [0.125, 0.48, 0.66, 0.5, "C"], [0.17, XD + 0.02, X1, 0.8, "C"], [0.235, 0.42, 0.62, 0.5, side]]) {
      strakes.sub(key).add(surface((u, v) => {
        const x = lerp(xa, xb, u), top = diffRoof(x);
        return [x, lerp(lerp(top, 0.012, depth), top, v), s * z];
      }, 12, 1));
    }
  }
  diffuser.sub("C").add(surface((u, v) => { const x = lerp(XD, X1, u); return [x, diffRoof(x), lerp(-0.2, 0.2, v)]; }, 14, 2));
  floor.add(surface((u, v) => [lerp(X0, XD, u), FLOOR, lerp(-ZI, ZI, v)], 1, 1));
  const parts = { inlet, venturi, diffuser, strakes, floor };
  Object.values(parts).forEach((p) => root.add(p.group));
  return {
    parts,
    // e: 0 assembled, 1 the five pieces pulled apart along the directions they come off
    explode(e) {
      for (const [side, s] of [["L", -1], ["R", 1]]) {
        for (const p of [inlet, venturi]) p.sub(side).group.position.set(0, -0.06 * e, s * 0.26 * e);
        for (const g of [diffuser.sub(side).group, strakes.sub(side).group]) g.position.set(0.3 * e, -0.06 * e, s * 0.13 * e);
      }
      for (const g of [diffuser.sub("C").group, strakes.sub("C").group]) g.position.set(0.3 * e, -0.06 * e, 0);
    },
  };
}

// ---------- body ----------
// half cross-section, bottom centre to top centre, mirrored into a full ring
const ring = (x, half) => [...half, ...half.slice().reverse()].map(([z, y], i) => [typeof x === "function" ? x(y) : x, y, i < half.length ? z : -z]);
function loft(q, rings, angle = 24) {
  for (let j = 0; j < rings[0].length - 1; j++) {
    if (rings.every((r) => r[j].every((c, k) => Math.abs(c - r[j + 1][k]) < 1e-6))) continue;
    q.add(surface((u, v) => rings[Math.round(u * (rings.length - 1))][j + Math.round(v)], rings.length - 1, 1), true, angle);
  }
}
function cap(q, r) {
  const c = [0, 1, 2].map((k) => r.reduce((a, p) => a + p[k], 0) / r.length), pos = [];
  for (let i = 0; i < r.length; i++) pos.push(...c, ...r[i], ...r[(i + 1) % r.length]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  q.add(g, false);
}

export const NOSE = { XT: -1.565, XB: -1.24, TIP_Y: 0.264, TIP_W: 0.02 };   // 16 in long, tip 13 in high and 2 in wide
function noseGeo(q, tipY, tipW) {
  const rings = [];
  for (let i = 0; i <= 26; i++) {
    const u = Math.pow(i / 26, 1.7);
    const top = tipY + (0.39 - tipY) * Math.pow(u, 0.62), bot = tipY - (tipY - 0.1) * Math.pow(u, 0.5), h = top - bot, w = tipW + (0.16 - tipW) * Math.pow(u, 0.9);
    rings.push(ring(lerp(NOSE.XT, NOSE.XB, u), [[0, bot], [w * 0.8, bot], [w, bot + h * 0.14], [w, bot + h * 0.69], [w * 0.62, top], [0, top]]));
  }
  loft(q, rings, 30);
}

export const COVER = { X0: NOSE.XB, Y1: 0.525 };
const shoulder = (x) => lerp(0.3, 0.345, clamp((x - NOSE.XB) / 0.54));           // where the cover sits on the monocoque
const bodyHalf = (x) => lerp(0.16, 0.225, clamp((x - NOSE.XB) / 0.54));
export const coverTop = (u) => 0.39 + (COVER.Y1 - 0.39) * smooth(clamp((u - 0.1) / 0.82));
const slant = (y) => lerp(-0.7, -0.62, (y - 0.345) / (COVER.Y1 - 0.345));        // front face of the hoop section

function buildBody(root) {
  const mono = part("mono", new THREE.Color("#3f4346"), { metalness: 0.15, roughness: 0.5 });          // carbon monocoque
  const nose = part("nose", new THREE.Color("#4a4e51"), { metalness: 0.2, roughness: 0.36 });          // two-ply carbon
  const bolts = part("bolts", COLORS.steel, { metalness: 0.8, roughness: 0.3, edgeOpacity: 0.2 });
  const cover = part("cover", new THREE.Color("#4a4e51"), { metalness: 0.2, roughness: 0.36 });

  // front body: a tub with a flat deck, which the damper cover closes over
  const lower = (x, yb) => [[0, yb], [bodyHalf(x) * 0.82, yb], [bodyHalf(x), yb + 0.05], [bodyHalf(x), shoulder(x)], [bodyHalf(x) - 0.03, shoulder(x)], [0, shoulder(x)]];
  const front = [[-1.24, 0.1], [-1.2, 0.07], [-1.12, 0.045], [-0.9, UT.FLOOR + 0.002], [-0.7, UT.FLOOR + 0.002]].map(([x, yb]) => ring(x, lower(x, yb)));
  loft(mono, front); cap(mono, front[0]);
  // hoop section: rises from the deck to the top of the front hoop
  const hoopTop = [[0.225, 0.345], [0.13, COVER.Y1], [0, COVER.Y1]];
  loft(mono, [ring(slant, hoopTop), ring(-0.54, hoopTop)]);
  cap(mono, ring(slant, hoopTop)); cap(mono, ring(-0.54, hoopTop));
  loft(mono, [-0.7, -0.54].map((x) => ring(x, [[0, 0.032], [0.1845, 0.032], [0.225, 0.082], [0.225, 0.345]])));
  // cockpit: floor and sides only, open at the top
  const tub = [[-0.54, 0.225, 0.44, 0.17], [-0.42, 0.247, 0.42, 0.2], [-0.27, 0.25, 0.4, 0.215], [-0.1, 0.242, 0.385, 0.2], [0.0, 0.235, 0.375, 0.17]];
  const tubRing = ([x, w, y, wi], drop = 0) => ring(x, [[0, 0.032 + drop], [w * 0.82, 0.032 + drop], [w, 0.082 + drop], [w, y - 0.05], [wi + 0.015, y]]);
  loft(mono, tub.map((t) => tubRing(t)).map((r) => r.slice(0, 5)));
  loft(mono, tub.map((t) => tubRing(t)).map((r) => r.slice(5)));
  loft(mono, tub.map((t) => [[t[0], 0.032, -0.19], [t[0], 0.032, 0.19]]));
  // rear body, with a floor that lifts over the diffuser
  const rb = [[0.0, 0.235, 0.032, 0.375], [0.16, 0.225, 0.032, 0.36], [0.345, 0.205, 0.045, 0.346], [0.737, 0.195, 0.12, 0.34]];
  const rear = rb.map(([x, w, yb, yt]) => ring(x, [[0, yb], [w * 0.9, yb], [w, yb + 0.04], [w, yt - 0.05], [w - 0.05, yt], [0, yt]]));
  loft(mono, rear); cap(mono, rear[0]); cap(mono, rear[3]);
  // headrest and seat back
  mono.add(new THREE.BoxGeometry(0.05, 0.2, 0.16).rotateZ(-0.22).translate(0.15, 0.45, 0));

  noseGeo(nose, NOSE.TIP_Y, NOSE.TIP_W);
  // six fasteners along the rear edge; their exact positions are not documented
  for (const s of [-1, 1]) {
    for (const y of [0.17, 0.27]) bolts.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 14).rotateX(Math.PI / 2).translate(-1.258, y, s * 0.157));
    bolts.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 14).translate(-1.258, 0.391, s * 0.05));
  }

  // front damper cover: flush with the nosecone at the front and the hoop at the rear
  const rings = [];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28, yT = coverTop(u);
    const xAt = (y) => lerp(COVER.X0, slant(clamp(y, 0.345, COVER.Y1)), u);
    const xs = lerp(COVER.X0, -0.7, u), w = bodyHalf(xs), wt = lerp(0.1, 0.13, u), ys = shoulder(xs) + 0.001;
    const half = [[w, ys], [lerp(w, wt, 0.55), lerp(ys, yT, 0.62)], [wt, yT - 0.006], [wt * 0.55, yT], [0, yT]];
    rings.push(ring((y) => (y < ys + 0.002 ? xs : xAt(y)), half));
  }
  loft(cover, rings, 34);

  const parts = { mono, nose, bolts, cover };
  Object.values(parts).forEach((p) => root.add(p.group));
  return parts;
}

const tube = (q, pts, r, seg = 1) => {
  const c = pts.length === 2 ? new THREE.LineCurve3(V(...pts[0]), V(...pts[1])) : new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, "catmullrom", 0.3);
  q.add(new THREE.TubeGeometry(c, seg, r, 10, false), false);
};
// inverted wing section: leading edge at (x, y), trailing edge raised by angle
function foil(chord, thick, camber, angle, x, y, span, zc = 0) {
  const up = [], lo = [], N = 16;
  for (let i = 0; i <= N; i++) {
    const t = 0.5 - 0.5 * Math.cos(Math.PI * i / N), yc = -camber * 4 * t * (1 - t);
    const h = 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4);
    up.push([t, yc + h]); lo.push([t, yc - h]);
  }
  const pts = [...up, ...lo.reverse().slice(1, -1)].map(([a, b]) => new THREE.Vector2(chord * (a * Math.cos(angle) - b * Math.sin(angle)), chord * (a * Math.sin(angle) + b * Math.cos(angle))));
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: span, bevelEnabled: false, steps: 1 }).translate(x, y, zc - span / 2);
}
const plate = (pts, t, z) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: t, bevelEnabled: false }).translate(0, 0, z - t / 2);

const FA = -0.946, RA = 0.51, WR = 0.163, WZ = 0.445;    // axles, wheel radius, wheel centre plane

function buildRunning(root) {
  const wheels = part("wheels", new THREE.Color("#25282b"), { metalness: 0.05, roughness: 0.85, edgeOpacity: 0.35 });
  const rims = part("rims", COLORS.metal, { metalness: 0.5, roughness: 0.4 });
  const susp = part("susp", COLORS.steel, { metalness: 0.6, roughness: 0.35 });
  const hoop = part("hoop", COLORS.steel, { metalness: 0.5, roughness: 0.4 });
  const driver = part("driver", new THREE.Color("#c9cdcc"), { metalness: 0.1, roughness: 0.45 });     // helmet
  const dampers = part("dampers", COLORS.steel.clone().offsetHSL(0, 0, 0.06), { metalness: 0.6, roughness: 0.3 });
  const frontWing = part("frontWing", COLORS.carbon), rearWing = part("rearWing", COLORS.carbon);

  const prof = [[0.104, -0.05], [0.112, -0.06], [0.148, -0.062], [0.16, -0.05], [WR, -0.03], [WR, 0.03], [0.16, 0.05], [0.148, 0.062], [0.112, 0.06], [0.104, 0.05], [0.104, -0.05]];
  const tyre = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), 48).rotateX(Math.PI / 2);
  const disc = new THREE.Shape().absarc(0, 0, 0.105, 0, Math.PI * 2);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, d = Math.PI / 7 - 0.12, h = new THREE.Path();
    h.absarc(0, 0, 0.09, a - d, a + d, false); h.absarc(0, 0, 0.035, a + d * 0.55, a - d * 0.55, true); h.closePath();
    disc.holes.push(h);
  }
  const rim = new THREE.ExtrudeGeometry(disc, { depth: 0.014, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.007);
  const spin = [];
  for (const x of [FA, RA]) for (const s of [-1, 1]) {
    // each wheel is its own group centred on its axle, so it can roll
    const key = `${x === FA ? "F" : "R"}${s < 0 ? "L" : "R"}`, tw = wheels.sub(key), rw = rims.sub(key);
    for (const w of [tw, rw]) { w.group.position.set(x, WR, s * WZ); spin.push(w.group); }
    tw.add(tyre.clone());
    rw.add(rim.clone().translate(0, 0, s * 0.022));
    rw.add(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 20).rotateX(Math.PI / 2).translate(0, 0, s * -0.005));   // hub
    const f = x === FA, zb = f ? bodyHalf(x) : 0.2, zu = WZ - 0.045;
    // double A-arms, then a pushrod up to the damper rocker
    for (const dx of [-0.13, 0.13]) {
      tube(susp, [[x + dx, 0.27, s * zb], [x, 0.24, s * zu]], 0.0065);
      tube(susp, [[x + dx, f ? 0.12 : 0.16, s * (zb - (f ? 0.005 : 0))], [x, f ? 0.1 : 0.14, s * zu]], 0.0065);
    }
    tube(susp, [[x, f ? 0.11 : 0.15, s * (zu - 0.02)], f ? [-0.79, 0.325, s * 0.218] : [0.4, 0.33, s * 0.17]], 0.008);
  }

  // main roll hoop and braces
  tube(hoop, [[0.17, 0.36, -0.215], [0.17, 0.6, -0.2], [0.18, 0.8, -0.13], [0.185, 0.875, -0.05], [0.185, 0.875, 0.05], [0.18, 0.8, 0.13], [0.17, 0.6, 0.2], [0.17, 0.36, 0.215]], 0.0125, 48);
  for (const s of [-1, 1]) tube(hoop, [[0.18, 0.78, s * 0.14], [0.5, 0.33, s * 0.14]], 0.009);

  driver.add(new THREE.SphereGeometry(0.108, 32, 22).translate(0.03, 0.56, 0), false);

  // front dampers on the deck: lateral units meeting at the centre, with their reservoirs
  for (const [s, x] of [[-1, -0.815], [1, -0.765]]) {
    dampers.add(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 20).rotateX(Math.PI / 2).translate(x, 0.392, s * 0.085));
    dampers.add(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 14).rotateX(Math.PI / 2).translate(x, 0.392, s * 0.0), false);
    dampers.add(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 16).translate(x, 0.425, s * 0.07));
    dampers.add(new THREE.BoxGeometry(0.03, 0.05, 0.012).translate(x, 0.37, s * 0.145));
    dampers.add(new THREE.BoxGeometry(0.03, 0.05, 0.02).translate(x, 0.37, -s * 0.045));
  }

  // front wing: full-span main plane, outboard flaps, endplates, struts to the bulkhead
  frontWing.add(foil(0.22, 0.1, 0.05, 0.07, -1.46, 0.07, 1.04));
  for (const s of [-1, 1]) {
    frontWing.add(foil(0.11, 0.1, 0.06, 0.42, -1.25, 0.1, 0.3, s * 0.37));
    frontWing.add(foil(0.085, 0.1, 0.06, 0.75, -1.155, 0.155, 0.3, s * 0.37));
    frontWing.add(plate([[-1.5, 0.03], [-1.115, 0.03], [-1.115, 0.235], [-1.29, 0.235], [-1.5, 0.12]], 0.008, s * 0.524));
    frontWing.add(plate([[-1.32, 0.06], [-1.245, 0.06], [-1.205, 0.12], [-1.235, 0.12]], 0.008, s * 0.07));
  }
  // rear wing: main plane, three flaps, endplates and two swan struts
  rearWing.add(foil(0.3, 0.11, 0.06, 0.06, 0.5, 0.665, 0.72));
  rearWing.add(foil(0.13, 0.1, 0.06, 0.5, 0.78, 0.7, 0.72));
  rearWing.add(foil(0.11, 0.1, 0.06, 0.85, 0.87, 0.785, 0.72));
  rearWing.add(foil(0.1, 0.1, 0.06, 1.15, 0.92, 0.885, 0.72));
  for (const s of [-1, 1]) {
    rearWing.add(plate([[0.46, 0.56], [0.62, 0.46], [0.9, 0.46], [1.0, 0.56], [1.0, 1.0], [0.74, 1.0], [0.46, 0.78]], 0.008, s * 0.364));
    rearWing.add(plate([[0.5, 0.33], [0.7, 0.33], [0.72, 0.665], [0.64, 0.665]], 0.008, s * 0.1));
  }
  const parts = { wheels, rims, susp, hoop, driver, dampers, frontWing, rearWing };
  Object.values(parts).forEach((p) => root.add(p.group));
  // the car points toward -x: rolling without slip turns each wheel by distance / radius
  return { parts, roll(dist) { for (const g of spin) g.rotation.z = (dist / WR) % (Math.PI * 2); } };
}

export function buildCar(root) {
  const ut = buildUndertray(root);
  const body = buildBody(root), run = buildRunning(root);
  const parts = { ...ut.parts, ...body, ...run.parts };
  return {
    parts, roll: run.roll, WR, UTK: Object.keys(ut.parts), explodeUndertray: ut.explode, noseGeo,
    // nosecone forward, damper cover up, undertray down. The undertray's inner
    // walls sit tight against the monocoque, so its pieces ease outward first, then drop straight down past the wheels.
    separate(a) {
      const t = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
      ut.explode(0.16 * t(a / 0.3));
      this.offset({ nose: [-0.42 * a, 0.04 * a], cover: [-0.04 * a, 0.42 * a], ut: [0, -0.42 * t((a - 0.3) / 0.7)] });
    },
    // moves in scene units: e.g. { nose: [dx, dy], cover: [dx, dy], ut: [dx, dy] }
    offset({ nose = [0, 0], cover = [0, 0], ut: u = [0, 0] }) {
      parts.nose.group.position.set(nose[0], nose[1], 0); parts.bolts.group.position.copy(parts.nose.group.position);
      parts.cover.group.position.set(cover[0], cover[1], 0);
      for (const k in ut.parts) if (k !== "floor") parts[k].group.position.set(u[0], u[1], 0);
    },
  };
}

// The nosecone and damper-cover animations: the shared car, with one part that
// comes off. Each state gives highlight (hi), dim, offsets and extra visibility.
export function partScene(canvas, opts, { states, base, k = 1, focus, build, anchors }) {
  const h = host(canvas, opts, 30), car = buildCar(h.root), P = car.parts;
  const extra = build ? build(h.root, car) : {};
  const S = {};
  for (const n in states) {
    S[n] = { ...base, ...states[n] };
    S[n].cam = S[n].cam.map((c, i) => S[n].tgt[i] + (c - S[n].tgt[i]) * k);
  }
  return {
    states: S,
    apply(s) {
      h.look(s);
      car.offset(s);
      for (const n in P) {
        const f = focus.includes(n);
        P[n].set(f ? s.hi : n === "dampers" ? s.damp : 0, f ? 0 : n === "dampers" ? s.dim * (1 - s.damp) : s.dim, f ? 1 : s.car);
      }
      if (extra.apply) extra.apply(s);
    },
    inspect: () => ({ THREE, scene: h.st.scene, root: h.root, parts: P }),
    project(name) { return anchors[name] ? h.project(anchors[name](P)) : null; },
    resize: (w, hh, m) => h.st.resize(w, hh, m),
    render: () => h.st.render(),
    dispose: () => h.st.dispose(),
  };
}
