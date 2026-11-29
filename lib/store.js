// Safe JSON files: written through a temporary file (a crash never leaves half a file), the last good version is
// kept as <file>.bak, a damaged file is never overwritten silently (it is kept as <file>.corrupt-<time>).
const fs = require('fs');

let warnFn = msg => console.error(msg);
const setWarn = fn => { warnFn = typeof fn === 'function' ? fn : () => {}; };
let tmpN = 0;

const parseFile = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));

/**
 * { data, state }:  'ok' = read normally, 'missing' = there is no file (first start / new day: empty data is fine),
 * 'restored' = the file was damaged and the backup was used, 'corrupt' = damaged and no usable backup (data is null).
 * A damaged file is renamed (kept), never deleted.
 */
function readJson(file, { validate } = {}) {
  if (!fs.existsSync(file)) return { data: null, state: 'missing' };
  try { const d = parseFile(file); if (!validate || validate(d)) return { data: d, state: 'ok' }; } catch { /* damaged */ }
  const kept = file + '.corrupt-' + Date.now();
  try { fs.renameSync(file, kept); } catch { /* cannot move it: leave it where it is */ }
  try {
    const d = parseFile(file + '.bak');
    if (!validate || validate(d)) {
      try { fs.writeFileSync(file, JSON.stringify(d)); } catch { /* the data is still returned */ }
      warnFn('Die Datei ' + file + ' war beschädigt. Die letzte Sicherung wurde wiederhergestellt. Die beschädigte Fassung bleibt als ' + kept + ' erhalten.');
      return { data: d, state: 'restored', kept };
    }
  } catch { /* no usable backup */ }
  warnFn('Die Datei ' + file + ' war beschädigt und es gibt keine Sicherung. Die beschädigte Fassung bleibt als ' + kept + ' erhalten, es wird mit leeren Daten weitergemacht.');
  return { data: null, state: 'corrupt', kept };
}

/** writes through a temporary file; the old file stays untouched when anything fails */
function writeJson(file, data, space) {
  const tmp = file + '.' + process.pid + '-' + (++tmpN) + '.tmp';
  try {
    fs.writeFileSync(tmp, typeof data === 'string' ? data : JSON.stringify(data, null, space));
    try { parseFile(file); fs.copyFileSync(file, file + '.bak'); } catch { /* no good old version to keep */ }
    fs.renameSync(tmp, file);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch { /* nothing to clean up */ }
    throw e;
  }
}

module.exports = { readJson, writeJson, setWarn };
