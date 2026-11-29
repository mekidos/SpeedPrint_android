def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf-8').write(s)

patch('tools/control_body.html', [
 ("      <label>Druckkopf (wie das Bild aufs Papier kommt; jeder klingt anders)</label>",
  """      <label>Anordnung der kleinen Drucke auf der Seite</label>
      <select id="optArrange">
        <option value="grid">Raster: 4 gleich große Drucke (2 × 2)</option>
        <option value="collage">Collage: 1 größerer oben, 2 kleinere leicht schräg darunter (Größe und Lage variieren)</option>
      </select>
      <label>Druckkopf (wie das Bild aufs Papier kommt; jeder klingt anders)</label>"""),
 ("      <div class=\"sub\"><h2>Presets</h2>",
  """      <div class="sub"><h2>Gesamtbild (Drucker, Tisch, Papier, Schacht)</h2>
        <p class="hint">Verschiebt und vergrößert das ganze Spielbild, z. B. damit oben Profilbild, Beitreten-Knopf und Zuschauerzahl von TikTok nichts verdecken. Es entsteht keine leere Kante: die Szene wird einfach weiter gezeigt.</p>
        <label>Nach oben / unten: <span id="viewYLbl">0</span> %</label><input type="range" id="viewY" min="-40" max="40" step="0.5" value="0">
        <label>Nach links / rechts: <span id="viewXLbl">0</span> %</label><input type="range" id="viewX" min="-40" max="40" step="0.5" value="0">
        <label>Größe: <span id="viewZLbl">100</span> %</label><input type="range" id="viewZ" min="50" max="200" step="1" value="100">
        <button class="sec" id="viewReset">Gesamtbild zurücksetzen</button>
      </div>
      <div class="sub"><h2>Presets</h2>"""),
 ("        <label class=\"chk\"><input type=\"checkbox\" id=\"optInkInf\">",
  """        <label class="chk"><input type="checkbox" id="optInkInf">"""),
])
# own profile pictures in the test panel
s = open('tools/control_body.html', encoding='utf-8').read()
a = '      <div class="row" style="margin-top:6px"><select id="mishapSel"></select>'
assert s.count(a) == 1
s = s.replace(a, """      <div class="sub"><h2>Eigene Profilbilder</h2>
        <label class="chk"><input type="checkbox" id="optOwnAv"> Test-Drucke mit meinen eigenen Profilbildern statt der selbst gezeichneten</label>
        <div class="row"><button class="sec" id="ownAdd">Bilder hinzufügen...</button><button class="sec" id="ownOpen">Ordner öffnen</button><button class="sec" id="ownClear">Alle entfernen</button></div>
        <p class="hint" id="ownInfo">-</p>
      </div>
""" + a)
open('tools/control_body.html', 'w', encoding='utf-8').write(s)

patch('control.js', [
 ("  faultsOn: $('optFaults').checked, inkInfinite: $('optInkInf').checked,",
  "  faultsOn: $('optFaults').checked, inkInfinite: $('optInkInf').checked, arrange: $('optArrange').value, ownAvatars: $('optOwnAv').checked,"),
 ("  if (p.faultsOn != null)", "  if (p.arrange) $('optArrange').value = p.arrange;\n  if (p.ownAvatars != null) $('optOwnAv').checked = !!p.ownAvatars;\n  if (p.faultsOn != null)"),
 ("'optFaults', 'optInkInf', ", "'optFaults', 'optInkInf', 'optArrange', 'optOwnAv', "),
 ("  else if (m.type === 'layoutChanged') { layCur = m.layout || {};",
  "  else if (m.type === 'layoutChanged') { layCur = { ...(m.layout || {}), view: layCur.view };"),
 ("cfgReady.then(c => { layCur = c.layout || {};",
  """// whole picture: moved and zoomed with the camera, saved with the layout (and in the presets)
function drawView() {
  const v = layCur.view || { x: 0, y: 0, zoom: 1 };
  $('viewX').value = v.x || 0; $('viewY').value = v.y || 0; $('viewZ').value = Math.round((v.zoom || 1) * 100);
  $('viewXLbl').textContent = v.x || 0; $('viewYLbl').textContent = v.y || 0; $('viewZLbl').textContent = Math.round((v.zoom || 1) * 100);
}
function viewInput(save) {
  layCur.view = { x: +$('viewX').value, y: +$('viewY').value, zoom: +$('viewZ').value / 100 };
  drawView(); api.ctl({ type: 'layout', layout: layCur }); if (save) api.saveConfig({ layout: layCur });
}
for (const id of ['viewX', 'viewY', 'viewZ']) { $(id).oninput = () => viewInput(false); $(id).onchange = () => viewInput(true); }
$('viewReset').onclick = () => { layCur.view = { x: 0, y: 0, zoom: 1 }; drawView(); viewInput(true); };
// own profile pictures
const ownShow = l => { $('ownInfo').textContent = l.length ? l.length + ' Bild' + (l.length > 1 ? 'er' : '') + ' im Programm: ' + l.slice(0, 6).join(', ') + (l.length > 6 ? ' …' : '') : 'Noch keine eigenen Bilder. Jeder Test-Zuschauer bekommt fest eines davon (nach Name).'; };
api.ownList().then(ownShow);
$('ownAdd').onclick = () => api.ownAdd().then(ownShow);
$('ownOpen').onclick = () => api.ownOpen();
$('ownClear').onclick = () => { if (confirm('Alle eigenen Profilbilder aus dem Programm entfernen? (Die Originale auf der Festplatte bleiben.)')) api.ownClear().then(ownShow); };
cfgReady.then(c => { layCur = c.layout || {}; drawView();"""),
])
s = open('control.js', encoding='utf-8').read()
a = "function useLayout(l, info) { layCur = JSON.parse(JSON.stringify(l || {})); "
assert s.count(a) == 1
s = s.replace(a, a + "if (typeof drawView === 'function') setTimeout(drawView); ")
open('control.js', 'w', encoding='utf-8').write(s)
