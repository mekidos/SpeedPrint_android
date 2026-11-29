def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

patch('src/scene.js', [
 # ---- realistic metal: polished chrome rails, brushed aluminium bar, anodised black blocks ----
 ("""  const steel = new THREE.MeshStandardMaterial({ color: 0xd4d7dc, roughness: 0.18, metalness: 1 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.38, metalness: 0.9 });
  const black = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.55, metalness: 0.2 });""",
  """  const brushed = (() => {           // fine lengthwise grinding lines for brushed metal
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const k = c.getContext('2d');
    k.fillStyle = '#7a7a7a'; k.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 900; i++) { const v = 90 + Math.random() * 90 | 0; k.fillStyle = `rgb(${v},${v},${v})`; k.fillRect(Math.random() * 512, Math.random() * 64, 30 + Math.random() * 200, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f7, roughness: 0.06, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4 });
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd1, roughness: 0.5, roughnessMap: brushed, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 2.0 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x1b1c1f, roughness: 0.32, metalness: 0.65, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.4 });"""),
 ("""    for (const ez of [-1, 1]) {
      const blk = new THREE.Mesh(new RoundedBoxGeometry(0.22, RAIL_Y + 0.08, 0.2, 2, 0.03), black);
      blk.position.set(sx * RAIL_X, (RAIL_Y + 0.08) / 2, railZ + ez * (railLen / 2 + 0.02)); blk.castShadow = true; blk.receiveShadow = true; scene.add(blk);
    }""",
  """    for (const ez of [-1, 1]) {
      const blk = new THREE.Mesh(new RoundedBoxGeometry(0.22, RAIL_Y + 0.08, 0.2, 2, 0.03), black);
      blk.position.set(sx * RAIL_X, (RAIL_Y + 0.08) / 2, railZ + ez * (railLen / 2 + 0.02)); blk.castShadow = true; blk.receiveShadow = true; scene.add(blk);
      for (const dx of [-0.065, 0.065]) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), steel); sc.position.set(sx * RAIL_X + dx, RAIL_Y + 0.085, blk.position.z); scene.add(sc); }
    }"""),
 ("""  bar.position.y = BAR_Y; bar.castShadow = true; bar.receiveShadow = true; gantry.add(bar);""",
  """  bar.position.y = BAR_Y; bar.castShadow = true; bar.receiveShadow = true; gantry.add(bar);
  for (const [gy, gz] of [[BAR_Y + 0.061, -0.03], [BAR_Y + 0.061, 0.03], [BAR_Y - 0.03, -0.086]]) {     // T-slot grooves of the profile
    const gr = new THREE.Mesh(new THREE.BoxGeometry(2 * RAIL_X + 0.24, 0.006, 0.012), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.6, metalness: 0.5 })); gr.position.set(0, gy, gz); gantry.add(gr);
  }"""),
 # ---- print head: brushed aluminium housing, graphite front, vents, screws, a ribbon cable and a work lamp ----
 ("""  const hbody = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.3, 0.36, 3, 0.04), new THREE.MeshStandardMaterial({ color: 0xe9e9ea, roughness: 0.35, metalness: 0.05 }));
  hbody.position.set(0, BAR_Y + 0.0, 0.1); hbody.castShadow = true; headIn.add(hbody);
  const headLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5040 }));
  headLed.position.set(0.12, BAR_Y + 0.08, 0.282); headIn.add(headLed);""",
  """  const hbody = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.3, 0.36, 3, 0.03), alu);
  hbody.position.set(0, BAR_Y + 0.0, 0.1); hbody.castShadow = true; headIn.add(hbody);
  const graphite = new THREE.MeshPhysicalMaterial({ color: 0x2b2e33, roughness: 0.38, metalness: 0.7, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 1.5 });
  const front = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.24, 0.03, 2, 0.01), graphite); front.position.set(0, BAR_Y - 0.005, 0.282); headIn.add(front);
  for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.006), new THREE.MeshBasicMaterial({ color: 0x050505 })); v.position.set(-0.06, BAR_Y + 0.07 - i * 0.022, 0.299); headIn.add(v); }
  for (const [sx, sy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 10), steel); s.rotation.x = Math.PI / 2; s.position.set(sx * 0.14, BAR_Y - 0.005 + sy * 0.1, 0.3); headIn.add(s); }
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.26, 0.04, 2, 0.012), alu); back.position.set(0, BAR_Y, -0.1); headIn.add(back);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, BAR_Y + 0.15, 0.0), new THREE.Vector3(0.2, BAR_Y + 0.3, -0.05), new THREE.Vector3(0.32, BAR_Y + 0.22, -0.12), new THREE.Vector3(0.42, BAR_Y + 0.1, -0.1)]), 20, 0.014, 8), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.5 }));
  headIn.add(cable);
  const headLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40ff70 }));
  headLed.position.set(0.11, BAR_Y + 0.07, 0.3); headIn.add(headLed);
  // work lamp: a small LED bar under the front that always lights the spot being printed
  const lampBar = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.025, 0.05, 2, 0.008), graphite); lampBar.position.set(0, BAR_Y - 0.135, 0.29); headIn.add(lampBar);
  const lampLens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.006, 0.035), new THREE.MeshBasicMaterial({ color: 0xfff6e0 })); lampLens.position.set(0, BAR_Y - 0.149, 0.29); headIn.add(lampLens);
  const lamp = new THREE.SpotLight(0xfff1d6, 3.2, 1.6, 0.62, 0.55, 1.4); lamp.position.set(0, BAR_Y - 0.15, 0.32); headIn.add(lamp);
  const lampTarget = new THREE.Object3D(); lampTarget.position.set(0, PAPER_Y, 0.36); headIn.add(lampTarget); lamp.target = lampTarget;
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,244,214,0.9)', 'rgba(255,230,180,0)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
  lampGlow.position.set(0, BAR_Y - 0.15, 0.31); lampGlow.scale.set(0.3, 0.08, 1); headIn.add(lampGlow);"""),
 # ink tanks: real glass with a metal cap
 ("new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1 })",
  "new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.5, ior: 1.5, specularIntensity: 1 })"),
 ("    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.145), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));",
  "    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.145), steel);\n    const label = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.147), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); label.position.y = 0.195; tg.add(label);"),
 # ---- moving / zooming the whole picture ----
 ("""  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }""",
  """  let view = { x: 0, y: 0, zoom: 1 };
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
    const n = (a, d, lo, hi) => Number.isFinite(+a) ? Math.max(lo, Math.min(hi, +a)) : d;
    view = { x: n(v && v.x, 0, -40, 40), y: n(v && v.y, 0, -40, 40), zoom: n(v && v.zoom, 1, 0.5, 2) };
    resize();
  }"""),
 ("    renderer, frame, render, setPages,", "    setView, get view() { return view; },\n    renderer, frame, render, setPages,"),
])
