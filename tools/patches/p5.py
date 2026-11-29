p='src/scene.js'; s=open(p,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(a[:80],s.count(a)); s=s.replace(a,b)
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
R=lambda f: open('tools/patches/'+f,encoding='utf-8').read()
# endless paper: no lip in front of the slot, the paper comes out low and flat
rep("const SLOT_Y = 0.16;","const SLOT_Y = 0.075;")
cut("  const lip = new THREE.Mesh(","  const slot = new THREE.Mesh(","")
rep("new THREE.BoxGeometry(2.4, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x050505 }));\n  slot.position.set(0, SLOT_Y + 0.005, Z_SLOT + 0.002);",
    "new THREE.BoxGeometry(2.5, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x050505 }));\n  slot.position.set(0, SLOT_Y + 0.03, Z_SLOT + 0.002);")
rep("add(b(t, SLOT_Y, SLOT_Y - 0.02, PAPER_Y, PAPER_Y), b(t, Z_SLOT, Z_SLOT + 0.2, Z_SLOT + 0.22, Z_SLOT + 0.45));","add(b(t, SLOT_Y, SLOT_Y, PAPER_Y, PAPER_Y), b(t, Z_SLOT, Z_SLOT + 0.12, Z_SLOT + 0.2, Z_SLOT + 0.34));")
rep("for (let z = Z_SLOT + 0.47; z < zf; z += 0.02) add(PAPER_Y, z);","for (let z = Z_SLOT + 0.36; z < zf; z += 0.02) add(PAPER_Y, z);")
# paper: tractor holes along both edges, fine perforation between the pages
rep("        diffuseColor.rgb *= paper;`);","""        // endless paper: a strip with round holes on both sides and a fine perforation where two pages meet
        float ex = min(vUv.x, 1.0 - vUv.x);
        vec2 hc = vec2((ex - 0.022) * 1.0, (fract(vUv.y * 24.0) - 0.5) / 24.0 * 1.414);
        float hole = smoothstep(0.0085, 0.0065, length(hc));
        paper = mix(paper, vec3(0.16, 0.10, 0.06), hole * 0.92);
        float perfV = smoothstep(0.0022, 0.0008, abs(ex - 0.046)) * step(0.5, fract(vUv.y * 90.0));
        float perfH = smoothstep(0.0016, 0.0005, min(vUv.y, 1.0 - vUv.y)) * step(0.5, fract(vUv.x * 64.0));
        paper *= 1.0 - 0.16 * max(perfV, perfH);
        diffuseColor.rgb *= paper;`);""")
rep("m.customProgramCacheKey = () => 'paper';","m.customProgramCacheKey = () => 'paper2';")
# head with tools, tanks, stamp arm
cut("  // print head with four ink tanks on top","  // ---- paper pages ----", R('s_head.js')+"\n")
# old flying stamp away
cut("  // ---- rubber stamp coming down from above ----","  // ---- black cat (rare random print) ----","")
# fire
i=s.index("  const fireMat = new THREE.ShaderMaterial({"); j=s.index("  const vQuad = new THREE.Mesh(",i)
s=s[:i]+R('s_fire.js').replace("void(a1);","col += a1 * 0.0;")+s[j:]
# cat: fluffy fur (many small tufts)
rep("  cat.scale.setScalar(1.05);","""  {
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
  cat.scale.setScalar(1.15);""")
# frame: head tools, flames, bursts, updaters
rep("  let t = 0, catState = null;","""  // sparks flying off somewhere (short circuit, hot laser, refilled ink)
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
  let t = 0, catState = null;""")
rep("    gantry.position.set(0, 0, hz - 0.3 + jz);\n    head.position.x = hx + jx;","""    gantry.position.set(0, 0, hz - 0.3 + jz);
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
    for (const u of updaters) u(dt, t);""")
rep("      if (s.life <= 0 && smoking > 0 && Math.random() < 0.08) {","""      if (s.life <= 0 && smokePuffs.length && Math.random() < 0.2) { const q = smokePuffs[0]; if (performance.now() > q[3]) smokePuffs.shift(); else { s.life = 2.2; s.sp.visible = true; s.sp.position.set(q[0] + (Math.random() - 0.5) * 0.15, q[1], q[2]); s.v = 0.3 + Math.random() * 0.3; } }
      if (s.life <= 0 && smoking > 0 && Math.random() < 0.08) {""")
# api
cut("    stampPose(px, py, lift, rot, color) {","    walkCat(from, to, ms)","""    setHeadKind, inkSwap,
    setTool(on) { toolOn = !!on; },
    /** hammer arm: x in page pixels (null = parked at the right), swing 0 = raised .. 1 = on the paper */
    armPose(px, swing, color) {
      armUnit.position.x = px == null ? RAIL_X - 0.42 : pageToWorld(px, 0)[0];
      armPivot.rotation.x = -1.75 * (1 - swing);
      if (color) padMat.color.set(color);
    },
    /** the head itself as a stamp: pad on = folded out, lift = height above the paper, tilt = leaning back */
    headStamp(on, lift = 0, tilt = 0, color) {
      headPad.visible = !!on; if (color) padMat.color.set(color);
      for (const n in tools) tools[n].visible = n === headKind && !on;
      headLift = lift; headTilt = tilt;
    },
    setFire(kind) { fireMat.uniforms.kind.value = Math.max(0, Math.min(4, kind | 0)); },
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
""")
open(p,'w',encoding='utf-8').write(s)
print('ok')
