// Ten special whole-page prints for the most expensive gift. Each one is a different kind of sheet with the
// viewer's picture in it. They use the same print steps as everything else (lines, text, picture, pop-ups).
import { PW, PH, stepStroke, stepRaster, stepPop, stepImage, roundRect, circlePts, heartPts, curlPts, vinePts, fitText, drawDeco, ornateSteps, holoGradient, canvas, GOLD, ROSE, SPEED } from './printart.js';

const TAU = Math.PI * 2;
export const DELUXE = ['gold', 'roses', 'royal', 'wanted', 'stamp', 'magazine', 'card', 'polaroid', 'diploma', 'banknote'];
export const DELUXE_NAMES = {
  gold: 'Goldrahmen mit Ranken', roses: 'Rosenrahmen', royal: 'Königlich mit Krone', wanted: 'Steckbrief „WANTED“', stamp: 'Riesen-Briefmarke',
  magazine: 'Titelseite einer Zeitschrift', card: 'Sammelkarte mit Werten', polaroid: 'Sofortbild mit Klebestreifen', diploma: 'Urkunde mit Siegel', banknote: 'Geldschein'
};

const SERIF = (s, w = 700, it = '') => `${it} ${w} ${s}px Georgia, "Palatino Linotype", serif`;
const SANS = (s, w = 900) => `${w} ${s}px "Arial Black", Impact, "Segoe UI", sans-serif`;
const HAND = s => `700 ${s}px "Segoe Script", "Comic Sans MS", cursive`;

/** one line of text as a print step */
function text(page, str, x, y, font, color, maxW = PW - 160, rows = 3, align = 'center') {
  const c = page.ictx; c.save(); c.font = font; const tw = Math.min(maxW, c.measureText(str).width); c.restore();
  const size = parseInt(/(\d+)px/.exec(font)[1], 10);
  const bx = align === 'center' ? x - tw / 2 : align === 'left' ? x : x - tw;
  return stepRaster(page, { x: bx - 8, y: y - size * 0.75, w: tw + 16, h: size * 1.5 }, k => { k.font = font; k.textAlign = align; k.textBaseline = 'middle'; k.fillStyle = color; k.fillText(str, x, y, maxW); }, rows);
}
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const line = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
function emoji(page, ch, x, y, size, dur = 0.25) {
  return stepPop(page, { x: x - size * 0.75, y: y - size * 0.75, w: size * 1.5, h: size * 1.5 }, k => drawDeco(k, ch, x, y, size, false), 'pop', [x, y], dur);
}
function fill(page, box, draw, rows) { return stepRaster(page, box, draw, rows); }

export function layoutDeluxe(page, style, p) {
  const steps = [], cx = PW / 2;
  let cy = PH * 0.4, R = 300, imageStep = null;
  const name = String(p.name || '?');
  const img = (x = cx, y = cy, r = R) => { imageStep = stepImage(page, x, y, r, p.img, p.method || 'spiral', true); cy = y; R = r; return p.afterImage ? [imageStep, ...p.afterImage(page, { cx: x, cy: y, R: r, box: { x: 0, y: 0, w: PW, h: PH } })] : [imageStep]; };
  const fit = (font, size, maxW) => { const c = page.ictx; c.save(); const r = fitText(c, name, s => font(s), size, maxW); c.restore(); return r; };
  const S = (lines, color, width, speed) => stepStroke(page, lines, { color, width }, speed);

  if (style === 'roses') {
    // a border of roses with a winding vine, hearts in the corners
    const fr = roundRect(70, 70, PW - 140, PH - 140, 60);
    steps.push(S([fr], '#2f6b3a', 6, SPEED.fast));
    steps.push(S([vinePts(110, 110, PW - 110, 110, 16, 7), vinePts(110, PH - 110, PW - 110, PH - 110, 16, 7)], '#2f6b3a', 4));
    steps.push(S([vinePts(110, 110, 110, PH - 110, 16, 10), vinePts(PW - 110, 110, PW - 110, PH - 110, 16, 10)], '#2f6b3a', 4));
    steps.push(...img());
    steps.push(S([circlePts(cx, cy, R + 18)], ROSE, 7, SPEED.ring));
    const spots = []; for (let i = 0; i < 7; i++) { spots.push([110 + (PW - 220) * i / 6, 106], [110 + (PW - 220) * i / 6, PH - 106]); } for (let i = 1; i < 9; i++) { spots.push([106, 110 + (PH - 220) * i / 9], [PW - 106, 110 + (PH - 220) * i / 9]); }
    for (const [x, y] of spots) steps.push(emoji(page, '\u{1F339}', x, y, 62, 0.09));
    const f = fit(s => SERIF(s, 700, 'italic'), 104, PW - 300);
    steps.push(text(page, f.t, cx, PH * 0.77, SERIF(f.s, 700, 'italic'), '#7a1230', PW - 300, 6));
    steps.push(text(page, 'A THOUSAND ROSES FOR YOU', cx, PH * 0.845, SERIF(34, 600), '#2f6b3a'));
  } else if (style === 'royal') {
    const fr = roundRect(60, 60, PW - 120, PH - 120, 30);
    steps.push(S([fr], '#4b1d7a', 12, SPEED.fast), S([roundRect(84, 84, PW - 168, PH - 168, 18)], GOLD, 5, SPEED.fast));
    steps.push(...ornateSteps(page, 84, 84, PW - 168, PH - 168, GOLD, null).slice(0, 8));
    steps.push(...img(cx, PH * 0.43, 290));
    steps.push(S([circlePts(cx, cy, R + 16)], GOLD, 9, SPEED.ring), S([circlePts(cx, cy, R + 34, -Math.PI / 2, -1)], '#4b1d7a', 4, SPEED.ring));
    steps.push(emoji(page, '\u{1F451}', cx, cy - R - 70, 190, 0.6));
    // ribbon with the name
    const y = PH * 0.775, f = fit(s => SERIF(s), 84, PW - 420);
    steps.push(fill(page, { x: 130, y: y - 70, w: PW - 260, h: 140 }, k => { k.fillStyle = '#4b1d7a'; k.beginPath(); k.moveTo(130, y - 55); k.lineTo(PW - 130, y - 55); k.lineTo(PW - 180, y); k.lineTo(PW - 130, y + 55); k.lineTo(130, y + 55); k.lineTo(180, y); k.closePath(); k.fill(); k.strokeStyle = '#e8c35a'; k.lineWidth = 5; k.stroke(); k.font = SERIF(f.s); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#f6dc8a'; k.fillText(f.t, cx, y + 4); }, 6));
    steps.push(text(page, 'HIS / HER ROYAL HIGHNESS OF THE LIVE', cx, PH * 0.86, SERIF(30, 600), '#4b1d7a'));
  } else if (style === 'wanted') {
    const ink = '#3a2412';
    steps.push(fill(page, { x: 40, y: 40, w: PW - 80, h: PH - 80 }, k => { k.fillStyle = 'rgba(196,150,84,0.5)'; k.fillRect(40, 40, PW - 80, PH - 80); for (let i = 0; i < 900; i++) { k.fillStyle = `rgba(90,60,25,${Math.random() * 0.12})`; k.fillRect(40 + Math.random() * (PW - 80), 40 + Math.random() * (PH - 80), 2 + Math.random() * 5, 1 + Math.random() * 2); } }, 16));
    steps.push(S([rect(70, 70, PW - 140, PH - 140)], ink, 9, SPEED.fast));
    steps.push(text(page, 'WANTED', cx, 215, SERIF(190, 900), ink, PW - 200, 6));
    steps.push(text(page, 'FOR BEING TOO AWESOME', cx, 340, SERIF(46, 700), ink));
    steps.push(...img(cx, 680, 270));
    steps.push(S([circlePts(cx, cy, R + 14)], ink, 8, SPEED.ring));
    const f = fit(s => SERIF(s, 900), 96, PW - 240);
    steps.push(text(page, f.t.toUpperCase(), cx, 1050, SERIF(f.s, 900), ink, PW - 240, 5));
    steps.push(S([line(150, 1120, PW - 150, 1120)], ink, 5), text(page, 'REWARD', cx, 1185, SERIF(60, 700), ink), text(page, '1,000,000 ❤', cx, 1290, SERIF(110, 900), '#8a1c12', PW - 240, 5));
  } else if (style === 'stamp') {
    // a huge postage stamp: toothed edge, value in the corner, wavy postmark
    const x0 = 110, y0 = 150, w = PW - 220, h = PH - 300, col = '#1d4f8a';
    steps.push(fill(page, { x: x0 - 30, y: y0 - 30, w: w + 60, h: h + 60 }, k => { k.fillStyle = '#e9e2cf'; k.fillRect(x0 - 26, y0 - 26, w + 52, h + 52); k.globalCompositeOperation = 'destination-out'; for (let x = x0 - 26; x <= x0 + w + 26; x += 44) { for (const y of [y0 - 26, y0 + h + 26]) { k.beginPath(); k.arc(x, y, 14, 0, TAU); k.fill(); } } for (let y = y0 - 26; y <= y0 + h + 26; y += 44) { for (const x of [x0 - 26, x0 + w + 26]) { k.beginPath(); k.arc(x, y, 14, 0, TAU); k.fill(); } } }, 14));
    steps.push(S([rect(x0 + 20, y0 + 20, w - 40, h - 40)], col, 8, SPEED.fast));
    steps.push(text(page, '100', x0 + w - 60, y0 + 110, SERIF(120, 900), col, 300, 4, 'right'), text(page, 'LIVE POST', x0 + 60, y0 + 100, SERIF(54, 700), col, 400, 3, 'left'));
    steps.push(...img(cx, y0 + h * 0.5, 280));
    steps.push(S([circlePts(cx, cy, R + 14)], col, 7, SPEED.ring));
    const f = fit(s => SERIF(s, 700, 'italic'), 88, w - 140);
    steps.push(text(page, f.t, cx, y0 + h - 130, SERIF(f.s, 700, 'italic'), col, w - 140, 5));
    const pm = []; for (let i = 0; i < 5; i++) pm.push(vinePts(x0 + w * 0.42, y0 + h * 0.15 + i * 34, x0 + w + 40, y0 + h * 0.15 + i * 34, 10, 5));
    steps.push(S(pm, 'rgba(20,20,20,0.75)', 5, SPEED.fast), S([circlePts(x0 + w * 0.3, y0 + h * 0.2, 96)], 'rgba(20,20,20,0.75)', 6, SPEED.ring));
    steps.push(text(page, 'TIKTOK', x0 + w * 0.3, y0 + h * 0.2 - 18, SANS(30), 'rgba(20,20,20,0.8)', 170, 2), text(page, 'LIVE', x0 + w * 0.3, y0 + h * 0.2 + 26, SANS(40), 'rgba(20,20,20,0.8)', 170, 2));
  } else if (style === 'magazine') {
    steps.push(fill(page, { x: 50, y: 50, w: PW - 100, h: 230 }, k => { k.fillStyle = '#e01b3c'; k.fillRect(50, 50, PW - 100, 230); k.font = SANS(170); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#fff'; k.fillText('STAR', cx, 172, PW - 160); }, 8));
    steps.push(text(page, 'THE LIVE MAGAZINE • SPECIAL ISSUE', cx, 318, SANS(30, 700), '#222'));
    steps.push(...img(cx, 720, 330));
    steps.push(text(page, 'EXCLUSIVE', 90, 420, SANS(52), '#e01b3c', 420, 3, 'left'), text(page, 'The story everyone', 90, 480, SERIF(36, 600), '#222', 420, 2, 'left'), text(page, 'is talking about', 90, 524, SERIF(36, 600), '#222', 420, 2, 'left'));
    const f = fit(s => SANS(s), 120, PW - 160);
    steps.push(text(page, f.t.toUpperCase(), cx, 1150, SANS(f.s), '#111', PW - 160, 6));
    steps.push(text(page, 'PERSON OF THE DAY', cx, 1255, SANS(50), '#e01b3c'), text(page, '★ 10 reasons we love this viewer ★', cx, 1330, SERIF(34, 600, 'italic'), '#222'));
    steps.push(S([rect(50, 50, PW - 100, PH - 100)], '#111', 8, SPEED.fast));
  } else if (style === 'card') {
    // trading card: holo border, name bar, stats
    const g = holoGradient(page.ictx, 60, 60, PW - 120, PH - 120);
    steps.push(S([roundRect(60, 60, PW - 120, PH - 120, 50)], g, 22, SPEED.fast), S([roundRect(96, 96, PW - 192, PH - 192, 30)], '#222', 5, SPEED.fast));
    const f = fit(s => SANS(s), 72, PW - 420);
    steps.push(fill(page, { x: 120, y: 120, w: PW - 240, h: 120 }, k => { k.fillStyle = '#222'; k.fillRect(120, 120, PW - 240, 120); k.font = SANS(f.s); k.textAlign = 'left'; k.textBaseline = 'middle'; k.fillStyle = '#fff'; k.fillText(f.t, 150, 182, PW - 420); k.textAlign = 'right'; k.fillStyle = '#ffd24a'; k.font = SANS(54); k.fillText('LV 100', PW - 150, 182); }, 5));
    steps.push(...img(cx, 590, 300));
    steps.push(S([circlePts(cx, cy, R + 14)], g, 10, SPEED.ring));
    const stats = [['LOVE', 99, '#e0167a'], ['STYLE', 96, '#00a5e0'], ['POWER', 92, '#f5a400'], ['LUCK', 100, '#35b85a']];
    stats.forEach(([lab, v, col], i) => { const y = 990 + i * 86;
      steps.push(fill(page, { x: 140, y: y - 34, w: PW - 280, h: 68 }, k => { k.font = SANS(40); k.textAlign = 'left'; k.textBaseline = 'middle'; k.fillStyle = '#222'; k.fillText(lab, 150, y); k.fillStyle = '#ddd'; k.fillRect(360, y - 20, 420, 40); k.fillStyle = col; k.fillRect(360, y - 20, 420 * v / 100, 40); k.fillStyle = '#222'; k.textAlign = 'right'; k.fillText(String(v), PW - 150, y); }, 2)); });
    steps.push(emoji(page, '⭐', 180, 340, 90), emoji(page, '⭐', PW - 180, 340, 90), text(page, 'ULTRA RARE • No. ' + (p.number || 1), cx, PH - 130, SANS(30, 700), '#444'));
  } else if (style === 'polaroid') {
    const x0 = 150, y0 = 170, w = PW - 300, h = 1010;
    steps.push(fill(page, { x: x0 - 16, y: y0 - 16, w: w + 40, h: h + 40 }, k => { k.fillStyle = 'rgba(0,0,0,0.18)'; k.fillRect(x0 + 10, y0 + 12, w, h); k.fillStyle = '#fbfaf5'; k.fillRect(x0, y0, w, h); k.strokeStyle = '#cfcabd'; k.lineWidth = 3; k.strokeRect(x0, y0, w, h); k.fillStyle = '#20242c'; k.fillRect(x0 + 50, y0 + 50, w - 100, w - 100); }, 14));
    steps.push(...img(cx, y0 + 50 + (w - 100) / 2, (w - 100) / 2 - 22));
    const f = fit(s => HAND(s), 88, w - 100);
    steps.push(text(page, f.t, cx, y0 + w + 60, HAND(f.s), '#1d2d6b', w - 100, 5));
    steps.push(text(page, 'best viewer ever ❤', cx, y0 + w + 160, HAND(46), '#1d2d6b'));
    for (const [x, y, r] of [[x0 + 40, y0 - 6, -0.5], [x0 + w - 40, y0 - 6, 0.5]]) steps.push(stepPop(page, { x: x - 120, y: y - 90, w: 240, h: 180 }, k => { k.translate(x, y); k.rotate(r); k.fillStyle = 'rgba(245,214,120,0.85)'; k.fillRect(-100, -30, 200, 60); }, 'pop', [x, y], 0.4));
    steps.push(emoji(page, '\u{1F4F8}', cx, 1310, 110, 0.4));
  } else if (style === 'diploma') {
    const col = '#1f3b63';
    steps.push(S([rect(56, 56, PW - 112, PH - 112)], col, 10, SPEED.fast), S([rect(84, 84, PW - 168, PH - 168)], GOLD, 4, SPEED.fast));
    for (const [x, y, a, d] of [[100, 100, 0, 1], [PW - 100, 100, Math.PI, -1], [PW - 100, PH - 100, Math.PI, 1], [100, PH - 100, 0, -1]]) steps.push(S([curlPts(x, y, a, 130, d, 1.4)], GOLD, 5));
    steps.push(text(page, 'Certificate', cx, 230, SERIF(130, 700, 'italic'), col, PW - 240, 6), text(page, 'OF PURE AWESOMENESS', cx, 335, SERIF(44, 700), GOLD));
    steps.push(text(page, 'proudly presented to', cx, 420, SERIF(36, 500, 'italic'), '#333'));
    steps.push(...img(cx, 720, 250));
    steps.push(S([circlePts(cx, cy, R + 14)], GOLD, 7, SPEED.ring));
    const f = fit(s => SERIF(s, 700, 'italic'), 100, PW - 260);
    steps.push(text(page, f.t, cx, 1070, SERIF(f.s, 700, 'italic'), col, PW - 260, 6), S([line(220, 1135, PW - 220, 1135)], col, 4));
    steps.push(text(page, 'for outstanding generosity in the LIVE', cx, 1185, SERIF(34, 500, 'italic'), '#333'));
    steps.push(S([vinePts(160, 1310, 420, 1310, 18, 3)], '#222', 4), text(page, 'The Printer', 290, 1350, SERIF(26, 500), '#444'));
    steps.push(stepPop(page, { x: 640, y: 1190, w: 240, h: 240 }, k => { k.fillStyle = GOLD; k.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = 96 + 12 * Math.sin(a * 16); i ? k.lineTo(760 + r * Math.cos(a), 1310 + r * Math.sin(a)) : k.moveTo(760 + r, 1310); } k.fill(); k.fillStyle = '#fff3c4'; k.font = SERIF(84, 900); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('★', 760, 1314); }, 'pop', [760, 1310], 0.5));
  } else if (style === 'banknote') {
    const col = '#1f6b46', lite = 'rgba(31,107,70,0.16)';
    steps.push(fill(page, { x: 50, y: 50, w: PW - 100, h: PH - 100 }, k => { k.fillStyle = lite; k.fillRect(50, 50, PW - 100, PH - 100); k.strokeStyle = 'rgba(31,107,70,0.25)'; k.lineWidth = 1.5; for (let i = 0; i < 40; i++) { k.beginPath(); for (let y = 50; y <= PH - 50; y += 12) { const x = 60 + i * 23 + Math.sin(y * 0.02 + i * 0.5) * 18; y === 50 ? k.moveTo(x, y) : k.lineTo(x, y); } k.stroke(); } }, 18));
    steps.push(S([rect(60, 60, PW - 120, PH - 120)], col, 12, SPEED.fast), S([rect(86, 86, PW - 172, PH - 172)], col, 3, SPEED.fast));
    for (const [x, y] of [[170, 190], [PW - 170, 190], [170, PH - 190], [PW - 170, PH - 190]]) steps.push(text(page, '100', x, y, SERIF(96, 900), col, 220, 3));
    steps.push(text(page, 'BANK OF THE LIVE', cx, 190, SERIF(48, 700), col, 520));
    steps.push(...img(cx, PH * 0.46, 300));
    steps.push(S([circlePts(cx, cy, R + 14)], col, 8, SPEED.ring), S([circlePts(cx, cy, R + 34, -Math.PI / 2, -1), circlePts(cx, cy, R + 48)], col, 3, SPEED.ring));
    const f = fit(s => SERIF(s, 700), 80, PW - 300);
    steps.push(text(page, f.t.toUpperCase(), cx, PH * 0.74, SERIF(f.s, 700), col, PW - 300, 5));
    steps.push(text(page, 'ONE HUNDRED HEARTS', cx, PH * 0.8, SERIF(44, 700), col), text(page, 'SP ' + String(100000 + ((p.number || 1) * 7919) % 899999), cx, PH - 190, SANS(34, 700), '#8a1c12', 480));
  } else {
    // gold: double gold frame, curls, vines, hearts
    steps.push(S([roundRect(56, 56, PW - 112, PH - 112, 46)], GOLD, 10, SPEED.fast), S([roundRect(72, 72, PW - 144, PH - 144, 34)], GOLD, 4, SPEED.fast));
    steps.push(...ornateSteps(page, 56, 56, PW - 112, PH - 112, GOLD, null));
    steps.push(...img());
    steps.push(S([circlePts(cx, cy, R + 16)], GOLD, 8, SPEED.ring), S([circlePts(cx, cy, R + 32, -Math.PI / 2, -1)], GOLD, 3.5, SPEED.ring));
    const f = fit(s => SERIF(s, 700, 'italic'), 104, PW - 340);
    steps.push(text(page, f.t, cx, PH * 0.775, SERIF(f.s, 700, 'italic'), GOLD, PW - 340, 6));
    steps.push(emoji(page, '\u{1F49B}', cx - 330, PH * 0.775, 80), emoji(page, '\u{1F49B}', cx + 330, PH * 0.775, 80));
    steps.push(text(page, 'THANK YOU FOR THE ' + String(p.giftName || 'GIFT').toUpperCase(), cx, PH * 0.845, SERIF(34, 600), GOLD));
    steps.push(S([heartPts(cx, PH * 0.905, 26)], ROSE, 5));
  }
  void canvas;
  page.version++;
  return { steps, box: { x: 0, y: 0, w: PW, h: PH }, center: [cx, cy], R, imageStep };
}
