  // print head: white body with four ink tanks on top; the tool at the front changes with the print method
  const head = new THREE.Group(); gantry.add(head);
  const headIn = new THREE.Group(); head.add(headIn);       // everything of the head (lifts and tilts for the head stamp)
  const hbody = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.3, 0.36, 3, 0.04), new THREE.MeshStandardMaterial({ color: 0xe9e9ea, roughness: 0.35, metalness: 0.05 }));
  hbody.position.set(0, BAR_Y + 0.0, 0.1); hbody.castShadow = true; headIn.add(hbody);
  const headLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5040 }));
  headLed.position.set(0.12, BAR_Y + 0.08, 0.282); headIn.add(headLed);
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
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.2, 0.14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1 }));
    glass.position.y = 0.1; tg.add(glass);
    const liquid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.19, 0.13), new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, metalness: 0, emissive: c, emissiveIntensity: 0.08 }));
    tg.add(liquid);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.145), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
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
  const armUnit = new THREE.Group(); armUnit.position.set(RAIL_X - 0.42, 0, 0); gantry.add(armUnit);
  mk(new RoundedBoxGeometry(0.3, 0.24, 0.24, 2, 0.03), new THREE.MeshStandardMaterial({ color: 0x7a1f24, roughness: 0.45, metalness: 0.3 }), 0, BAR_Y + 0.04, 0, armUnit);
  mk(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 14), steel, 0, BAR_Y + 0.12, 0.06, armUnit).rotation.z = Math.PI / 2;
  const armPivot = new THREE.Group(); armPivot.position.set(0, BAR_Y + 0.12, 0.06); armUnit.add(armPivot);
  const ARM_DY = BAR_Y + 0.12 - PAPER_Y - 0.02, ARM_DZ = 0.24, ARM_L = Math.hypot(ARM_DY, ARM_DZ), ARM_PHI = -Math.asin(ARM_DZ / ARM_L);
  const armGeo = new THREE.Group(); armGeo.rotation.x = ARM_PHI; armPivot.add(armGeo);
  mk(new THREE.BoxGeometry(0.05, ARM_L, 0.05), steel, 0, -ARM_L / 2, 0, armGeo);
  const armHead = new THREE.Group(); armHead.position.y = -ARM_L; armHead.rotation.x = -ARM_PHI; armGeo.add(armHead);
  mk(new RoundedBoxGeometry(0.3, 0.1, 0.3, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.55 }), 0, 0.09, 0, armHead);
  const armPad = mk(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 32), padMat, 0, 0.02, 0, armHead);
  armPivot.rotation.x = -1.75;
  void armPad;
