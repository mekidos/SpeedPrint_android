// Statistics: one file per calendar day. One "session" = one stream (from connecting to a new LIVE).
// Only what happens in a real TikTok LIVE is written to disk; test prints and test gifts stay in memory.
const fs = require('fs');
const path = require('path');
const store = require('./store');

const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const newSession = (now = Date.now()) => ({ start: now, end: now, live: false, viewersPeak: 0, viewersSum: 0, viewersN: 0, prints: 0, giftPrints: 0, messages: 0, likes: 0, follows: 0, printed: 0, gifts: [] });
const validDay = d => d && typeof d === 'object' && Array.isArray(d.sessions);

function createStats({ dir, send = () => {}, now = Date.now }) {
  let real = newSession(now());       // the real LIVE (saved)
  const test = newSession(now());     // test prints and test gifts (memory only)
  let lastViewers = 0, chatLive = false;

  const dayFile = key => path.join(dir(), key + '.json');
  function readDay(key) {
    const r = store.readJson(dayFile(key), { validate: validDay });
    return r.data || { date: key, sessions: [] };
  }
  const writeDay = day => store.writeJson(dayFile(day.date), day, 1);

  const viewersAvg = (s, fallback) => s.viewersN ? Math.round(s.viewersSum / s.viewersN) : fallback;
  /** the session as it is stored / shown right now */
  const snapshot = s => ({ start: s.start, end: now(), live: true, lengthSec: Math.round((now() - s.start) / 1000), viewersPeak: s.viewersPeak, viewersAvg: viewersAvg(s, s.viewersPeak),
    prints: s.prints, giftPrints: s.giftPrints, printed: s.printed, messages: s.messages, likes: s.likes, follows: s.follows, gifts: s.gifts });

  function flush() {
    if (!real.live) return;
    real.end = now();
    const day = readDay(dayKey(real.start)), out = snapshot(real);
    const i = day.sessions.findIndex(s => s.start === real.start);
    if (i >= 0) day.sessions[i] = out; else day.sessions.push(out);
    try { writeDay(day); } catch (e) { console.error(e); }
  }

  /** a connection to a real LIVE was made: this session is real from now on, even when nothing was printed yet */
  function connected(roomId) {
    roomId = String(roomId || '');
    const isNewStream = !real.roomId || real.roomId !== roomId;
    if (isNewStream) { flush(); real = newSession(now()); real.roomId = roomId; }
    real.live = true; chatLive = true;
    flush();
    return isNewStream;
  }
  function disconnected() { chatLive = false; flush(); lastViewers = 0; }
  const sample = () => { if (chatLive) { real.viewersPeak = Math.max(real.viewersPeak, lastViewers); real.viewersSum += lastViewers; real.viewersN++; } };
  const setViewers = n => { lastViewers = Number(n) || 0; };
  /** id of the stream that events belong to right now (null = no real LIVE) */
  const sid = () => chatLive ? real.start : null;
  const count = key => { if (chatLive) real[key]++; };
  const addLikes = n => { if (chatLive) real.likes += n; };

  /** a print is finished: p = { real, sid, gift, firstOfUser }; the print is booked in the stream it was started in */
  function print(p) {
    p = p || {};
    let s = test;
    if (p.real && p.sid) {
      if (p.sid === real.start) s = real;
      else { bumpStored(p); return; }          // an earlier stream (the room was changed meanwhile)
    }
    s.prints++; if (p.gift) s.giftPrints++; if (p.firstOfUser) s.printed++;
    if (s === real) real.live = true;
  }
  function bumpStored(p) {
    const day = readDay(dayKey(p.sid)), s = day.sessions.find(x => x.start === p.sid);
    if (!s) return;
    s.prints++; if (p.gift) s.giftPrints++; if (p.firstOfUser) s.printed++;
    try { writeDay(day); } catch (e) { console.error(e); }
  }
  function recordGift(g) {
    if (g.test || !chatLive) { test.gifts.push(g); send('gift', g); return; }
    send('gift', { ...g, sid: real.start });
    real.live = true; real.gifts.push(g); flush();
  }

  /** what the statistics show: stored sessions plus the test session; the running stream with its current numbers */
  function shownDay(key) {
    const day = readDay(key), sessions = day.sessions.slice();
    if (dayKey(test.start) === key && (test.prints || test.gifts.length)) sessions.push({ start: test.start, end: now(), unsaved: true, lengthSec: Math.round((now() - test.start) / 1000), viewersPeak: 0, viewersAvg: 0, prints: test.prints, giftPrints: test.giftPrints, printed: test.printed, messages: 0, likes: test.likes, follows: 0, gifts: test.gifts });
    if (real.live && dayKey(real.start) === key) {
      const cur = snapshot(real), i = sessions.findIndex(s => s.start === real.start);
      if (i >= 0) sessions[i] = cur; else sessions.push(cur);
    }
    return { date: key, sessions: sessions.sort((a, b) => a.start - b.start) };
  }
  function days() {
    const out = {}, keys = new Set([dayKey(test.start)]);
    if (real.live) keys.add(dayKey(real.start));
    let files = []; try { files = fs.readdirSync(dir()); } catch { /* no folder yet */ }
    for (const f of files) { const mt = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(f); if (mt) keys.add(mt[1]); }
    for (const key of keys) {
      const day = shownDay(key); let diamonds = 0, gifts = 0;
      if (!day.sessions.length) continue;
      for (const s of day.sessions) for (const g of s.gifts) if (!g.test) { diamonds += g.diamonds * g.count; gifts += g.count; }
      out[key] = { sessions: day.sessions.length, diamonds, gifts };
    }
    return out;
  }

  return { dayKey, readDay, flush, connected, disconnected, sample, setViewers, sid, count, addLikes, print, recordGift, shownDay, days,
    get test() { return test; }, get real() { return real; }, get chatLive() { return chatLive; } };
}
module.exports = { createStats, dayKey };
