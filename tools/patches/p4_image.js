/** the round profile picture; fx: 'wrong' = wrong colours, 'ghost' = printed twice with an offset */
export function drawFace(c, cx, cy, R, img, fx) {
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
  if (img) {
    const iw = img.width || 1, ih = img.height || 1, s = Math.max(2 * R / iw, 2 * R / ih);
    if (fx === 'wrong') c.filter = 'hue-rotate(150deg) saturate(1.8) contrast(1.1)';
    c.drawImage(img, cx - iw * s / 2, cy - ih * s / 2, iw * s, ih * s);
    c.filter = 'none';
    if (fx === 'ghost') { c.globalAlpha = 0.45; c.drawImage(img, cx - iw * s / 2 + R * 0.22, cy - ih * s / 2 + R * 0.1, iw * s, ih * s); c.globalAlpha = 1; }
  } else { c.fillStyle = '#888'; c.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
  c.restore();
}
export const METHODS = ['spiral', 'matrix', 'laser', 'inkjet', 'spray', 'type'];
/**
 * The profile picture, printed by one of six heads:
 *  spiral = pen plotter, spiral from the outside in      matrix = needle printer, line by line in dots
 *  laser  = laser, thin lines from top to bottom          inkjet = wide bands, left-right
 *  spray  = airbrush, sweeps round like a clock hand      type   = typewriter head, square block after block
 */
export function stepImage(page, cx, cy, R, img, method = 'spiral', full = false, fx = null) {
  const box = { x: cx - R - 14, y: cy - R - 14, w: 2 * R + 28, h: 2 * R + 28 };
  const face = c => drawFace(c, cx, cy, R, img, fx);
  let draw = face, timeAt, path = [], dur;
  const big = full ? 1.25 : 1;
  const zig = (rowH) => {        // rows across the circle, left-right then right-left
    const rows = Math.ceil(2 * R / rowH), pts = [];
    const halfAt = r => Math.sqrt(Math.max(0, R * R - (rowH * (r + 0.5) - R) ** 2)) + 6;
    for (let r = 0; r < rows; r++) { const y = cy - R + rowH * (r + 0.5), half = halfAt(r); if (r % 2 === 0) pts.push([cx - half, y], [cx + half, y]); else pts.push([cx + half, y], [cx - half, y]); }
    const t = (x, y) => { const r = Math.max(0, Math.min(rows - 1, Math.floor((y - (cy - R)) / rowH))), half = halfAt(r); let f = Math.max(0, Math.min(1, (x - (cx - half)) / (2 * half))); if (r % 2) f = 1 - f; return (r + f) / rows; };
    return { rows, pts, t };
  };
  if (method === 'matrix') {
    const g = full ? 9 : 7, z = zig(g * 2);
    draw = c => { face(c); const d = canvas(g, g), k = d.getContext('2d'); k.fillStyle = '#000'; k.beginPath(); k.arc(g / 2, g / 2, g * 0.43, 0, TAU); k.fill(); c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = c.createPattern(d, 'repeat'); c.fillRect(box.x, box.y, box.w, box.h); c.restore(); };
    timeAt = z.t; path = z.pts; dur = z.rows * 0.14 * big;
  } else if (method === 'laser') {
    const z = zig(full ? 10 : 8);
    draw = c => { face(c); c.save(); c.strokeStyle = 'rgba(70,30,10,0.55)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R - 1, 0, TAU); c.stroke(); c.restore(); };
    timeAt = z.t; path = z.pts; dur = z.rows * 0.075 * big;
  } else if (method === 'inkjet') {
    const z = zig(full ? 60 : 44);
    timeAt = z.t; path = z.pts; dur = z.rows * 0.36 * big;
  } else if (method === 'spray') {
    let seed = (cx * 7 + cy * 13) | 0; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const dots = []; for (let i = 0; i < (full ? 520 : 260); i++) { const a = rnd() * TAU, r = R + rnd() * rnd() * 13; dots.push([cx + r * Math.cos(a), cy + r * Math.sin(a), 0.6 + rnd() * 1.6, Math.floor(rnd() * 4)]); }
    draw = c => { face(c); const cols = ['#00a5e0', '#e0167a', '#f5d000', '#333']; for (const [x, y, r, k] of dots) { c.fillStyle = cols[k]; c.globalAlpha = 0.55; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1; };
    timeAt = (x, y) => { let a = Math.atan2(y - cy, x - cx) + Math.PI / 2; if (a < 0) a += TAU; return a / TAU; };
    for (let i = 0; i <= 80; i++) { const a = -Math.PI / 2 + TAU * i / 80; path.push([cx + R * 0.55 * Math.cos(a), cy + R * 0.55 * Math.sin(a)]); }
    dur = 2.9 * big;
  } else if (method === 'type') {
    const n = full ? 9 : 7, cs = 2 * R / n, order = [];
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const col = r % 2 ? n - 1 - q : q, x = cx - R + cs * (col + 0.5), y = cy - R + cs * (r + 0.5); if (Math.hypot(x - cx, y - cy) < R + cs * 0.6) order.push([col, r, x, y]); }
    const idx = new Map(order.map((o, i) => [o[0] + ',' + o[1], i]));
    timeAt = (x, y) => { const col = Math.max(0, Math.min(n - 1, Math.floor((x - (cx - R)) / cs))), r = Math.max(0, Math.min(n - 1, Math.floor((y - (cy - R)) / cs))); return (idx.get(col + ',' + r) ?? order.length - 1) / order.length; };
    path = order.map(o => [o[2], o[3]]); dur = order.length * 0.085;
    draw = c => { face(c); c.save(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 1; i < n; i++) { c.moveTo(cx - R + cs * i, cy - R); c.lineTo(cx - R + cs * i, cy + R); c.moveTo(cx - R, cy - R + cs * i); c.lineTo(cx + R, cy - R + cs * i); } c.stroke(); c.restore(); };
  } else {
    // spiral: a thick line of ink, so the picture is finished quickly
    const pitch = full ? 17 : 13, turns = R / pitch, phiEnd = TAU * turns, S = Math.PI * R * R / pitch;
    const sOf = phi => (R * phi - pitch * phi * phi / (2 * TAU)) / S;
    timeAt = (x, y) => {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = Math.hypot(dx, dy);
      let th = Math.atan2(dy, dx); if (th < 0) th += TAU;
      const tn = th / TAU, n = Math.round((R - r) / pitch - tn);
      return sOf(Math.max(0, Math.min(phiEnd, TAU * (n + tn))));
    };
    for (let phi = 0; phi <= phiEnd; phi += 0.06) { const r = R - pitch * phi / TAU; path.push([cx + r * Math.cos(phi), cy + r * Math.sin(phi)]); }
    dur = S / SPEED.spiral * big;
  }
  const st = stepPixels(page, box, draw, timeAt, path, dur, 'image');
  st.method = method; st.center = [cx, cy]; st.R = R;
  return st;
}

/** things that are simply there at once (burn marks, soot): no print step, visible immediately */
export function markNow(page, box, draw) {
  const x0 = Math.max(0, Math.floor(box.x)), y0 = Math.max(0, Math.floor(box.y)), w = Math.min(PW - x0, Math.ceil(box.w)), h = Math.min(PH - y0, Math.ceil(box.h));
  if (w <= 0 || h <= 0) return;
  const tmp = canvas(w, h), c = tmp.getContext('2d', { willReadFrequently: true }); c.translate(-x0, -y0); draw(c);
  const a = c.getImageData(0, 0, w, h).data, img = page.tctx.getImageData(x0, y0, w, h), d = img.data;
  for (let k = 0; k < a.length; k += 4) if (a[k + 3] > 3 && d[k] === 255) { d[k] = 0; d[k + 1] = 0; d[k + 2] = 0; }
  page.tctx.putImageData(img, x0, y0); page.ictx.drawImage(tmp, x0, y0); page.version++;
}
/** a failed print: everything in the box that is not printed yet will never be printed */
export function voidUnprinted(page, box, curId, frac) {
  const x0 = Math.max(0, Math.floor(box.x)), y0 = Math.max(0, Math.floor(box.y)), w = Math.min(PW - x0, Math.ceil(box.w)), h = Math.min(PH - y0, Math.ceil(box.h));
  const img = page.tctx.getImageData(x0, y0, w, h), d = img.data, lim = frac * 65535;
  for (let k = 0; k < d.length; k += 4) { const id = d[k]; if (id === 255) continue; if (id > curId || (id === curId && d[k + 1] * 256 + d[k + 2] > lim)) d[k] = 255; }
  page.tctx.putImageData(img, x0, y0); page.version++;
}
/** marks left by a visitor on its way (paws, frog feet ...): pts = [[x, y, u 0..1, angle]], mark(k, i) draws one at 0,0 */
export function stepMarks(page, pts, mark, dur = 3, pad = 46) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const box = { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + 2 * pad, h: Math.max(...ys) - Math.min(...ys) + 2 * pad };
  const s = stepPixels(page, box, k => { pts.forEach((p, i) => { k.save(); k.translate(p[0], p[1]); k.rotate(p[3] || 0); mark(k, i); k.restore(); }); },
    (x, y) => { let best = 0, bd = 1e9; for (const p of pts) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = p[2]; } } return best; }, [[pts[0][0], pts[0][1]], [pts.at(-1)[0], pts.at(-1)[1]]], dur, 'marks');
  page.version++;
  return s;
}

