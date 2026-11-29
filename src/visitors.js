// Little visitors that cross the paper while the printer works and leave something behind.
// (The cat lives in scene.js.) Each visitor: a small model, a way of moving and marks on the paper.
import * as THREE from 'three';
import { stepMarks, stepEvent as stepPop, drawDeco } from './printart.js';

const TAU = Math.PI * 2;
export const VISITORS = ['cat', 'ufo', 'butterfly'];
export const VISITOR_NAMES = { cat: 'Katze läuft übers Papier (Pfotenabdrücke)', ufo: 'Mini-UFO schwebt ein und hinterlässt ein Alien', butterfly: 'Schmetterling setzt sich aufs Bild' };
export const VISITOR_TEXT = { ufo: '\u{1F6F8} They came for {n}!', butterfly: '\u{1F98B} A butterfly likes {n}', cat: '\u{1F408} A cat walked over {n}’s print' };
const SOUND = { ufo: 'ufo', butterfly: 'flutter' };
const MS = { ufo: 4600, butterfly: 4800 };

export function createVisitors(scene) {
  const S = scene.three;
  const std = (color, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mk = (geo, mat, x, y, z, parent, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  const sph = r => new THREE.SphereGeometry(r, 18, 12);
  const models = {};
  const build = (name, fn) => { const g = new THREE.Group(); g.visible = false; fn(g); S.add(g); models[name] = g; };

  build('ufo', g => {
    mk(sph(0.26), std(0xb8bec8, 0.2, 1), 0, 0, 0, g, 1, 0.22, 1);
    mk(sph(0.12), new THREE.MeshPhysicalMaterial({ color: 0x9fffe0, roughness: 0.05, transparent: true, opacity: 0.6, emissive: 0x1a8866, emissiveIntensity: 0.6 }), 0, 0.05, 0, g, 1, 0.8, 1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const l = mk(sph(0.018), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff4060 : 0x60ff80 }), Math.cos(a) * 0.2, -0.02, Math.sin(a) * 0.2, g); l.castShadow = false; }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fffd0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    cone.position.y = -0.37; g.add(cone); g.userData.cone = cone;
  });
  build('butterfly', g => {
    mk(sph(0.018), std(0x1a1a1a, 0.5), 0, 0, 0, g, 1, 1, 4);
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(0.05, 0.16, 0.22, 0.2, 0.2, 0.05); shape.bezierCurveTo(0.24, -0.06, 0.1, -0.16, 0, 0);
    const wm = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x7a2a00, emissiveIntensity: 0.3 });
    for (const sx of [-1, 1]) { const piv = new THREE.Group(); const w = new THREE.Mesh(new THREE.ShapeGeometry(shape), wm); w.rotation.x = -Math.PI / 2; w.scale.x = sx; w.castShadow = true; piv.add(w); g.add(piv); g.userData['w' + sx] = piv; }
  });

  let active = null;
  scene.addUpdater((dt, t) => {
    if (!active) return;
    const a = active, u = Math.min(1, (performance.now() - a.t0) / a.ms), g = models[a.kind];
    const [ax, az] = scene.pageToWorld(a.from[0], a.from[1]), [bx, bz] = scene.pageToWorld(a.to[0], a.to[1]);
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, ext = 0.9;
    const s = -ext + (L + 2 * ext) * u, mid = ext + L / 2;
    let x = ax + ux * s, z = az + uz * s, y = scene.PAPER_Y, yaw = Math.atan2(ux, uz);
    g.rotation.set(0, 0, 0);
    if (a.kind === 'ufo') {
      // flies to the middle, hovers with its light on, leaves
      const hov = u < 0.3 ? u / 0.3 : u > 0.75 ? 1 + (u - 0.75) / 0.25 : 1, sp = -ext + mid * Math.min(1, hov) + (hov > 1 ? (hov - 1) * (L / 2 + ext) : 0);
      x = ax + ux * sp; z = az + uz * sp; y += 0.75 + 0.05 * Math.sin(t * 6); g.rotation.y = t * 3; yaw = null;
      g.userData.cone.visible = u > 0.3 && u < 0.75; g.rotation.z = Math.sin(t * 4) * 0.08;
    }
    else if (a.kind === 'butterfly') {
      const hov = u < 0.35 ? u / 0.35 : u > 0.7 ? 1 + (u - 0.7) / 0.3 : 1, sp = -ext + mid * Math.min(1, hov) + (hov > 1 ? (hov - 1) * (L / 2 + ext) : 0), sit = u >= 0.35 && u <= 0.7;
      x = ax + ux * sp + (sit ? 0 : Math.sin(t * 5) * 0.12); z = az + uz * sp; y += sit ? 0.03 : 0.35 + 0.15 * Math.sin(t * 9);
      for (const sx of [-1, 1]) g.userData['w' + sx].rotation.z = sx * (0.25 + (0.5 + 0.5 * Math.sin(t * (sit ? 5 : 26))) * 1.0);
    }
    g.position.set(x, y, z); if (yaw != null) g.rotation.y = yaw;
    if (u >= 1) { g.visible = false; active = null; a.done(); }
  });

  const dot = (k, r, col) => { k.fillStyle = col; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill(); };
  /** what stays on the paper; returns a print step or null. progress of the step = where the visitor is */
  function marks(kind, page, from, to) {
    const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2;
    if (kind === 'ufo') { const s = stepPop(page, { x: mx - 90, y: my - 90, w: 180, h: 180 }, k => { k.strokeStyle = 'rgba(40,120,90,0.6)'; k.lineWidth = 6; k.setLineDash([10, 9]); k.beginPath(); k.arc(mx, my, 74, 0, TAU); k.stroke(); k.setLineDash([]); drawDeco(k, '\u{1F47D}', mx, my, 86, false); }, 'marks', [mx, my], 4.6); s.at = 0.5; return s; }
    if (kind === 'butterfly') { const pts = []; for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, r = Math.random() * 90; pts.push([mx + Math.cos(a) * r, my + Math.sin(a) * r, 0.36 + Math.random() * 0.3, a]); } return stepMarks(page, pts.sort((a, b) => a[2] - b[2]), (k, i) => dot(k, 2 + (i % 4), ['rgba(255,140,30,0.55)', 'rgba(255,210,60,0.55)', 'rgba(240,90,160,0.5)'][i % 3]), 4.8, 12); }
    return null;
  }
  return {
    marks, ms: k => MS[k] || 3000,
    run(kind, from, to, sfx) {
      return new Promise(res => {
        const g = models[kind]; if (!g) { res(); return; }
        g.visible = true; g.scale.setScalar(1.25);
        active = { kind, from, to, ms: MS[kind], t0: performance.now(), done: res, sfx, hop: -1 };
        if (SOUND[kind]) sfx(SOUND[kind]);
      });
    }
  };
}
