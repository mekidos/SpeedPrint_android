// node --test tests/*.test.js : the print-step timing of strokes (src/printart.js is an ES module without DOM use here)
const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../src/printart.js');
const len = pts => { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; };

test('one line: unchanged (starts at 0, head path is the line itself)', async () => {
  const { strokeTimeline } = await load();
  const a = [[0, 0], [100, 0], [100, 50]];
  const tl = strokeTimeline([a]);
  assert.deepEqual(tl.starts, [0]); assert.equal(tl.total, 150); assert.equal(tl.path, a);
});
test('two lines: the second starts after the first (plus the head travel), never at the same time', async () => {
  const { strokeTimeline } = await load();
  const a = [[0, 0], [100, 0]], b = [[100, 300], [200, 300]];     // mirror-like: far apart
  const tl = strokeTimeline([a, b]);
  assert.equal(tl.starts[0], 0);
  assert.equal(tl.starts[1], 100 + 300);                           // line 1 + travel across to the start of line 2
  assert.equal(tl.total, 100 + 300 + 100);
  assert.ok(tl.starts[1] / tl.total > 0, 'second line has a later time than the start of the first');
  assert.deepEqual(tl.path, [...a, ...b]);                         // the head really visits both lines
  assert.equal(len(tl.path), tl.total);                            // time = distance the head has travelled
});
test('three lines and a too short line', async () => {
  const { strokeTimeline } = await load();
  const tl = strokeTimeline([[[0, 0], [10, 0]], [[5, 5]], [[10, 10], [10, 20]]]);
  assert.equal(tl.valid.length, 2); assert.equal(tl.starts.length, 2);
  assert.ok(tl.starts[1] > tl.starts[0] + 9);
});
test('no usable line: no crash', async () => {
  const { strokeTimeline } = await load();
  assert.equal(strokeTimeline([]).total, 0); assert.deepEqual(strokeTimeline([[[1, 1]]]).starts, []);
});
