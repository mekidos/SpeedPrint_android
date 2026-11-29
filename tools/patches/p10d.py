def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)
patch('src/game.js',[
 ("  if (!full && !job.retry) {\n    if (forceMishap && !['jam', 'fire'].includes(forceMishap)) { mishap = forceMishap; forceMishap = null; }\n    else if (opts.misprintEvery > 0",
  "  if (!full && !job.retry) {\n    if (forceMishap && !['jam', 'fire'].includes(forceMishap)) { mishap = forceMishap; forceMishap = null; }\n    else if (!opts.faultsOn) mishap = null;\n    else if (opts.misprintEvery > 0"),
 ("  const use = 1 / Math.max(3, opts.inkPrints) * (full ? 2 : 1);",
  "  const use = opts.inkInfinite ? 0 : 1 / Math.max(3, opts.inkPrints) * (full ? 2 : 1);"),
 ("  const willJam = forceJam || Math.random() * 100 < opts.jamChance;\n  const willBurn = forceFire || (!willJam && Math.random() * 100 < opts.mishapChance / 2);",
  "  const willJam = forceJam || (opts.faultsOn && Math.random() * 100 < opts.jamChance);\n  const willBurn = forceFire || (opts.faultsOn && !willJam && Math.random() * 100 < opts.mishapChance / 2);"),
 ("      if (forceInk || Math.min(...ink) <= 0.05) { await inkEmpty(); continue; }",
  "      if (opts.inkInfinite && !forceInk) { for (let i = 0; i < 4; i++) ink[i] = 1; }\n      if (forceInk || Math.min(...ink) <= 0.05) { await inkEmpty(); continue; }"),
 ("  if (!visitor && Math.random() * 100 < opts.visitorChance) visitor = pick(VISITORS);",
  "  if (!visitor && opts.faultsOn && Math.random() * 100 < opts.visitorChance) visitor = pick(VISITORS);"),
])
patch('src/printart.js',[
 ("    ictx.strokeStyle = style.color; ictx.lineWidth = style.width; ictx.lineCap",
  "    ictx.strokeStyle = style.color; ictx.lineWidth = style.width * 1.18; ictx.lineCap"),
 ("    k.save(); k.translate(x, y); k.rotate(rot); k.strokeStyle = color; k.fillStyle = color; k.globalAlpha = 0.86;\n    k.lineWidth = size * 0.06; k.beginPath(); k.arc(0, 0, size * 0.5, 0, TAU); k.stroke();\n    k.lineWidth = size * 0.022;",
  "    k.save(); k.translate(x, y); k.rotate(rot); k.strokeStyle = color; k.fillStyle = color; k.globalAlpha = 1;\n    k.lineWidth = size * 0.1; k.beginPath(); k.arc(0, 0, size * 0.5, 0, TAU); k.stroke();\n    k.lineWidth = size * 0.04;"),
 ("    k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, 0, size * 0.02);",
  "    k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineWidth = size * 0.035; k.lineJoin = 'round'; k.strokeText(text, 0, size * 0.02); k.fillText(text, 0, size * 0.02);"),
 ("    roughen(k, box, Math.round(size * 4));\n  }, 'stamp', [x, y], 0.5);\n  s.stamp = { x, y, size, text, color };",
  "    roughen(k, box, Math.round(size * 1.2));\n  }, 'stamp', [x, y], 0.5);\n  s.stamp = { x, y, size, text, color };"),
])
