/** one cat paw (pad and four toes), drawn around 0,0 pointing up */
export function pawMark(k, s = 1, col = 'rgba(40,28,22,0.8)') {
  k.fillStyle = col;
  k.beginPath(); k.ellipse(0, 7 * s, 13 * s, 11 * s, 0, 0, TAU); k.fill();
  for (const [tx, ty] of [[-13, -9], [-5, -17], [5, -17], [13, -9]]) { k.beginPath(); k.ellipse(tx * s, ty * s, 5 * s, 6.5 * s, 0, 0, TAU); k.fill(); }
}
/** points of a walk from a to b: n marks, alternating left and right of the line */
export function walkPts(from, to, n, side = 24) {
  const pts = [], dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, ang = Math.atan2(dy, dx) + Math.PI / 2;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, sd = i % 2 ? 1 : -1; pts.push([from[0] + dx * u + nx * sd * side, from[1] + dy * u + ny * sd * side, u, ang]); }
  return pts;
}
export function stepPaws(page, from, to) {
  // four feet: two rows of prints, close together
  const pts = [...walkPts(from, to, 26, 30), ...walkPts(from, to, 26, 12).map(p => [p[0], p[1], Math.min(1, p[2] + 0.02), p[3]])].sort((a, b) => a[2] - b[2]);
  return stepMarks(page, pts, (k, i) => pawMark(k, 1.15 + (i % 3) * 0.08), 3.2);
}

