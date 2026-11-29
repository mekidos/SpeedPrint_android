def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

# ---------------- own profile pictures (main + preload) ----------------
patch('main.js', [
 ("ipcMain.handle('video:pick', async () => {",
  """// own profile pictures for test prints: copied into userData/avatars
const ownDir = () => { const d = path.join(app.getPath('userData'), 'avatars'); fs.mkdirSync(d, { recursive: true }); return d; };
const ownList = () => { try { return fs.readdirSync(ownDir()).filter(f => /\\.(png|jpe?g|webp|gif|bmp)$/i.test(f)).sort(); } catch { return []; } };
ipcMain.handle('own:list', () => ownList());
ipcMain.handle('own:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], properties: ['openFile', 'multiSelections'] });
  if (!r.canceled) for (const f of r.filePaths) { try { let n = path.basename(f), k = 1; while (fs.existsSync(path.join(ownDir(), n))) n = (k++) + '_' + path.basename(f); fs.copyFileSync(f, path.join(ownDir(), n)); } catch {} }
  const l = ownList(); toGame('ctl', { type: 'ownChanged' }); return l;
});
ipcMain.handle('own:clear', () => { for (const f of ownList()) { try { fs.unlinkSync(path.join(ownDir(), f)); } catch {} } toGame('ctl', { type: 'ownChanged' }); return []; });
ipcMain.handle('own:open', () => shell.openPath(ownDir()));
ipcMain.handle('own:get', (_e, name) => {
  const n = path.basename(String(name)); if (!ownList().includes(n)) return null;
  const ext = path.extname(n).slice(1).toLowerCase(), type = 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
  try { return { data: fs.readFileSync(path.join(ownDir(), n)), type }; } catch { return null; }
});
ipcMain.handle('video:pick', async () => {"""),
])
patch('preload.js', [
 ("  videoPick: () => ipcRenderer.invoke('video:pick'),",
  "  videoPick: () => ipcRenderer.invoke('video:pick'),\n  ownList: () => ipcRenderer.invoke('own:list'),\n  ownAdd: () => ipcRenderer.invoke('own:add'),\n  ownClear: () => ipcRenderer.invoke('own:clear'),\n  ownOpen: () => ipcRenderer.invoke('own:open'),\n  ownGet: n => ipcRenderer.invoke('own:get', n),"),
])

# ---------------- printart: stamps only on the strike; free cells; tilted prints ----------------
patch('src/printart.js', [
 # a stamp/event pixel has position 0.5 inside its step: it never shows up just because the step before ended
 ("  return stepPixels(page, box, draw, () => 0, [at || [box.x + box.w / 2, box.y + box.h / 2]], dur, kind);",
  "  return stepPixels(page, box, draw, () => 0.5, [at || [box.x + box.w / 2, box.y + box.h / 2]], dur, kind);"),
 ("""  const full = cell < 0;
  const x0 = full ? 0 : (cell % 2) * PW / 2, y0 = full ? 0 : Math.floor(cell / 2) * PH / 2;
  const w = full ? PW : PW / 2, h = full ? PH : PH / 2;""",
  """  const free = cell && typeof cell === 'object';     // free cell { x0, y0, w, h } (collage layout)
  const full = !free && cell < 0;
  const x0 = free ? cell.x0 : full ? 0 : (cell % 2) * PW / 2, y0 = free ? cell.y0 : full ? 0 : Math.floor(cell / 2) * PH / 2;
  const w = free ? cell.w : full ? PW : PW / 2, h = free ? cell.h : full ? PH : PH / 2;
  const sc = free ? Math.min(1.35, w / (PW / 2)) : 1;"""),
 ("  const nameSize = full ? 96 : 62;", "  const nameSize = full ? 96 : Math.round(62 * sc);"),
 ("export function layoutPrint(page, cell, p) {",
  """/** collage page: one bigger print at the top, two smaller ones below, sizes and positions vary a little */
export function collageCells() {
  const r = (a, b) => a + Math.random() * (b - a);
  const bw = r(600, 700), bh = r(735, 790), sw = r(420, 475), sh = Math.min(r(590, 640), PH - bh - 30);
  const by = r(8, 22), sy = by + bh + r(4, 20);
  return [
    { x0: (PW - bw) / 2 + r(-50, 50), y0: by, w: bw, h: bh, ang: r(-0.035, 0.035) },
    { x0: r(14, 48), y0: sy + r(0, 18), w: sw, h: sh, ang: -r(0.04, 0.09) },
    { x0: PW - sw - r(14, 48), y0: sy + r(0, 18), w: sw, h: sh, ang: r(0.04, 0.09) }
  ].map(c => ({ ...c, h: Math.min(c.h, PH - c.y0 - 8) }));
}
/** a print in a free cell, turned by cell.ang around its middle: laid out on a scratch page, then turned onto the page */
export function layoutTilted(page, cell, p) {
  const ang = cell.ang || 0, mx = cell.x0 + cell.w / 2, my = cell.y0 + cell.h / 2;
  const tmp = createPage(page.kind); tmp.nextId = page.nextId;
  const lay = layoutPrint(tmp, cell, p);
  page.nextId = tmp.nextId;
  // time picture: blank pixels become transparent so they do not cover what is already on the page;
  // turned without smoothing, so every pixel keeps its exact moment
  const img = tmp.tctx.getImageData(0, 0, PW, PH), d = img.data;
  for (let k = 0; k < d.length; k += 4) d[k + 3] = d[k] === 255 ? 0 : 255;
  tmp.tctx.putImageData(img, 0, 0);
  for (const [ctx, src, smooth] of [[page.tctx, tmp.time, false], [page.ictx, tmp.ink, true]]) {
    ctx.save(); ctx.imageSmoothingEnabled = smooth;
    ctx.translate(mx, my); ctx.rotate(ang); ctx.translate(-mx, -my); ctx.drawImage(src, 0, 0); ctx.restore();
  }
  page.version++;
  const c = Math.cos(ang), s = Math.sin(ang);
  const tr = q => { const dx = q[0] - mx, dy = q[1] - my; return [mx + dx * c - dy * s, my + dx * s + dy * c]; };
  for (const st of lay.steps) {
    if (st.path) st.path = st.path.map(tr);
    if (st.center) st.center = tr(st.center);
  }
  const b = lay.box, cs = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(tr);
  const xs = cs.map(q => q[0]), ys = cs.map(q => q[1]);
  lay.box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  lay.center = tr(lay.center);
  return lay;
}
export function layoutPrint(page, cell, p) {"""),
])
