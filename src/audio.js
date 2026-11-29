// Sound: synthesized printer sounds + background music + the sound of the video. The game window's audio is
// what LIVE Studio captures. Taken over from World Rise: limiter, soft clipper and music ducking keep loud
// effects (and many at once) from distorting the music.

const actx = new AudioContext();

function buildBus(c) {
  const musicGain = c.createGain(), duckGain = c.createGain(), sfxGain = c.createGain(), videoGain = c.createGain(), master = c.createGain();
  const comp = c.createDynamicsCompressor(), shaper = c.createWaveShaper();
  musicGain.connect(duckGain); duckGain.connect(master); sfxGain.connect(master); videoGain.connect(master);
  master.gain.value = 0.85;
  master.connect(comp); comp.connect(shaper);
  comp.threshold.value = -10; comp.knee.value = 4; comp.ratio.value = 20; comp.attack.value = 0.002; comp.release.value = 0.15;
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) {
    const x = i / (curve.length - 1) * 2 - 1, a = Math.abs(x);
    curve[i] = a < 0.85 ? x : Math.sign(x) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15));
  }
  shaper.curve = curve; shaper.oversample = '2x';
  function duck(depth, hold, release) {
    const g = duckGain.gain, t = c.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.008);
    g.setTargetAtTime(1, t + hold, release / 3);
  }
  return { musicGain, sfxGain, videoGain, out: shaper, duck };
}

const bus = buildBus(actx);
const analyser = actx.createAnalyser();
analyser.fftSize = 1024;
bus.out.connect(actx.destination); bus.out.connect(analyser);
bus.musicGain.gain.value = 0.5; bus.sfxGain.gain.value = 0.8; bus.videoGain.gain.value = 0.6;

const levelBuf = new Float32Array(analyser.fftSize);
export function currentLevel() {
  analyser.getFloatTimeDomainData(levelBuf);
  let sum = 0; for (let i = 0; i < levelBuf.length; i++) sum += levelBuf[i] * levelBuf[i];
  return Math.min(1, Math.sqrt(sum / levelBuf.length) * 3.5);
}
export const audioState = () => actx.state;

// Near-silent noise keeps SpeedPrintLive.exe listed as an active audio app in LIVE Studio.
(function keepAlive() {
  const len = actx.sampleRate * 2, b = actx.createBuffer(1, len, actx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.0006;
  const s = actx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(actx.destination); s.start();
})();

// ---- Effects (synthesized, no files needed) ----
const SR = 44100;
function render(seconds, f) {
  const n = Math.floor(SR * seconds), buf = actx.createBuffer(1, n, SR), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, f(i / SR, i)));
  return buf;
}
const TAU = Math.PI * 2;
const rndSeed = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const buffers = {
  // the print head motor: loops seamlessly (all tones fit 2 s exactly)
  motor: (() => { const r = rndSeed(7); let lp = 0, lp2 = 0; return render(2, t => {
    lp += ((r() * 2 - 1) - lp) * 0.12; lp2 += (lp - lp2) * 0.2;
    return Math.sin(TAU * 196 * t) * 0.16 + Math.sin(TAU * 392 * t) * 0.07 + Math.sin(TAU * 588.5 * t) * 0.035 + Math.sin(TAU * 1176 * t) * 0.02 * (0.6 + 0.4 * Math.sin(TAU * 6 * t)) + lp2 * 0.35;
  }); })(),
  // short rattle of the head going over a line of text
  rattle: (() => { const r = rndSeed(3); return render(0.45, t => { const k = Math.floor(t * 70); const u = t * 70 - k; return (r() * 2 - 1) * Math.exp(-u * 14) * 0.45 * (k % 2 ? 0.7 : 1) * Math.min(1, (0.45 - t) * 20); }); })(),
  // a page moves on: rollers, the rush of the paper, two clacks
  feed: (() => { const r = rndSeed(11); let lp = 0, lp2 = 0, ph = 0; return render(1.5, t => {
    const w = r() * 2 - 1; lp += (w - lp) * 0.3; lp2 += (w - lp2) * 0.04; ph += TAU * (62 + 8 * Math.sin(t * 6)) / SR;
    const env = Math.min(1, t * 10) * Math.min(1, (1.35 - t) * 5);
    let v = (lp - lp2) * 1.2 * Math.max(0, env) * (0.7 + 0.3 * Math.sin(TAU * 23 * t));     // paper rush
    v += (((ph / TAU) % 1) * 2 - 1) * 0.14 * Math.max(0, env);                               // roller motor
    for (const c of [0.02, 1.3]) { const u = t - c; if (u > 0) v += Math.sin(TAU * 140 * u) * Math.exp(-u * 45) * 0.8 + w * Math.exp(-u * 90) * 0.5; }
    return v;
  }); })(),
  // rubber stamp hits the paper
  stamp: (() => { const r = rndSeed(5); let lp = 0; return render(0.5, t => { lp += ((r() * 2 - 1) - lp) * 0.18; return Math.sin(TAU * (70 + 60 * Math.exp(-t * 30)) * t) * Math.exp(-t * 16) * 0.95 + lp * 1.6 * Math.exp(-t * 28); }); })(),
  // a new print starts: two short beeps like a real printer
  beep: render(0.32, t => { let v = 0; for (const [f, s] of [[1760, 0], [2093, 0.13]]) { const u = t - s; if (u > 0 && u < 0.1) v += Math.sin(TAU * f * u) * 0.22 * Math.min(1, u * 300) * Math.min(1, (0.1 - u) * 300); } return v; }),
  // ornaments pop up
  pop: render(0.12, t => Math.sin(TAU * (600 + 1600 * t) * t) * Math.exp(-t * 32) * 0.5),
  // the paper jams: crunch and a warning
  jam: (() => { const r = rndSeed(9); return render(1.6, t => { let v = 0; if (t < 0.5) v += (r() * 2 - 1) * (r() < 0.2 ? 0.9 : 0.3) * Math.exp(-t * 4); const u = t - 0.55; if (u > 0) { const k = Math.floor(u / 0.25); if (k < 3 && (u % 0.25) < 0.16) v += ((Math.sin(TAU * 880 * u) > 0) ? 0.18 : -0.18); } return v; }); })(),
  // the jam is fixed: ratchet and a happy chime
  fix: (() => { const r = rndSeed(13); return render(1.1, t => { let v = 0; if (t < 0.4) { const u = (t * 30) % 1; v += (r() * 2 - 1) * Math.exp(-u * 18) * 0.5; } for (const [f, s] of [[784, 0.45], [1046.5, 0.58], [1318.5, 0.71]]) { const u = t - s; if (u > 0) v += Math.sin(TAU * f * u) * Math.exp(-u * 6) * 0.22; } return v; }); })(),
  // golden prints, tickets: bright chime arpeggio
  gold: render(1.6, t => { let v = 0; [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((fr, k) => { const u = t - k * 0.09; if (u > 0) v += (Math.sin(TAU * fr * u) + 0.3 * Math.sin(TAU * 2 * fr * u)) * Math.exp(-u * 3.2) * 0.18; }); return v; }),
  // a new viewer gets the NEW stamp, a follower gets the seal
  ding: render(0.6, t => (Math.sin(TAU * 1318.5 * t) + 0.4 * Math.sin(TAU * 2637 * t)) * Math.exp(-t * 7) * 0.3),
  // likes fill up the ink
  fill: (() => { let ph = 0; return render(0.35, t => { ph += TAU * (300 + 900 * t) / SR; return Math.sin(ph) * 0.18 * Math.sin(Math.PI * t / 0.35); }); })(),
  // the cat
  meow: (() => { let ph = 0; return render(0.75, t => { const f = 520 + 260 * Math.sin(Math.PI * Math.min(1, t / 0.6)) - 120 * t; ph += TAU * f / SR; const env = Math.min(1, t * 12) * Math.max(0, 1 - t / 0.75); return (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)) * 0.18 * env * (0.8 + 0.2 * Math.sin(TAU * 30 * t)); }); })()
};

let activeVoices = 0; const lastPlayed = {};
const MAX_VOICES = 12;
const MIN_GAP = { rattle: 0.18, pop: 0.06, ding: 0.2, fill: 0.25, beep: 0.3 };
const DUCK = { feed: 0.35, stamp: 0.4, jam: 0.5, fix: 0.35, gold: 0.45, beep: 0.1, rattle: 0.08, pop: 0.1, ding: 0.2, fill: 0.1, meow: 0.3 };
const LOUD = { rattle: 0.55, pop: 0.7 };
export function sfx(name, rate = 1, vol = 1) {
  const now = actx.currentTime;
  if (!buffers[name] || activeVoices >= MAX_VOICES || now - (lastPlayed[name] ?? -9) < (MIN_GAP[name] ?? 0.02)) return;
  lastPlayed[name] = now;
  bus.duck(DUCK[name] ?? 0.2, 0.09, 0.25);
  const src = actx.createBufferSource(); src.buffer = buffers[name]; src.playbackRate.value = rate;
  const g = actx.createGain(); g.gain.value = (LOUD[name] ?? 1) * vol;
  src.connect(g); g.connect(bus.sfxGain);
  activeVoices++; src.onended = () => { activeVoices--; };
  src.start();
}

// ---- more sounds: the print heads, the fire, mishaps and visitors ----
Object.assign(buffers, {
  // needle printer: the classic rasping buzz, in short bursts
  loopMatrix: (() => { const r = rndSeed(21); return render(2, t => { const burst = ((t * 7) % 1) < 0.82 ? 1 : 0, sq = Math.sin(TAU * 2350 * t) > 0 ? 1 : -1, pins = Math.sin(TAU * 180 * t) > 0.2 ? 1 : 0.25; return (sq * 0.1 * pins + (r() * 2 - 1) * 0.07 + Math.sin(TAU * 118 * t) * 0.08) * burst; }); })(),
  // laser: a high steady hum with a quick flutter
  loopLaser: render(2, t => Math.sin(TAU * 1480 * t + 2.5 * Math.sin(TAU * 31 * t)) * 0.09 + Math.sin(TAU * 2960 * t) * 0.03 + Math.sin(TAU * 60 * t) * 0.1 * (0.7 + 0.3 * Math.sin(TAU * 4 * t))),
  // ink jet: swish to the right, swish to the left
  loopInkjet: (() => { const r = rndSeed(23); let lp = 0; return render(2, t => { const u = (t * 2.5) % 1; lp += ((r() * 2 - 1) - lp) * (0.25 + 0.4 * u); return lp * 0.55 * Math.sin(Math.PI * u) ** 0.6 + Math.sin(TAU * (240 + 90 * u) * t) * 0.05; }); })(),
  // airbrush: hissing air
  loopSpray: (() => { const r = rndSeed(25); let lp = 0, hp = 0; return render(2, t => { const w = r() * 2 - 1; lp += (w - lp) * 0.55; hp = w - lp; return (hp * 0.33 + lp * 0.08) * (0.85 + 0.15 * Math.sin(TAU * 3 * t)); }); })(),
  // typewriter: one key hits the paper
  clack: (() => { const r = rndSeed(27); return render(0.09, t => (r() * 2 - 1) * Math.exp(-t * 110) * 0.75 + Math.sin(TAU * 900 * t) * Math.exp(-t * 70) * 0.35 + Math.sin(TAU * 140 * t) * Math.exp(-t * 40) * 0.5); })(),
  bell: render(0.9, t => (Math.sin(TAU * 2093 * t) + 0.5 * Math.sin(TAU * 4186 * t)) * Math.exp(-t * 5) * 0.3),
  // the fire: low roar and crackling, loops
  loopFire: (() => { const r = rndSeed(31); let lp = 0, lp2 = 0; const len = 6, pops = Array.from({ length: 70 }, () => [r() * len, 0.2 + r() * 0.8, 900 + r() * 3200]);
    return render(len, t => { const w = r() * 2 - 1; lp += (w - lp) * 0.02; lp2 += (w - lp2) * 0.2; let v = lp * 2.4 * (0.8 + 0.2 * Math.sin(TAU * t / len * 3)) + lp2 * 0.035;
      for (const [s, a, f] of pops) { const u = t - s; if (u > 0 && u < 0.03) v += (w * 0.7 + Math.sin(TAU * f * u) * 0.3) * a * Math.exp(-u * 260) * 0.75; }
      return v * Math.min(1, t * 8) * Math.min(1, (len - t) * 8); }); })(),
  // mishaps
  splat: (() => { const r = rndSeed(33); let lp = 0; return render(0.4, t => { lp += ((r() * 2 - 1) - lp) * 0.12; return lp * 3 * Math.exp(-t * 14) + Math.sin(TAU * (160 - 220 * t) * t) * Math.exp(-t * 18) * 0.6; }); })(),
  zap: (() => { const r = rndSeed(35); return render(0.5, t => (Math.sin(TAU * 50 * t) > 0 ? 1 : -1) * (r() < 0.6 ? 1 : 0) * 0.35 * Math.exp(-t * 6) + (r() * 2 - 1) * 0.3 * Math.exp(-t * 9)); })(),
  sizzle: (() => { const r = rndSeed(37); let lp = 0; return render(1.3, t => { const w = r() * 2 - 1; lp += (w - lp) * 0.6; return (w - lp) * 0.4 * Math.min(1, t * 10) * Math.exp(-t * 2.4) * (0.6 + 0.4 * r()); }); })(),
  whoomp: (() => { const r = rndSeed(39); let lp = 0; return render(1.1, t => { lp += ((r() * 2 - 1) - lp) * 0.04; return lp * 5 * Math.sin(Math.PI * Math.min(1, t / 0.9)) ** 2 + Math.sin(TAU * 55 * t) * 0.4 * Math.exp(-t * 5); }); })(),
  oops: render(0.55, t => { let ph = TAU * (420 - 260 * t) * t; return (Math.sin(ph) + 0.4 * Math.sin(2 * ph)) * 0.25 * Math.min(1, t * 30) * Math.max(0, 1 - t / 0.55); }),
  scribble: (() => { const r = rndSeed(41); let lp = 0; return render(0.9, t => { lp += ((r() * 2 - 1) - lp) * 0.35; return lp * 0.7 * (0.5 + 0.5 * Math.sin(TAU * 13 * t)) * Math.min(1, (0.9 - t) * 8); }); })(),
  marker: (() => { const r = rndSeed(43); let lp = 0; return render(0.45, t => { lp += ((r() * 2 - 1) - lp) * 0.5; return lp * 0.55 * Math.sin(Math.PI * t / 0.45) + Math.sin(TAU * (900 + 500 * t) * t) * 0.04; }); })(),
  // ink
  empty: render(0.9, t => { let v = 0; for (const s of [0, 0.3, 0.6]) { const u = t - s; if (u > 0 && u < 0.18) v += (Math.sin(TAU * 440 * u) > 0 ? 0.2 : -0.2); } return v; }),
  pour: (() => { const r = rndSeed(45); let lp = 0, ph = 0; return render(1.6, t => { lp += ((r() * 2 - 1) - lp) * 0.3; ph += TAU * (260 + 520 * t / 1.6) / SR; return (lp * 0.35 + Math.sin(ph) * 0.12 * (0.5 + 0.5 * Math.sin(TAU * 17 * t))) * Math.min(1, t * 8) * Math.min(1, (1.6 - t) * 5); }); })(),
  // stamp machine: spring winding up, then the blow (the blow itself is "stamp")
  ratchet: (() => { const r = rndSeed(47); return render(0.5, t => { const u = (t * 26) % 1; return (r() * 2 - 1) * Math.exp(-u * 16) * 0.4 * (0.6 + t); }); })(),
  // visitors
  ribbit: (() => { let ph = 0; return render(0.5, t => { const u = t % 0.25; ph += TAU * (170 + 260 * u) / SR; return (Math.sin(ph) > 0 ? 1 : -1) * 0.16 * Math.sin(Math.PI * u / 0.25) * (0.6 + 0.4 * Math.sin(TAU * 42 * t)); }); })(),
  boing: (() => { let ph = 0; return render(0.3, t => { ph += TAU * (220 + 500 * Math.sin(Math.PI * t / 0.3)) / SR; return Math.sin(ph) * 0.22 * Math.exp(-t * 6); }); })(),
  quack: (() => { let ph = 0; return render(0.28, t => { ph += TAU * (520 - 380 * t) / SR; return ((ph / TAU % 1) * 2 - 1) * 0.22 * Math.sin(Math.PI * t / 0.28) * (0.7 + 0.3 * Math.sin(TAU * 60 * t)); }); })(),
  buzz: render(1.4, t => ((Math.sin(TAU * 205 * t + 3 * Math.sin(TAU * 7 * t)) > 0) ? 1 : -1) * 0.07 * (0.6 + 0.4 * Math.sin(TAU * 2.3 * t)) * Math.min(1, t * 8) * Math.min(1, (1.4 - t) * 5)),
  swoosh: (() => { const r = rndSeed(49); let lp = 0; return render(0.8, t => { const u = t / 0.8; lp += ((r() * 2 - 1) - lp) * (0.05 + 0.4 * Math.sin(Math.PI * u)); return lp * 1.2 * Math.sin(Math.PI * u) ** 2; }); })(),
  squeak: (() => { let ph = 0; return render(0.22, t => { ph += TAU * (1700 + 900 * Math.sin(Math.PI * t / 0.22)) / SR; return Math.sin(ph) * 0.14 * Math.sin(Math.PI * t / 0.22); }); })(),
  ufo: (() => { let ph = 0; return render(1.6, t => { ph += TAU * (500 + 220 * Math.sin(TAU * 5 * t)) / SR; return Math.sin(ph) * 0.12 * Math.min(1, t * 5) * Math.min(1, (1.6 - t) * 4); }); })(),
  robot: render(0.5, t => { const k = Math.floor(t / 0.1), f = [330, 440, 294, 523, 392][k % 5]; return (Math.sin(TAU * f * t) > 0 ? 0.12 : -0.12) * (((t % 0.1) < 0.07) ? 1 : 0); }),
  party: (() => { const r = rndSeed(51); return render(0.7, t => (r() * 2 - 1) * Math.exp(-t * 22) * 0.9 + Math.sin(TAU * 90 * t) * Math.exp(-t * 14) * 0.6 + (r() < 0.02 ? (r() * 2 - 1) * 0.3 * Math.exp(-t * 3) : 0)); })(),
  slime: (() => { const r = rndSeed(53); let lp = 0; return render(0.8, t => { lp += ((r() * 2 - 1) - lp) * 0.03; return lp * 4 * Math.sin(Math.PI * t / 0.8) * (0.6 + 0.4 * Math.sin(TAU * 9 * t)); }); })(),
  flutter: (() => { const r = rndSeed(55); let lp = 0; return render(0.7, t => { lp += ((r() * 2 - 1) - lp) * 0.2; return lp * 0.5 * Math.abs(Math.sin(TAU * 11 * t)) * Math.sin(Math.PI * t / 0.7); }); })()
});
Object.assign(MIN_GAP, { clack: 0.035, splat: 0.2, zap: 0.15, boing: 0.12, squeak: 0.15, marker: 0.2 });
Object.assign(DUCK, { whoomp: 0.4, zap: 0.35, splat: 0.3, party: 0.4, empty: 0.3 });
Object.assign(LOUD, { clack: 0.6, buzz: 0.8, scribble: 0.8 });

// one humming loop per print head; only the one that is working is heard
const loops = {};
for (const [kind, buf, vol] of [['spiral', 'motor', 0.32], ['matrix', 'loopMatrix', 0.5], ['laser', 'loopLaser', 0.45], ['inkjet', 'loopInkjet', 0.5], ['spray', 'loopSpray', 0.42], ['type', 'motor', 0.12]]) {
  const g = actx.createGain(); g.gain.value = 0; g.connect(bus.sfxGain);
  const src = actx.createBufferSource(); src.buffer = buffers[buf]; src.loop = true; src.connect(g); src.start();
  loops[kind] = { g, src, vol, level: 0 };
}
/** level 0..1; kind = print head that is working ('spiral' also stands for plain driving) */
export function setMotor(level, rate = 1, kind = 'spiral') {
  const t = actx.currentTime;
  for (const k in loops) {
    const l = loops[k], want = k === kind ? level : 0;
    if (Math.abs(want - l.level) > 0.01) { l.g.gain.setTargetAtTime(want * l.vol, t, 0.04); l.level = want; }
    if (k === kind) l.src.playbackRate.setTargetAtTime(k === 'spiral' || k === 'type' ? rate : 0.9 + rate * 0.1, t, 0.08);
  }
}
// the fire crackles (can be switched off)
const fireGain = actx.createGain(); fireGain.gain.value = 0; fireGain.connect(bus.sfxGain);
const fireSrc = actx.createBufferSource(); fireSrc.buffer = buffers.loopFire; fireSrc.loop = true; fireSrc.connect(fireGain); fireSrc.start();
export function setFireSound(on, vol = 0.55) { fireGain.gain.setTargetAtTime(on ? vol : 0, actx.currentTime, 0.2); }

// ---- the video's own sound (only when "mit Ton" is chosen) ----
let videoNode = null;
export function attachVideo(el) {
  if (!videoNode) { try { videoNode = actx.createMediaElementSource(el); videoNode.connect(bus.videoGain); } catch (e) { console.error(e); } }
}

// ---- Music (real pause: continues where it stopped) ----
let musicBuf = null, musicSrc = null, musicOn = true, musicOffset = 0, musicStartedAt = 0, musicLoop = true, musicEnded = null;
function stopMusic() { if (musicSrc) { try { musicSrc.stop(); } catch {} musicSrc = null; } }
function playMusic(fromStart) {
  stopMusic();
  if (fromStart) musicOffset = 0;
  if (!musicBuf || !musicOn) return;
  const src = musicSrc = actx.createBufferSource(); src.buffer = musicBuf; src.loop = musicLoop;
  src.onended = () => { if (musicSrc === src && musicOn) { musicSrc = null; musicOffset = 0; musicEnded && musicEnded(); } };   // only when the title really played to its end
  musicSrc.connect(bus.musicGain);
  musicStartedAt = actx.currentTime - musicOffset;
  musicSrc.start(0, musicOffset);
}
export function toggleMusic() {
  if (musicOn) {
    musicOffset = musicBuf ? (actx.currentTime - musicStartedAt) % musicBuf.duration : 0;
    musicOn = false; stopMusic();
  } else { musicOn = true; playMusic(false); }
  return musicOn;
}
/** loop = repeat this title; otherwise onEnded is called when it is over (for playlists) */
export async function setMusic(bytes, loop = true, onEnded = null) {
  musicLoop = loop; musicEnded = onEnded;
  try {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    musicBuf = await actx.decodeAudioData(ab);
    playMusic(true);
  } catch (e) { console.error('Music decode failed', e); }
}
export function setVolumes(music, effects, video) {
  bus.musicGain.gain.value = music; bus.sfxGain.gain.value = effects;
  if (video != null) bus.videoGain.gain.value = video;
}
/** freeze: all sound stops while the game is frozen */
export function setAudioPaused(on) { if (on) actx.suspend(); else actx.resume(); }
