// Things that go wrong while printing. Each one writes extra print steps right after the profile picture;
// a step can carry "fx" (what the scene shows and plays when the step starts).
import { stepStroke, stepEvent as stepPop, markNow, PW, PH } from './printart.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

export const MISHAPS = ['misprint', 'hole', 'blot', 'fire', 'scribble', 'jam', 'ghost', 'wrong', 'smear', 'sparks'];
export const MISHAP_NAMES = {
  misprint: 'Fehldruck: Bild bricht ab, rotes Kreuz, neuer Versuch', hole: 'Loch ins Papier gebrannt', blot: 'Tintenklecks',
  fire: 'Papier fängt kurz Feuer (Brandspuren)', scribble: 'Druckkopf dreht durch und kritzelt', jam: 'Papierstau (FIX)',
  ghost: 'Geisterbild (doppelt versetzt gedruckt)', wrong: 'Falsche Farben', smear: 'Verwischter Streifen', sparks: 'Kurzschluss mit Funken und Ruß'
};

function blotShape(k, x, y, r, col) {
  k.fillStyle = col;
  k.beginPath();
  for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, rr = r * (0.72 + 0.2 * Math.sin(a * 5 + x) + 0.14 * Math.sin(a * 9 + y)); i ? k.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : k.moveTo(x + rr, y); }
  k.fill();
  for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), d = r * rnd(1.0, 2.1); k.beginPath(); k.arc(x + d * Math.cos(a), y + d * Math.sin(a), r * rnd(0.04, 0.16), 0, TAU); k.fill(); }
}
export function burnHole(k, x, y, r) {
  const g = k.createRadialGradient(x, y, r * 0.35, x, y, r * 1.5);
  g.addColorStop(0, 'rgba(20,12,8,1)'); g.addColorStop(0.45, 'rgba(45,24,10,0.95)'); g.addColorStop(0.7, 'rgba(120,70,25,0.6)'); g.addColorStop(1, 'rgba(160,110,50,0)');
  k.fillStyle = g; k.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, rr = r * 1.5 * (0.8 + 0.14 * Math.sin(a * 6 + x) + 0.08 * Math.sin(a * 11)); i ? k.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : k.moveTo(x + rr, y); }
  k.fill();
  // the hole itself: you look onto the dark table
  k.fillStyle = '#1c110a'; k.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, rr = r * 0.62 * (0.85 + 0.14 * Math.sin(a * 5 + y)); i ? k.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : k.moveTo(x + rr, y); }
  k.fill();
}

/** extra steps after the picture. g = { cx, cy, R, box } */
export function mishapSteps(kind, page, g) {
  const { cx, cy, R } = g, out = [];
  if (kind === 'blot') {
    const x = cx + rnd(-0.5, 0.5) * R, y = cy + rnd(-0.3, 0.6) * R, r = R * rnd(0.28, 0.4);
    const col = ['#101010', '#0a66a8', '#b3125f'][Math.floor(Math.random() * 3)];
    const s = stepPop(page, { x: x - r * 2.4, y: y - r * 2.4, w: r * 4.8, h: r * 4.8 }, k => blotShape(k, x, y, r, col), 'pop', [x, y], 0.8);
    s.fx = 'blot'; out.push(s);
  } else if (kind === 'hole') {
    const x = cx + rnd(-0.35, 0.35) * R, y = cy + rnd(-0.2, 0.45) * R, r = R * rnd(0.2, 0.28);
    const s = stepPop(page, { x: x - r * 1.7, y: y - r * 1.7, w: r * 3.4, h: r * 3.4 }, k => burnHole(k, x, y, r), 'pop', [x, y], 1.9);
    s.fx = 'hole'; s.size = r; out.push(s);
  } else if (kind === 'scribble') {
    const pts = []; let x = cx, y = cy;
    for (let i = 0; i < 46; i++) { pts.push([x, y]); x = Math.max(g.box.x + 20, Math.min(g.box.x + g.box.w - 20, cx + rnd(-1.25, 1.25) * R)); y = Math.max(g.box.y + 20, Math.min(g.box.y + g.box.h - 20, cy + rnd(-1.1, 1.4) * R)); }
    // round the corners a little: looks like a pen going wild
    const sm = []; for (let i = 1; i < pts.length; i++) for (let q = 0; q < 6; q++) { const f = q / 6, w = f * f * (3 - 2 * f); sm.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * w, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]); }
    const s = stepStroke(page, [sm], { color: 'rgba(20,20,30,0.85)', width: 5 }, 5200);
    s.fx = 'scribble'; out.push(s);
  } else if (kind === 'smear') {
    const y = cy + rnd(-0.3, 0.3) * R, h = R * 0.36;
    const s = stepPop(page, { x: cx - R * 1.3, y: y - h, w: R * 2.6, h: h * 2 }, k => {
      for (let i = 0; i < 26; i++) { const yy = y - h * 0.8 + (h * 1.6) * i / 26, a = 0.1 + 0.35 * Math.random(), x1 = cx - R * rnd(0.7, 1.2), x2 = cx + R * rnd(0.7, 1.25);
        k.strokeStyle = `rgba(${40 + Math.random() * 60 | 0},${30 + Math.random() * 40 | 0},${40 + Math.random() * 50 | 0},${a})`; k.lineWidth = rnd(2, 7); k.beginPath(); k.moveTo(x1, yy); k.bezierCurveTo(cx - R * 0.3, yy + rnd(-8, 8), cx + R * 0.3, yy + rnd(-8, 8), x2, yy + rnd(-5, 5)); k.stroke(); }
    }, 'pop', [cx + R, y], 0.9);
    s.fx = 'smear'; out.push(s);
  } else if (kind === 'sparks') {
    const x = cx + rnd(-0.6, 0.6) * R, y = cy - R * rnd(0.2, 0.7), r = R * 0.34;
    const s = stepPop(page, { x: x - r * 1.6, y: y - r * 1.6, w: r * 3.2, h: r * 3.2 }, k => {
      const gr = k.createRadialGradient(x, y, 0, x, y, r * 1.4); gr.addColorStop(0, 'rgba(15,12,10,0.8)'); gr.addColorStop(0.5, 'rgba(40,35,30,0.35)'); gr.addColorStop(1, 'rgba(60,50,40,0)');
      k.fillStyle = gr; k.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
      k.strokeStyle = 'rgba(15,12,10,0.7)'; k.lineWidth = 2.5;
      for (let i = 0; i < 9; i++) { const a = rnd(0, TAU); k.beginPath(); k.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2); k.lineTo(x + Math.cos(a) * r * rnd(0.7, 1.4), y + Math.sin(a) * r * rnd(0.7, 1.4)); k.stroke(); }
    }, 'pop', [x, y], 1.6);
    s.fx = 'sparks'; out.push(s);
  }
  return out;
}

/** the red felt pen crosses the failed print out */
export function crossSteps(page, box) {
  const m = box.w * 0.12, col = '#d81e2c';
  const wob = (x1, y1, x2, y2) => { const p = []; for (let i = 0; i <= 30; i++) { const f = i / 30; p.push([x1 + (x2 - x1) * f + Math.sin(f * 9) * 5, y1 + (y2 - y1) * f + Math.cos(f * 7) * 5]); } return p; };
  const a = stepStroke(page, [wob(box.x + m, box.y + m, box.x + box.w - m, box.y + box.h - m)], { color: col, width: 15 }, 2400);
  const b = stepStroke(page, [wob(box.x + box.w - m, box.y + m, box.x + m, box.y + box.h - m)], { color: col, width: 15 }, 2400);
  a.fx = b.fx = 'marker';
  return [a, b];
}

/** burn marks along the lower part of a page (the paper caught fire for a moment) */
export function scorch(page, xs, yTop) {
  for (const x of xs) {
    const r = rnd(46, 90), y = yTop + rnd(0, 60);
    markNow(page, { x: x - r * 1.6, y: y - r * 1.6, w: r * 3.2, h: r * 3.2 }, k => {
      const g = k.createRadialGradient(x, y, r * 0.1, x, y, r * 1.5);
      g.addColorStop(0, 'rgba(25,14,8,0.95)'); g.addColorStop(0.4, 'rgba(70,38,14,0.8)'); g.addColorStop(0.75, 'rgba(150,100,45,0.4)'); g.addColorStop(1, 'rgba(170,120,60,0)');
      k.fillStyle = g; k.beginPath();
      for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, rr = r * 1.5 * (0.75 + 0.18 * Math.sin(a * 4 + x) + 0.1 * Math.sin(a * 9 + y)); i ? k.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : k.moveTo(x + rr, y); }
      k.fill();
    });
  }
}
export { PW, PH };
