p='src/printart.js'; s=open(p,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(a[:70],s.count(a)); s=s.replace(a,b)
# exports
for name in ['canvas','cumLen','stepStroke','stepPixels','stepRaster','stepPop','roundRect','subPath','circlePts','heartPts','curlPts','vinePts','fitText','drawDeco','holoGradient','roughen','ornateSteps','ticketPts']:
    rep('\nfunction %s('%name, '\nexport function %s('%name)
for name in ['hash','tcol','NAME_FONT','EMOJI_FONT']:
    rep('\nconst %s ='%name, '\nexport const %s ='%name)
rep("const SPEED = { spiral: 1300,","export const SPEED = { spiral: 2100,")
rep("const INK = '#2b211c', NAME_INK = '#5b1426', GOLD = '#a8761c', ROSE = '#9b2340';","export const INK = '#2b211c', NAME_INK = '#5b1426', GOLD = '#a8761c', ROSE = '#9b2340';")
# spiral -> image dispatcher
a=s[s.index('/** profile picture printed as a spiral from the outside in */'):s.index('/** text and small pictures: the head goes over the box')]
b=open('tools/patches/p4_image.js',encoding='utf-8').read()
s=s.replace(a,b)
rep("  const spiral = () => stepSpiral(page, cx, cy, R, p.img, full ? 9 : 7);",
"""  let imageStep = null;
  const spiral = () => { imageStep = stepImage(page, cx, cy, R, p.img, p.method || 'spiral', full, p.imgFx); return p.afterImage ? [imageStep, ...p.afterImage(page, { cx, cy, R, box: { x: x0, y: y0, w, h } })] : [imageStep]; };""")
rep("steps.push(...ticketLabel(), spiral());","steps.push(...ticketLabel(), ...spiral());")
rep("steps.push(spiral(), ...rings(),","steps.push(...spiral(), ...rings(),")
rep("...ticketLabel(), spiral(), ...nameThenPops()","...ticketLabel(), ...spiral(), ...nameThenPops()")
rep("steps.push(nameRaster(), ...extraText(), spiral());","steps.push(nameRaster(), ...extraText(), ...spiral());")
rep("    steps.push(spiral());\n","    steps.push(...spiral());\n")
rep("  return { steps, box: { x: x0, y: y0, w, h }, center: [cx, cy], R };","  return { steps, box: { x: x0, y: y0, w, h }, center: [cx, cy], R, imageStep };")
a=s[s.index('/** cat paws across the page'):s.index('// ---------------- placeholder profile pictures')]
b=open('tools/patches/p4_paws.js',encoding='utf-8').read()
s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
print('ok')
