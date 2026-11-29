// SpeedPrint Live - game window. The first chat message of a viewer prints their profile picture with their
// name: four small prints per page, gifts get bigger prints. Six different print heads draw the picture, a
// stamp machine stamps, and the printer is not perfect: things go wrong, animals walk over the paper, the ink
// runs out. But it always goes on printing.
import { isPaused, setPaused } from './clock.js';      // must stay the first import
import { createScene } from './scene.js';
import { createPage, layoutPrint, layoutFrame, layoutTilted, collageCells, stepStamp, stepSeal, stepPaws, placeholderAvatar, voidUnprinted, METHODS, PW, PH } from './printart.js';
import { layoutDeluxe, DELUXE } from './deluxe.js';
import { mishapSteps, crossSteps, scorch } from './mishaps.js';
import { createVisitors, VISITORS, VISITOR_TEXT } from './visitors.js';
import { createHud } from './hud.js';
import { createLayout } from './layout.js';
import { sfx, setMotor, setMusic, toggleMusic, setVolumes, currentLevel, audioState, setFireSound } from './audio.js';

const api = window.api;
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---- options (changed in the settings window) ----
const opts = {
  variant: 'mix',        // order of a print: 1..5 or 'mix'
  head: 'mix',           // print head: 'mix' or one of METHODS
  faultsOn: true,        // printer faults (mishaps, misprints, paper jams, burning paper) on/off
  inkInfinite: false,    // the ink never runs out
  arrange: 'grid',       // small prints: 'grid' (2 x 2) or 'collage' (one bigger at the top, two tilted below)
  framesOn: false,       // print own frame pictures (a whole page per viewer) instead of the normal layouts
  frameName: false,      // ... and print the viewer's name under the frame
  ownAvatars: false,     // test prints use the profile pictures added in the settings window
  deluxe: 'mix',         // design of the special print (most expensive gift): 'mix' or one of DELUXE
  inkSwap: 'mix',        // how the ink is changed: 1..5 or 'mix'
  inkPrints: 15,         // about so many prints with one filling
  fillNeed: 4,           // FILL messages needed
  fire: 0,               // built-in fire 0..4
  fireSound: true,
  coolSec: 20,           // seconds without likes, then the printer cools down and gets slower again
  jamChance: 4,          // % per page
  jamNeed: 5,            // FIX messages needed
  mishapChance: 6,       // % per print: something goes wrong
  misprintEvery: 20,     // every n-th print fails, is crossed out and printed again (0 = never)
  visitorChance: 5,      // % per print: an animal or toy comes by
  specialChance: 4,      // % per print: golden ticket or holographic frame
  stampText: 'VIP',
  newStamp: true,        // NEW stamp for viewers printed for the very first time
  cta: true
};

// ---- scene and overlays ----
const scene = createScene($('gl'));
const visitors = createVisitors(scene);
const hud = createHud($('hud'));
const layout = createLayout($('hud'), { box3d: () => null, move3d: () => {}, changed: l => api.ctl({ type: 'layoutChanged', layout: l }) });
let editing = false;

// ---- the paper: [next (still in the printer), current, done, done before] ----
let strip = [createPage(), createPage(), null, null];
let used = 0;              // small prints on the current page
const cap = () => (strip[1] && strip[1].collage ? 3 : 4);
function showStrip() { scene.setPages(strip); scene.setProgress(1, 0); scene.setProgress(2, 999); scene.setProgress(3, 999); scene.setProgress(0, 0); }
showStrip();

// ---- speed, ink, counters ----
let heat = 0, lastLikeAt = -1e9;
const speed = () => 1 + 2 * heat;
const ink = [1, 0.96, 0.98, 1];
function todayCount(add = 0) {
  const day = new Date().toDateString();
  let c; try { c = JSON.parse(localStorage.getItem('printsToday') || '{}'); } catch { c = {}; }
  if (c.day !== day) c = { day, n: 0 };
  if (add) { c.n += add; try { localStorage.setItem('printsToday', JSON.stringify(c)); } catch {} }
  return c.n;
}
hud.setToday(todayCount());
hud.setInk(ink);

// ---- who is waiting ----
const printed = new Set();      // viewers printed in this stream
const gifts = [], fresh = [], again = [];     // gift prints (always first), first prints, repeat prints
const preparing = new Set();    // viewers whose picture is still being fetched
let current = null;             // the job that is being printed right now
let epoch = 0;                  // grows with every new stream: late results of the old stream are dropped
const isQueued = uid => [...gifts, ...fresh, ...again].some(j => j.uid === uid);
const isBusy = uid => preparing.has(uid) || (current && current.uid === uid) || isQueued(uid);
const smallGifts = new Map();   // uid -> small gifts (e.g. roses) in this stream
const followQueue = [];
const sealFor = new Set();      // followers whose next print gets a heart seal
const cellOf = new Map();       // uid -> { page, box, full } of their latest print (for seals)
const testSeen = new Set();
let forceSpecial = null, forceJam = false, forceMishap = null, forceVisitor = null, forceInk = false, forceFire = false;
let alertNow = null;            // { kind: 'jam' | 'ink', word, need, have, by: Map }
function report(id, status) { if (id) api.ctl({ type: 'cmdResult', id, status }); }
function nextList() {
  const all = [...gifts.map(j => ({ ...j, gift: true })), ...fresh, ...again.map(j => ({ ...j, old: true }))];
  return all.map(j => ({ key: j.uid + (j.gift ? 'g' : '') + (j.old ? 'o' : ''), name: j.user, img: j.url, gift: j.gift, old: j.old }));
}
function drawNext() { hud.setNext(nextList()); }

// ---- profile pictures ----
const avatarUrls = new Map();
let ownNames = [];
const ownUrls = new Map();
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h; };
function loadOwn() { api.ownList().then(l => { ownNames = Array.isArray(l) ? l : []; for (const [k, u] of ownUrls) if (!ownNames.includes(k)) { u && URL.revokeObjectURL(u); ownUrls.delete(k); } }).catch(() => {}); }
loadOwn();
let ownFrames = [];       // own frame pictures: { name, img, cut, size, use }
async function loadFrames() {
  const l = await api.framesList().catch(() => []), out = [];
  for (const f of Array.isArray(l) ? l : []) {
    const r = await api.framesGet(f.name).catch(() => null); if (!r) continue;
    const url = URL.createObjectURL(new Blob([r.data], { type: r.type })), img = await loadImg(url); URL.revokeObjectURL(url);
    if (img) out.push({ ...f, img });
  }
  ownFrames = out;
}
loadFrames();
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function avatarFor(m) {
  if (m.avatar) {
    if (!avatarUrls.has(m.avatar)) {
      const r = await api.getAvatar(m.avatar).catch(() => null);
      avatarUrls.set(m.avatar, r ? URL.createObjectURL(new Blob([r.data], { type: r.type })) : null);
      if (avatarUrls.size > 400) { const k = avatarUrls.keys().next().value; const u = avatarUrls.get(k); u && URL.revokeObjectURL(u); avatarUrls.delete(k); }
    }
    const url = avatarUrls.get(m.avatar);
    if (url) { const img = await loadImg(url); if (img) return { img, url }; }
  }
  if (opts.ownAvatars && ownNames.length) {
    const name = ownNames[(hashStr(m.uid || m.user) >>> 0) % ownNames.length];
    if (!ownUrls.has(name)) { const r = await api.ownGet(name).catch(() => null); ownUrls.set(name, r ? URL.createObjectURL(new Blob([r.data], { type: r.type })) : null); }
    const url = ownUrls.get(name);
    if (url) { const img = await loadImg(url); if (img) return { img, url }; }
  }
  try { const c = placeholderAvatar(m.user || m.uid || '?'); return { img: c, url: c.toDataURL('image/jpeg', 0.85) }; }
  catch (e) { console.error(e); return { img: null, url: '' }; }
}

// ---- incoming messages ----
async function onMessage(m) {
  if (isPaused() || editing) { report(m.id, 'paused'); return; }
  const text = String(m.text || '');
  if (alertNow && alertNow.word.test(text)) {
    const last = alertNow.by.get(m.uid) || 0;
    if (performance.now() - last > 1200) { alertNow.by.set(m.uid, performance.now()); alertNow.have++; hud.alert(alertNow); sfx('pop', 0.8); }
    report(m.id, alertNow.kind === 'ink' ? 'fill' : 'fix');
    if (printed.has(String(m.uid)) || isBusy(String(m.uid))) return;
    // a new viewer whose first message is the magic word still gets printed
  }
  const uid = String(m.uid);
  if (isBusy(uid)) { report(m.id, 'waiting'); return; }
  const job = { uid, user: String(m.user || '?').trim() || '?', avatar: m.avatar, test: !!m.test, sid: m.sid || null, ids: [m.id], variant: m.variant, method: m.method };
  const ep = epoch;
  preparing.add(uid);                                  // reserved until the job is in the queue
  let av; try { av = await avatarFor(job); } finally { preparing.delete(uid); }
  if (ep !== epoch) { report(m.id, 'dropped'); return; }          // the stream changed meanwhile
  if (isQueued(uid) || (current && current.uid === uid)) { report(m.id, 'waiting'); return; }   // a gift came first
  job.img = av.img; job.url = av.url;
  if (!printed.has(uid)) { (m.boost ? fresh.unshift(job) : fresh.push(job)); report(m.id, 'queued'); }
  else { again.push(job); report(m.id, 'again'); }
  drawNext();
}
async function onGift(g) {
  const uid = String(g.uid);
  hud.toast({ small: 'THANK YOU', text: String(g.user).slice(0, 18) + '  \u{1F381} ' + g.gift + (g.count > 1 ? ' ×' + g.count : ''), ms: 3200 });
  // gift tiers (by coin value of one gift): Rose (1) = small print, Doughnut (30) = whole page,
  // Hand Heart (100) = special whole page. Other gifts: the tier of their value.
  const count = Math.max(1, Number(g.count) || 1), coins = Number(g.diamonds) || 0;
  const tier = coins >= 100 ? 'premium' : coins >= 30 ? 'full' : 'small';
  let jobs = count;
  if (tier === 'small') {
    // small gifts: one print for the first, then again at 20, 40, 60 ... (counted per viewer in this stream)
    const before = smallGifts.get(uid) || 0, after = before + count;
    smallGifts.set(uid, after);
    jobs = (before === 0 ? 1 : 0) + Math.floor(after / 20) - Math.floor(before / 20);
  }
  if (jobs <= 0) { drawNext(); return; }
  const base = { uid, user: String(g.user || '?'), avatar: g.avatar, test: !!g.test, sid: g.sid || null, gift: tier !== 'small', tier, giftName: g.gift, ids: [], style: g.style };
  const av = await avatarFor(base); base.img = av.img; base.url = av.url;
  // only now, when the gift print is really queued, it replaces the waiting chat print of the same viewer
  for (const list of [fresh, again]) { const i = list.findIndex(j => j.uid === uid); if (i >= 0) list.splice(i, 1); }
  for (let n = 0; n < Math.min(jobs, 10); n++) gifts.push({ ...base });
  const rank = { premium: 0, full: 1, small: 2 };
  gifts.sort((a, b) => rank[a.tier] - rank[b.tier]);
  drawNext();
}
function onLike(l) {
  const n = Math.max(1, Number(l.count) || 1);
  heat = clamp(heat + 0.006 * n, 0, 1); lastLikeAt = performance.now();
  sfx('fill', 0.9 + Math.random() * 0.3, 0.6);
}
function onFollow(f) {
  hud.toast({ small: 'NEW FOLLOWER', text: '❤ ' + String(f.user).slice(0, 20), ms: 2600 });
  followQueue.push(String(f.uid));
}

// ---- animation helpers (run in the frame loop, follow the speed) ----
const tweens = new Set();
/** fn(p, stop): p = 0..1; calling stop() ends the animation early */
function tween(sec, fn, fast = true) {
  return new Promise(res => { const tw = { p: 0, sec: Math.max(0.01, sec), fn, fast, res, stop: false }; tw.end = () => { tw.stop = true; }; tweens.add(tw); fn(0, tw.end); });
}
function runTweens(dt) {
  for (const tw of [...tweens]) {
    tw.p = Math.min(1, tw.p + dt * (tw.fast ? speed() : 1) / tw.sec);
    tw.fn(tw.p, tw.end);
    if (tw.p >= 1 || tw.stop) { tweens.delete(tw); tw.res(); }
  }
}
let motor = 0, motorKind = 'spiral';
async function travel(x, y, fast = 1) {
  const a = scene.headAt.clone(), d = Math.hypot(x - a.x, y - a.y);
  if (d < 2) return;
  motor = 0.8; motorKind = 'spiral';
  await tween(Math.max(0.12, d / 2600) / fast, p => { const e = ease(p); scene.setHead(a.x + (x - a.x) * e, a.y + (y - a.y) * e); });
}
function cum(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }

/** what the scene shows and plays when a step with a mishap starts */
function startFx(step) {
  const [x, y] = step.path[0];
  if (step.fx === 'blot') { sfx('splat'); scene.setShake(0.5); setTimeout(() => scene.setShake(0), 250); hud.toast({ small: 'OOPS!', text: '\u{1F4A7} Ink blot!', ms: 2200 }); }
  else if (step.fx === 'hole') {
    sfx('sizzle'); sfx('whoomp', 1.3, 0.6); scene.smokeAt(x, y, 1800); hud.toast({ small: 'TOO HOT!', text: '\u{1F525} Burned a hole in the paper!', ms: 2600 });
    const t0 = performance.now(), sz = (step.size || 50) / PW * scene.W * 3.2;
    const un = scene.addUpdater(() => { const u = (performance.now() - t0) / 1700; if (u >= 1) { scene.flame(3, 0, 0, 0); un(); } else scene.flame(3, x, y, sz * Math.sin(Math.PI * Math.min(1, u * 1.05)) + 0.001); });
  }
  else if (step.fx === 'scribble') { sfx('scribble'); scene.setShake(0.7); setTimeout(() => scene.setShake(0), 700); hud.toast({ small: 'OOPS!', text: '\u{1F92A} The head went crazy!', ms: 2400 }); }
  else if (step.fx === 'smear') { sfx('scribble', 0.7); scene.setJitter(0.02); setTimeout(() => scene.setJitter(0), 300); hud.toast({ small: 'OOPS!', text: '\u{1F4A8} Smeared!', ms: 2200 }); }
  else if (step.fx === 'sparks') { sfx('zap'); scene.burstAtHead(40, 0xffd060, 1.2); scene.burst(x, y, 20, 0xfff0a0, 0.8); scene.smokeAt(x, y, 1500); scene.setShake(1); setTimeout(() => scene.setShake(0), 500); hud.toast({ small: 'BZZZT!', text: '⚡ Short circuit!', ms: 2400 }); }
  else if (step.fx === 'marker') sfx('marker');
}
/** runs one print step; stopAt (0..1) breaks the picture off there (misprint). returns the progress reached */
async function runStep(slot, step, stopAt = 1) {
  if (!step.path || !step.path.length) { scene.setProgress(slot, step.id + 1); return 1; }
  await travel(step.path[0][0], step.path[0][1]);
  if (step.fx) startFx(step);
  if (step.kind === 'pop') { scene.setProgress(slot, step.id + 1); if (!step.fx) sfx('pop', 1 + Math.random() * 0.4); motor = 0; await tween(step.dur, () => {}, !step.fx); return 1; }
  const P = step.path, C = cum(P), L = C.at(-1) || 1, img = step.kind === 'image';
  let row = -1, k = 1, last = -1;
  motor = img ? 1 : 0.85; motorKind = img ? step.method : 'spiral';
  if (img) scene.setTool(true);
  await tween(step.dur, (p, stop) => {
    if (p >= stopAt) { p = stopAt; stop(); }
    const s = p * L;
    while (k < C.length - 1 && C[k] < s) k++;
    while (k > 1 && C[k - 1] > s) k--;
    const f = (s - C[k - 1]) / ((C[k] - C[k - 1]) || 1), a = P[k - 1], b = P[Math.min(k, P.length - 1)];
    if (img && step.method === 'type') { scene.setHead(b[0], b[1]); if (k !== last) { last = k; sfx('clack', 0.9 + Math.random() * 0.25); } }
    else scene.setHead(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
    scene.setProgress(slot, step.id + Math.min(0.9999, p));
    if (step.kind === 'path' && P.length > 2 && P.length < 40) { const r = Math.floor(p * P.length / 2); if (r !== row) { row = r; sfx('rattle', 0.9 + speed() * 0.12); } }
  });
  scene.setTool(false);
  if (img && step.method === 'type' && stopAt >= 1) sfx('bell');
  if (stopAt >= 1) scene.setProgress(slot, step.id + 1);
  return Math.min(1, stopAt);
}

// ---- the stamp machine ----
async function stampDown(slot, step) {
  const s = step.stamp;
  {
    // the stamp machine hangs on the right of the bar: the print head always makes room to the LEFT of the stamp spot
    const away = Math.max(-140, s.x - 400);
    await travel(away, s.y, 1.4); motor = 0.5; motorKind = 'spiral';
    const park = 1175;       // page pixels of the parking place over the right rail
    await tween(0.35, p => scene.armPose(park + (s.x - park) * ease(p), 0, s.color), false);
    motor = 0; sfx('ratchet');
    await tween(0.4, p => scene.armPose(s.x, -0.12 * ease(p), s.color), false);
    await tween(0.1, p => scene.armPose(s.x, -0.12 + 1.12 * p * p, s.color), false);
    scene.setProgress(slot, step.id + 1); sfx('stamp'); scene.setShake(0.7);
    await tween(0.18, () => {}, false); scene.setShake(0);
    await tween(0.3, p => scene.armPose(s.x, 1 - ease(p), s.color), false);
    await tween(0.3, p => scene.armPose(s.x + (park - s.x) * ease(p), 0, s.color), false);
    scene.armPose(null, 0);
  }
}

// ---- one print ----
let variantTurn = 0, headTurn = 0, deluxeTurn = 0, lastFull = false, stepInfo = null, printNo = 0;
async function printJob(job) {
  const page = strip[1];
  const number = todayCount() + 1;
  printNo++;
  let special = forceSpecial; forceSpecial = null;
  if (!special && !job.gift && number % 100 === 0) special = 'gold';
  if (!special && !job.gift && Math.random() * 100 < opts.specialChance) special = pick(['ticket', 'holo']);
  if (job.tier === 'premium') special = 'premium';
  const useFrame = !!job.frame && !job.gift && !special;
  const full = job.gift || special === 'gold' || useFrame;
  if (special === 'gold') page.kind = 'gold';
  scene.setPages(strip);     // gold paper
  if (!full && used === 0) page.collage = opts.arrange === 'collage' ? collageCells() : null;
  const cell = full ? -1 : page.collage ? page.collage[Math.min(used, 2)] : used;
  const variant = job.variant || (opts.variant === 'mix' ? (variantTurn++ % 5) + 1 : parseInt(opts.variant, 10) || 1);
  const method = job.method || (opts.head === 'mix' ? METHODS[headTurn++ % METHODS.length] : (METHODS.includes(opts.head) ? opts.head : 'spiral'));
  scene.setHeadKind(method);
  // does something go wrong? (never on whole pages that were paid for, never twice for the same viewer in a row)
  let mishap = null;
  if (!full && !job.retry) {
    if (forceMishap && !['jam', 'fire'].includes(forceMishap)) { mishap = forceMishap; forceMishap = null; }
    else if (!opts.faultsOn) mishap = null;
    else if (opts.misprintEvery > 0 && printNo % opts.misprintEvery === 0) mishap = 'misprint';
    else if (Math.random() * 100 < opts.mishapChance) mishap = pick(['hole', 'blot', 'scribble', 'ghost', 'wrong', 'smear', 'sparks', 'misprint']);
  }
  // first print ever of this viewer: always found out (the stamp setting only decides whether the stamp is printed)
  const firstEver = job.retry ? !!job.firstEver : job.test ? (!testSeen.has(job.uid) && (testSeen.add(job.uid), true)) : await api.firstPrint(job.uid).catch(() => false);
  const isNew = !!opts.newStamp && firstEver;
  const p = { name: job.user, uid: job.uid, img: job.img, variant, method, full, gift: job.gift, giftName: job.giftName, special, number,
    imgFx: mishap === 'ghost' || mishap === 'wrong' ? mishap : null,
    afterImage: mishap && !['ghost', 'wrong', 'misprint'].includes(mishap) ? (pg, g) => mishapSteps(mishap, pg, g) : null };
  let style = null;
  if (special === 'premium') style = job.style || (opts.deluxe === 'mix' ? DELUXE[deluxeTurn++ % DELUXE.length] : (DELUXE.includes(opts.deluxe) ? opts.deluxe : 'gold'));
  const lay = useFrame ? layoutFrame(page, p, job.frame, opts.frameName) : style ? layoutDeluxe(page, style, p) : typeof cell === 'object' ? layoutTilted(page, cell, p) : layoutPrint(page, cell, p);
  scene.refreshTextures();
  sfx(special === 'gold' || special === 'ticket' || special === 'premium' ? 'gold' : 'beep');
  if (special === 'premium') hud.toast({ small: 'THANK YOU', text: '\u{1F49B} DELUXE PRINT for ' + job.user.slice(0, 16), img: job.url, gold: true, ms: 4200 });
  else if (special === 'gold') hud.toast({ small: 'PRINT No. ' + number, text: '✨ GOLDEN PAGE for ' + job.user.slice(0, 16), img: job.url, gold: true, ms: 4200 });
  else if (special === 'ticket') hud.toast({ small: 'RARE PRINT', text: '\u{1F3AB} GOLDEN TICKET!', img: job.url, gold: true, ms: 3600 });
  else if (special === 'holo') hud.toast({ small: 'RARE PRINT', text: '\u{1F308} HOLO FRAME!', img: job.url, ms: 3200 });
  if (mishap === 'ghost') setTimeout(() => hud.toast({ small: 'OOPS!', text: '\u{1F47B} Double vision!', ms: 2400 }), 1500);
  if (mishap === 'wrong') setTimeout(() => hud.toast({ small: 'OOPS!', text: '\u{1F3A8} Wrong ink colours!', ms: 2400 }), 1500);
  const { x, y, w, h } = lay.box;
  for (let i = 0; i < lay.steps.length; i++) {
    const st = lay.steps[i];
    stepInfo = { variant, method, mishap, style, i, n: lay.steps.length, kind: st.kind, user: job.user };
    if (mishap === 'misprint' && st === lay.imageStep) {
      // the picture breaks off: stutter, stop, cross it out with the red pen, print it again in the next place
      const f = await runStep(1, st, 0.38 + Math.random() * 0.3);
      motor = 0; sfx('oops'); scene.setShake(0.8); await tween(0.5, () => {}, false); scene.setShake(0);
      hud.toast({ small: 'MISPRINT!', text: '❌ Sorry ' + job.user.slice(0, 14) + ' – again!', ms: 3000 });
      voidUnprinted(page, lay.box, st.id, f);
      const cross = crossSteps(page, { x: lay.center[0] - lay.R * 1.15, y: lay.center[1] - lay.R * 1.15, w: lay.R * 2.3, h: lay.R * 2.3 });
      scene.refreshTextures(); scene.setProgress(1, cross[0].id - 0.001);
      scene.setHeadKind('spiral');
      for (const c of cross) await runStep(1, c);
      scene.setProgress(1, page.nextId); stepInfo = null;
      used++;
      return { retry: true, isNew, firstEver };
    }
    await runStep(1, st);
  }
  stepInfo = null;
  // stamps
  if (job.gift) { const s = stepStamp(page, x + w * 0.76, y + h * 0.88, 190, String(opts.stampText || 'VIP').toUpperCase().slice(0, 8), job.tier === 'premium' ? '#b8860b' : '#c4122f'); scene.refreshTextures(); await stampDown(1, s); }
  if (isNew) { const s = stepStamp(page, x + w - (full ? 150 : 74), y + (full ? 160 : 78), full ? 150 : 104, 'NEW', '#1857c9', 0.28); scene.refreshTextures(); await stampDown(1, s); sfx('ding'); }
  if (sealFor.has(job.uid)) { sealFor.delete(job.uid); const s = stepSeal(page, x + (full ? 150 : 74), y + (full ? 160 : 80), full ? 80 : 54); scene.refreshTextures(); await stampDown(1, s); sfx('ding', 0.8); }
  // a visitor comes by
  let visitor = forceVisitor; forceVisitor = null;
  if (!visitor && opts.faultsOn && Math.random() * 100 < opts.visitorChance) visitor = pick(VISITORS);
  if (visitor) await visit(visitor, page, lay.box, job.user);
  scene.setProgress(1, page.nextId);
  // used ink
  const use = opts.inkInfinite ? 0 : 1 / Math.max(3, opts.inkPrints) * (full ? 2 : 1);
  for (let i = 0; i < 4; i++) ink[i] = clamp(ink[i] - use * (0.75 + Math.random() * 0.5), 0, 1);
  scene.setInk(ink); hud.setInk(ink);
  // bookkeeping
  const first = !printed.has(job.uid);
  printed.add(job.uid);
  cellOf.set(job.uid, { page, box: lay.box, full });
  hud.setToday(todayCount(1));
  api.statsPrint({ real: !job.test && !!job.sid, sid: job.sid || null, gift: !!job.gift, firstOfUser: first });   // booked in the stream it started in
  if (!job.test) api.seenMark(job.uid);
  api.ctl({ type: 'printed', ids: job.ids, user: job.user });
  if (full) used = cap(); else used++;
  lastFull = full;
  return { retry: false };
}
async function visit(kind, page, box, user) {
  const { x, y, w, h } = box;
  const flip = Math.random() < 0.5;
  const from = [x + w * (flip ? 0.95 : 0.05), y + h * 0.92], to = [x + w * (flip ? 0.05 : 0.95), y + h * 0.1];
  hud.toast({ small: kind === 'ufo' ? 'WHAT?!' : 'OOPS!', text: (VISITOR_TEXT[kind] || '').replace('{n}', String(user).slice(0, 14)), ms: 3600 });
  await travel(PW / 2, 20, 1.5); motor = 0;
  const s = kind === 'cat' ? stepPaws(page, from, to) : visitors.marks(kind, page, from, to);
  scene.refreshTextures();
  const ms = kind === 'cat' ? 3400 : visitors.ms(kind);
  if (kind === 'cat') sfx('meow');
  const walk = kind === 'cat' ? scene.walkCat(from, to, ms) : visitors.run(kind, from, to, sfx);
  // the marks appear where the visitor is (it starts and ends outside the paper)
  const r = 0.9 / 2.2, single = s && s.path.length === 1;
  if (s) await tween(ms / 1000, q => scene.setProgress(1, single ? (q > (s.at || 0.5) ? s.id + 0.9999 : s.id - 0.5) : s.id + clamp(q * (1 + 2 * r) - r, 0, 0.9999)), false);
  await walk;
  if (s) scene.setProgress(1, s.id + 1);
}

// ---- the ink is empty: viewers type FILL, then the tanks are changed ----
let swapTurn = 0;
async function inkEmpty() {
  forceInk = false;
  await travel(PW / 2, 60, 1.4); motor = 0;
  sfx('empty');
  for (let i = 0; i < 4; i++) ink[i] = Math.min(ink[i], 0.03);
  scene.setInk(ink); hud.setInk(ink);
  alertNow = { kind: 'ink', word: /\b(re)?fill\b/i, need: clamp(opts.fillNeed | 0, 1, 50), have: 0, by: new Map(), title: 'INK EMPTY', say: 'FILL' };
  hud.alert(alertNow); api.ctl({ type: 'alert', on: true });
  const t0 = performance.now();
  while (alertNow.have < alertNow.need && performance.now() - t0 < 60000) await sleep(80);
  hud.alert(null); alertNow = null; api.ctl({ type: 'alert', on: false });
  const variant = opts.inkSwap === 'mix' ? (swapTurn++ % 5) + 1 : clamp(parseInt(opts.inkSwap, 10) || 1, 1, 5);
  const from = ink.slice(), to = [1, 1, 1, 1];
  hud.toast({ small: 'THANK YOU', text: '\u{1F58B}️ Fresh ink!', ms: 2600 });
  sfx(variant === 1 || variant === 4 ? 'swoosh' : 'pour');
  swapInfo = variant;
  await tween(variant === 3 ? 3.2 : 2.6, p => {
    scene.inkSwap(variant, p, from, to);
    for (let i = 0; i < 4; i++) ink[i] = from[i] + (to[i] - from[i]) * p;
    hud.setInk(ink);
    if (variant === 5 && Math.random() < 0.3) scene.burstAtHead(3, pick([0x00a5e0, 0xe0167a, 0xf5d000, 0xffffff]), 0.7);
  }, false);
  swapInfo = 0;
  for (let i = 0; i < 4; i++) ink[i] = 1;
  scene.setInk(ink); hud.setInk(ink); sfx('fix');
}
let swapInfo = 0;

// ---- moving the paper on (sometimes it jams, sometimes it catches fire) ----
async function feedPage() {
  await travel(PW / 2, 40, 1.4);
  motor = 0;
  const willJam = forceJam || (opts.faultsOn && Math.random() * 100 < opts.jamChance);
  const willBurn = forceFire || (opts.faultsOn && !willJam && Math.random() * 100 < opts.mishapChance / 2);
  forceJam = false; forceFire = false;
  sfx('feed');
  const run = async (a, b, sec) => tween(sec, p => { const f = a + (b - a) * ease(p); scene.setFeed(f); scene.glowEdge(0.9); }, false);
  if (willJam) {
    await run(0, 0.22, 0.45);
    sfx('jam'); scene.setShake(1); scene.setSmoke(1);
    alertNow = { kind: 'jam', word: /\bfix\b/i, need: clamp(opts.jamNeed | 0, 1, 50), have: 0, by: new Map(), title: 'PAPER JAM', say: 'FIX' };
    hud.alert(alertNow); api.ctl({ type: 'alert', on: true });
    const t0 = performance.now();
    let jig = 0;
    while (alertNow.have < alertNow.need && performance.now() - t0 < 90000) { jig++; scene.setJitter(Math.sin(jig) * 0.006); await sleep(80); }
    scene.setJitter(0); scene.setShake(0); hud.alert(null); alertNow = null; api.ctl({ type: 'alert', on: false });
    sfx('fix'); hud.toast({ small: 'THANK YOU', text: '\u{1F527} Printer fixed!', ms: 2200 });
    await sleep(600); scene.setSmoke(0);
    sfx('feed');
    await run(0.22, 1, 1.15);
  } else await run(0, 1, 1.4);
  const dropped = strip[3];            // falls off the end of the paper strip
  strip = [createPage(), strip[0], strip[1], strip[2]];
  scene.setFeed(0); showStrip(); scene.setProgress(1, 0);
  if (dropped) {                       // free its graphics memory and the two big canvases (cellOf kept the page alive)
    for (const [uid, c] of cellOf) if (c.page === dropped) cellOf.delete(uid);
    scene.releasePage(dropped);
  }
  used = 0;
  if (willBurn && strip[2]) await paperFire();
}
/** the paper near the fire catches fire for a moment; it goes out and leaves burn marks */
async function paperFire() {
  const page = strip[2];
  hud.toast({ small: 'HOT!', text: '\u{1F525} The paper caught fire!', ms: 3000 });
  sfx('whoomp'); sfx('sizzle', 0.8);
  const xs = [PW * (0.15 + Math.random() * 0.2), PW * (0.42 + Math.random() * 0.16), PW * (0.68 + Math.random() * 0.2)];
  const yLocal = PH * 0.2;                       // on the finished page (it lies just above the table edge)
  let marked = false;
  await tween(2.6, p => {
    const sz = Math.sin(Math.PI * p) ** 0.7;
    xs.forEach((x, i) => scene.flame(i, x, PH + yLocal + (i % 2) * 40, (0.5 + 0.18 * i) * sz + 0.001));
    scene.glowEdge(0.8);
    if (p > 0.45 && !marked) { marked = true; scorch(page, xs, yLocal - 60); scene.refreshTextures(); scene.smokeAt(xs[1], PH + yLocal, 1600); }
  }, false);
  for (let i = 0; i < 3; i++) scene.flame(i, 0, 0, 0);
}

// ---- the worker: one print after the other ----
function takeJob() {
  if (gifts.length) return gifts.shift();
  if (fresh.length) return fresh.shift();
  if (again.length) return again.shift();
  return null;
}
// a different LIVE: chat prints of the old stream are dropped, paid gift prints stay (they are booked in their own stream)
function startNewStream() { epoch++; printed.clear(); smallGifts.clear(); again.length = 0; fresh.length = 0; testSeen.clear(); drawNext(); }
let testHold = false;
async function worker() {
  for (;;) {
    try {
      if (testHold) { await sleep(50); continue; }
      if (isPaused() || editing) { motor = 0; await sleep(100); continue; }
      if (forceMishap === 'jam') { forceMishap = null; forceJam = true; }
      if (forceMishap === 'fire') { forceMishap = null; forceFire = true; }
      if ((forceJam || forceFire) && !alertNow) { await feedPage(); continue; }
      if (opts.inkInfinite && !forceInk) { for (let i = 0; i < 4; i++) ink[i] = 1; }
      if (forceInk || Math.min(...ink) <= 0.05) { await inkEmpty(); continue; }
      // heart seals for followers whose print is still on the page being printed
      while (followQueue.length) {
        const uid = followQueue.shift(), c = cellOf.get(uid);
        if (c && c.page === strip[1]) {
          const s = stepSeal(c.page, c.box.x + (c.full ? 150 : 74), c.box.y + (c.full ? 160 : 80), c.full ? 80 : 54); scene.refreshTextures();
          await stampDown(1, s); sfx('ding', 0.8); scene.setProgress(1, c.page.nextId);
        } else sealFor.add(uid);
      }
      const job = takeJob();
      if (!job) { motor = 0; await sleep(120); continue; }
      current = job;
      drawNext();
      if (opts.framesOn && !job.gift && !job.frame) { const use = ownFrames.filter(f => f.use !== false); if (use.length) job.frame = pick(use); }
      const wholePage = !!job.frame || job.gift || forceSpecial === 'gold' || (!job.gift && (todayCount() + 1) % 100 === 0);
      if ((wholePage && used > 0) || used >= cap()) await feedPage();
      const r = await printJob(job);
      if (r && r.retry) {       // misprint: the same viewer again, right away, without another accident
        if (used >= cap()) await feedPage();
        await printJob({ ...job, retry: true, isNew: r.isNew, firstEver: r.firstEver });
      }
      current = null;
      drawNext();
      if (used >= cap()) {
        // let the finished page lie there for a moment (a whole page longer), then move it on
        await travel(PW / 2, 40, 1.2); motor = 0;
        await tween(lastFull ? 5 : 1.2, () => {}, false);
        await feedPage();
      } else await travel(PW / 2, 40, 1.2);
      motor = 0;
    } catch (e) { console.error(e); window.__err = String(e && e.stack || e); stepInfo = null; current = null; scene.setTool(false); scene.setShake(0); await sleep(300); }
  }
}

// ---- frame loop ----
let last = performance.now(), frameMs = 0, msSum = 0, frames = 0;
function loop() {
  const t0 = performance.now();
  const dt = Math.min(0.05, (t0 - last) / 1000); last = t0;
  if (!isPaused()) {
    // cooling down: no likes for a while -> slower again
    if (t0 - lastLikeAt > opts.coolSec * 1000) heat = Math.max(0, heat - dt * 0.06);
    runTweens(dt);
    scene.frame(dt);
  }
  hud.setSpeed(speed());
  setMotor(isPaused() ? 0 : motor, 0.8 + speed() * 0.22, motorKind);
  scene.placeVideo();
  scene.render();
  const ms = performance.now() - t0; msSum += ms; frames++;
  requestAnimationFrame(loop);
}
setInterval(() => { if (frames) frameMs = msSum / frames; msSum = 0; frames = 0; }, 1000);
requestAnimationFrame(loop);
worker();

// ---- video at the bottom ----
const vid = $('vid');
let videoVol = 0.6, videoSound = false, hasVideo = false;
function fireSound() { setFireSound(opts.fireSound && !hasVideo && !isPaused()); }
function setVideo(url, sound) {
  videoSound = !!sound;
  vid.muted = !videoSound; vid.volume = videoVol;
  if (!url) { vid.removeAttribute('src'); vid.load(); scene.setVideo(null); hasVideo = false; fireSound(); return; }
  vid.src = url;
  vid.onloadeddata = () => { scene.setVideo(vid); hasVideo = true; fireSound(); vid.play().catch(() => {}); };
  vid.onerror = () => { scene.setVideo(null); hasVideo = false; fireSound(); };
}
function pause(on) { setPaused(on); if (on) vid.pause(); else vid.play().catch(() => {}); fireSound(); }
// space bar in the game window: pause / go on
window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); pause(!isPaused()); } });

// ---- settings window ----
let musicOn = true;
api.onCtl(m => {
  if (m.type === 'command') onMessage({ uid: m.uid, user: m.user, text: m.text, id: m.id, avatar: m.avatar || null, test: true, boost: m.boost });
  else if (m.type === 'opts') { if (!window.__lockOpts) Object.assign(opts, m.opts || {}); $('hud').querySelector('.cta').style.display = opts.cta ? '' : 'none'; scene.setFire(opts.fire); fireSound(); }
  else if (m.type === 'vol') { setVolumes(m.music, m.sfx); videoVol = m.video ?? videoVol; vid.volume = videoVol; }
  else if (m.type === 'video') setVideo(m.url, m.sound);
  else if (m.type === 'music') setMusic(m.data, m.loop, () => api.ctl({ type: 'musicEnded' }));
  else if (m.type === 'musicToggle') { musicOn = toggleMusic(); api.ctl({ type: 'musicState', on: musicOn }); }
  else if (m.type === 'pause') pause(m.on);
  else if (m.type === 'layout') { layout.set(m.layout); scene.setView((m.layout && m.layout.view) || null); }
  else if (m.type === 'ownChanged') loadOwn();
  else if (m.type === 'framesChanged') loadFrames();
  else if (m.type === 'layoutEdit') { editing = !!m.on; hud.samples(editing); if (editing) layout.start('play'); else layout.stop(); }
  else if (m.type === 'newStream') startNewStream();
  else if (m.type === 'testLikes') onLike({ count: m.count || 25 });
  else if (m.type === 'testJam') forceJam = true;
  else if (m.type === 'testSpecial') forceSpecial = m.kind;
  else if (m.type === 'testMishap') forceMishap = m.kind;
  else if (m.type === 'testVisitor') forceVisitor = m.kind;
  else if (m.type === 'testInk') forceInk = true;
  else if (m.type === 'testDeluxe') onGift({ uid: 'deluxe-' + Date.now(), user: m.user || 'Deluxe Test', gift: 'Hand Heart', count: 1, diamonds: 100, test: true, style: m.kind });
  else if (m.type === 'testFollow') { const last = [...cellOf.keys()].at(-1); if (last) onFollow({ uid: last, user: m.user || 'Test' }); }
  else if (m.type === 'resetToday') { try { localStorage.removeItem('printsToday'); } catch {} hud.setToday(0); }
  else if (m.type === 'clearQueue') { gifts.length = fresh.length = again.length = 0; drawNext(); }
});
api.onChat(m => onMessage(m));
api.onGift(g => onGift(g));
api.onLike(l => onLike(l));
api.onFollow(f => onFollow(f));
fireSound();
api.ctl({ type: 'ready' });
setInterval(() => {
  api.ctl({ type: 'status', paused: isPaused(), level: currentLevel(), audio: audioState(), ready: true, ms: frameMs,
    speed: speed(), ink: ink.slice(), today: todayCount(), queue: { gifts: gifts.length, fresh: fresh.length, again: again.length }, printed: printed.size,
    jam: alertNow ? { have: alertNow.have, need: alertNow.need, say: alertNow.say, kind: alertNow.kind } : null, used });
}, 500);
// for screenshots and checks from outside (developer tools)
window.__sp = { reloadOwn: loadOwn, opts, scene, hud, get stepInfo() { return stepInfo; }, pause, onMessage, onGift, onLike, onFollow, get strip() { return strip; }, get ink() { return ink; },
  setForce(k) { forceSpecial = k; }, jamNow() { forceJam = true; }, mishap(k) { forceMishap = k; }, visitor(k) { forceVisitor = k; }, inkNow() { forceInk = true; },
  get swap() { return swapInfo; }, get alert() { return alertNow ? alertNow.kind : null; },
  get busy() { return !!stepInfo || tweens.size > 0; }, get queued() { return gifts.length + fresh.length + again.length; },
  startNewStream, set hold(v) { testHold = !!v; },
  get q() { return { gifts: gifts.map(j => j.uid + ':' + j.tier), fresh: fresh.map(j => j.uid), again: again.map(j => j.uid), current: current && current.uid, epoch }; } };
