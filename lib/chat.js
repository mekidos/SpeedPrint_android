// The TikTok connection. Every connection attempt has its own number: only the newest attempt may pass on events
// or change the status. A cancelled attempt that succeeds (or fails) later is closed and ignored.
const userOf = u => ({ uid: String(u.id || u.idStr || u.displayId || u.uniqueId || u.nickname || '?'), user: u.nickname || u.displayId || u.uniqueId || '?', avatar: u.avatarThumb?.urlList?.[0] || u.profilePicture?.urls?.[0] || null });

function createChat({ Connection, WebcastEvent, ControlEvent, stats, send, toGame, now = Date.now }) {
  let conn = null, seq = 0, chatSeq = 0;
  const close = c => { try { c.disconnect(); } catch { /* already closed */ } };

  function stop(silent) {
    seq++;                                         // every attempt that is still running is out of date now
    const c = conn; conn = null;
    if (c) close(c);
    stats.disconnected();
    if (silent) return;
    send('chat-status', 'Chat getrennt'); send('viewers', null);
  }

  /** { ok: true }, { ok: false, cancelled: true } (a newer attempt or "stop" came first) or throws the real error */
  async function start(username) {
    stop(true);
    const my = ++seq;
    username = String(username || '').replace(/^@/, '').trim().toLowerCase();    // TikTok handles are lowercase
    if (!username) throw new Error('Kein TikTok-Nutzername eingetragen.');
    const c = new Connection(username, {});
    conn = c;
    const cur = () => my === seq && conn === c;
    c.on(WebcastEvent.CHAT, d => {
      if (!cur()) return;
      // tiktok-live-connector v2: the text is in `content` (older versions used `comment`)
      const u = userOf(d.user || {});
      stats.count('messages');
      send('chat', { id: 'c' + (++chatSeq), sid: stats.sid(), delayMs: (Number(d.common?.createTime) > 0) ? Math.max(0, now() - Number(d.common.createTime)) : null, ...u, text: String(d.content ?? d.comment ?? '') });
    });
    c.on(WebcastEvent.LIKE, d => {
      if (!cur()) return;
      const n = Math.max(1, Number(d.likeCount) || 1);
      stats.addLikes(n);
      send('like', { ...userOf(d.user || {}), count: n, sid: stats.sid() });
    });
    c.on(WebcastEvent.FOLLOW, d => { if (!cur()) return; stats.count('follows'); send('follow', { ...userOf(d.user || {}), sid: stats.sid() }); });
    c.on(ControlEvent.DISCONNECTED, () => { if (!cur()) return; stats.disconnected(); send('chat-status', 'Chat getrennt'); send('viewers', null); });
    c.on(ControlEvent.ERROR, e => { if (!cur()) return; send('chat-status', 'Chat-Fehler: ' + (e?.info || e?.message || String(e))); });
    c.on(WebcastEvent.ROOM_USER, d => {
      if (!cur()) return;
      stats.setViewers(Number(d.total ?? d.viewerCount ?? 0));
      send('viewers', { count: Number(d.total ?? d.viewerCount ?? 0), visitors: Number(d.totalUser ?? 0) });
    });
    c.on(WebcastEvent.GIFT, d => {
      if (!cur()) return;
      // gifts that can be sent in a row ("combo") report every step: count them once, when the row has ended
      const gift = d.gift || {}, combo = gift.combo || gift.type === 1;
      if (combo && !Number(d.repeatEnd)) return;
      stats.recordGift({ t: now(), ...userOf(d.user || {}), gift: gift.name || ('Gift ' + d.giftId), giftId: String(d.giftId || ''), count: Math.max(1, Number(d.repeatCount) || 1), diamonds: Number(gift.diamondCount) || 0 });
    });
    let state;
    try { state = await c.connect(); }
    catch (e) {
      close(c);
      if (!cur()) return { ok: false, cancelled: true };     // an old failure must not touch the newer attempt
      conn = null;
      throw e;
    }
    if (!cur()) { close(c); return { ok: false, cancelled: true }; }   // cancelled while connecting: close it again
    const roomId = String(state?.roomId || state?.roomInfo?.id || '');
    const initial = Number(state?.roomInfo?.user_count);
    if (initial > 0) { stats.setViewers(initial); send('viewers', { count: initial, visitors: 0 }); }
    // a different LIVE than last time = a new stream: new session, the "already printed" list starts empty
    if (stats.connected(roomId)) toGame('ctl', { type: 'newStream' });
    send('chat-status', 'Chat verbunden mit @' + username);
    return { ok: true };
  }
  return { start, stop, get live() { return !!conn && stats.chatLive; } };
}
module.exports = { createChat, userOf };
