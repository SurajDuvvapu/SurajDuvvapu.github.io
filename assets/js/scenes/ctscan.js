// CT void segmentation story, drawn in 2D from the study's own images.
// Nothing here is generated data: the slices and segmentations are the real
// figures from the write-up. The stack offset, wipes and labels are added
// for this page.
const SRC = {
  raw: "ct-slice-raw.png", proc: "ct-slice-processed.png", three: "segmentation-artifacts.png",
  four: "segmentation-improved.png", final: "final-segmentation-slice.png", vol: "delamination-3d.png",
};
const ACCENT = "#D87943";               // signal orange

function load(src) {
  return new Promise((res, rej) => { const im = new Image(); im.decoding = "async"; im.onload = () => res(im); im.onerror = rej; im.src = src; });
}

export async function create(canvas, { mobile }) {
  const base = new URL("../../baur-research/", import.meta.url);
  const entries = await Promise.all(Object.entries(SRC).map(async ([k, f]) => [k, await load(new URL(f, base).href)]));
  const img = Object.fromEntries(entries);
  const ctx = canvas.getContext("2d");
  let W = 1, H = 1, dpr = 1, isMobile = mobile, box = { x: 0, y: 0, w: 1, h: 1 };
  const rects = {};

  // fit an image inside the stage box; strips are held to the box width
  function fit(im, scale = 1) {
    const r = im.width / im.height;
    let w = box.w * scale, h = w / r;
    if (h > box.h * scale) { h = box.h * scale; w = h * r; }
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
  }
  function draw(im, a, rect) {
    if (a <= 0.004) return;
    ctx.globalAlpha = a;
    ctx.drawImage(im, rect.x, rect.y, rect.w, rect.h);
    ctx.globalAlpha = 1;
  }
  function frameLine(rect, a) {
    ctx.globalAlpha = a * 0.5; ctx.strokeStyle = "rgba(239,233,222,0.25)"; ctx.lineWidth = 1;
    ctx.strokeRect(rect.x - 0.5, rect.y - 0.5, rect.w + 1, rect.h + 1); ctx.globalAlpha = 1;
  }
  // reveal `top` over `under` from the left up to fraction t, with a divider
  function wipe(under, top, t, a, scale) {
    const r = fit(under, scale), r2 = fit(top, scale);
    // both images are shown at one size so the wipe lines up
    const rr = { x: Math.min(r.x, r2.x), y: r.y, w: Math.max(r.w, r2.w), h: r.h };
    const rt = { x: rr.x, y: rr.y, w: rr.w, h: rr.w / (top.width / top.height) };
    rt.y = rr.y + (rr.h - rt.h) / 2;
    draw(under, a, rr);
    if (t > 0.002) {
      ctx.save(); ctx.beginPath(); ctx.rect(rr.x, rr.y - 40, rr.w * t, rr.h + 80); ctx.clip();
      ctx.fillStyle = "#111b23"; ctx.globalAlpha = a; ctx.fillRect(rt.x, Math.min(rr.y, rt.y), rr.w, Math.max(rr.h, rt.h)); ctx.globalAlpha = 1;
      draw(top, a, rt); ctx.restore();
      if (t < 0.998) { ctx.globalAlpha = a; ctx.fillStyle = ACCENT; ctx.fillRect(rr.x + rr.w * t - 1, rr.y - 16, 2, rr.h + 32); ctx.globalAlpha = 1; }
    }
    frameLine(rr, a);
    return { rr, t };
  }

  const st0 = { raw: 0, stack: 0, proc: 0, three: 0, four: 0, seg: 0, fin: 0, vol: 0, zoom: 1 };
  const S = (o) => Object.assign({}, st0, o);
  const states = {
    raw: S({ raw: 1, stack: 1 }),
    proc: S({ proc: 1 }),
    three: S({ three: 1, four: 0 }),
    four: S({ three: 1, four: 1 }),
    unet: S({ seg: 1, fin: 1 }),
    volume: S({ vol: 1 }),
  };

  return {
    states,
    apply(s) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const k in rects) delete rects[k];
      if (s.raw > 0.004) {
        const r = fit(img.raw, 0.82);
        // a few offset ghosts suggest the stack of 800 to 1,200 slices behind the one shown
        for (let i = 4; i >= 1; i--) {
          const o = i * 14 * s.stack;
          ctx.globalAlpha = s.raw * 0.16 * (1 - i / 6); ctx.fillStyle = "#2c3237";
          ctx.fillRect(r.x + o, r.y - o, r.w, r.h);
          ctx.strokeStyle = "rgba(239,233,222,0.18)"; ctx.strokeRect(r.x + o + 0.5, r.y - o + 0.5, r.w - 1, r.h - 1);
        }
        ctx.globalAlpha = 1; draw(img.raw, s.raw, r); frameLine(r, s.raw);
        rects.raw = r;
      }
      if (s.proc > 0.004) { const r = fit(img.proc, 1); draw(img.proc, s.proc, r); frameLine(r, s.proc); rects.proc = r; }
      if (s.three > 0.004) { const w = wipe(img.three, img.four, s.four, s.three, 1); rects.seg = w.rr; rects.segT = w.t; }
      if (s.seg > 0.004) {
        const w = wipe(img.proc, img.final, s.fin, s.seg, 1); rects.fin = w.rr; rects.finT = w.t;
      }
      if (s.vol > 0.004) { const r = fit(img.vol, 0.94); draw(img.vol, s.vol, r); rects.vol = r; }
    },
    project(name) {
      const R = rects;
      const p = (x, y, ok) => ({ x, y, visible: !!ok });
      switch (name) {
        case "stack": return R.raw ? p(R.raw.x + R.raw.w * 0.62, R.raw.y - 56, true) : null;
        case "slice": return R.raw ? p(R.raw.x + 12, R.raw.y + R.raw.h - 24, true) : null;
        case "proc": return R.proc ? p(R.proc.x + 8, R.proc.y - 26, true) : null;
        case "three": return R.seg ? p(R.seg.x + R.seg.w - 150, R.seg.y - 34, R.segT < 0.6) : null;
        case "four": return R.seg ? p(R.seg.x + 8, R.seg.y - 34, R.segT > 0.4) : null;
        case "fin": return R.fin ? p(R.fin.x + 8, R.fin.y - 34, R.finT > 0.4) : null;
        case "vol": return R.vol ? p(R.vol.x + R.vol.w * 0.5, R.vol.y + 8, true) : null;
      }
      return null;
    },
    resize(w, h, m) {
      W = w; H = h; isMobile = m; dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      if (isMobile) box = { x: 20, y: 64, w: w - 40, h: h - 112 };
      else {
        const right = Math.max(32, (window.innerWidth - 1200) / 2 + 32);   // line up with the page margin
        box = { x: 104, y: h * 0.16, w: Math.max(100, w - right - 104), h: h * 0.66 };   // clear of the canvas edge fade
      }
    },
    render() {},
    dispose() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); },
  };
}
