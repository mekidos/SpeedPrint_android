// What ends up on the paper. Every page has two pictures of the same size:
//  - "ink":  how the finished page looks (profile pictures, frames, names, stamps)
//  - "time": for every inked pixel WHEN it gets printed. Red = number of the print step (1..254), green/blue =
//            position inside that step (0..65535). 255 in red = never (paper stays blank there).
// The paper shader shows a pixel as soon as the printer's progress has passed its time, so the picture
// appears exactly where the print head is. The head follows the same paths that wrote the time picture.

export const PW = 1024, PH = 1448;          // page size in pixels (about A4)
const TAU = Math.PI * 2;

// speeds at x1, in page pixels per second
export const SPEED = { spiral: 2100, stroke: 1100, fast: 2600, raster: 950, ring: 1200 };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export function createPage(kind = 'normal') {
  const ink = canvas(PW, PH), time = canvas(PW, PH);
  const tctx = time.getContext('2d', { willReadFrequently: true });
  tctx.fillStyle = 'rgb(255,0,0)'; tctx.fillRect(0, 0, PW, PH);
  return { ink, time, ictx: ink.getContext('2d'), tctx, nextId: 1, kind, cells: [null, null, null, null], full: false, version: 0 };
}

// ---------------- low level: write one print step ----------------
export const tcol = (id, t) => { const v = Math.max(0, Math.min(65535, Math.round(t * 65535))); return `rgb(${id},${v >> 8},${v & 255})`; };
export function cumLen(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }

/**
 * Several lines in one step are drawn one AFTER the other by the same head, which travels (without ink) from the
 * end of one line to the start of the next. Returns the head path (all lines joined), its total length and for every
 * line the distance the head has already travelled when it starts that line (the time of a pixel = distance / total).
 */
export function strokeTimeline(lines) {
  const valid = lines.filter(l => l.length >= 2);
  if (!valid.length) return { valid, path: lines[0] || [], total: 0, starts: [] };
  const path = [], starts = []; let travelled = 0;
  valid.forEach((pts, i) => {
    if (i > 0) { const a = path[path.length - 1], b = pts[0]; travelled += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    starts.push(travelled);
    travelled += cumLen(pts).at(-1);
    for (const p of pts) path.push(p);
  });
  return { valid, path: valid.length === 1 ? valid[0] : path, total: travelled, starts };
}

/** one or more lines drawn by the head, one after the other. style: {color, width, dash} */
export function stepStroke(page, lines, style, speed = SPEED.stroke) {
  const id = page.nextId++;
  const { ictx, tctx } = page;
  const tl = strokeTimeline(lines), T = tl.total || 1;
  for (const [li, pts] of tl.valid.entries()) {
    ictx.save();
    ictx.strokeStyle = style.color; ictx.lineWidth = style.width * 1.18; ictx.lineCap = 'round'; ictx.lineJoin = 'round';
    if (style.dash) ictx.setLineDash(style.dash);
    ictx.beginPath(); ictx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ictx.lineTo(p[0], p[1]); ictx.stroke();
    ictx.restore();
    // time: drawn on a scratch canvas; only fully covered pixels are taken over (edge pixels of a line are
    // blended by the browser and would carry wrong values)
    const c = cumLen(pts), pad = style.width + 8;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
    const w = Math.min(PW, Math.ceil(Math.max(...xs) + pad)) - x0, h = Math.min(PH, Math.ceil(Math.max(...ys) + pad)) - y0;
    if (w <= 0 || h <= 0) continue;
    const tmp = canvas(w, h), k = tmp.getContext('2d', { willReadFrequently: true });
    k.translate(-x0, -y0); k.lineWidth = style.width + 7; k.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      k.strokeStyle = tcol(id, (tl.starts[li] + c[i - 1]) / T);
      k.beginPath(); k.moveTo(pts[i - 1][0], pts[i - 1][1]); k.lineTo(pts[i][0], pts[i][1]); k.stroke();
    }
    const src = k.getImageData(0, 0, w, h).data, img = tctx.getImageData(x0, y0, w, h), d = img.data;
    for (let j = 0; j < src.length; j += 4) if (src[j + 3] === 255 && Math.abs(src[j] - id) <= 2) { d[j] = id; d[j + 1] = src[j + 1]; d[j + 2] = src[j + 2]; }
    tctx.putImageData(img, x0, y0);
  }
  return { id, kind: 'path', path: tl.path, dur: Math.max(0.25, tl.total / speed) };
}

/** something drawn on a scratch canvas (box x, y, w, h); timeAt(px, py) gives the moment 0..1 per pixel */
export function stepPixels(page, box, draw, timeAt, path, dur, kind = 'path') {
  const id = page.nextId++;
  const x0 = Math.max(0, Math.floor(box.x)), y0 = Math.max(0, Math.floor(box.y));
  const w = Math.min(PW - x0, Math.ceil(box.w + box.x - x0)), h = Math.min(PH - y0, Math.ceil(box.h + box.y - y0));
  const tmp = canvas(w, h), c = tmp.getContext('2d', { willReadFrequently: true });
  c.translate(-x0, -y0); draw(c);
  const a = c.getImageData(0, 0, w, h).data;
  const img = page.tctx.getImageData(x0, y0, w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    if (a[k + 3] < 4) continue;
    const v = Math.max(0, Math.min(65535, Math.round(timeAt(x0 + x, y0 + y) * 65535)));
    d[k] = id; d[k + 1] = v >> 8; d[k + 2] = v & 255; d[k + 3] = 255;
  }
  page.tctx.putImageData(img, x0, y0);
  page.ictx.drawImage(tmp, x0, y0);
  return { id, kind, path, dur };
}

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
    draw = c => { face(c); const d = canvas(g, g), k = d.getContext('2d'); k.fillStyle = '#000'; k.beginPath(); k.arc(g / 2, g / 2, g * 0.56, 0, TAU); k.fill(); c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = c.createPattern(d, 'repeat'); c.fillRect(box.x, box.y, box.w, box.h); c.restore(); };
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

/** text and small pictures: the head goes over the box line by line (left-right, right-left, ...) */
export function stepRaster(page, box, draw, rows, speed = SPEED.raster) {
  rows = Math.max(1, rows || Math.round(box.h / 26));
  const rh = box.h / rows, path = [];
  for (let r = 0; r < rows; r++) {
    const y = box.y + rh * (r + 0.5);
    if (r % 2 === 0) path.push([box.x, y], [box.x + box.w, y]); else path.push([box.x + box.w, y], [box.x, y]);
  }
  const timeAt = (x, y) => {
    const r = Math.max(0, Math.min(rows - 1, Math.floor((y - box.y) / rh)));
    let f = Math.max(0, Math.min(1, (x - box.x) / box.w)); if (r % 2) f = 1 - f;
    return (r + f) / rows;
  };
  return stepPixels(page, box, draw, timeAt, path, rows * box.w / speed);
}

/** something that appears at once ("pops up"), e.g. small ornaments, stamps, paw prints */
export function stepEvent(page, box, draw, kind = 'pop', at = null, dur = 0.22) {
  return stepPixels(page, box, draw, () => 0.5, [at || [box.x + box.w / 2, box.y + box.h / 2]], dur, kind);
}
/** small ornament: the head draws it line by line (nothing ever appears by itself) */
export function stepPop(page, box, draw) {
  const rows = Math.max(3, Math.round(box.h / 12));
  return stepRaster(page, box, draw, rows);
}

// ---------------- shapes ----------------
/** rounded rectangle as a line, clockwise, starting where the top edge begins */
export function roundRect(x, y, w, h, r, step = 6) {
  const pts = [];
  const line = (x1, y1, x2, y2) => { const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step)); for (let i = 0; i < n; i++) pts.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]); };
  const arc = (cx, cy, a0) => { const n = Math.max(2, Math.ceil(r * Math.PI / 2 / step)); for (let i = 0; i < n; i++) { const a = a0 + Math.PI / 2 * i / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  line(x + r, y, x + w - r, y); arc(x + w - r, y + r, -Math.PI / 2);
  line(x + w, y + r, x + w, y + h - r); arc(x + w - r, y + h - r, 0);
  line(x + w - r, y + h, x + r, y + h); arc(x + r, y + h - r, Math.PI / 2);
  line(x, y + h - r, x, y + r); arc(x + r, y + r, Math.PI);
  pts.push([x + r, y]);
  return pts;
}
/** piece of a closed line between two lengths (may wrap around) */
export function subPath(pts, a, b) {
  const c = cumLen(pts), L = c.at(-1), out = [];
  const at = s => { s = ((s % L) + L) % L; let i = 1; while (i < c.length - 1 && c[i] < s) i++; const f = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; };
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / 5));
  for (let i = 0; i <= n; i++) out.push(at(a + (b - a) * i / n));
  return out;
}
export function circlePts(cx, cy, r, a0 = -Math.PI / 2, dir = 1) { const out = [], n = Math.ceil(r * TAU / 5); for (let i = 0; i <= n; i++) { const a = a0 + dir * TAU * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return out; }
export function heartPts(cx, cy, s, rot = 0) {
  const out = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90 * TAU, x = 16 * Math.sin(t) ** 3, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    out.push([cx + (x * Math.cos(rot) - y * Math.sin(rot)) * s / 16, cy + (x * Math.sin(rot) + y * Math.cos(rot)) * s / 16]);
  }
  return out;
}
/** a curl like on old certificates: starts at (x, y) going in direction a0 and winds inwards */
export function curlPts(x, y, a0, size, dir = 1, turns = 1.6) {
  const out = []; let px = x, py = y, a = a0;
  const n = 120;
  for (let i = 0; i <= n; i++) {
    const u = i / n, seg = size * 0.05 * Math.pow(1 - u, 1.2) + 0.4;
    out.push([px, py]);
    a += dir * TAU * turns / n * (0.4 + 1.6 * u);
    px += Math.cos(a) * seg; py += Math.sin(a) * seg;
  }
  return out;
}
export function vinePts(x1, y1, x2, y2, amp, waves) {
  const out = [], L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, n = Math.ceil(L / 5);
  for (let i = 0; i <= n; i++) { const u = i / n, s = Math.sin(u * waves * TAU) * amp; out.push([x1 + (x2 - x1) * u + nx * s, y1 + (y2 - y1) * u + ny * s]); }
  return out;
}

// ---------------- names ----------------
export function fitText(c, text, font, size, maxW) {
  let s = size; c.font = font(s);
  while (s > 14 && c.measureText(text).width > maxW) { s -= 2; c.font = font(s); }
  let t = text;
  if (c.measureText(t).width > maxW) { while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1); t += '…'; }
  return { t, s };
}
export const NAME_FONT = s => `italic 700 ${s}px Georgia, "Palatino Linotype", serif`;
export const EMOJI_FONT = s => `${s}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
export function drawDeco(c, ch, x, y, size, mirror) {
  c.save(); c.translate(x, y); if (mirror) c.scale(-1, 1);
  c.font = EMOJI_FONT(size); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 0, 0); c.restore();
}

// ---------------- styles ----------------
export const INK = '#2b211c', NAME_INK = '#5b1426', GOLD = '#a8761c', ROSE = '#9b2340';
export function holoGradient(c, x, y, w, h) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  ['#ff3b8d', '#ffb13b', '#f7f03a', '#3bff9a', '#3bc7ff', '#9a5bff', '#ff3b8d'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  return g;
}

/**
 * Lays out one print and writes all its steps onto the page. Returns the list of steps in printing order.
 * p: { name, img, variant 1..5, full (whole page), gift, giftName, stampText, isNew, special: null|'ticket'|'holo'|'cat'|'gold', number }
 */
/** collage page: one bigger print at the top, two smaller ones below, sizes and positions vary a little */
export function collageCells() {
  const r = (a, b) => a + Math.random() * (b - a);
  const bw = r(600, 700), bh = r(735, 790), sw = r(420, 475), sh = Math.min(r(590, 640), PH - bh - 30);
  const by = r(8, 22), sy = by + bh + r(4, 20);
  return [
    { x0: (PW - bw) / 2 + r(-50, 50), y0: by, w: bw, h: bh, ang: r(-0.035, 0.035) },
    { x0: r(14, 48), y0: sy + r(0, 18), w: sw, h: sh, ang: -r(0.04, 0.09) },
    { x0: PW - sw - r(14, 48), y0: sy + r(0, 18), w: sw, h: sh, ang: r(0.04, 0.09) }
  ].map(c => ({ ...c, h: Math.min(c.h, PH - c.y0 - 8) }));
}
/** a print in a free cell, turned by cell.ang around its middle: laid out on a scratch page, then turned onto the page */
export function layoutTilted(page, cell, p) {
  const ang = cell.ang || 0, mx = cell.x0 + cell.w / 2, my = cell.y0 + cell.h / 2;
  const tmp = createPage(page.kind); tmp.nextId = page.nextId;
  const lay = layoutPrint(tmp, cell, p);
  page.nextId = tmp.nextId;
  // time picture: blank pixels become transparent so they do not cover what is already on the page;
  // turned without smoothing, so every pixel keeps its exact moment
  const img = tmp.tctx.getImageData(0, 0, PW, PH), d = img.data;
  for (let k = 0; k < d.length; k += 4) d[k + 3] = d[k] === 255 ? 0 : 255;
  tmp.tctx.putImageData(img, 0, 0);
  for (const [ctx, src, smooth] of [[page.tctx, tmp.time, false], [page.ictx, tmp.ink, true]]) {
    ctx.save(); ctx.imageSmoothingEnabled = smooth;
    ctx.translate(mx, my); ctx.rotate(ang); ctx.translate(-mx, -my); ctx.drawImage(src, 0, 0); ctx.restore();
  }
  page.version++;
  const c = Math.cos(ang), s = Math.sin(ang);
  const tr = q => { const dx = q[0] - mx, dy = q[1] - my; return [mx + dx * c - dy * s, my + dx * s + dy * c]; };
  for (const st of lay.steps) {
    if (st.path) st.path = st.path.map(tr);
    if (st.center) st.center = tr(st.center);
  }
  const b = lay.box, cs = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(tr);
  const xs = cs.map(q => q[0]), ys = cs.map(q => q[1]);
  lay.box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  lay.center = tr(lay.center);
  return lay;
}
export function layoutPrint(page, cell, p) {
  const free = cell && typeof cell === 'object';     // free cell { x0, y0, w, h } (collage layout)
  const full = !free && cell < 0;
  const x0 = free ? cell.x0 : full ? 0 : (cell % 2) * PW / 2, y0 = free ? cell.y0 : full ? 0 : Math.floor(cell / 2) * PH / 2;
  const w = free ? cell.w : full ? PW : PW / 2, h = free ? cell.h : full ? PH : PH / 2;
  const sc = free ? Math.min(1.35, w / (PW / 2)) : 1;
  const m = full ? 56 : 22;
  const fx = x0 + m, fy = y0 + m, fw = w - 2 * m, fh = h - 2 * m, fr = full ? 46 : 26;
  const cx = x0 + w / 2, cy = y0 + h * (full ? 0.40 : 0.40), R = full ? 310 : w * 0.34;
  const special = p.special || null;
  const gold = special === 'gold' || special === 'premium', ticket = special === 'ticket', holo = special === 'holo';
  const lineCol = gold || ticket ? GOLD : full ? ROSE : INK;
  const steps = [];
  const deco = (hash(p.uid || p.name) & 1) ? '\u{1F339}' : '❤️';

  // frame line (closed)
  const frame = ticket ? ticketPts(fx, fy, fw, fh, full ? 70 : 34) : roundRect(fx, fy, fw, fh, fr);
  const frameStyle = { color: holo ? null : lineCol, width: full ? 10 : 8 };
  if (holo) frameStyle.color = holoGradient(page.ictx, fx, fy, fw, fh);
  const inner = full ? roundRect(fx + 16, fy + 16, fw - 32, fh - 32, fr - 12) : null;
  const innerStyle = { color: frameStyle.color, width: 4 };

  // the name line (with ornaments), as one or two steps
  const nameY = y0 + h * (full ? 0.775 : 0.815);
  const nameSize = full ? 96 : Math.round(62 * sc);
  const nameStep = (withDeco) => {
    const c = page.ictx; c.save();
    const decoSize = Math.round(nameSize * 0.95), gap = decoSize * 0.85;
    const { t, s } = fitText(c, p.name, NAME_FONT, nameSize, fw - 2 * gap - 40);
    c.font = NAME_FONT(s); const tw = c.measureText(t).width; c.restore();
    const bw = tw + (withDeco ? 2 * gap + decoSize * 0.6 : 0) + 20, bh = s * 1.5;
    const box = { x: cx - bw / 2, y: nameY - bh / 2, w: bw, h: bh };
    const draw = k => {
      k.font = NAME_FONT(s); k.textAlign = 'center'; k.textBaseline = 'middle';
      k.fillStyle = holo ? holoGradient(k, box.x, box.y, box.w, box.h) : gold || ticket ? GOLD : NAME_INK; k.fillText(t, cx, nameY + s * 0.04);
      if (withDeco) { drawDeco(k, deco, cx - tw / 2 - gap * 0.75, nameY, decoSize, false); drawDeco(k, deco, cx + tw / 2 + gap * 0.75, nameY, decoSize, true); }
    };
    return { box, draw, tw, s, gap, decoSize };
  };
  const nameRaster = () => { const n = nameStep(true); return stepRaster(page, n.box, n.draw, full ? 6 : 4); };
  const nameThenPops = () => {
    const n = nameStep(false);
    const out = [stepRaster(page, n.box, n.draw, full ? 6 : 4)];
    for (const side of [-1, 1]) {
      const x = cx + side * (n.tw / 2 + n.gap * 0.75), sz = n.decoSize;
      out.push(stepPop(page, { x: x - sz * 0.7, y: nameY - sz * 0.7, w: sz * 1.4, h: sz * 1.4 }, k => drawDeco(k, deco, x, nameY, sz, side > 0), 'pop', [x, nameY], 0.35));
    }
    return out;
  };
  const extraText = () => {      // second line on whole-page prints
    if (!full) return [];
    const line = special === 'gold' ? `PRINT No. ${p.number || 100}` : p.gift ? 'THANK YOU FOR THE ' + String(p.giftName || 'GIFT').toUpperCase() : '';
    if (!line) return [];
    const y = y0 + h * 0.845, s = 34, c = page.ictx; c.save(); c.font = `600 ${s}px Georgia, serif`; const tw = Math.min(fw - 120, c.measureText(line).width); c.restore();
    const box = { x: cx - tw / 2 - 10, y: y - s * 0.8, w: tw + 20, h: s * 1.6 };
    return [stepRaster(page, box, k => { k.font = `600 ${s}px Georgia, serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = gold ? GOLD : ROSE; k.fillText(line, cx, y, fw - 120); }, 3)];
  };
  const ticketLabel = () => {
    if (!ticket) return [];
    const y = y0 + h * (full ? 0.12 : 0.105), s = full ? 46 : 26, box = { x: cx - (full ? 260 : 140), y: y - s, w: full ? 520 : 280, h: s * 2 };
    return [stepRaster(page, box, k => { k.font = `800 ${s}px Georgia, serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = GOLD; k.fillText('★ GOLDEN TICKET ★', cx, y); }, 2)];
  };
  let imageStep = null;
  const spiral = () => { imageStep = stepImage(page, cx, cy, R, p.img, p.method || 'spiral', full, p.imgFx); return p.afterImage ? [imageStep, ...p.afterImage(page, { cx, cy, R, box: { x: x0, y: y0, w, h } })] : [imageStep]; };
  const rings = () => [stepStroke(page, [circlePts(cx, cy, R + (full ? 16 : 12))], { color: frameStyle.color, width: full ? 7 : 6 }, SPEED.ring),
    stepStroke(page, [circlePts(cx, cy, R + (full ? 32 : 24), -Math.PI / 2, -1)], { color: frameStyle.color, width: full ? 3.5 : 3 }, SPEED.ring)];
  const frameAll = (speed) => { const o = [stepStroke(page, [frame], frameStyle, speed)]; if (inner) o.push(stepStroke(page, [inner], innerStyle, speed)); return o; };
  const ornaments = () => (full ? ornateSteps(page, fx, fy, fw, fh, lineCol, holo ? frameStyle.color : null) : []);

  const L = cumLen(frame).at(-1), topLen = fw - 2 * fr;
  const v = p.variant || 1;
  if (v === 1) {
    steps.push(stepStroke(page, [subPath(frame, 0, topLen)], frameStyle));
    steps.push(...ticketLabel(), ...spiral());
    steps.push(stepStroke(page, [subPath(frame, topLen, L)], frameStyle));
    if (inner) steps.push(stepStroke(page, [inner], innerStyle));
    steps.push(...ornaments(), nameRaster(), ...extraText());
  } else if (v === 2) {
    steps.push(...spiral(), ...rings(), ...frameAll(), ...ornaments(), ...ticketLabel(), nameRaster(), ...extraText());
  } else if (v === 3) {
    steps.push(...frameAll(SPEED.fast), ...ornaments(), ...ticketLabel(), ...spiral(), ...nameThenPops(), ...extraText());
  } else if (v === 4) {
    steps.push(nameRaster(), ...extraText(), ...spiral());
    // corner pieces first, then the lines between them
    const arcL = Math.PI * fr / 2, sideH = fh - 2 * fr;
    const corners = [topLen + arcL / 2, topLen + arcL + sideH + arcL / 2, 2 * topLen + 2 * arcL + sideH + arcL / 2, 2 * topLen + 3 * arcL + 2 * sideH + arcL / 2];
    const d = Math.min(fw, fh) * 0.16 + arcL / 2;
    for (const c of corners) steps.push(stepStroke(page, [subPath(frame, c - d, c + d)], frameStyle));
    for (let i = 0; i < 4; i++) { const a = corners[i] + d, b = corners[(i + 1) % 4] - d + (i === 3 ? L : 0); steps.push(stepStroke(page, [subPath(frame, a, b)], frameStyle, SPEED.fast)); }
    if (inner) steps.push(stepStroke(page, [inner], innerStyle));
    steps.push(...ornaments(), ...ticketLabel());
  } else {
    steps.push(...spiral());
    // the frame grows from the bottom middle to both sides and meets at the top
    const bottomMid = topLen + Math.PI * fr / 2 + (fh - 2 * fr) + Math.PI * fr / 2 + topLen / 2, topMid = topLen / 2;
    const left = subPath(frame, bottomMid, topMid + L), right = subPath(frame, bottomMid, topMid).length ? subPath(frame, bottomMid, topMid) : [];
    steps.push(stepStroke(page, [left, right], frameStyle));
    if (inner) { const Li = cumLen(inner).at(-1), ti = fw - 32 - 2 * (fr - 12); const bm = Li / 2 + ti / 2; steps.push(stepStroke(page, [subPath(inner, bm, ti / 2 + Li), subPath(inner, bm, ti / 2)], innerStyle)); }
    steps.push(...ornaments(), ...ticketLabel(), nameRaster(), ...extraText());
  }
  page.version++;
  return { steps, box: { x: x0, y: y0, w, h }, center: [cx, cy], R, imageStep };
}

/** an own frame picture: the head prints it band by band; the profile picture goes into the cut-out circle */
export function layoutFrame(page, p, fr, withName) {
  const img = fr.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const AX = 62, AY = 22, AW = PW - 2 * AX, AH = PH - 2 * AY;        // printable area: up to the perforation holes
  const size = Math.max(0.2, Math.min(1, fr.size || 1));
  const sc = Math.min(AW / iw, AH / ih) * size, dw = iw * sc, dh = ih * sc;
  const dx = PW / 2 - dw / 2, dy = PH / 2 - dh / 2;
  const cut = fr.cut && Number.isFinite(fr.cut.r) ? fr.cut : null;
  const cx = cut ? dx + cut.x * dw : PW / 2, cy = cut ? dy + cut.y * dh : PH / 2, R = cut ? Math.max(30, cut.r * dw) : 0;
  const box = { x: dx, y: dy, w: dw, h: dh };
  const steps = []; let imageStep = null;
  steps.push(stepRaster(page, box, k => {
    k.drawImage(img, dx, dy, dw, dh);
    if (cut) { k.save(); k.globalCompositeOperation = 'destination-out'; k.beginPath(); k.arc(cx, cy, R, 0, TAU); k.fill(); k.restore(); }
  }, Math.max(8, Math.min(24, Math.round(dh / 60))), 1900));
  if (cut) { imageStep = stepImage(page, cx, cy, R, p.img, p.method || 'spiral', R > 230, p.imgFx); steps.push(imageStep); }
  if (withName && p.name) {
    const c = page.ictx; c.save();
    const { t, s } = fitText(c, p.name, NAME_FONT, 60, AW - 80); c.font = NAME_FONT(s); const tw = c.measureText(t).width; c.restore();
    const ny = Math.min(PH - 70, dy + dh - 60), nb = { x: PW / 2 - tw / 2 - 24, y: ny - s * 0.85, w: tw + 48, h: s * 1.7 };
    steps.push(stepRaster(page, nb, k => {
      k.font = NAME_FONT(s); k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineJoin = 'round';
      k.strokeStyle = '#ffffff'; k.lineWidth = 10; k.strokeText(t, PW / 2, ny); k.fillStyle = NAME_INK; k.fillText(t, PW / 2, ny);
    }, 4));
  }
  page.version++;
  return { steps, box, center: [cx, cy], R: R || 100, imageStep };
}

export function ticketPts(x, y, w, h, n) {
  // ticket: corners cut inwards (quarter circles)
  const pts = [];
  const line = (x1, y1, x2, y2) => { const k = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 6)); for (let i = 0; i < k; i++) pts.push([x1 + (x2 - x1) * i / k, y1 + (y2 - y1) * i / k]); };
  const arc = (cx, cy, a0, a1) => { const k = 16; for (let i = 0; i < k; i++) { const a = a0 + (a1 - a0) * i / k; pts.push([cx + n * Math.cos(a), cy + n * Math.sin(a)]); } };
  line(x + n, y, x + w - n, y); arc(x + w, y, Math.PI, Math.PI / 2);
  line(x + w, y + n, x + w, y + h - n); arc(x + w, y + h, -Math.PI / 2, -Math.PI);
  line(x + w - n, y + h, x + n, y + h); arc(x, y + h, 0, -Math.PI / 2);
  line(x, y + h - n, x, y + n); arc(x, y, Math.PI / 2, 0);
  pts.push([x + n, y]);
  return pts;
}

/** the fancy part of a whole-page frame: curls in the corners, vines along the sides, hearts in the middle of each side */
export function ornateSteps(page, fx, fy, fw, fh, col, grad) {
  const out = [], st = { color: grad || col, width: 5 }, thin = { color: grad || col, width: 3.4 };
  const corners = [[fx + 40, fy + 40, 1, 1], [fx + fw - 40, fy + 40, -1, 1], [fx + fw - 40, fy + fh - 40, -1, -1], [fx + 40, fy + fh - 40, 1, -1]];
  for (const [x, y, sx, sy] of corners) {
    const a = Math.atan2(0, sx);
    out.push(stepStroke(page, [curlPts(x, y, a, 120, sx * sy, 1.5), curlPts(x, y, Math.atan2(sy, 0), 120, -sx * sy, 1.5)], st));
  }
  // vines along left and right side, between the corner curls and the heart
  const midY = fy + fh / 2, midX = fx + fw / 2;
  out.push(stepStroke(page, [vinePts(fx + 34, fy + 170, fx + 34, midY - 70, 9, 5), vinePts(fx + fw - 34, fy + 170, fx + fw - 34, midY - 70, 9, 5)], thin));
  out.push(stepStroke(page, [vinePts(fx + 34, midY + 70, fx + 34, fy + fh - 170, 9, 5), vinePts(fx + fw - 34, midY + 70, fx + fw - 34, fy + fh - 170, 9, 5)], thin));
  out.push(stepStroke(page, [vinePts(fx + 170, fy + 34, midX - 70, fy + 34, 8, 4), vinePts(midX + 70, fy + 34, fx + fw - 170, fy + 34, 8, 4)], thin));
  out.push(stepStroke(page, [vinePts(fx + 170, fy + fh - 34, midX - 70, fy + fh - 34, 8, 4), vinePts(midX + 70, fy + fh - 34, fx + fw - 170, fy + fh - 34, 8, 4)], thin));
  // hearts in the middle of every side
  for (const [x, y] of [[midX, fy + 34], [midX, fy + fh - 34], [fx + 34, midY], [fx + fw - 34, midY]])
    out.push(stepStroke(page, [heartPts(x, y, 30)], { color: grad || ROSE, width: 5 }));
  // little hearts scattered, they pop up
  const R = page.ictx;
  for (const [x, y] of [[fx + 110, fy + 250], [fx + fw - 110, fy + 250], [fx + 110, fy + fh - 250], [fx + fw - 110, fy + fh - 250]]) {
    out.push(stepPop(page, { x: x - 18, y: y - 18, w: 36, h: 36 }, k => { k.fillStyle = ROSE; k.beginPath(); heartPts(x, y, 14).forEach((p, i) => i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1])); k.fill(); }, 'pop', [x, y], 0.15));
  }
  void R;
  return out;
}

// ---------------- stamps and marks (no head path; shown when the stamp or cat gets there) ----------------
export function roughen(k, box, amount) {
  k.save(); k.globalCompositeOperation = 'destination-out';
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < amount; i++) { k.globalAlpha = 0.25 + rnd() * 0.6; k.beginPath(); k.arc(box.x + rnd() * box.w, box.y + rnd() * box.h, 0.6 + rnd() * 2.2, 0, TAU); k.fill(); }
  k.restore();
}
/** round rubber stamp with a word (e.g. VIP, NEW) */
export function stepStamp(page, x, y, size, text, color = '#c4122f', rot = -0.2) {
  const box = { x: x - size * 0.75, y: y - size * 0.75, w: size * 1.5, h: size * 1.5 };
  const s = stepEvent(page, box, k => {
    k.save(); k.translate(x, y); k.rotate(rot); k.strokeStyle = color; k.fillStyle = color; k.globalAlpha = 1;
    k.lineWidth = size * 0.1; k.beginPath(); k.arc(0, 0, size * 0.5, 0, TAU); k.stroke();
    k.lineWidth = size * 0.04; k.beginPath(); k.arc(0, 0, size * 0.41, 0, TAU); k.stroke();
    let fs = size * 0.36; k.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
    while (k.measureText(text).width > size * 0.74 && fs > 8) { fs -= 1; k.font = `900 ${fs}px "Arial Black", Impact, sans-serif`; }
    k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineWidth = size * 0.035; k.lineJoin = 'round'; k.strokeText(text, 0, size * 0.02); k.fillText(text, 0, size * 0.02);
    for (const sx of [-1, 1]) { k.beginPath(); k.arc(sx * size * 0.33, size * 0.23, size * 0.025, 0, TAU); k.fill(); }
    k.restore();
    roughen(k, box, Math.round(size * 1.2));
  }, 'stamp', [x, y], 0.5);
  s.stamp = { x, y, size, text, color };
  page.version++;
  return s;
}
/** heart seal (when somebody follows) */
export function stepSeal(page, x, y, size) {
  const box = { x: x - size, y: y - size, w: size * 2, h: size * 2 };
  const s = stepEvent(page, box, k => {
    const g = k.createRadialGradient(x - size * 0.2, y - size * 0.25, size * 0.1, x, y, size * 0.75);
    g.addColorStop(0, '#e2384f'); g.addColorStop(1, '#7a0a1c');
    k.fillStyle = g; k.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = size * (0.62 + 0.06 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13)); i ? k.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : k.moveTo(x + r, y); }
    k.fill();
    k.fillStyle = '#f7c3c9'; k.globalAlpha = 0.9; k.beginPath(); heartPts(x, y + size * 0.02, size * 0.3).forEach((p, i) => i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1])); k.fill();
  }, 'stamp', [x, y], 0.5);
  s.stamp = { x, y, size, text: '❤', color: '#a01024', seal: true };
  page.version++;
  return s;
}
/** one cat paw (pad and four toes), drawn around 0,0 pointing up */
export function pawMark(k, s = 1, col = 'rgba(40,28,22,0.8)') {
  k.fillStyle = col;
  k.beginPath(); k.ellipse(0, 7 * s, 13 * s, 11 * s, 0, 0, TAU); k.fill();
  for (const [tx, ty] of [[-13, -9], [-5, -17], [5, -17], [13, -9]]) { k.beginPath(); k.ellipse(tx * s, ty * s, 5 * s, 6.5 * s, 0, 0, TAU); k.fill(); }
}
/** points of a walk from a to b: n marks, alternating left and right of the line */
export function walkPts(from, to, n, side = 24) {
  const pts = [], dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, ang = Math.atan2(dy, dx) + Math.PI / 2;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, sd = i % 2 ? 1 : -1; pts.push([from[0] + dx * u + nx * sd * side, from[1] + dy * u + ny * sd * side, u, ang]); }
  return pts;
}
export function stepPaws(page, from, to) {
  // four feet: two rows of prints, close together
  const pts = [...walkPts(from, to, 26, 30), ...walkPts(from, to, 26, 12).map(p => [p[0], p[1], Math.min(1, p[2] + 0.02), p[3]])].sort((a, b) => a[2] - b[2]);
  return stepMarks(page, pts, (k, i) => pawMark(k, 1.15 + (i % 3) * 0.08), 3.2);
}

// ---------------- placeholder profile pictures for test viewers ----------------
const PAL = [['#ff9a8b', '#ff6a88'], ['#8ec5fc', '#e0c3fc'], ['#a1ffce', '#2bb38a'], ['#fbc2eb', '#a6c1ee'], ['#fddb92', '#f6a04d'], ['#84fab0', '#8fd3f4'], ['#f093fb', '#f5576c'], ['#4facfe', '#00f2fe'], ['#43e97b', '#38f9d7'], ['#fa709a', '#fee140'], ['#30cfd0', '#330867'], ['#c471f5', '#fa71cd']];
const SKIN = ['#f2d0b6', '#e3b48f', '#c98e66', '#a86a45', '#7a4a2c', '#f6dccb'];
const HAIR = ['#2b1d16', '#5a3a22', '#c48a3c', '#e7c46a', '#111', '#8a2d1c', '#d9d4cf'];
export function placeholderAvatar(name) {
  const h = hash(name), c = canvas(256, 256), k = c.getContext('2d');
  const [a, b] = PAL[h % PAL.length];
  const g = k.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, a); g.addColorStop(1, b);
  k.fillStyle = g; k.fillRect(0, 0, 256, 256);
  // soft shapes in the background
  for (let i = 0; i < 5; i++) { k.fillStyle = `rgba(255,255,255,${0.08 + ((h >>> i) & 3) * 0.04})`; k.beginPath(); k.arc(((h >>> (i * 3)) % 256), ((h >>> (i * 2 + 5)) % 256), 30 + ((h >>> i) % 60), 0, TAU); k.fill(); }
  const skin = SKIN[(h >>> 4) % SKIN.length], hair = HAIR[(h >>> 7) % HAIR.length];
  // shoulders
  k.fillStyle = ['#2d3a5a', '#7a2236', '#2f6b4f', '#e8e2d5', '#222', '#c86b2a'][(h >>> 9) % 6];
  k.beginPath(); k.ellipse(128, 262, 92, 70, 0, 0, TAU); k.fill();
  k.fillStyle = skin; k.fillRect(110, 160, 36, 40);
  // hair behind
  k.fillStyle = hair; k.beginPath(); k.ellipse(128, 118, 62, ((h >>> 11) & 1) ? 80 : 66, 0, 0, TAU); k.fill();
  // face
  k.fillStyle = skin; k.beginPath(); k.ellipse(128, 124, 47, 56, 0, 0, TAU); k.fill();
  k.fillStyle = hair; k.beginPath(); k.ellipse(128, 82, 54, 28, 0, Math.PI, TAU); k.fill();
  k.fillStyle = '#2a1a14'; for (const x of [110, 146]) { k.beginPath(); k.ellipse(x, 124, 5, 6, 0, 0, TAU); k.fill(); }
  k.strokeStyle = '#8a3b2e'; k.lineWidth = 4; k.lineCap = 'round'; k.beginPath(); k.arc(128, 142, 16, 0.25 * Math.PI, 0.75 * Math.PI); k.stroke();
  k.fillStyle = 'rgba(255,120,120,0.25)'; for (const x of [98, 158]) { k.beginPath(); k.arc(x, 146, 10, 0, TAU); k.fill(); }
  return c;
}

// ---------------- the blank paper (fibres) ----------------
export function paperTexture() {
  const c = canvas(512, 512), k = c.getContext('2d');
  k.fillStyle = '#f4f0e6'; k.fillRect(0, 0, 512, 512);
  const img = k.getImageData(0, 0, 512, 512), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
  k.putImageData(img, 0, 0);
  k.globalAlpha = 0.05; k.strokeStyle = '#9c917c';
  for (let i = 0; i < 260; i++) { const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * TAU, l = 4 + Math.random() * 14; k.lineWidth = 0.6; k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); k.stroke(); }
  return c;
}
