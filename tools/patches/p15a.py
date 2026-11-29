def sub(s, a, b):
    assert s.count(a) == 1, (a[:60], s.count(a))
    return s.replace(a, b)

s = open('src/printart.js', encoding='utf-8').read()
s = sub(s, "/** a line (or two at once) drawn by the head. style: {color, width, dash} */\nexport function stepStroke(",
"""/**
 * Several lines in one step are drawn one AFTER the other by the same head, which travels (without ink) from the
 * end of one line to the start of the next. Returns the head path (all lines joined), its total length and for every
 * line the distance the head has already travelled when it starts that line (the time of a pixel = distance / total).
 */
export function strokeTimeline(lines) {
  const valid = lines.filter(l => l.length >= 2);
  if (!valid.length) return { valid, path: lines[0] || [], total: 0, starts: [] };
  const path = [], starts = []; let travelled = 0;
  valid.forEach((pts, i) => {
    if (i > 0) { const a = path[path.length - 1], b = pts[0]; travelled += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    starts.push(travelled);
    travelled += cumLen(pts).at(-1);
    for (const p of pts) path.push(p);
  });
  return { valid, path: valid.length === 1 ? valid[0] : path, total: travelled, starts };
}

/** one or more lines drawn by the head, one after the other. style: {color, width, dash} */
export function stepStroke(""")
s = sub(s, "  const { ictx, tctx } = page;\n  for (const pts of lines) {\n    if (pts.length < 2) continue;",
           "  const { ictx, tctx } = page;\n  const tl = strokeTimeline(lines), T = tl.total || 1;\n  for (const [li, pts] of tl.valid.entries()) {")
s = sub(s, "const c = cumLen(pts), L = c[c.length - 1] || 1, pad = style.width + 8;", "const c = cumLen(pts), pad = style.width + 8;")
s = sub(s, "k.strokeStyle = tcol(id, c[i - 1] / L);", "k.strokeStyle = tcol(id, (tl.starts[li] + c[i - 1]) / T);")
s = sub(s, "  const head = lines[0], L = cumLen(head).at(-1);\n  return { id, kind: 'path', path: head, dur: Math.max(0.25, L / speed) };",
           "  return { id, kind: 'path', path: tl.path, dur: Math.max(0.25, tl.total / speed) };")
open('src/printart.js', 'w', encoding='utf-8').write(s)
print('patched')
