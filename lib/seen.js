// Viewers who were ever printed (for the "NEW" stamp). isNew() only looks; mark() is called when the print really
// succeeded, whatever the stamp setting is. Written at most every 2 seconds (never postponed again and again) and
// once more when the program ends.
const store = require('./store');

function createSeen({ file, delayMs = 2000 }) {
  let set = null, timer = null, dirty = false;
  const load = () => {
    if (!set) { const r = store.readJson(file(), { validate: Array.isArray }); set = new Set(r.data || []); }
    return set;
  };
  function flush() {
    clearTimeout(timer); timer = null;
    if (!dirty || !set) return;
    try { store.writeJson(file(), [...set]); dirty = false; } catch (e) { console.error(e); timer = setTimeout(flush, delayMs); }
  }
  return {
    isNew: uid => { uid = String(uid || ''); return !!uid && !load().has(uid); },
    mark: uid => {
      uid = String(uid || ''); if (!uid) return;
      const s = load(); if (s.has(uid)) return;
      s.add(uid); dirty = true;
      if (!timer) timer = setTimeout(flush, delayMs);
    },
    flush,
    has: uid => load().has(String(uid))
  };
}
module.exports = { createSeen };
