// The 3D picture: wooden table seen from above at an angle, the printer cut off at the top edge, two metal
// rails with a cross bar (XY plotter) and the print head, the paper coming out of the printer, running over
// the table and bending down over the front edge into the video at the bottom.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PW, PH, paperTexture } from './printart.js';

// ---- world measures (1 unit ~ 10 cm) ----
export const W = 2.1, H = W * PH / PW;          // paper width and page length
const PAGE_TOP = -1.62;                          // z of the top edge of the page that is being printed
const Z_SLOT = -2.2;                             // front of the printer (paper slot)
const SLOT_Y = 0.075;
const Z_EDGE = 2.3;                              // front edge of the table
const TABLE_T = 0.2;                             // table thickness
const Y_CLIP = -TABLE_T;                         // the paper disappears into the video here
const PAPER_Y = 0.004;
const BEND_R = 0.3;                              // radius of the paper curve over the table edge
const FLOOR_Y = -1.0;                            // living-room floor under the table (shaft view)
const RAIL_X = 1.36, RAIL_Y = 0.2, BAR_Y = 0.34;

// ---------------- procedural textures ----------------
function noise2() {
  const P = new Uint8Array(512); const p = [...Array(256).keys()];
  let s = 1337; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const g = (ix, iy) => P[(P[ix & 255] + iy) & 511] / 255;
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = sm(fx), v = sm(fy);
    const a = g(ix, iy), b = g(ix + 1, iy), c = g(ix, iy + 1), d = g(ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
/** wooden boards running away from the viewer: colour, roughness and bump in one go */
function woodTextures() {
  const S = 1024, N = noise2();
  const col = document.createElement('canvas'); col.width = col.height = S;
  const rough = document.createElement('canvas'); rough.width = rough.height = S;
  const cc = col.getContext('2d'), rc = rough.getContext('2d');
  const ci = cc.createImageData(S, S), ri = rc.createImageData(S, S), cd = ci.data, rd = ri.data;
  const planks = 4, pw = S / planks;
  const tint = [[1, 1, 1], [0.93, 0.9, 0.86], [1.05, 1.02, 0.97], [0.96, 0.92, 0.9]];
  const fbm = (x, y) => N(x, y) * 0.55 + N(x * 2.1, y * 2.1) * 0.27 + N(x * 4.3, y * 4.3) * 0.13 + N(x * 9, y * 9) * 0.05;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const pl = Math.floor(x / pw), lx = x - pl * pw;
    const w = fbm(lx * 0.01 + pl * 7.3, y * 0.0022 + pl * 3.1);
    let t = (lx * 0.045 + w * 1.6 + pl * 1.7 + 0.25 * Math.sin(y * 0.004 + pl));
    const ring = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
    const late = Math.pow(ring, 3.5);                                   // dark late-wood lines
    const fib = N(x * 1.1, y * 0.01 + pl * 50) * 0.5 + N(x * 3.1, y * 0.025) * 0.5;
    const knot = 1;
    let k = (0.8 + 0.2 * w) * (1 - 0.22 * late) * (0.84 + 0.2 * fib) * knot;
    const edge = Math.min(lx, pw - 1 - lx);
    const gap = edge < 1.5 ? 0.25 : edge < 3.5 ? 0.7 : 1;
    const [tr, tg, tb] = tint[pl % 4];
    const i = (y * S + x) * 4;
    cd[i] = Math.min(255, 168 * k * tr * gap); cd[i + 1] = Math.min(255, 112 * k * tg * gap); cd[i + 2] = Math.min(255, 66 * k * tb * gap); cd[i + 3] = 255;
    const rv = 150 + 60 * late + 25 * fib + (gap < 1 ? 60 : 0);
    rd[i] = rd[i + 1] = rd[i + 2] = Math.min(255, rv); rd[i + 3] = 255;
  }
  cc.putImageData(ci, 0, 0); rc.putImageData(ri, 0, 0);
  // bump: dark gaps and grain (from the colour picture)
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace;
  const rmap = new THREE.CanvasTexture(rough);
  for (const t of [map, rmap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map, rmap };
}
function radialTex(inner, outer, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const k = c.getContext('2d');
  const g = k.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); g.addColorStop(0, inner); g.addColorStop(1, outer);
  k.fillStyle = g; k.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------- the paper path ----------------
// From inside the printer through the slot, down onto the table, over the table, around the front edge, down.
function buildPath() {
  const pts = [];
  const add = (y, z) => pts.push([y, z]);
  for (let i = 0; i <= 60; i++) add(SLOT_Y, Z_SLOT - 9 + 9 * i / 60);
  const b = (t, a, b1, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b1 + 3 * (1 - t) * t * t * c + t ** 3 * d;
  for (let i = 1; i <= 40; i++) { const t = i / 40; add(b(t, SLOT_Y, SLOT_Y, PAPER_Y, PAPER_Y), b(t, Z_SLOT, Z_SLOT + 0.12, Z_SLOT + 0.2, Z_SLOT + 0.34)); }
  for (let z = Z_SLOT + 0.36; z < Z_EDGE; z += 0.02) add(PAPER_Y, z);
  for (let i = 0; i <= 40; i++) { const a = Math.PI / 2 * i / 40; add(PAPER_Y - BEND_R + BEND_R * Math.cos(a), Z_EDGE + BEND_R * Math.sin(a)); }
  for (let y = PAPER_Y - BEND_R - 0.03; y > -16; y -= 0.05) add(y, Z_EDGE + BEND_R);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // a = 0 at the slot
  let slotIdx = 60; const a0 = cum[slotIdx];
  for (let i = 0; i < cum.length; i++) cum[i] -= a0;
  const out = { y: 0, z: 0, ny: 1, nz: 0 };
  function at(a) {
    let lo = 0, hi = cum.length - 1;
    if (a <= cum[0]) a = cum[0]; if (a >= cum[hi]) a = cum[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < a) lo = m; else hi = m; }
    const f = (a - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    const p = pts[lo], q = pts[hi];
    out.y = p[0] + (q[0] - p[0]) * f; out.z = p[1] + (q[1] - p[1]) * f;
    const ty = q[0] - p[0], tz = q[1] - p[1], l = Math.hypot(ty, tz) || 1;
    out.ny = tz / l; out.nz = -ty / l;
    return out;
  }
  // arc length where z = zTarget on the flat part
  const aAtZ = z => { for (let i = 1; i < pts.length; i++) if (pts[i][1] >= z && pts[i][0] < 0.01 && pts[i][0] > 0) return cum[i - 1] + (z - pts[i - 1][1]); return 0; };
  return { at, aAtZ };
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(33, 9 / 16, 0.1, 60);
  const CAM = { pos: new THREE.Vector3(0, 7.9, 6.1), look: new THREE.Vector3(0, 0, 0.12) };
  camera.position.copy(CAM.pos); camera.lookAt(CAM.look);

  // ---- light: warm window light from the upper left, soft fill, a little fire glow from below ----
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(-4.5, 9, -1.5); sun.target.position.set(0, 0, 0.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 4.2, bottom: -4.2, near: 1, far: 22 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xfff3e4, 0x3a2416, 0.45));
  const fire = new THREE.PointLight(0xff7a2a, 0, 6, 1.6); fire.position.set(0, -0.6, Z_EDGE + 0.6); scene.add(fire);

  // ---- table ----
  const wood = woodTextures();
  wood.map.repeat.set(2.4, 1.6); wood.rmap.repeat.copy(wood.map.repeat);
  const tableMat = new THREE.MeshStandardMaterial({ map: wood.map, roughnessMap: wood.rmap, roughness: 1, bumpMap: wood.rmap, bumpScale: 0.6, metalness: 0 });
  const table = new THREE.Mesh(new RoundedBoxGeometry(11, TABLE_T, 12, 3, 0.035), tableMat);
  table.position.set(0, -TABLE_T / 2, Z_EDGE - 6); table.receiveShadow = true;
  scene.add(table);

  // ---- printer (only its lower front is in the picture) ----
  const printer = new THREE.Group(); scene.add(printer);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2c30, roughness: 0.42, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.28, metalness: 1 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(4.6, 1.3, 2.2, 4, 0.12), bodyMat);
  body.position.set(0, 0.65, Z_SLOT - 1.1); body.castShadow = true; body.receiveShadow = true; printer.add(body);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  slot.position.set(0, SLOT_Y + 0.03, Z_SLOT + 0.002); printer.add(slot);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.03, 0.02), trimMat); trim.position.set(0, 0.42, Z_SLOT + 0.005); printer.add(trim);
  // status light and small logo plate
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshBasicMaterial({ color: 0x5dff8a }));
  led.position.set(1.85, 0.55, Z_SLOT + 0.01); printer.add(led);
  for (const fx of [-2.1, 2.1]) { const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 20), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })); foot.position.set(fx, 0.02, Z_SLOT - 0.3); printer.add(foot); }

  // ---- rails, cross bar, print head ----
  const brushed = (() => {           // fine lengthwise grinding lines for brushed metal
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const k = c.getContext('2d');
    k.fillStyle = '#7a7a7a'; k.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 900; i++) { const v = 90 + Math.random() * 90 | 0; k.fillStyle = `rgb(${v},${v},${v})`; k.fillRect(Math.random() * 512, Math.random() * 64, 30 + Math.random() * 200, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f7, roughness: 0.06, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4 });
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd1, roughness: 0.5, roughnessMap: brushed, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 2.0 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x1b1c1f, roughness: 0.32, metalness: 0.65, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.4 });
  const railLen = 3.75, railZ = PAGE_TOP + H / 2 - 0.02;
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, railLen, 24), steel);
    rail.rotation.x = Math.PI / 2; rail.position.set(sx * RAIL_X, RAIL_Y, railZ); rail.castShadow = true; scene.add(rail);
    for (const ez of [-1, 1]) {
      const blk = new THREE.Mesh(new RoundedBoxGeometry(0.22, RAIL_Y + 0.08, 0.2, 2, 0.03), black);
      blk.position.set(sx * RAIL_X, (RAIL_Y + 0.08) / 2, railZ + ez * (railLen / 2 + 0.02)); blk.castShadow = true; blk.receiveShadow = true; scene.add(blk);
      for (const dx of [-0.065, 0.065]) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), steel); sc.position.set(sx * RAIL_X + dx, RAIL_Y + 0.085, blk.position.z); scene.add(sc); }
    }
  }
  const gantry = new THREE.Group(); scene.add(gantry);
  const bar = new THREE.Mesh(new RoundedBoxGeometry(2 * RAIL_X + 0.32, 0.12, 0.17, 2, 0.02), alu);
  bar.position.y = BAR_Y; bar.castShadow = true; bar.receiveShadow = true; gantry.add(bar);
  for (const [gy, gz] of [[BAR_Y + 0.061, -0.03], [BAR_Y + 0.061, 0.03], [BAR_Y - 0.03, -0.086]]) {     // T-slot grooves of the profile
    const gr = new THREE.Mesh(new THREE.BoxGeometry(2 * RAIL_X + 0.24, 0.006, 0.012), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.6, metalness: 0.5 })); gr.position.set(0, gy, gz); gantry.add(gr);
  }
  const slotLine = new THREE.Mesh(new THREE.BoxGeometry(2 * RAIL_X + 0.2, 0.025, 0.02), black); slotLine.position.set(0, BAR_Y, 0.086); gantry.add(slotLine);
  for (const sx of [-1, 1]) {
    const car = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.2, 0.3, 2, 0.04), black);
    car.position.set(sx * RAIL_X, RAIL_Y + 0.06, 0); car.castShadow = true; gantry.add(car);
  }
  // print head: white body with four ink tanks on top; the tool at the front changes with the print method
  const head = new THREE.Group(); gantry.add(head);
  const headIn = new THREE.Group(); head.add(headIn);       // everything of the head (lifts and tilts for the head stamp)
  const hbody = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.3, 0.36, 3, 0.03), alu);
  hbody.position.set(0, BAR_Y + 0.0, 0.1); hbody.castShadow = true; headIn.add(hbody);
  const graphite = new THREE.MeshPhysicalMaterial({ color: 0x2b2e33, roughness: 0.38, metalness: 0.7, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 1.5 });
  const front = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.24, 0.03, 2, 0.01), graphite); front.position.set(0, BAR_Y - 0.005, 0.282); headIn.add(front);
  for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.006), new THREE.MeshBasicMaterial({ color: 0x050505 })); v.position.set(-0.06, BAR_Y + 0.07 - i * 0.022, 0.299); headIn.add(v); }
  for (const [sx, sy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 10), steel); s.rotation.x = Math.PI / 2; s.position.set(sx * 0.14, BAR_Y - 0.005 + sy * 0.1, 0.3); headIn.add(s); }
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.26, 0.04, 2, 0.012), alu); back.position.set(0, BAR_Y, -0.1); headIn.add(back);
  const headLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40ff70 }));
  headLed.position.set(0.11, BAR_Y + 0.07, 0.3); headIn.add(headLed);
  // work lamp: a small LED bar under the front that always lights the spot being printed
  const lampBar = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.05, 0.09, 3, 0.02), graphite); lampBar.position.set(0, BAR_Y - 0.14, 0.27); headIn.add(lampBar);
  const lampLens = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.012, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff })); lampLens.position.set(0, BAR_Y - 0.166, 0.27); headIn.add(lampLens);
  const lamp = new THREE.SpotLight(0xfff1d6, 3.2, 1.6, 0.62, 0.55, 1.4); lamp.position.set(0, BAR_Y - 0.15, 0.32); headIn.add(lamp);
  const lampTarget = new THREE.Object3D(); lampTarget.position.set(0, PAPER_Y, 0.36); headIn.add(lampTarget); lamp.target = lampTarget;
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,244,214,0.9)', 'rgba(255,230,180,0)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
  lampGlow.position.set(0, BAR_Y - 0.17, 0.32); lampGlow.scale.set(0.75, 0.4, 1); headIn.add(lampGlow);
  const tools = {};
  const tool = name => { const g = new THREE.Group(); g.visible = false; headIn.add(g); tools[name] = g; return g; };
  const mk = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const redMetal = new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: 0.3, metalness: 0.8 });
  { // pen plotter (spiral)
    const g = tool('spiral');
    mk(new THREE.CylinderGeometry(0.03, 0.014, 0.26, 16), steel, 0, 0.15, 0.3, g);
    mk(new THREE.BoxGeometry(0.1, 0.06, 0.12), steel, 0, 0.28, 0.27, g);
  }
  { // needle printer: black block with a ribbon cassette and a row of pins
    const g = tool('matrix');
    mk(new RoundedBoxGeometry(0.26, 0.2, 0.12, 2, 0.02), black, 0, 0.2, 0.3, g);
    mk(new THREE.BoxGeometry(0.38, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x35363a, roughness: 0.5 }), 0, 0.31, 0.3, g);
    for (let i = 0; i < 7; i++) mk(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6), steel, -0.06 + i * 0.02, 0.055, 0.3, g);
  }
  let beam = null, beamGlow = null, sprayCone = null, typeHammer = null;
  { // laser: red tube with a lens, the beam goes down to the paper
    const g = tool('laser');
    mk(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 20), redMetal, 0, 0.3, 0.3, g);
    mk(new THREE.CylinderGeometry(0.04, 0.03, 0.05, 20), steel, 0, 0.16, 0.3, g);
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.set(0, 0.07, 0.3); g.add(beam);
    beamGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,220,180,1)', 'rgba(255,40,10,0)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    beamGlow.position.set(0, 0.02, 0.3); beamGlow.scale.setScalar(0.16); g.add(beamGlow);
  }
  { // ink jet: wide flat cartridge close to the paper
    const g = tool('inkjet');
    mk(new RoundedBoxGeometry(0.36, 0.1, 0.14, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: 0.4, metalness: 0.2 }), 0, 0.1, 0.3, g);
    mk(new THREE.BoxGeometry(0.1, 0.12, 0.1), black, 0, 0.21, 0.28, g);
  }
  { // airbrush: tilted spray gun with a paint cup, the spray cone shows while it paints
    const g = tool('spray');
    const gun = mk(new THREE.CylinderGeometry(0.028, 0.02, 0.3, 14), steel, 0, 0.24, 0.33, g); gun.rotation.x = -0.5;
    mk(new THREE.SphereGeometry(0.055, 16, 12), redMetal, 0, 0.36, 0.33, g);
    sprayCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.13, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    sprayCone.position.set(0, 0.07, 0.3); g.add(sprayCone);
  }
  { // typewriter head: a chrome hammer that knocks block after block
    const g = tool('type');
    mk(new THREE.BoxGeometry(0.12, 0.08, 0.14), black, 0, 0.3, 0.28, g);
    typeHammer = new THREE.Group(); typeHammer.position.set(0, 0, 0.3); g.add(typeHammer);
    mk(new THREE.BoxGeometry(0.035, 0.2, 0.035), steel, 0, 0.17, 0, typeHammer);
    mk(new RoundedBoxGeometry(0.11, 0.05, 0.11, 2, 0.012), steel, 0, 0.045, 0, typeHammer);
  }
  // the pad of the head stamp (folds out under the head when the head itself stamps)
  const padMat = new THREE.MeshStandardMaterial({ color: 0xb01020, roughness: 0.7 });
  const headPad = new THREE.Group(); headPad.visible = false; headIn.add(headPad);
  mk(new RoundedBoxGeometry(0.3, 0.06, 0.3, 2, 0.015), black, 0, 0.07, 0.3, headPad);
  mk(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 32), padMat, 0, 0.02, 0.3, headPad);
  let headKind = 'spiral', toolOn = false;
  function setHeadKind(k) { headKind = tools[k] ? k : 'spiral'; for (const n in tools) tools[n].visible = n === headKind && !headPad.visible; }
  setHeadKind('spiral');
  let headLift = 0, headTilt = 0;

  // ink tanks
  const INKS = [0x00a5e0, 0xe0167a, 0xf5d000, 0x1a1a1a];
  const tanks = [], inkShown = [1, 1, 1, 1];
  INKS.forEach((c, i) => {
    const x = -0.12 + i * 0.08;
    const tg = new THREE.Group(); tg.position.set(x, BAR_Y + 0.15, 0.1); headIn.add(tg);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.2, 0.14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.5, ior: 1.5, specularIntensity: 1 }));
    glass.position.y = 0.1; tg.add(glass);
    const liquid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.19, 0.13), new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, metalness: 0, emissive: c, emissiveIntensity: 0.08 }));
    tg.add(liquid);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.145), steel);
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.147), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); label.position.y = 0.195; tg.add(label);
    cap.position.y = 0.21; tg.add(cap);
    // stream of fresh ink from above (refill variant "pour") and a hose (variant "hoses")
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3, 8), new THREE.MeshBasicMaterial({ color: c })); stream.position.y = 1.72; stream.visible = false; tg.add(stream);
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); hose.visible = false; scene.add(hose);
    tanks.push({ tg, liquid, stream, hose, x, color: c });
  });
  function drawInk() { tanks.forEach((k, i) => { const l = Math.max(0.03, Math.min(1, inkShown[i])); k.liquid.scale.y = l; k.liquid.position.y = 0.095 * l; }); }
  function setInk(levels) { for (let i = 0; i < 4; i++) inkShown[i] = levels[i]; drawInk(); }
  setInk([1, 1, 1, 1]);
  const hoseA = new THREE.Vector3(), hoseB = new THREE.Vector3(), hoseUp = new THREE.Vector3(0, 1, 0);
  /**
   * changing the ink, p = 0..1. from/to: ink levels before and after.
   * 1 = old tanks shoot up, new ones drop in    2 = fresh ink pours in from above    3 = hoses from the printer pump it in
   * 4 = old tanks leave to the left like a train, new ones roll in from the right    5 = tanks spin and jump, sparks
   */
  function inkSwap(variant, p, from, to) {
    const e = x => x * x * (3 - 2 * x), cl = x => Math.max(0, Math.min(1, x));
    tanks.forEach((k, i) => {
      const q = cl(p * 1.3 - i * 0.1);       // one tank after the other
      let y = 0, x = 0, rot = 0, lvl = from[i] + (to[i] - from[i]) * e(cl((q - 0.15) / 0.7));
      k.stream.visible = false; k.hose.visible = false;
      if (variant === 1) { if (q < 0.45) { y = e(q / 0.45) * 3.4; lvl = from[i]; } else { const d = (q - 0.45) / 0.55; y = Math.max(0, (1 - d * 1.4)) * 3.4 + (d > 0.72 ? Math.abs(Math.sin((d - 0.72) * 22)) * 0.06 * (1 - d) * 4 : 0); lvl = to[i]; } }
      else if (variant === 2) { k.stream.visible = q > 0.1 && q < 0.88; k.stream.scale.x = k.stream.scale.z = 0.7 + 0.5 * Math.sin(p * 90 + i); }
      else if (variant === 3) {
        k.hose.visible = p > 0.03 && p < 0.97;
        k.tg.getWorldPosition(hoseB); hoseB.y += 0.22; hoseA.set(-0.45 + i * 0.3, 0.75, Z_SLOT + 0.02);
        const wob = Math.sin(p * 60 + i * 2) * 0.012;
        k.hose.position.copy(hoseA).add(hoseB).multiplyScalar(0.5); k.hose.position.y += wob;
        k.hose.scale.set(1 + (q > 0.15 && q < 0.85 ? 0.35 * Math.abs(Math.sin(p * 40 + i)) : 0), hoseA.distanceTo(hoseB), 1);
        k.hose.quaternion.setFromUnitVectors(hoseUp, hoseB.clone().sub(hoseA).normalize());
      }
      else if (variant === 4) { if (q < 0.5) { x = -e(q / 0.5) * 4.2; lvl = from[i]; } else { x = (1 - e((q - 0.5) / 0.5)) * 4.2; lvl = to[i]; } }
      else { rot = e(q) * Math.PI * 4; y = Math.sin(q * Math.PI) * 0.35 + Math.abs(Math.sin(q * Math.PI * 5)) * 0.05; }
      k.tg.position.set(k.x + x, BAR_Y + 0.15 + y, 0.1); k.tg.rotation.y = rot;
      inkShown[i] = lvl;
    });
    drawInk();
    if (p >= 1) tanks.forEach(k => { k.tg.position.set(k.x, BAR_Y + 0.15, 0.1); k.tg.rotation.y = 0; k.stream.visible = false; k.hose.visible = false; });
  }

  // ---- stamp machine: a hammer arm on its own carriage on the cross bar ----
  const armUnit = new THREE.Group(); armUnit.position.set(RAIL_X, 0, 0); gantry.add(armUnit);
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x6e1220, roughness: 0.25, metalness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a83a, roughness: 0.22, metalness: 1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x66ffcc, emissive: 0x22cc88, emissiveIntensity: 1.2, roughness: 0.2 });
  // carriage: two wheels on the bar, a lacquered body with golden trim and a dome
  mk(new RoundedBoxGeometry(0.42, 0.26, 0.28, 3, 0.04), lacquer, 0, BAR_Y + 0.04, 0, armUnit);
  mk(new RoundedBoxGeometry(0.46, 0.04, 0.32, 2, 0.015), gold, 0, BAR_Y - 0.09, 0, armUnit);
  mk(new RoundedBoxGeometry(0.46, 0.04, 0.32, 2, 0.015), gold, 0, BAR_Y + 0.17, 0, armUnit);
  for (const sx of [-1, 1]) { mk(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), steel, sx * 0.14, BAR_Y - 0.1, 0.0, armUnit).rotation.z = Math.PI / 2; for (const sy of [-1, 1]) mk(new THREE.SphereGeometry(0.014, 8, 6), gold, sx * 0.19, BAR_Y + 0.04 + sy * 0.08, 0.145, armUnit); }
  mk(new THREE.SphereGeometry(0.13, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, BAR_Y + 0.19, 0, armUnit);
  mk(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), gold, 0, BAR_Y + 0.3, 0, armUnit);
  mk(new THREE.SphereGeometry(0.03, 12, 10), glass, 0, BAR_Y + 0.37, 0, armUnit);
  // a gear on the front and a pressure gauge
  const gear = new THREE.Group(); gear.position.set(-0.12, BAR_Y + 0.05, 0.15); armUnit.add(gear);
  mk(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20), gold, 0, 0, 0, gear).rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const tooth = mk(new THREE.BoxGeometry(0.03, 0.03, 0.03), gold, Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0, gear); tooth.rotation.z = a; }
  const gauge = mk(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.4 }), 0.12, BAR_Y + 0.05, 0.15, armUnit); gauge.rotation.x = Math.PI / 2;
  const needle = mk(new THREE.BoxGeometry(0.006, 0.04, 0.006), new THREE.MeshBasicMaterial({ color: 0xc01020 }), 0.12, BAR_Y + 0.05, 0.168, armUnit);
  // mounting of the arm: golden axle with two bearings
  mk(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 14), steel, 0, BAR_Y + 0.12, 0.06, armUnit).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) mk(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), gold, sx * 0.17, BAR_Y + 0.12, 0.06, armUnit).rotation.z = Math.PI / 2;
  const armPivot = new THREE.Group(); armPivot.position.set(0, BAR_Y + 0.12, 0.06); armUnit.add(armPivot);
  const ARM_DY = BAR_Y + 0.12 - PAPER_Y - 0.02, ARM_DZ = 0.24, ARM_L = Math.hypot(ARM_DY, ARM_DZ), ARM_PHI = -Math.asin(ARM_DZ / ARM_L);
  const armGeo = new THREE.Group(); armGeo.rotation.x = ARM_PHI; armPivot.add(armGeo);
  // two parallel golden arms with a cross brace, a spring coil between them
  for (const sx of [-1, 1]) mk(new THREE.BoxGeometry(0.035, ARM_L, 0.045), gold, sx * 0.075, -ARM_L / 2, 0, armGeo);
  for (const f of [0.35, 0.7]) mk(new THREE.BoxGeometry(0.18, 0.03, 0.04), steel, 0, -ARM_L * f, 0, armGeo);
  for (let i = 0; i < 9; i++) mk(new THREE.TorusGeometry(0.03, 0.007, 6, 14), steel, 0, -ARM_L * (0.38 + i * 0.03), 0, armGeo).rotation.x = Math.PI / 2;
  const armHead = new THREE.Group(); armHead.position.y = -ARM_L; armHead.rotation.x = -ARM_PHI; armGeo.add(armHead);
  // stamp: turned wooden handle with a knob, golden band, rubber plate
  mk(new RoundedBoxGeometry(0.34, 0.07, 0.34, 2, 0.02), gold, 0, 0.1, 0, armHead);
  mk(new THREE.CylinderGeometry(0.04, 0.06, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x5a2f14, roughness: 0.4 }), 0, 0.17, 0, armHead);
  mk(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0x5a2f14, roughness: 0.35 }), 0, 0.26, 0, armHead);
  mk(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 32), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }), 0, 0.05, 0, armHead);
  const armPad = mk(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 32), padMat, 0, 0.02, 0, armHead);
  armPivot.rotation.x = -1.75;
  void armPad;

  // ---- paper pages ----
  const path = buildPath();
  const aTop = path.aAtZ(PAGE_TOP);
  const paperMap = new THREE.CanvasTexture(paperTexture()); paperMap.colorSpace = THREE.SRGBColorSpace; paperMap.wrapS = paperMap.wrapT = THREE.RepeatWrapping;
  const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y_CLIP)];
  const ROWS = 150;
  function pageGeometry() {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array((ROWS + 1) * 2 * 3), nor = new Float32Array(pos.length), uv = new Float32Array((ROWS + 1) * 2 * 2), idx = [];
    for (let r = 0; r <= ROWS; r++) { const v = 1 - r / ROWS; uv.set([0, v, 1, v], r * 4); if (r < ROWS) { const a = r * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  }
  function paperMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, clippingPlanes: clip, clipShadows: true });
    m.defines = { USE_UV: '' };
    m.userData.u = { inkMap: { value: null }, timeMap: { value: null }, paperMap: { value: paperMap }, uProg: { value: 0 }, uGold: { value: 0 }, uHasInk: { value: 0 }, uShaft: { value: 0 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = 'varying float vDepth;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDepth = position.y;');
      sh.fragmentShader = 'uniform sampler2D inkMap; uniform sampler2D timeMap; uniform sampler2D paperMap; uniform float uProg; uniform float uGold; uniform float uHasInk; uniform float uShaft; varying float vDepth;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb *= 1.0 - uShaft * smoothstep(-0.55, -1.7, vDepth);').replace('#include <map_fragment>', `
        vec3 paper = texture2D(paperMap, vUv * vec2(2.0, 2.83)).rgb;
        paper = mix(paper, vec3(0.93, 0.66, 0.24) * (0.82 + 0.3 * paper.r), uGold);
        if (uHasInk > 0.5) {
          vec4 tm = texture2D(timeMap, vUv);
          float id = floor(tm.r * 255.0 + 0.5);
          float loc = (floor(tm.g * 255.0 + 0.5) * 256.0 + floor(tm.b * 255.0 + 0.5)) / 65535.0;
          float shown = step(id + loc * 0.999, uProg) * step(id, 254.5);
          vec4 ink = texture2D(inkMap, vUv);
          float a = clamp(ink.a * 1.45, 0.0, 1.0) * shown;
          paper *= mix(vec3(1.0), ink.rgb * 0.86, a);
        }
        // endless paper: a strip with round holes on both sides and a fine perforation where two pages meet
        float ex = min(vUv.x, 1.0 - vUv.x);
        vec2 hc = vec2((ex - 0.022) * 1.0, (fract(vUv.y * 24.0) - 0.5) / 24.0 * 1.414);
        float hole = smoothstep(0.0085, 0.0065, length(hc));
        paper = mix(paper, vec3(0.16, 0.10, 0.06), hole * 0.92);
        float perfV = smoothstep(0.0022, 0.0008, abs(ex - 0.046)) * step(0.5, fract(vUv.y * 90.0));
        float perfH = smoothstep(0.0016, 0.0005, min(vUv.y, 1.0 - vUv.y)) * step(0.5, fract(vUv.x * 64.0));
        paper *= 1.0 - 0.16 * max(perfV, perfH);
        diffuseColor.rgb *= paper;`);
    };
    m.customProgramCacheKey = () => 'paper3';
    return m;
  }
  // four page slots along the paper: 0 = next (still in the printer), 1 = being printed, 2 and 3 = done
  const slots = [];
  for (let i = 0; i < 5; i++) {
    const mesh = new THREE.Mesh(pageGeometry(), paperMaterial());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
    slots.push({ mesh, page: null, inkTex: null, timeTex: null, ver: -1 });
  }
  let feed = 0;            // 0..1 while a page moves on
  let jitterZ = 0;
  function placePages() {
    for (let i = 0; i < 5; i++) {
      const g = slots[i].mesh.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array;
      const start = aTop + (i < 4 ? i - 1 : -2) * H + feed * H + jitterZ;
      for (let r = 0; r <= ROWS; r++) {
        const p = path.at(start + H * r / ROWS);
        for (let s = 0; s < 2; s++) { const k = (r * 2 + s) * 3; pos[k] = (s ? 1 : -1) * W / 2; pos[k + 1] = p.y; pos[k + 2] = p.z; nor[k] = 0; nor[k + 1] = p.ny; nor[k + 2] = p.nz; }
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    }
  }
  function bindPage(i, page) {
    const s = slots[i], u = s.mesh.material.userData.u;
    s.page = page;
    if (!page) { u.uHasInk.value = 0; u.uGold.value = 0; s.mesh.material.metalness = 0; s.mesh.material.roughness = 0.82; return; }
    if (!page.inkTex) {
      page.inkTex = new THREE.CanvasTexture(page.ink); page.inkTex.colorSpace = THREE.SRGBColorSpace; page.inkTex.anisotropy = 8;
      page.timeTex = new THREE.CanvasTexture(page.time); page.timeTex.colorSpace = THREE.NoColorSpace;
      page.timeTex.magFilter = page.timeTex.minFilter = THREE.NearestFilter; page.timeTex.generateMipmaps = false;
      page.texVer = page.version;
    }
    u.inkMap.value = page.inkTex; u.timeMap.value = page.timeTex; u.uHasInk.value = 1;
    const gold = page.kind === 'gold' ? 1 : 0;
    u.uGold.value = gold; s.mesh.material.metalness = gold * 0.55; s.mesh.material.roughness = gold ? 0.42 : 0.82;
  }
  /** pages: [next, current, done, done-before] */
  function setPages(list) { for (let i = 0; i < 4; i++) bindPage(i, list[i] || null); }
  /** a page left the paper strip for good: give its two textures back to the graphics memory (three.js never does that by itself) */
  function releasePage(page) {
    if (!page || !page.inkTex) return;
    if (slots.some(sl => sl.page === page)) return;          // still bound to a slot: not yet
    page.inkTex.dispose(); page.timeTex.dispose();
    page.inkTex = page.timeTex = null;
  }
  function setProgress(i, v) { slots[i].mesh.material.userData.u.uProg.value = v; }
  function refreshTextures() {
    for (const s of slots) { const p = s.page; if (p && p.inkTex && p.texVer !== p.version) { p.inkTex.needsUpdate = true; p.timeTex.needsUpdate = true; p.texVer = p.version; } }
  }

  // ---- shaft view: living-room floor under the table, the paper falls into a dark shaft ----
  const shaftGroup = new THREE.Group(); shaftGroup.visible = false; scene.add(shaftGroup);
  {
    const ft = wood.map.clone(); ft.repeat.set(5, 3); ft.needsUpdate = true;
    const floorMat = new THREE.MeshStandardMaterial({ map: ft, color: 0x8c7d70, roughness: 0.55, metalness: 0 });
    const sh = new THREE.Shape(); sh.moveTo(-9, -14); sh.lineTo(9, -14); sh.lineTo(9, 5); sh.lineTo(-9, 5); sh.closePath();
    const hw = W / 2 + 0.25, z0 = Z_EDGE + BEND_R - 0.28, z1 = Z_EDGE + BEND_R + 0.28, hole = new THREE.Path();
    hole.moveTo(-hw, -z1); hole.lineTo(-hw, -z0); hole.lineTo(hw, -z0); hole.lineTo(hw, -z1); hole.closePath(); sh.holes.push(hole);
    const gx = new THREE.ShapeGeometry(sh); gx.rotateX(-Math.PI / 2);
    const fl = new THREE.Mesh(gx, floorMat); fl.position.y = FLOOR_Y; fl.receiveShadow = true; shaftGroup.add(fl);
    // the shaft: black walls, a brass frame around the opening
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x030303, side: THREE.BackSide });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(2 * hw, 8, z1 - z0), wallMat); walls.position.set(0, FLOOR_Y - 4, (z0 + z1) / 2); shaftGroup.add(walls);
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3c, roughness: 0.3, metalness: 1 });
    for (const [bx, bz, bw, bd] of [[0, z0 - 0.03, 2 * hw + 0.12, 0.06], [0, z1 + 0.03, 2 * hw + 0.12, 0.06], [-hw - 0.03, (z0 + z1) / 2, 0.06, z1 - z0], [hw + 0.03, (z0 + z1) / 2, 0.06, z1 - z0]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.05, bd), brass); b.position.set(bx, FLOOR_Y + 0.025, bz); b.receiveShadow = true; shaftGroup.add(b);
    }
  }
  let shaftOn = false;
  function setShaft(on) {
    shaftOn = !!on; shaftGroup.visible = shaftOn; vQuad.visible = !shaftOn; glow.visible = embers.visible = !shaftOn;
    clip[0].constant = shaftOn ? 100 : -Y_CLIP;
    for (const s of slots) s.mesh.material.userData.u.uShaft.value = shaftOn ? 1 : 0;
    renderer.setClearColor(0x000000, 1);
  }

  // ---- glowing paper edge where it runs into the video ----
  const glowMat = new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,190,90,1)', 'rgba(255,90,10,0)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.25, 0.28), glowMat);
  glow.position.set(0, Y_CLIP, Z_EDGE + 0.03); scene.add(glow);
  const emberGeo = new THREE.BufferGeometry(), EMB = 60, embPos = new Float32Array(EMB * 3), emb = [];
  for (let i = 0; i < EMB; i++) emb.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0 });
  emberGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.035, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  embers.frustumCulled = false; scene.add(embers);
  let edgeGlow = 0;

  // ---- smoke (paper jam) ----
  const smokeTex = radialTex('rgba(200,200,200,0.55)', 'rgba(120,120,120,0)');
  const smoke = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
    sp.visible = false; scene.add(sp); smoke.push({ sp, life: 0 });
  }
  let smoking = 0;

  // ---- black cat (rare random print) ----
  const cat = new THREE.Group(); cat.visible = false; scene.add(cat);
  const fur = new THREE.MeshStandardMaterial({ color: 0x141214, roughness: 0.75, metalness: 0.05 });
  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), fur); catBody.scale.set(1, 0.85, 1.9); catBody.position.y = 0.3; catBody.castShadow = true; cat.add(catBody);
  const catHead = new THREE.Group(); catHead.position.set(0, 0.42, 0.42); cat.add(catHead);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), fur); skull.scale.set(1.05, 0.92, 0.95); skull.castShadow = true; catHead.add(skull);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 4), fur); ear.position.set(sx * 0.08, 0.13, -0.01); ear.rotation.z = -sx * 0.25; catHead.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8e04a, emissive: 0x6a7a10, roughness: 0.15 })); eye.position.set(sx * 0.055, 0.02, 0.12); catHead.add(eye);
  }
  const legs = [];
  for (const [lx, lz] of [[-0.1, 0.25], [0.1, 0.25], [-0.1, -0.25], [0.1, -0.25]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.27, lz); cat.add(leg);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.27, 10), fur); m.position.y = -0.135; m.castShadow = true; leg.add(m);
    legs.push(leg);
  }
  const tailCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.32, -0.36), new THREE.Vector3(0, 0.45, -0.55), new THREE.Vector3(0, 0.7, -0.6), new THREE.Vector3(0.05, 0.85, -0.5)]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, 0.032, 8), fur); tail.castShadow = true; cat.add(tail);
  {
    // fluffy fur: many little tufts standing off the body, the head and the tail
    const tuft = new THREE.ConeGeometry(0.02, 0.085, 4), N = 1500, fluff = new THREE.InstancedMesh(tuft, fur, N), d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
    let sd = 99; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < N; i++) {
      const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1); nrm.set(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u));
      const part = rnd();
      if (part < 0.62) d.position.set(nrm.x * 0.2, 0.3 + nrm.y * 0.17, nrm.z * 0.38);
      else if (part < 0.87) d.position.set(nrm.x * 0.147, 0.42 + nrm.y * 0.129, 0.42 + nrm.z * 0.133);
      else { const tp = tailCurve.getPoint(rnd()); d.position.set(tp.x + nrm.x * 0.035, tp.y + nrm.y * 0.035, tp.z + nrm.z * 0.035); }
      d.quaternion.setFromUnitVectors(up, nrm.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, -0.5 + (rnd() - 0.5) * 0.7)).normalize());
      d.scale.setScalar(0.7 + rnd() * 0.9); d.updateMatrix(); fluff.setMatrixAt(i, d.matrix);
    }
    fluff.castShadow = true; cat.add(fluff);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.16, 4), new THREE.MeshBasicMaterial({ color: 0xdddddd })); w.rotation.z = Math.PI / 2 + sx * (i - 1) * 0.22; w.position.set(sx * 0.12, -0.02, 0.1); catHead.add(w); }
  }
  cat.scale.setScalar(1.15);

  // ---- video at the bottom (screen-aligned, drawn first) ----
  const vScene = new THREE.Scene(), vCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const FIRE_GLSL = `
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      // one fire: p.x = 0 in its middle, p.y = 0 at its foot; w = half width, hgt = height. returns heat 0..1+
      float flame(vec2 p, float w, float hgt, float t, float seed){
        float y = p.y / hgt;
        if (y < -0.05) return 0.0;
        // the flame sways and gets narrower towards the top
        float sway = (fbm(vec2(p.y * 2.3 + seed, t * 0.9)) - 0.5) * 0.5 * y;
        float x = (p.x + sway * w * 2.0) / w;
        float tongues = fbm(vec2(x * 2.6 + seed * 3.0, p.y * 3.4 / hgt - t * 2.3));
        float fine = fbm(vec2(x * 6.5 + seed, p.y * 7.0 / hgt - t * 3.6));
        float body = 1.0 - abs(x) * (0.75 + 1.3 * y);
        float v = body * 1.25 - y * (0.55 + 0.9 * (1.0 - tongues)) + (tongues - 0.5) * 0.9 + (fine - 0.5) * 0.35;
        return clamp(v * smoothstep(-0.05, 0.08, y), 0.0, 1.6);
      }
      vec3 fireCol(float v, vec3 c1, vec3 c2, vec3 c3){
        vec3 c = mix(vec3(0.0), c1, smoothstep(0.05, 0.4, v));
        c = mix(c, c2, smoothstep(0.35, 0.8, v));
        return mix(c, c3, smoothstep(0.75, 1.25, v));
      }
      // a log lying across: returns shade 0..1 (0 = no log)
      float logAt(vec2 p, vec2 a, vec2 b, float r, out float along){
        vec2 pa = p - a, ba = b - a; float k = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        along = k; return smoothstep(r, r * 0.82, length(pa - ba * k));
      }
      float sparks(vec2 p, float t, float amount){
        float s = 0.0;
        for (int i = 0; i < 14; i++){
          float fi = float(i), sp = 0.25 + h(vec2(fi, 3.0)) * 0.5, life = fract(t * sp + h(vec2(fi, 7.0)));
          vec2 q = vec2((h(vec2(fi, 1.0)) - 0.5) * 1.6 + sin(t * 2.0 + fi) * 0.05 * life, 0.1 + life * 1.1);
          s += smoothstep(0.012, 0.0, length(p - q)) * (1.0 - life) * step(h(vec2(fi, 9.0)), amount);
        }
        return s;
      }`;
  const fireMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, vid: { value: null }, useVid: { value: 0 }, aspect: { value: 1 }, vAspect: { value: 16 / 9 }, kind: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float t; uniform sampler2D vid; uniform float useVid; uniform float aspect; uniform float vAspect; uniform float kind;
      ${FIRE_GLSL}
      void main(){
        if (useVid > 0.5) {
          vec2 uv = vUv; float r = aspect / vAspect;
          if (r > 1.0) uv.y = 0.5 + (uv.y - 0.5) / r; else uv.x = 0.5 + (uv.x - 0.5) * r;
          gl_FragColor = vec4(texture2D(vid, uv).rgb, 1.0); return;
        }
        // p: x from -aspect/2 .. aspect/2 (0 = middle), y 0 (bottom) .. 1 (top)
        vec2 p = vec2((vUv.x - 0.5) * aspect * 0.5, vUv.y);
        vec3 col; float heat = 0.0, al;
        vec3 c1 = vec3(0.75, 0.10, 0.01), c2 = vec3(1.0, 0.48, 0.05), c3 = vec3(1.0, 0.93, 0.62);
        if (kind < 0.5) {
          // 1 fireplace: brick wall behind, two logs, a broad fire
          vec2 b = vec2(p.x * 5.0 + step(1.0, mod(p.y * 9.0, 2.0)) * 0.5, p.y * 9.0);
          float mortar = smoothstep(0.06, 0.02, min(fract(b.x), fract(b.y)));
          col = vec3(0.10, 0.05, 0.035) * (0.6 + 0.6 * n(floor(b) * 3.1)) * (1.0 - 0.6 * mortar);
          heat = flame(p - vec2(-0.25, 0.2), 0.42, 0.85, t, 1.0) + flame(p - vec2(0.3, 0.2), 0.4, 0.75, t * 1.1, 4.0) + flame(p - vec2(0.02, 0.24), 0.5, 1.0, t * 0.95, 8.0) * 0.9;
          col += vec3(0.5, 0.16, 0.03) * (0.35 + 0.15 * sin(t * 9.0)) * (1.0 - p.y);          // the wall glows
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat * 1.4, 0.0, 1.0));
          float l1 = logAt(p, vec2(-0.75, 0.13), vec2(0.7, 0.2), 0.085, al), a1 = al;
          float l2 = logAt(p, vec2(-0.55, 0.26), vec2(0.8, 0.1), 0.075, al);
          float lg = max(l1, l2);
          vec3 bark = vec3(0.13, 0.07, 0.04) * (0.5 + n(vec2(p.x * 40.0, p.y * 9.0))) + vec3(1.0, 0.3, 0.03) * pow(n(vec2(p.x * 14.0 + t * 0.3, p.y * 30.0 - t)), 3.0) * 1.6;
          col = mix(col, bark, lg * 0.92);
          col += fireCol(flame(p - vec2(0.0, 0.16), 0.75, 0.42, t * 1.3, 12.0), c1, c2, c3) * 0.55;   // small flames in front of the logs
          col += vec3(1.0, 0.7, 0.3) * sparks(p, t, 0.6);
          col += vec3(1.0, 0.25, 0.02) * smoothstep(0.1, 0.0, p.y) * (0.5 + 0.5 * n(vec2(p.x * 25.0, t)));   // ember bed
          col += a1 * 0.0;
        } else if (kind < 1.5) {
          // 2 camp fire at night: stars, stones, logs leaning together
          col = mix(vec3(0.015, 0.02, 0.05), vec3(0.0, 0.0, 0.015), p.y);
          col += vec3(0.8, 0.85, 1.0) * step(0.997, h(floor(p * 90.0))) * (0.5 + 0.5 * sin(t * 3.0 + p.x * 40.0)) * smoothstep(0.35, 0.8, p.y);
          heat = flame(p - vec2(0.0, 0.17), 0.33, 1.05, t, 2.0) + flame(p - vec2(-0.12, 0.17), 0.22, 0.7, t * 1.2, 6.0) * 0.8 + flame(p - vec2(0.13, 0.17), 0.2, 0.62, t * 1.15, 9.0) * 0.8;
          col += vec3(0.45, 0.17, 0.04) * exp(-length(p - vec2(0.0, 0.3)) * 2.2) * (0.8 + 0.2 * sin(t * 11.0));
          float l1 = logAt(p, vec2(-0.42, 0.05), vec2(0.08, 0.42), 0.055, al), l2 = logAt(p, vec2(0.42, 0.05), vec2(-0.08, 0.42), 0.055, al), l3 = logAt(p, vec2(-0.05, 0.03), vec2(0.03, 0.4), 0.05, al);
          vec3 bark = vec3(0.12, 0.065, 0.035) * (0.5 + n(vec2(p.x * 30.0, p.y * 30.0))) + vec3(1.0, 0.32, 0.03) * pow(n(vec2(p.x * 16.0, p.y * 16.0 - t)), 3.0) * 1.2;
          col = mix(col, bark, max(l1, max(l2, l3)) * 0.95);
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat * 1.25, 0.0, 1.0) * 0.92);
          for (int i = 0; i < 9; i++) {      // ring of stones
            float fi = float(i); vec2 c = vec2((fi - 4.0) * 0.17, 0.045 + 0.02 * sin(fi * 2.0));
            float st = smoothstep(0.075, 0.062, length((p - c) * vec2(1.0, 1.5)));
            col = mix(col, vec3(0.2, 0.19, 0.18) * (0.55 + 0.5 * n(p * 30.0 + fi)) + vec3(0.5, 0.2, 0.05) * 0.5 * smoothstep(0.0, 0.1, p.y - c.y + 0.03), st);
          }
          col += vec3(1.0, 0.7, 0.3) * sparks(p, t, 0.9);
        } else if (kind < 2.5) {
          // 3 glowing coals with small flames
          col = vec3(0.03, 0.012, 0.008);
          vec2 g = p * vec2(9.0, 14.0); vec2 gi = floor(g), gf = fract(g);
          float d = 1.0; vec2 id = vec2(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); vec2 r = o + vec2(h(gi + o), h(gi + o + 5.0)) - gf; float dd = dot(r, r); if (dd < d) { d = dd; id = gi + o; } }
          float pulse = 0.5 + 0.5 * sin(t * (0.6 + h(id) * 1.6) + h(id + 2.0) * 6.28);
          float coal = smoothstep(0.55, 0.1, p.y) * (1.0 - smoothstep(0.1, 0.5, d));
          col += mix(vec3(0.6, 0.06, 0.0), vec3(1.0, 0.55, 0.1), pulse * (1.0 - d * 2.0)) * coal * (0.5 + 0.7 * pulse);
          col *= 0.7 + 0.6 * smoothstep(0.25, 0.0, d);
          heat = flame(p - vec2(-0.5, 0.3), 0.3, 0.45, t * 1.3, 3.0) + flame(p - vec2(0.05, 0.33), 0.36, 0.55, t * 1.2, 5.0) + flame(p - vec2(0.55, 0.3), 0.3, 0.42, t * 1.4, 7.0);
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat, 0.0, 1.0) * 0.8);
          col += vec3(1.0, 0.6, 0.2) * sparks(p, t, 0.4);
        } else if (kind < 3.5) {
          // 4 magic fire: blue and green, glittering sparks
          col = mix(vec3(0.01, 0.02, 0.05), vec3(0.0, 0.0, 0.02), p.y);
          heat = flame(p - vec2(0.0, 0.1), 0.55, 1.05, t * 0.9, 2.0) + flame(p - vec2(-0.4, 0.1), 0.3, 0.7, t, 6.0) * 0.9 + flame(p - vec2(0.42, 0.1), 0.3, 0.75, t * 1.1, 11.0) * 0.9;
          vec3 m = fireCol(heat, vec3(0.05, 0.12, 0.8), vec3(0.05, 0.85, 0.75), vec3(0.85, 1.0, 0.9));
          m = mix(m, m.grb, 0.35 + 0.35 * sin(t * 0.4 + p.x * 2.0));
          col = mix(col, m, clamp(heat * 1.3, 0.0, 1.0));
          col += vec3(0.6, 1.0, 0.9) * sparks(p, t * 0.7, 1.0) * 1.3;
          col += vec3(0.1, 0.5, 0.6) * smoothstep(0.12, 0.0, p.y) * (0.6 + 0.4 * n(vec2(p.x * 20.0, t)));
        } else {
          // 5 wall of fire across the whole width
          col = vec3(0.05, 0.01, 0.0);
          for (int i = 0; i < 6; i++) { float fi = float(i); heat += flame(p - vec2((fi - 2.5) * 0.28, 0.02), 0.26, 0.75 + 0.3 * h(vec2(fi, 2.0)), t * (0.9 + 0.1 * fi), fi * 3.7) * 0.8; }
          col = mix(col, fireCol(heat, c1, c2, c3), clamp(heat * 1.2, 0.0, 1.0));
          col += vec3(1.0, 0.7, 0.3) * sparks(p, t * 1.3, 1.0);
          col += vec3(1.0, 0.3, 0.02) * smoothstep(0.08, 0.0, p.y);
        }
        col *= 1.0 - 0.35 * smoothstep(0.55, 1.0, abs(vUv.x - 0.5) * 2.0);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  // small flames standing on the paper (paper catches fire, laser burns a hole)
  const flameMat = () => new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, power: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float t; uniform float power; ${FIRE_GLSL}
      void main(){ vec2 p = vec2(vUv.x - 0.5, vUv.y); float v = flame(p, 0.3, 0.95, t * 1.4, 3.0) * power;
        vec3 c = fireCol(v, vec3(0.75, 0.10, 0.01), vec3(1.0, 0.48, 0.05), vec3(1.0, 0.93, 0.62)); gl_FragColor = vec4(c, clamp(v, 0.0, 1.0)); }`
  });
  const flames = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flameMat()); m.visible = false; m.rotation.x = -0.5; scene.add(m); flames.push(m); }
  const vQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fireMat); vScene.add(vQuad);
  let vidTex = null, vidEl = null;
  function setVideo(el) {
    vidEl = el;
    if (vidTex) { vidTex.dispose(); vidTex = null; }
    if (el) { vidTex = new THREE.VideoTexture(el); vidTex.colorSpace = THREE.SRGBColorSpace; fireMat.uniforms.vid.value = vidTex; fireMat.uniforms.useVid.value = 1; }
    else fireMat.uniforms.useVid.value = 0;
  }
  const tmpV = new THREE.Vector3();
  function placeVideo() {
    // top of the video = where the paper disappears (projected on the screen)
    tmpV.set(0, Y_CLIP, Z_EDGE + 0.01).project(camera);
    const top = tmpV.y;
    const g = vQuad.geometry.attributes.position;
    g.setXYZ(0, -1, top, 0); g.setXYZ(1, 1, top, 0); g.setXYZ(2, -1, -1, 0); g.setXYZ(3, 1, -1, 0); g.needsUpdate = true;
    const hFrac = (top + 1) / 2, aspect = (renderer.domElement.clientWidth || 9) / Math.max(1, (renderer.domElement.clientHeight || 16) * hFrac);
    fireMat.uniforms.aspect.value = aspect;
    if (vidEl && vidEl.videoWidth) fireMat.uniforms.vAspect.value = vidEl.videoWidth / vidEl.videoHeight;
    return (1 - top) / 2;      // share of the screen height from the top down to the video
  }

  // ---- head and gantry position ----
  const headAt = new THREE.Vector2(PW / 2, PH * 0.15);    // page pixels of the nozzle
  let shake = 0;
  function pageToWorld(px, py) { return [-W / 2 + px / PW * W, PAGE_TOP + py / PH * H]; }
  function setHead(px, py) { headAt.set(px, py); }

  let view = { x: 0, y: 0, zoom: 1 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // x, y in % of the window (y > 0 = picture higher), zoom 1 = normal; the camera keeps rendering the
    // world around it, so moving never leaves an empty edge
    camera.setViewOffset(w, h, -view.x / 100 * w, view.y / 100 * h, w, h);
    camera.zoom = view.zoom;
    camera.updateProjectionMatrix();
  }
  function setView(v) {
    const n = (a, d, lo, hi) => a != null && a !== '' && Number.isFinite(+a) ? Math.max(lo, Math.min(hi, +a)) : d;
    view = { x: n(v && v.x, 0, -40, 40), y: n(v && v.y, 0, -40, 40), zoom: n(v && v.zoom, 1, 0.5, 2) };
    resize();
  }
  window.addEventListener('resize', resize); resize();

  // sparks flying off somewhere (short circuit, hot laser, refilled ink)
  const BN = 90, bPos = new Float32Array(BN * 3), bCol = new Float32Array(BN * 3), bs = [];
  for (let i = 0; i < BN; i++) bs.push({ life: 0, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 });
  const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3)); bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  const bPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); bPts.frustumCulled = false; scene.add(bPts);
  const tmpC = new THREE.Color();
  function burstW(x, y, z, n, color, power = 1) {
    tmpC.set(color);
    for (const b of bs) { if (n <= 0) break; if (b.life > 0) continue; n--; b.life = 0.5 + Math.random() * 0.7; b.x = x; b.y = y; b.z = z; const a = Math.random() * 6.283, sp = (0.4 + Math.random() * 1.3) * power; b.vx = Math.cos(a) * sp; b.vz = Math.sin(a) * sp; b.vy = (1 + Math.random() * 2) * power; b.c = [tmpC.r, tmpC.g, tmpC.b]; }
  }
  const smokePuffs = [];       // [x, y, z, until]
  const updaters = new Set();
  let t = 0, catState = null;
  function frame(dt) {
    t += dt;
    // gantry and head
    const [hx, hz] = pageToWorld(headAt.x, headAt.y);
    const jx = shake ? (Math.random() - 0.5) * 0.03 * shake : 0, jz = shake ? (Math.random() - 0.5) * 0.03 * shake : 0;
    gantry.position.set(0, 0, hz - 0.3 + jz);
    head.position.x = hx + jx;
    headIn.position.y = headLift; headIn.rotation.x = headTilt;
    fireMat.uniforms.t.value = t;
    // the tool at work
    if (beam) { beam.visible = beamGlow.visible = toolOn && headKind === 'laser'; beamGlow.scale.setScalar(0.13 + Math.random() * 0.07); }
    if (sprayCone) { sprayCone.visible = toolOn && headKind === 'spray'; sprayCone.material.opacity = 0.16 + Math.random() * 0.14; }
    if (typeHammer) typeHammer.position.y = toolOn && headKind === 'type' ? Math.abs(Math.sin(t * 38)) * 0.07 : 0.03;
    for (const f of flames) if (f.visible) f.material.uniforms.t.value = t + f.id;
    bs.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 5 * dt; if (b.y < 0.01) { b.y = 0.01; b.vy *= -0.3; } bPos.set([b.x, b.y, b.z], i * 3); const f = Math.min(1, b.life * 2); bCol.set([b.c[0] * f, b.c[1] * f, b.c[2] * f], i * 3); } else bPos.set([0, -50, 0], i * 3); });
    bGeo.attributes.position.needsUpdate = true; bGeo.attributes.color.needsUpdate = true;
    for (const u of updaters) u(dt, t);
    printer.position.x = shake ? (Math.random() - 0.5) * 0.025 * shake : 0;
    printer.position.y = shake ? Math.random() * 0.012 * shake : 0;
    placePages();
    // glow and embers at the video edge
    glowMat.opacity = Math.min(1, edgeGlow) * (0.75 + 0.25 * Math.sin(t * 31));
    fire.intensity = shaftOn ? 0 : 1.2 + 0.4 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + edgeGlow * 2.5;
    if (edgeGlow > 0.25) for (const e of emb) if (e.life <= 0 && Math.random() < 0.05 * edgeGlow) { e.life = 0.6 + Math.random() * 0.8; e.x = (Math.random() - 0.5) * W; e.y = Y_CLIP; e.z = Z_EDGE + 0.04; e.vx = (Math.random() - 0.5) * 0.25; e.vy = 0.15 + Math.random() * 0.45; }
    emb.forEach((e, i) => { if (e.life > 0) { e.life -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vy -= 0.1 * dt; } embPos.set(e.life > 0 ? [e.x, e.y, e.z] : [0, -50, 0], i * 3); });
    emberGeo.attributes.position.needsUpdate = true;
    edgeGlow = Math.max(0, edgeGlow - dt * 1.6);
    // smoke
    for (const s of smoke) {
      if (s.life <= 0 && smokePuffs.length && Math.random() < 0.2) { const q = smokePuffs[0]; if (performance.now() > q[3]) smokePuffs.shift(); else { s.life = 2.2; s.sp.visible = true; s.sp.position.set(q[0] + (Math.random() - 0.5) * 0.15, q[1], q[2]); s.v = 0.3 + Math.random() * 0.3; } }
      if (s.life <= 0 && smoking > 0 && Math.random() < 0.08) { s.life = 2.2; s.sp.visible = true; s.sp.position.set((Math.random() - 0.5) * 1.8, SLOT_Y + 0.1, Z_SLOT + 0.1); s.v = 0.25 + Math.random() * 0.3; }
      if (s.life > 0) { s.life -= dt; const age = 2.2 - s.life; s.sp.position.y += s.v * dt; s.sp.position.z += 0.12 * dt; s.sp.scale.setScalar(0.3 + age * 0.5); s.sp.material.opacity = Math.min(0.6, age * 2) * Math.max(0, s.life / 2.2); }
      else s.sp.visible = false;
    }
    // cat
    if (catState) {
      const c = catState, u = Math.min(1, (performance.now() - c.t0) / c.ms);
      const [ax, az] = pageToWorld(c.from[0], c.from[1]), [bx, bz] = pageToWorld(c.to[0], c.to[1]);
      const ext = 0.9;      // walks in from outside and out again
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      const s = -ext + (L + 2 * ext) * u;
      cat.position.set(ax + ux * s, PAPER_Y, az + uz * s);
      cat.rotation.y = Math.atan2(ux, uz);
      const ph = s * 9;
      legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55; });
      catHead.rotation.y = Math.sin(t * 1.7) * 0.25;
      tail.rotation.z = Math.sin(t * 3) * 0.2;
      if (u >= 1) { cat.visible = false; catState = null; c.done(); }
    }
  }
  function render() {
    renderer.clear();
    renderer.render(vScene, vCam);
    renderer.render(scene, camera);
  }

  return {
    setView, get view() { return view; },
    renderer, frame, render, setPages, setProgress, refreshTextures, releasePage, setHead, setInk, setVideo, placeVideo, pageToWorld,
    get headAt() { return headAt; },
    setFeed(f) { feed = f; },
    glowEdge(v) { edgeGlow = Math.max(edgeGlow, v); },
    setShake(v) { shake = v; },
    setSmoke(v) { smoking = v; },
    setJitter(z) { jitterZ = z; },
    setHeadKind, inkSwap,
    setTool(on) { toolOn = !!on; },
    /** hammer arm: x in page pixels (null = parked at the right), swing 0 = raised .. 1 = on the paper */
    armPose(px, swing, color) {
      armUnit.position.x = px == null ? RAIL_X : pageToWorld(px, 0)[0];
      armPivot.rotation.x = -1.75 * (1 - swing);
      gear.rotation.z = -swing * 3.2 + (px == null ? 0 : px * 0.02); needle.rotation.z = -swing * 1.6;
      if (color) padMat.color.set(color);
    },
    /** the head itself as a stamp: pad on = folded out, lift = height above the paper, tilt = leaning back */
    headStamp(on, lift = 0, tilt = 0, color) {
      headPad.visible = !!on; if (color) padMat.color.set(color);
      for (const n in tools) tools[n].visible = n === headKind && !on;
      headLift = lift; headTilt = tilt;
    },
    setFire(kind) { kind = kind | 0; setShaft(kind < 0); fireMat.uniforms.kind.value = Math.max(0, Math.min(4, kind)); },
    /** flame i (0..3) standing on the paper at page pixels; size 0 = out */
    flame(i, px, py, size) {
      const f = flames[i]; if (!f) return;
      if (!size) { f.visible = false; return; }
      const [x, z] = pageToWorld(px, py);
      f.visible = true; f.scale.set(size, size * 1.5, 1); f.position.set(x, PAPER_Y + size * 0.7, z); f.material.uniforms.power.value = Math.min(1.3, size * 3);
    },
    burst(px, py, n, color, power) { const [x, z] = pageToWorld(px, py); burstW(x, 0.1, z, n, color, power); },
    burstAtHead(n, color, power) { const [x, z] = pageToWorld(headAt.x, headAt.y); burstW(x, BAR_Y + 0.3, z - 0.2, n, color, power); },
    smokeAt(px, py, ms = 1500) { const [x, z] = pageToWorld(px, py); smokePuffs.push([x, 0.1, z, performance.now() + ms]); },
    addUpdater(fn) { updaters.add(fn); return () => updaters.delete(fn); },
    three: scene, PAPER_Y, W, H,
    walkCat(from, to, ms) { return new Promise(res => { cat.visible = true; catState = { from, to, ms, t0: performance.now(), done: res }; }); },
    headScreen() { const [x, z] = pageToWorld(headAt.x, headAt.y); tmpV.set(x, BAR_Y, z).project(camera); return { x: (tmpV.x + 1) / 2, y: (1 - tmpV.y) / 2 }; },
    camera, CAM
  };
}
