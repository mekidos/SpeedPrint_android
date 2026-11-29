def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

patch('src/game.js', [
 ("import { createPage, layoutPrint, ", "import { createPage, layoutPrint, layoutTilted, collageCells, "),
 ("  inkInfinite: false,    // the ink never runs out\n",
  "  inkInfinite: false,    // the ink never runs out\n  arrange: 'grid',       // small prints: 'grid' (2 x 2) or 'collage' (one bigger at the top, two tilted below)\n  ownAvatars: false,     // test prints use the profile pictures added in the settings window\n"),
 # page capacity
 ("let used = 0;              // small prints on the current page (0..4)",
  "let used = 0;              // small prints on the current page\nconst cap = () => (strip[1] && strip[1].collage ? 3 : 4);"),
 ("  const cell = full ? -1 : used;",
  "  if (!full && used === 0) page.collage = opts.arrange === 'collage' ? collageCells() : null;\n  const cell = full ? -1 : page.collage ? page.collage[Math.min(used, 2)] : used;"),
 ("  const lay = style ? layoutDeluxe(page, style, p) : layoutPrint(page, cell, p);",
  "  const lay = style ? layoutDeluxe(page, style, p) : typeof cell === 'object' ? layoutTilted(page, cell, p) : layoutPrint(page, cell, p);"),
 ("  if (full) used = 4; else used++;", "  if (full) used = cap(); else used++;"),
 ("      if ((wholePage && used > 0) || used >= 4) await feedPage();", "      if ((wholePage && used > 0) || used >= cap()) await feedPage();"),
 ("        if (used >= 4) await feedPage();", "        if (used >= cap()) await feedPage();"),
 ("      if (used >= 4) {", "      if (used >= cap()) {"),
 # own profile pictures instead of the drawn placeholders
 ("  try { const c = placeholderAvatar(m.user || m.uid || '?');",
  """  if (opts.ownAvatars && ownNames.length) {
    const name = ownNames[(hashStr(m.uid || m.user) >>> 0) % ownNames.length];
    if (!ownUrls.has(name)) { const r = await api.ownGet(name).catch(() => null); ownUrls.set(name, r ? URL.createObjectURL(new Blob([r.data], { type: r.type })) : null); }
    const url = ownUrls.get(name);
    if (url) { const img = await loadImg(url); if (img) return { img, url }; }
  }
  try { const c = placeholderAvatar(m.user || m.uid || '?');"""),
 ("const avatarUrls = new Map();",
  """const avatarUrls = new Map();
let ownNames = [];
const ownUrls = new Map();
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h; };
function loadOwn() { api.ownList().then(l => { ownNames = Array.isArray(l) ? l : []; for (const [k, u] of ownUrls) if (!ownNames.includes(k)) { u && URL.revokeObjectURL(u); ownUrls.delete(k); } }).catch(() => {}); }
loadOwn();"""),
 ("  else if (m.type === 'layout') layout.set(m.layout);",
  "  else if (m.type === 'layout') { layout.set(m.layout); scene.setView((m.layout && m.layout.view) || null); }\n  else if (m.type === 'ownChanged') loadOwn();"),
])
