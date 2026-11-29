import re
def rw(p,f):
    s=open(p,encoding='utf-8').read(); s=f(s); open(p,'w',encoding='utf-8').write(s)
def sub(s,a,b,n=1):
    assert s.count(a)==n,(a[:60],s.count(a)); return s.replace(a,b)
def html(s):
    i=s.index('      <label>Stempel-Mechanik</label>'); j=s.index('      <label>Spezialdruck für das teuerste')
    s=s[:i]+s[j:]
    s=sub(s,'        <option value="0">1 Kaminfeuer','        <option value="-1">0 Kein Feuer: Das Papier fällt in einen dunklen Schacht</option>\n        <option value="0">1 Kaminfeuer')
    s=sub(s,'      <label>Eingebautes Feuer (wenn kein Video gewählt ist)</label>','      <label>Unterer Bereich (wenn kein Video gewählt ist)</label>')
    s=sub(s,'      <div class="row" style="margin-top:10px">\n        <span class="hint" style="margin:0;flex:1">Papierstau pro Seite',
      '      <label class="chk"><input type="checkbox" id="optFaults" checked> Fehlfunktionen des Druckers (Missgeschicke, Fehldruck, Papierstau, brennendes Papier) – ganz aus: der Drucker druckt immer sauber</label>\n      <div class="row" style="margin-top:10px">\n        <span class="hint" style="margin:0;flex:1">Papierstau pro Seite')
    s=sub(s,'<div class="sub"><h2>Tinte</h2>','<div class="sub"><h2>Tinte</h2>\n        <label class="chk"><input type="checkbox" id="optInkInf"> Tinte ist unendlich (nie leer, kein „FILL“ nötig)</label>')
    s=sub(s,'Katze, Frosch, Ente, UFO …','Katze, UFO, Schmetterling')
    return s
rw('tools/control_body.html',html)
def js(s):
    s=sub(s,"stamp: $('optStampKind').value, ","")
    s=sub(s,"['optStampKind', 'stamp'], ","")
    s=sub(s,"'optStampKind', ","")
    s=sub(s,"  jamChance: Math.max(0, num('optJam', 4))","  faultsOn: $('optFaults').checked, inkInfinite: $('optInkInf').checked,\n    jamChance: Math.max(0, num('optJam', 4))")
    s=sub(s,"  if (p.fireSound != null)","  if (p.faultsOn != null) $('optFaults').checked = !!p.faultsOn;\n  if (p.inkInfinite != null) $('optInkInf').checked = !!p.inkInfinite;\n  if (p.fireSound != null)")
    s=sub(s,"'optFireSound', ","'optFireSound', 'optFaults', 'optInkInf', ")
    s=sub(s,"parseInt($('optFire').value, 10) || 0","(v => Number.isFinite(v) ? v : 0)(parseInt($('optFire').value, 10))")
    i=s.index("fillSel('visitorSel'"); j=s.index('\n',i)
    s=s[:i]+"fillSel('visitorSel', [['cat', 'Katze (Pfotenabdrücke)'], ['ufo', 'Mini-UFO hinterlässt ein Alien'], ['butterfly', 'Schmetterling setzt sich aufs Bild']]);"+s[j:]
    return s
rw('control.js',js)
