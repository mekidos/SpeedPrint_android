def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

patch('src/scene.js', [
 # ---- round bend over the table edge (no gap) ----
 ("const PAPER_Y = 0.004;", "const PAPER_Y = 0.004;\nconst BEND_R = 0.3;                              // radius of the paper curve over the table edge\nconst FLOOR_Y = -1.0;                            // living-room floor under the table (shaft view)"),
 ("""  const r = 0.05, zf = Z_EDGE - r;
  for (let z = Z_SLOT + 0.36; z < zf; z += 0.02) add(PAPER_Y, z);
  for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 * i / 24; add(-r + (r + PAPER_Y) * Math.cos(a), zf + (r + PAPER_Y) * Math.sin(a)); }
  for (let y = -r - 0.02; y > -4; y -= 0.03) add(y, Z_EDGE + PAPER_Y);""",
  """  for (let z = Z_SLOT + 0.36; z < Z_EDGE; z += 0.02) add(PAPER_Y, z);
  for (let i = 0; i <= 40; i++) { const a = Math.PI / 2 * i / 40; add(PAPER_Y - BEND_R + BEND_R * Math.cos(a), Z_EDGE + BEND_R * Math.sin(a)); }
  for (let y = PAPER_Y - BEND_R - 0.03; y > -16; y -= 0.05) add(y, Z_EDGE + BEND_R);"""),
 # ---- paper: darkness in the shaft, clearer ink ----
 ("paperMap: { value: paperMap }, uProg: { value: 0 }, uGold: { value: 0 }, uHasInk: { value: 0 } };",
  "paperMap: { value: paperMap }, uProg: { value: 0 }, uGold: { value: 0 }, uHasInk: { value: 0 }, uShaft: { value: 0 } };"),
 ("      Object.assign(sh.uniforms, m.userData.u);\n",
  "      Object.assign(sh.uniforms, m.userData.u);\n      sh.vertexShader = 'varying float vDepth;\\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\\n vDepth = position.y;');\n"),
 ("uniform float uHasInk;\\n' + sh.fragmentShader.replace(",
  "uniform float uHasInk; uniform float uShaft; varying float vDepth;\\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\\n gl_FragColor.rgb *= 1.0 - uShaft * smoothstep(-0.55, -1.7, vDepth);').replace("),
 ("          float a = ink.a * shown;\n          paper *= mix(vec3(1.0), ink.rgb, a);",
  "          float a = clamp(ink.a * 1.45, 0.0, 1.0) * shown;\n          paper *= mix(vec3(1.0), ink.rgb * 0.86, a);"),
 ("    m.customProgramCacheKey = () => 'paper2';", "    m.customProgramCacheKey = () => 'paper3';"),
 # ---- floor with the shaft ----
 ("  // ---- glowing paper edge where it runs into the video ----",
  """  // ---- shaft view: living-room floor under the table, the paper falls into a dark shaft ----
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

  // ---- glowing paper edge where it runs into the video ----"""),
 ("    fire.intensity = 1.2 + 0.4 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + edgeGlow * 2.5;",
  "    fire.intensity = shaftOn ? 0 : 1.2 + 0.4 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + edgeGlow * 2.5;"),
 ("    setFire(kind) { fireMat.uniforms.kind.value = Math.max(0, Math.min(4, kind | 0)); },",
  "    setFire(kind) { kind = kind | 0; setShaft(kind < 0); fireMat.uniforms.kind.value = Math.max(0, Math.min(4, kind)); },"),
 # ---- the new, grand stamp machine ----
 ("""  const armUnit = new THREE.Group(); armUnit.position.set(RAIL_X, 0, 0); gantry.add(armUnit);
  mk(new RoundedBoxGeometry(0.3, 0.24, 0.24, 2, 0.03), new THREE.MeshStandardMaterial({ color: 0x7a1f24, roughness: 0.45, metalness: 0.3 }), 0, BAR_Y + 0.04, 0, armUnit);
  mk(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 14), steel, 0, BAR_Y + 0.12, 0.06, armUnit).rotation.z = Math.PI / 2;
  const armPivot = new THREE.Group(); armPivot.position.set(0, BAR_Y + 0.12, 0.06); armUnit.add(armPivot);""",
  """  const armUnit = new THREE.Group(); armUnit.position.set(RAIL_X, 0, 0); gantry.add(armUnit);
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
  const armPivot = new THREE.Group(); armPivot.position.set(0, BAR_Y + 0.12, 0.06); armUnit.add(armPivot);"""),
 ("""  mk(new THREE.BoxGeometry(0.05, ARM_L, 0.05), steel, 0, -ARM_L / 2, 0, armGeo);
  const armHead = new THREE.Group(); armHead.position.y = -ARM_L; armHead.rotation.x = -ARM_PHI; armGeo.add(armHead);
  mk(new RoundedBoxGeometry(0.3, 0.1, 0.3, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.55 }), 0, 0.09, 0, armHead);
  const armPad = mk(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 32), padMat, 0, 0.02, 0, armHead);
  armPivot.rotation.x = -1.75;
  void armPad;""",
  """  // two parallel golden arms with a cross brace, a spring coil between them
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
  void armPad;"""),
 ("      armPivot.rotation.x = -1.75 * (1 - swing);",
  "      armPivot.rotation.x = -1.75 * (1 - swing);\n      gear.rotation.z = -swing * 3.2 + (px == null ? 0 : px * 0.02); needle.rotation.z = -swing * 1.6;"),
])

# ---- head stamp variant removed; the head makes room to the left ----
patch('src/game.js', [
 ("""  const s = step.stamp, kind = opts.stamp === 'mix' ? (stampTurn++ % 2 ? 'head' : 'arm') : opts.stamp;
  if (kind === 'head') {
    // the head itself is the stamp: pad folds out, the head winds up and drops
    await travel(s.x, s.y, 1.4); motor = 0;
    scene.headStamp(true, 0, 0, s.color); sfx('ratchet');
    await tween(0.5, p => scene.headStamp(true, ease(p) * 0.5, -ease(p) * 0.35, s.color), false);
    await tween(0.09, p => scene.headStamp(true, (1 - p * p) * 0.5, -(1 - p) * 0.35, s.color), false);
    scene.setProgress(slot, step.id + 1); sfx('stamp'); scene.setShake(0.7);
    await tween(0.2, p => scene.headStamp(true, Math.sin(p * Math.PI) * 0.03, 0, s.color), false); scene.setShake(0);
    await tween(0.25, p => scene.headStamp(true, ease(p) * 0.12, 0, s.color), false);
    scene.headStamp(false, 0, 0);
  } else {
    // hammer arm on its own carriage: the head makes room, the arm slides over, winds up and strikes
    const away = s.x > PW / 2 ? Math.max(60, s.x - 420) : Math.min(PW - 60, s.x + 420);
    await travel(away, s.y, 1.4); motor = 0.5; motorKind = 'spiral';""",
  """  const s = step.stamp;
  {
    // the stamp machine hangs on the right of the bar: the print head always makes room to the LEFT of the stamp spot
    const away = Math.max(-140, s.x - 400);
    await travel(away, s.y, 1.4); motor = 0.5; motorKind = 'spiral';"""),
 ("let stampTurn = 0;\n", ""),
 ("  stamp: 'mix',          // stamp machine: 'arm' (hammer arm), 'head' (the head itself) or 'mix'\n",
  "  faultsOn: true,        // printer faults (mishaps, misprints, paper jams, burning paper) on/off\n  inkInfinite: false,    // the ink never runs out\n"),
])
