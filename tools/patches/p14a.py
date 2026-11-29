def sub(s, a, b):
    assert s.count(a) == 1, (a[:60], s.count(a))
    return s.replace(a, b)

# ---- scene.js: release the textures of a page that left the paper strip ----
s = open('src/scene.js', encoding='utf-8').read()
s = sub(s, "  function setProgress(i, v) {",
"""  /** a page left the paper strip for good: give its two textures back to the graphics memory (three.js never does that by itself) */
  function releasePage(page) {
    if (!page || !page.inkTex) return;
    if (slots.some(sl => sl.page === page)) return;          // still bound to a slot: not yet
    page.inkTex.dispose(); page.timeTex.dispose();
    page.inkTex = page.timeTex = null;
  }
  function setProgress(i, v) {""")
s = sub(s, "refreshTextures, setHead,", "refreshTextures, releasePage, setHead,")
open('src/scene.js', 'w', encoding='utf-8').write(s)

# ---- game.js: call it when the paper moves on; forget the page in the "who printed where" list ----
s = open('src/game.js', encoding='utf-8').read()
s = sub(s, "  strip = [createPage(), strip[0], strip[1], strip[2]];\n  scene.setFeed(0); showStrip(); scene.setProgress(1, 0);",
"""  const dropped = strip[3];            // falls off the end of the paper strip
  strip = [createPage(), strip[0], strip[1], strip[2]];
  scene.setFeed(0); showStrip(); scene.setProgress(1, 0);
  if (dropped) {                       // free its graphics memory and the two big canvases (cellOf kept the page alive)
    for (const [uid, c] of cellOf) if (c.page === dropped) cellOf.delete(uid);
    scene.releasePage(dropped);
  }""")
open('src/game.js', 'w', encoding='utf-8').write(s)

# ---- main.js: tell the user when a picture could not be copied ----
s = open('main.js', encoding='utf-8').read()
s = sub(s, "store.setWarn(m => { console.error(m); pendingWarn.push(m); flushWarn(); });",
"const warnUser = m => { console.error(m); pendingWarn.push(m); flushWarn(); };\nstore.setWarn(warnUser);")
for d in ('ownDir', 'frDir'):
    a = "  if (!r.canceled) for (const f of r.filePaths) { try { let n = path.basename(f), k = 1; while (fs.existsSync(path.join(%s(), n))) n = (k++) + '_' + path.basename(f); fs.copyFileSync(f, path.join(%s(), n)); } catch {} }" % (d, d)
    b = ("  const failed = [];\n"
         "  if (!r.canceled) for (const f of r.filePaths) { try { let n = path.basename(f), k = 1; while (fs.existsSync(path.join(%s(), n))) n = (k++) + '_' + path.basename(f); fs.copyFileSync(f, path.join(%s(), n)); } catch (e) { console.error(e); failed.push(path.basename(f)); } }\n"
         "  if (failed.length) warnUser('Diese Dateien konnten nicht kopiert werden (gesperrt, kein Zugriff oder Speicher voll?): ' + failed.join(', '));") % (d, d)
    s = sub(s, a, b)
open('main.js', 'w', encoding='utf-8').write(s)
print('patched')
