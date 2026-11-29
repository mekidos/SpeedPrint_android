// node --test tests   (no Electron, no TikTok: simulated connection, own temporary data folder)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const store = require('../lib/store');
const { createStats, dayKey } = require('../lib/stats');
const { createSeen } = require('../lib/seen');
const { createChat } = require('../lib/chat');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sp-test-'));
store.setWarn(() => {});

// ---- a fake TikTok connection: connect() is resolved or rejected by the test ----
const WebcastEvent = { CHAT: 'chat', LIKE: 'like', FOLLOW: 'follow', ROOM_USER: 'room', GIFT: 'gift' };
const ControlEvent = { DISCONNECTED: 'disc', ERROR: 'err' };
function fakeConnection() {
  const made = [];
  class Conn {
    constructor(name) { this.name = name; this.h = {}; this.closed = false; made.push(this); this.p = new Promise((res, rej) => { this.ok = v => res(v); this.fail = e => rej(e); }); }
    on(ev, cb) { this.h[ev] = cb; }
    emit(ev, d) { this.h[ev] && this.h[ev](d); }
    connect() { return this.p; }
    disconnect() { this.closed = true; }
  }
  return { Conn, made };
}
function setup(dir) {
  const sent = [], ctl = [];
  const stats = createStats({ dir: () => dir, send: (ch, d) => sent.push([ch, d]) });
  const { Conn, made } = fakeConnection();
  const chat = createChat({ Connection: Conn, WebcastEvent, ControlEvent, stats, send: (ch, d) => sent.push([ch, d]), toGame: (ch, d) => ctl.push(d) });
  return { stats, chat, made, sent, ctl, dir };
}
const room = id => ({ roomId: id, roomInfo: { id, user_count: 5 } });
const tick = () => new Promise(r => setImmediate(r));
const sessionsOf = (dir, key) => JSON.parse(fs.readFileSync(path.join(dir, key + '.json'), 'utf8')).sessions;

// ---- 3: connection attempts ----
test('3: stop while connecting, then late success: stays disconnected', async () => {
  const t = setup(tmp());
  const pr = t.chat.start('alice'); await tick();
  t.chat.stop();
  t.made[0].ok(room('r1'));
  assert.deepEqual(await pr, { ok: false, cancelled: true });
  assert.equal(t.chat.live, false); assert.equal(t.stats.chatLive, false); assert.equal(t.made[0].closed, true);
  assert.equal(t.sent.some(([c, d]) => c === 'chat-status' && /verbunden/.test(d)), false);
});
test('3: late error of an old attempt does not touch the new attempt', async () => {
  const t = setup(tmp());
  const p1 = t.chat.start('alice'); await tick();
  const p2 = t.chat.start('bob'); await tick();
  t.made[0].fail(new Error('Room ID not found'));
  assert.deepEqual(await p1, { ok: false, cancelled: true });
  t.made[1].ok(room('r2'));
  assert.deepEqual(await p2, { ok: true });
  assert.equal(t.chat.live, true);
});
test('3: events of an old attempt are ignored', async () => {
  const t = setup(tmp());
  const p1 = t.chat.start('alice'); await tick();
  const p2 = t.chat.start('bob'); await tick();
  t.made[1].ok(room('r2')); await p2;
  t.made[0].emit('chat', { user: { id: 1, nickname: 'Old' }, content: 'hi' });
  t.made[1].emit('chat', { user: { id: 2, nickname: 'New' }, content: 'hi' });
  const chats = t.sent.filter(([c]) => c === 'chat');
  assert.equal(chats.length, 1); assert.equal(chats[0][1].user, 'New');
  t.made[0].ok(room('r1')); await p1;
});

// ---- 6 + 7: sessions and the statistics view ----
test('6: connected LIVE without any print is saved', async () => {
  const dir = tmp(), t = setup(dir);
  const p = t.chat.start('alice'); await tick(); t.made[0].ok(room('r1')); await p;
  t.made[0].emit('chat', { user: { id: 1, nickname: 'A' }, content: 'hi' });
  t.stats.flush();
  const s = sessionsOf(dir, dayKey(Date.now()));
  assert.equal(s.length, 1); assert.equal(s[0].messages, 1); assert.equal(s[0].prints, 0);
});
test('6: test simulation without a connection stays in memory', () => {
  const dir = tmp(), t = setup(dir);
  t.stats.print({ real: false, gift: false, firstOfUser: true });
  t.stats.recordGift({ t: 1, uid: 'x', gift: 'Rose', count: 1, diamonds: 1, test: true });
  t.stats.flush();
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(t.stats.shownDay(dayKey(Date.now())).sessions.length, 1);
});
test('7: after the first save a new print is shown at once, one session only', async () => {
  const dir = tmp(), t = setup(dir);
  const p = t.chat.start('alice'); await tick(); t.made[0].ok(room('r1')); await p;
  const sid = t.stats.sid();
  t.stats.print({ real: true, sid, gift: false, firstOfUser: true });
  t.stats.flush();
  t.stats.print({ real: true, sid, gift: false, firstOfUser: true });
  const day = t.stats.shownDay(dayKey(Date.now()));
  assert.equal(day.sessions.length, 1); assert.equal(day.sessions[0].prints, 2);
  assert.equal(t.stats.days()[dayKey(Date.now())].sessions, 1);
});

// ---- 4: a print belongs to the stream it was started in ----
test('4: print finished after disconnect is booked in its stream, not in the test stats', async () => {
  const dir = tmp(), t = setup(dir);
  const p = t.chat.start('alice'); await tick(); t.made[0].ok(room('r1')); await p;
  const sid = t.stats.sid(); t.chat.stop();
  t.stats.print({ real: true, sid, gift: false, firstOfUser: true });
  assert.equal(t.stats.test.prints, 0); assert.equal(t.stats.real.prints, 1);
});
test('4: print finished after a room change goes into the old stream', async () => {
  const dir = tmp(), t = setup(dir);
  let p = t.chat.start('alice'); await tick(); t.made[0].ok(room('r1')); await p;
  const old = t.stats.sid();
  await new Promise(r => setTimeout(r, 5));
  p = t.chat.start('bob'); await tick(); t.made[1].ok(room('r2')); await p;
  assert.ok(t.ctl.some(m => m.type === 'newStream'));
  assert.notEqual(t.stats.sid(), old);
  t.stats.print({ real: true, sid: old, gift: true, firstOfUser: true });
  t.stats.flush();
  const s = sessionsOf(dir, dayKey(old)), a = s.find(x => x.start === old), b = s.find(x => x.start === t.stats.sid());
  assert.equal(a.prints, 1); assert.equal(a.giftPrints, 1); assert.equal(b.prints, 0);
});
test('4: events carry the id of the stream', async () => {
  const t = setup(tmp());
  const p = t.chat.start('alice'); await tick(); t.made[0].ok(room('r1')); await p;
  t.made[0].emit('gift', { user: { id: 1, nickname: 'A' }, gift: { name: 'Rose', diamondCount: 1 }, giftId: 1, repeatCount: 1 });
  const g = t.sent.find(([c]) => c === 'gift')[1];
  assert.equal(g.sid, t.stats.sid()); assert.ok(g.sid);
});

// ---- 5: damaged files ----
test('5: first start and new day may create empty data', () => {
  const dir = tmp(); assert.equal(store.readJson(path.join(dir, 'x.json')).state, 'missing');
});
test('5: damaged day file keeps the old sessions (backup) and the damaged copy', () => {
  const dir = tmp(), key = '2026-01-01', file = path.join(dir, key + '.json');
  const day = { date: key, sessions: [{ start: 1, gifts: [] }, { start: 2, gifts: [] }] };
  store.writeJson(file, day); store.writeJson(file, day);       // second write creates the backup
  fs.writeFileSync(file, '{"date":"2026-01-01","sessions":[{"start":');   // incomplete file
  const stats = createStats({ dir: () => dir });
  const r = stats.readDay(key);
  assert.equal(r.sessions.length, 2);
  assert.ok(fs.readdirSync(dir).some(f => f.includes('.corrupt-')));
});
test('5: damaged file without a backup is kept, work continues with empty data', () => {
  const dir = tmp(), file = path.join(dir, 'a.json'); fs.writeFileSync(file, '{oops');
  const r = store.readJson(file);
  assert.equal(r.state, 'corrupt'); assert.equal(r.data, null);
  assert.equal(fs.readFileSync(r.kept, 'utf8'), '{oops');
});
test('5: failed write keeps the old values', () => {
  const dir = tmp(), file = path.join(dir, 'c.json'); store.writeJson(file, { a: 1 });
  const orig = fs.writeFileSync;
  fs.writeFileSync = () => { throw new Error('disk full'); };
  try { assert.throws(() => store.writeJson(file, { a: 2 })); } finally { fs.writeFileSync = orig; }
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { a: 1 });
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith('.tmp')), []);
});
test('5: failed rename keeps the old values', () => {
  const dir = tmp(), file = path.join(dir, 'd.json'); store.writeJson(file, { a: 1 });
  const orig = fs.renameSync;
  fs.renameSync = () => { throw new Error('locked'); };
  try { assert.throws(() => store.writeJson(file, { a: 2 })); } finally { fs.renameSync = orig; }
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { a: 1 });
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith('.tmp')), []);
});

// ---- 8: viewers who were printed ----
test('8: mark is written without waiting, even with a steady stream of new viewers', async () => {
  const dir = tmp(), file = path.join(dir, 'seen.json');
  const seen = createSeen({ file: () => file, delayMs: 60 });
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) { seen.mark('u' + i); await new Promise(r => setTimeout(r, 15)); }
  assert.ok(Date.now() - t0 >= 150);
  assert.ok(fs.existsSync(file), 'written while new entries keep arriving');
  seen.flush();
});
test('8: pending marks are saved by flush (program end), isNew only looks', () => {
  const dir = tmp(), file = path.join(dir, 'seen.json');
  const seen = createSeen({ file: () => file, delayMs: 100000 });
  assert.equal(seen.isNew('a'), true); assert.equal(seen.isNew('a'), true);   // looking does not remember
  seen.mark('a'); seen.flush();
  const again = createSeen({ file: () => file });
  assert.equal(again.isNew('a'), false); assert.equal(again.isNew('b'), true);
});
