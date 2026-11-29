def patch(p, pairs):
    s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1, (p,a[:70], s.count(a))
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
patch('src/hud.js',[
 (".next { position:absolute; left:3%; right:3%; bottom:2.2%;",".next { position:absolute; left:3%; right:3%; top:0.7%;"),
 (".ink { position:absolute; left:3.5%; top:20.5%;",".ink { position:absolute; left:33%; top:9.9%;"),
 (".cta { position:absolute; left:0; right:0; bottom:15.2%;",".cta { position:absolute; left:0; right:0; bottom:15.6%;"),
])
patch('tools/control_body.html',[
 ("""      <label>Drucker kühlt ab""",
  """      <label>Druckkopf (wie das Bild aufs Papier kommt; jeder klingt anders)</label>
      <select id="optHead">
        <option value="mix">Abwechselnd (jeder Druck ein anderer Kopf)</option>
        <option value="spiral">1 Stift-Plotter: Spirale von außen nach innen</option>
        <option value="matrix">2 Nadeldrucker: Zeile für Zeile in Punkten, rasselt</option>
        <option value="laser">3 Laser: feine Linien von oben nach unten, brennt das Bild ein</option>
        <option value="inkjet">4 Tintenstrahl: breite Bahnen hin und her</option>
        <option value="spray">5 Airbrush: sprüht das Bild im Kreis wie ein Uhrzeiger</option>
        <option value="type">6 Schreibmaschine: hämmert Kästchen für Kästchen</option>
      </select>
      <label>Stempel-Mechanik</label>
      <select id="optStampKind">
        <option value="mix">Abwechselnd</option>
        <option value="arm">1 Hammerarm: eigener Schlitten auf der Querstange, holt aus und schlägt zu</option>
        <option value="head">2 Druckkopf als Stempel: klappt das Kissen aus, holt nach oben aus und fällt herunter</option>
      </select>
      <label>Spezialdruck für das teuerste Geschenk (Herz in den Händen, 100 Coins)</label>
      <select id="optDeluxe">
        <option value="mix">Abwechselnd (jedes Mal ein anderer)</option>
        <option value="gold">1 Goldrahmen mit Ranken</option>
        <option value="roses">2 Rosenrahmen</option>
        <option value="royal">3 Königlich mit Krone</option>
        <option value="wanted">4 Steckbrief „WANTED“</option>
        <option value="stamp">5 Riesen-Briefmarke</option>
        <option value="magazine">6 Titelseite einer Zeitschrift</option>
        <option value="card">7 Sammelkarte mit Werten</option>
        <option value="polaroid">8 Sofortbild mit Klebestreifen</option>
        <option value="diploma">9 Urkunde mit Siegel</option>
        <option value="banknote">10 Geldschein</option>
      </select>
      <label>Drucker kühlt ab"""),
 ("""      <div class="row" style="margin-top:6px"><span class="hint" style="margin:0;flex:1">Seltene Zufallsdrucke pro Druck (%) – Goldenes Ticket, Holo-Rahmen, Katze</span><input type="number" id="optSpecial" min="0" max="100" value="4" style="width:70px"></div>""",
  """      <div class="row" style="margin-top:6px"><span class="hint" style="margin:0;flex:1">Seltene Zufallsdrucke pro Druck (%) – Goldenes Ticket, Holo-Rahmen</span><input type="number" id="optSpecial" min="0" max="100" value="4" style="width:70px"></div>
      <div class="row" style="margin-top:6px"><span class="hint" style="margin:0;flex:1">Missgeschick pro Druck (%) – Klecks, Brandloch, Gekritzel, Funken …</span><input type="number" id="optMishap" min="0" max="100" value="6" style="width:70px"></div>
      <div class="row" style="margin-top:6px"><span class="hint" style="margin:0;flex:1">Fehldruck mit rotem Kreuz und neuem Versuch: jeder wievielte Druck (0 = nie)</span><input type="number" id="optMisprint" min="0" max="500" value="20" style="width:70px"></div>
      <div class="row" style="margin-top:6px"><span class="hint" style="margin:0;flex:1">Besuch pro Druck (%) – Katze, Frosch, Ente, UFO …</span><input type="number" id="optVisitor" min="0" max="100" value="5" style="width:70px"></div>
      <div class="sub"><h2>Tinte</h2>
        <div class="row"><span class="hint" style="margin:0;flex:1">Eine Füllung reicht für etwa so viele Drucke</span><input type="number" id="optInkPrints" min="3" max="500" value="15" style="width:70px"><span class="hint" style="margin:0 0 0 8px">FILL nötig</span><input type="number" id="optFillNeed" min="1" max="50" value="4" style="width:60px"></div>
        <label>So wird die Tinte gewechselt</label>
        <select id="optInkSwap">
          <option value="mix">Abwechselnd</option>
          <option value="1">1 Alte Tanks schießen nach oben weg, neue fallen herein</option>
          <option value="2">2 Frische Tinte läuft von oben in die Tanks</option>
          <option value="3">3 Schläuche vom Drucker pumpen die Tanks voll</option>
          <option value="4">4 Alte Tanks fahren links weg, neue rollen von rechts herein</option>
          <option value="5">5 Tanks drehen sich, hüpfen und füllen sich mit Funkenregen</option>
        </select>
      </div>"""),
 ("""<button class="sec" id="jamBtn">Papierstau testen</button>""",
  """<button class="sec" id="jamBtn">Papierstau</button><button class="sec" id="inkBtn">Tinte leer</button>
      <div class="row" style="margin-top:6px"><select id="mishapSel"></select><button class="sec" id="mishapBtn">Missgeschick zeigen</button></div>
      <div class="row" style="margin-top:6px"><select id="visitorSel"></select><button class="sec" id="visitorBtn">Besuch zeigen</button></div>
      <div class="row" style="margin-top:6px"><select id="deluxeSel"></select><button class="sec" id="deluxeBtn">Spezialdruck zeigen</button></div>"""),
 ("""<option value="cat">Katze läuft übers Papier</option>""",""),
 ("""      <label class="chk"><input type="checkbox" id="videoSound"> Mit Ton (Lautstärke unter „Musik und Ton“)</label>""",
  """      <label class="chk"><input type="checkbox" id="videoSound"> Mit Ton (Lautstärke unter „Musik und Ton“)</label>
      <label>Eingebautes Feuer (wenn kein Video gewählt ist)</label>
      <select id="optFire">
        <option value="0">1 Kaminfeuer mit Holzscheiten vor Ziegelwand</option>
        <option value="1">2 Lagerfeuer bei Nacht mit Steinkreis und Sternen</option>
        <option value="2">3 Glühende Kohlen mit kleinen Flammen</option>
        <option value="3">4 Magisches Feuer in Blau und Grün</option>
        <option value="4">5 Feuerwand über die ganze Breite</option>
      </select>
      <label class="chk"><input type="checkbox" id="optFireSound" checked> Feuer knistert (Lautstärke = Effekte)</label>"""),
 ("""<button class="sec" id="pauseBtn">Spiel einfrieren</button>""","""<button class="sec" id="pauseBtn">Pause (Spiel einfrieren)</button>"""),
 ("Jeder 100. Druck des Tages wird ein goldenes Jubiläumsblatt.</p>","Jeder 100. Druck des Tages wird ein goldenes Jubiläumsblatt. Pause geht auch mit der Leertaste im Spielfenster.</p>"),
])
patch('control.js',[
 ("  return { variant: $('optVariant').value,","  return { head: $('optHead').value, stamp: $('optStampKind').value, deluxe: $('optDeluxe').value, inkSwap: $('optInkSwap').value, inkPrints: Math.max(3, num('optInkPrints', 15)), fillNeed: Math.max(1, Math.round(num('optFillNeed', 4))),\n    fire: parseInt($('optFire').value, 10) || 0, fireSound: $('optFireSound').checked, mishapChance: Math.max(0, num('optMishap', 6)), misprintEvery: Math.max(0, Math.round(num('optMisprint', 20))), visitorChance: Math.max(0, num('optVisitor', 5)),\n    variant: $('optVariant').value,"),
 ("  if (p.variant) $('optVariant').value = p.variant;","  for (const [id, k] of [['optHead', 'head'], ['optStampKind', 'stamp'], ['optDeluxe', 'deluxe'], ['optInkSwap', 'inkSwap'], ['optInkPrints', 'inkPrints'], ['optFillNeed', 'fillNeed'], ['optFire', 'fire'], ['optMishap', 'mishapChance'], ['optMisprint', 'misprintEvery'], ['optVisitor', 'visitorChance']]) if (p[k] != null) { $(id).value = p[k]; if ($(id).tagName === 'SELECT' && !$(id).value) $(id).selectedIndex = 0; }\n  if (p.fireSound != null) $('optFireSound').checked = !!p.fireSound;\n  if (p.variant) $('optVariant').value = p.variant;"),
 ("for (const id of ['optVariant', 'optCool',","for (const id of ['optHead', 'optStampKind', 'optDeluxe', 'optInkSwap', 'optInkPrints', 'optFillNeed', 'optFire', 'optFireSound', 'optMishap', 'optMisprint', 'optVisitor', 'optVariant', 'optCool',"),
 ("$('jamBtn').onclick = () => api.ctl({ type: 'testJam' });",
  """$('jamBtn').onclick = () => api.ctl({ type: 'testJam' });
$('inkBtn').onclick = () => api.ctl({ type: 'testInk' });
const fillSel = (id, list) => { for (const [v, t] of list) $(id).add(new Option(t, v)); };
fillSel('mishapSel', [['misprint', 'Fehldruck: Bild bricht ab, rotes Kreuz, neuer Versuch'], ['hole', 'Loch ins Papier gebrannt'], ['blot', 'Tintenklecks'], ['fire', 'Papier fängt kurz Feuer (Brandspuren)'], ['scribble', 'Druckkopf dreht durch und kritzelt'], ['jam', 'Papierstau (FIX)'], ['ghost', 'Geisterbild (doppelt versetzt)'], ['wrong', 'Falsche Farben'], ['smear', 'Verwischter Streifen'], ['sparks', 'Kurzschluss mit Funken und Ruß']]);
fillSel('visitorSel', [['cat', 'Katze (Pfotenabdrücke)'], ['frog', 'Frosch hüpft durchs Bild'], ['duck', 'Quietsche-Ente rutscht vorbei'], ['plane', 'Papierflieger mit Liebesbrief'], ['fly', 'Fliege dreht ihre Runden'], ['snail', 'Schnecke mit Schleimspur'], ['ufo', 'Mini-UFO hinterlässt ein Alien'], ['mouse', 'Maus flitzt rüber'], ['robot', 'Aufzieh-Roboter'], ['butterfly', 'Schmetterling setzt sich aufs Bild'], ['party', 'Konfetti-Kanone']]);
fillSel('deluxeSel', [...$('optDeluxe').options].filter(o => o.value !== 'mix').map(o => [o.value, o.textContent]));
const needPrint = () => { if (!lastStatus || !((lastStatus.queue.fresh || 0) + (lastStatus.queue.again || 0))) { const u = DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)]; sendToGame(u, 'hi', 'test', 'test-' + u + '-' + (++tid)); } };
$('mishapBtn').onclick = () => { const k = $('mishapSel').value; api.ctl({ type: 'testMishap', kind: k }); if (k !== 'jam' && k !== 'fire') needPrint(); };
$('visitorBtn').onclick = () => { api.ctl({ type: 'testVisitor', kind: $('visitorSel').value }); needPrint(); };
$('deluxeBtn').onclick = () => api.ctl({ type: 'testDeluxe', kind: $('deluxeSel').value, user: DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)] });"""),
 ("  waiting: ['steht schon in der Warteschlange', 'idle'], fix: ['FIX gezählt', 'ok'],","  waiting: ['steht schon in der Warteschlange', 'idle'], fix: ['FIX gezählt', 'ok'], fill: ['FILL gezählt', 'ok'],"),
 ("  if (status === 'waiting' || status === 'fix' || status === 'paused') {","  if (status === 'waiting' || status === 'fix' || status === 'fill' || status === 'paused') {"),
 ("    sendToGame(u, 'FIX', 'test');","    sendToGame(u, lastStatus.jam.say || 'FIX', 'test');"),
 ("      : m.jam ? 'PAPIERSTAU: ' + m.jam.have + ' von ' + m.jam.need + ' FIX'","      : m.jam ? (m.jam.kind === 'ink' ? 'TINTE LEER: ' : 'PAPIERSTAU: ') + m.jam.have + ' von ' + m.jam.need + ' ' + m.jam.say"),
])
s=open('control.js',encoding='utf-8').read()
s=s.replace("frozen ? 'Spiel fortsetzen' : 'Spiel einfrieren'","frozen ? 'Weiter (Spiel fortsetzen)' : 'Pause (Spiel einfrieren)'")
open('control.js','w',encoding='utf-8').write(s)
print('ok')
