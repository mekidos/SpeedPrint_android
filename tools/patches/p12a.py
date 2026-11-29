def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

patch('src/scene.js', [
 # endless paper: the strip starts far behind the printer, so no end is ever visible while feeding
 ("  for (let i = 0; i <= 20; i++) add(SLOT_Y, Z_SLOT - 1.5 + 1.5 * i / 20);",
  "  for (let i = 0; i <= 60; i++) add(SLOT_Y, Z_SLOT - 9 + 9 * i / 60);"),
 ("  let slotIdx = 20; const a0", "  let slotIdx = 60; const a0"),
 # a fifth, blank page behind the page that is waiting: the strip never ends
 ("  for (let i = 0; i < 4; i++) {\n    const mesh = new THREE.Mesh(pageGeometry(), paperMaterial());",
  "  for (let i = 0; i < 5; i++) {\n    const mesh = new THREE.Mesh(pageGeometry(), paperMaterial());"),
 ("    for (let i = 0; i < 4; i++) {\n      const g = slots[i].mesh.geometry",
  "    for (let i = 0; i < 5; i++) {\n      const g = slots[i].mesh.geometry"),
 ("      const start = aTop + (i - 1) * H + feed * H + jitterZ;",
  "      const start = aTop + (i < 4 ? i - 1 : -2) * H + feed * H + jitterZ;"),
 # no cable
 ("""  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, BAR_Y + 0.15, 0.0), new THREE.Vector3(0.2, BAR_Y + 0.3, -0.05), new THREE.Vector3(0.32, BAR_Y + 0.22, -0.12), new THREE.Vector3(0.42, BAR_Y + 0.1, -0.1)]), 20, 0.014, 8), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.5 }));
  headIn.add(cable);
""", ""),
 # bigger, real-looking work lamp
 ("new RoundedBoxGeometry(0.22, 0.025, 0.05, 2, 0.008), graphite); lampBar.position.set(0, BAR_Y - 0.135, 0.29)",
  "new RoundedBoxGeometry(0.28, 0.05, 0.09, 3, 0.02), graphite); lampBar.position.set(0, BAR_Y - 0.14, 0.27)"),
 ("new THREE.BoxGeometry(0.18, 0.006, 0.035), new THREE.MeshBasicMaterial({ color: 0xfff6e0 })); lampLens.position.set(0, BAR_Y - 0.149, 0.29)",
  "new THREE.BoxGeometry(0.23, 0.012, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff })); lampLens.position.set(0, BAR_Y - 0.166, 0.27)"),
 ("opacity: 0.55 }));\n  lampGlow.position.set(0, BAR_Y - 0.15, 0.31); lampGlow.scale.set(0.3, 0.08, 1);",
  "opacity: 0.9 }));\n  lampGlow.position.set(0, BAR_Y - 0.17, 0.32); lampGlow.scale.set(0.75, 0.4, 1);"),
])
