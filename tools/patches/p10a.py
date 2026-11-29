p='src/visitors.js'
L=open(p,encoding='utf-8').read().split('\n')
dele=set()
for a,b in [(7,20),(30,64),(72,85),(92,95),(106,110),(117,118),(124,129),(138,142),(144,145),(147,147)]:
    dele|=set(range(a,b+1))
new=[]
for i,l in enumerate(L,1):
    if i==7:
        new+=[r"export const VISITORS = ['cat', 'ufo', 'butterfly'];",
r"export const VISITOR_NAMES = { cat: 'Katze läuft übers Papier (Pfotenabdrücke)', ufo: 'Mini-UFO schwebt ein und hinterlässt ein Alien', butterfly: 'Schmetterling setzt sich aufs Bild' };",
r"export const VISITOR_TEXT = { ufo: '\u{1F6F8} They came for {n}!', butterfly: '\u{1F98B} A butterfly likes {n}', cat: '\u{1F408} A cat walked over {n}’s print' };",
r"const SOUND = { ufo: 'ufo', butterfly: 'flutter' };",r"const MS = { ufo: 4600, butterfly: 4800 };"]
    if i in dele: continue
    new.append(l)
s='\n'.join(new)
s=s.replace("    else if (a.kind === 'ufo') {","    if (a.kind === 'ufo') {",1)
s=s.replace("g.scale.setScalar(kind === 'frog' ? 1.3 : kind === 'mouse' ? 1.5 : kind === 'fly' ? 1.6 : 1.25)","g.scale.setScalar(1.25)")
s=s.replace("import { stepMarks, stepEvent as stepPop, stepStroke, walkPts, drawDeco }","import { stepMarks, stepEvent as stepPop, drawDeco }")
open(p,'w',encoding='utf-8').write(s)
