def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

# ---------------- main + preload: own frame pictures ----------------
patch('main.js', [
 ("ipcMain.handle('video:pick', async () => {", r'''// own frames (pictures used as print template): userData/frames + frames.json (cut-out, size, in use)
const frDir = () => { const d = path.join(app.getPath('userData'), 'frames'); fs.mkdirSync(d, { recursive: true }); return d; };
const frMeta = () => { try { return JSON.parse(fs.readFileSync(path.join(frDir(), 'frames.json'), 'utf8')) || {}; } catch { return {}; } };
const frList = () => { const m = frMeta(); let l = []; try { l = fs.readdirSync(frDir()).filter(f => /\.(png|jpe?g|webp|gif|bmp)$/i.test(f)).sort(); } catch {} return l.map(n => ({ name: n, ...(m[n] || {}) })); };
const frSave = m => { try { fs.writeFileSync(path.join(frDir(), 'frames.json'), JSON.stringify(m)); } catch {} toGame('ctl', { type: 'framesChanged' }); };
ipcMain.handle('frames:list', () => frList());
ipcMain.handle('frames:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], properties: ['openFile', 'multiSelections'] });
  if (!r.canceled) for (const f of r.filePaths) { try { let n = path.basename(f), k = 1; while (fs.existsSync(path.join(frDir(), n))) n = (k++) + '_' + path.basename(f); fs.copyFileSync(f, path.join(frDir(), n)); } catch {} }
  toGame('ctl', { type: 'framesChanged' }); return frList();
});
ipcMain.handle('frames:remove', (_e, name) => {
  const n = path.basename(String(name)); if (!frList().some(f => f.name === n)) return frList();
  try { fs.unlinkSync(path.join(frDir(), n)); } catch {}
  const m = frMeta(); delete m[n]; frSave(m); return frList();
});
ipcMain.handle('frames:meta', (_e, name, meta) => {
  const n = path.basename(String(name)); if (!frList().some(f => f.name === n)) return frList();
  const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d;
  const c = meta && meta.cut;
  const m = frMeta(); m[n] = { cut: c ? { x: num(c.x, 0, 1, 0.5), y: num(c.y, 0, 1, 0.5), r: num(c.r, 0.03, 0.7, 0.25) } : null, size: num(meta && meta.size, 0.2, 1, 1), use: !(meta && meta.use === false) };
  frSave(m); return frList();
});
ipcMain.handle('frames:open', () => shell.openPath(frDir()));
ipcMain.handle('frames:get', (_e, name) => {
  const n = path.basename(String(name)); if (!frList().some(f => f.name === n)) return null;
  const ext = path.extname(n).slice(1).toLowerCase(), type = 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
  try { return { data: fs.readFileSync(path.join(frDir(), n)), type }; } catch { return null; }
});
ipcMain.handle('video:pick', async () => {'''),
])
patch('preload.js', [
 ("  ownGet: n => ipcRenderer.invoke('own:get', n),",
  "  ownGet: n => ipcRenderer.invoke('own:get', n),\n  framesList: () => ipcRenderer.invoke('frames:list'),\n  framesAdd: () => ipcRenderer.invoke('frames:add'),\n  framesRemove: n => ipcRenderer.invoke('frames:remove', n),\n  framesMeta: (n, m) => ipcRenderer.invoke('frames:meta', n, m),\n  framesOpen: () => ipcRenderer.invoke('frames:open'),\n  framesGet: n => ipcRenderer.invoke('frames:get', n),"),
])

# ---------------- printart: the frame print ----------------
patch('src/printart.js', [
 ("export function stepRaster(page, box, draw, rows) {", "export function stepRaster(page, box, draw, rows, speed = SPEED.raster) {"),
 ("  return stepPixels(page, box, draw, timeAt, path, rows * box.w / SPEED.raster);", "  return stepPixels(page, box, draw, timeAt, path, rows * box.w / speed);"),
 ("export function ticketPts(x, y, w, h, n) {", r'''/** an own frame picture: the head prints it band by band; the profile picture goes into the cut-out circle */
export function layoutFrame(page, p, fr, withName) {
  const img = fr.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const AX = 62, AY = 22, AW = PW - 2 * AX, AH = PH - 2 * AY;        // printable area: up to the perforation holes
  const size = Math.max(0.2, Math.min(1, fr.size || 1));
  const sc = Math.min(AW / iw, AH / ih) * size, dw = iw * sc, dh = ih * sc;
  const dx = PW / 2 - dw / 2, dy = PH / 2 - dh / 2;
  const cut = fr.cut && Number.isFinite(fr.cut.r) ? fr.cut : null;
  const cx = cut ? dx + cut.x * dw : PW / 2, cy = cut ? dy + cut.y * dh : PH / 2, R = cut ? Math.max(30, cut.r * dw) : 0;
  const box = { x: dx, y: dy, w: dw, h: dh };
  const steps = []; let imageStep = null;
  steps.push(stepRaster(page, box, k => {
    k.drawImage(img, dx, dy, dw, dh);
    if (cut) { k.save(); k.globalCompositeOperation = 'destination-out'; k.beginPath(); k.arc(cx, cy, R, 0, TAU); k.fill(); k.restore(); }
  }, Math.max(8, Math.min(24, Math.round(dh / 60))), 1900));
  if (cut) { imageStep = stepImage(page, cx, cy, R, p.img, p.method || 'spiral', R > 230, p.imgFx); steps.push(imageStep); }
  if (withName && p.name) {
    const c = page.ictx; c.save();
    const { t, s } = fitText(c, p.name, NAME_FONT, 60, AW - 80); c.font = NAME_FONT(s); const tw = c.measureText(t).width; c.restore();
    const ny = Math.min(PH - 70, dy + dh - 60), nb = { x: PW / 2 - tw / 2 - 24, y: ny - s * 0.85, w: tw + 48, h: s * 1.7 };
    steps.push(stepRaster(page, nb, k => {
      k.font = NAME_FONT(s); k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineJoin = 'round';
      k.strokeStyle = '#ffffff'; k.lineWidth = 10; k.strokeText(t, PW / 2, ny); k.fillStyle = NAME_INK; k.fillText(t, PW / 2, ny);
    }, 4));
  }
  page.version++;
  return { steps, box, center: [cx, cy], R: R || 100, imageStep };
}

export function ticketPts(x, y, w, h, n) {'''),
])

# ---------------- game ----------------
patch('src/game.js', [
 ("import { createPage, layoutPrint, ", "import { createPage, layoutPrint, layoutFrame, "),
 ("  ownAvatars: false,", "  framesOn: false,       // print own frame pictures (a whole page per viewer) instead of the normal layouts\n  frameName: false,      // ... and print the viewer's name under the frame\n  ownAvatars: false,"),
 ("loadOwn();\n", r'''loadOwn();
let frames = [];       // own frame pictures: { name, img, cut, size, use }
async function loadFrames() {
  const l = await api.framesList().catch(() => []), out = [];
  for (const f of Array.isArray(l) ? l : []) {
    const r = await api.framesGet(f.name).catch(() => null); if (!r) continue;
    const url = URL.createObjectURL(new Blob([r.data], { type: r.type })), img = await loadImg(url); URL.revokeObjectURL(url);
    if (img) out.push({ ...f, img });
  }
  frames = out;
}
loadFrames();
'''),
 ("  else if (m.type === 'ownChanged') loadOwn();", "  else if (m.type === 'ownChanged') loadOwn();\n  else if (m.type === 'framesChanged') loadFrames();"),
 ("      const wholePage = job.gift ||",
  "      if (opts.framesOn && !job.gift && !job.frame) { const use = frames.filter(f => f.use !== false); if (use.length) job.frame = pick(use); }\n      const wholePage = !!job.frame || job.gift ||"),
 ("  const full = job.gift || special === 'gold';", "  const useFrame = !!job.frame && !job.gift && !special;\n  const full = job.gift || special === 'gold' || useFrame;"),
 ("  const lay = style ? layoutDeluxe(page, style, p) :", "  const lay = useFrame ? layoutFrame(page, p, job.frame, opts.frameName) : style ? layoutDeluxe(page, style, p) :"),
])

# ---------------- settings window ----------------
patch('tools/control_body.html', [
 ("      <label>Druckkopf (wie das Bild aufs Papier kommt; jeder klingt anders)</label>", r'''      <label><b>Eigene Rahmen</b> (deine Bilder als Druckvorlage)</label>
      <label class="chk"><input type="checkbox" id="optFrames"> Eigene Rahmen drucken: ganze Seite pro Zuschauer, zufällig unter den angehakten Rahmen</label>
      <label class="chk"><input type="checkbox" id="optFrameName"> Namen des Zuschauers zusätzlich unten aufdrucken</label>
      <div class="row"><button class="sec" id="frAdd">Rahmen hinzufügen...</button><button class="sec" id="frOpen">Ordner öffnen</button></div>
      <div id="frList"></div>
      <p class="hint">Ein Rahmen-Bild wird so gedruckt, wie es ist (Transparenz bleibt unbedruckt). Mit „Bearbeiten“ legst du den Kreis für das Profilbild fest, oder du lässt ihn weg und druckst das ganze Bild. Aus = die bisherigen Drucke.</p>
      <label>Druckkopf (wie das Bild aufs Papier kommt; jeder klingt anders)</label>'''),
])
s = open('tools/control_body.html', encoding='utf-8').read()
s += r'''
<div id="frEd" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:50;overflow:auto">
  <div style="max-width:620px;margin:14px auto;background:#1b1b28;border-radius:12px;padding:14px">
    <h2 id="frEdTitle">Rahmen</h2>
    <p class="hint">Ziehe den Kreis dorthin, wo das Profilbild hineingedruckt wird. Mausrad oder Regler ändert die Kreisgröße.</p>
    <canvas id="frCv" style="width:100%;background:#fff;border-radius:8px;cursor:move;touch-action:none"></canvas>
    <label class="chk"><input type="checkbox" id="frCut"> Ausschnitt für das Profilbild (aus = das ganze Bild wird gedruckt)</label>
    <label>Kreisgröße: <span id="frRLbl">25</span> %</label><input type="range" id="frR" min="5" max="60" step="0.5" value="25">
    <label>Druckgröße: <span id="frSLbl">100</span> %</label><input type="range" id="frS" min="20" max="100" step="1" value="100">
    <p class="hint">100 % = so groß wie möglich, bis zu den Lochreihen des Papiers.</p>
    <div class="row"><button id="frSave">Speichern</button><button class="sec" id="frCancel">Abbrechen</button></div>
  </div>
</div>
'''
open('tools/control_body.html', 'w', encoding='utf-8').write(s)

patch('control.js', [
 ("arrange: $('optArrange').value, ownAvatars: $('optOwnAv').checked,", "arrange: $('optArrange').value, ownAvatars: $('optOwnAv').checked, framesOn: $('optFrames').checked, frameName: $('optFrameName').checked,"),
 ("  if (p.arrange) $('optArrange').value = p.arrange;", "  if (p.arrange) $('optArrange').value = p.arrange;\n  if (p.framesOn != null) $('optFrames').checked = !!p.framesOn;\n  if (p.frameName != null) $('optFrameName').checked = !!p.frameName;"),
 ("'optArrange', 'optOwnAv', ", "'optArrange', 'optOwnAv', 'optFrames', 'optFrameName', "),
])
s = open('control.js', encoding='utf-8').read()
s += r'''

// ---------------- own frames: list and editor ----------------
let frCur = null, frM = null, frImg = null, frDrag = false;
function frShow(l) {
  const box = $('frList'); box.innerHTML = '';
  if (!l.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Noch keine Rahmen.'; box.appendChild(p); return; }
  for (const f of l) {
    const row = document.createElement('div'); row.className = 'row'; row.style.alignItems = 'center';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = f.use !== false; cb.title = 'Im Spiel verwenden';
    cb.onchange = () => api.framesMeta(f.name, { cut: f.cut || null, size: f.size || 1, use: cb.checked }).then(frShow);
    const nm = document.createElement('span'); nm.style.flex = '1'; nm.style.overflow = 'hidden'; nm.style.textOverflow = 'ellipsis';
    nm.textContent = f.name + (f.cut ? '  (mit Ausschnitt)' : '  (ganzes Bild)');
    const ed = document.createElement('button'); ed.className = 'sec'; ed.textContent = 'Bearbeiten'; ed.onclick = () => frOpen(f);
    const rm = document.createElement('button'); rm.className = 'sec'; rm.textContent = 'Entfernen';
    rm.onclick = () => { if (confirm('Rahmen „' + f.name + '“ aus dem Programm entfernen? (Das Original bleibt.)')) api.framesRemove(f.name).then(frShow); };
    row.append(cb, nm, ed, rm); box.appendChild(row);
  }
}
api.framesList().then(frShow);
$('frAdd').onclick = () => api.framesAdd().then(frShow);
$('frOpen').onclick = () => api.framesOpen();
function frDraw() {
  if (!frImg) return;
  const cv = $('frCv'), k = cv.getContext('2d');
  k.fillStyle = '#fff'; k.fillRect(0, 0, cv.width, cv.height);
  k.fillStyle = '#e6e6e6'; for (let y = 0; y < cv.height; y += 24) for (let x = (y / 24 % 2) * 24; x < cv.width; x += 48) k.fillRect(x, y, 24, 24);
  k.drawImage(frImg, 0, 0, cv.width, cv.height);
  if ($('frCut').checked && frM.cut) {
    const x = frM.cut.x * cv.width, y = frM.cut.y * cv.height, r = frM.cut.r * cv.width;
    k.save(); k.beginPath(); k.arc(x, y, r, 0, Math.PI * 2); k.fillStyle = 'rgba(40,170,110,0.35)'; k.fill();
    k.lineWidth = 3; k.strokeStyle = '#e0143c'; k.stroke();
    k.font = '600 ' + Math.max(12, r * 0.28) + 'px sans-serif'; k.fillStyle = '#064'; k.textAlign = 'center'; k.fillText('Profilbild', x, y + 4); k.restore();
  }
  $('frRLbl').textContent = Math.round((frM.cut ? frM.cut.r : 0.25) * 1000) / 10; $('frSLbl').textContent = $('frS').value;
}
async function frOpen(f) {
  const r = await api.framesGet(f.name); if (!r) return;
  frCur = f; frM = { cut: f.cut ? { ...f.cut } : { x: 0.5, y: 0.5, r: 0.25 } };
  const url = URL.createObjectURL(new Blob([r.data], { type: r.type })), img = new Image();
  img.onload = () => {
    frImg = img; const cv = $('frCv'), sc = Math.min(1, 900 / img.naturalWidth); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
    $('frEdTitle').textContent = f.name; $('frCut').checked = !!f.cut; $('frR').value = Math.round(frM.cut.r * 1000) / 10; $('frS').value = Math.round((f.size || 1) * 100);
    $('frEd').style.display = 'block'; frDraw();
  };
  img.src = url;
}
const frPos = e => { const cv = $('frCv'), b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
$('frCv').onpointerdown = e => { if (!$('frCut').checked) return; frDrag = true; $('frCv').setPointerCapture(e.pointerId); const p = frPos(e); frM.cut.x = p[0]; frM.cut.y = p[1]; frDraw(); };
$('frCv').onpointermove = e => { if (!frDrag) return; const p = frPos(e); frM.cut.x = p[0]; frM.cut.y = p[1]; frDraw(); };
$('frCv').onpointerup = () => { frDrag = false; };
$('frCv').onwheel = e => { if (!$('frCut').checked) return; e.preventDefault(); frM.cut.r = Math.max(0.05, Math.min(0.6, frM.cut.r * (e.deltaY < 0 ? 1.04 : 0.96))); $('frR').value = Math.round(frM.cut.r * 1000) / 10; frDraw(); };
$('frR').oninput = () => { frM.cut.r = +$('frR').value / 100; frDraw(); };
$('frS').oninput = frDraw; $('frCut').onchange = frDraw;
$('frCancel').onclick = () => { $('frEd').style.display = 'none'; };
$('frSave').onclick = () => api.framesMeta(frCur.name, { cut: $('frCut').checked ? frM.cut : null, size: +$('frS').value / 100, use: frCur.use !== false }).then(l => { frShow(l); $('frEd').style.display = 'none'; });
'''
open('control.js', 'w', encoding='utf-8').write(s)
