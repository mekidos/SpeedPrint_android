# ARCHITECTURE – SpeedPrint Live

Stand: 2026-11-29. Kennzeichnung: **gemessen**, **gelesen** (aus dem Code, nicht ausgelöst), **unbekannt**.

## 1. Gesamtbild

```
 TikTok LIVE ──(tiktok-live-connector)──┐
                                        ▼
 ┌──────────────── Hauptprozess  main.js ─────────────────────────────┐
 │  lib/chat.js   Verbindungsversuche, Ereignisse (+ Stream-Kennung sid)│
 │  lib/stats.js  Sitzungen real/test, Tagesdateien stats\YYYY-MM-DD   │
 │  lib/seen.js   gesehene Zuschauer (seen.json)                        │
 │  lib/store.js  JSON lesen/schreiben (atomar, .bak, .corrupt-…)       │
 │  IPC: Konfiguration, Musik, Video, Bilder, Rahmen, Avatar-Download   │
 └───────┬───────────────────────────────────────────────┬─────────────┘
   send/toGame (IPC)                                     │ ipcMain 'ctl' (Weiterleitung)
         ▼                                               ▼
 ┌─ Spielfenster ─────────────────────────┐   ┌─ Einstellungsfenster ──────────────┐
 │ game.html + game.bundle.js (src/)      │◄──┤ control.html + control.js           │
 │ game.js  Warteschlangen, Druckablauf   │   │ Einstellungen, Tests, Statistik,    │
 │ scene.js Three.js: Drucker, Papier     │──►│ Chat-Protokoll, Rahmen-Editor       │
 │ printart.js  Ink-/Zeitbild je Seite    │   └────────────────────────────────────┘
 │ hud/layout/audio/clock/deluxe/…        │
 └────────────────────────────────────────┘
        ▲ aufgenommen von TikTok LIVE Studio (Fenstertitel „SpeedPrint Live Game“)
```

## 2. Prozess- und Fenstermodell (gelesen, `main.js`)
- Zwei `BrowserWindow`: Spielfenster (Seitenverhältnis 9:16, so hoch wie die Arbeitsfläche erlaubt, `setAspectRatio`) und Einstellungsfenster (1060×795, Mindestgröße 900×620). Beide mit `preload.js`, `backgroundThrottling: false`, `autoplayPolicy: 'no-user-gesture-required'`. `contextIsolation`/`nodeIntegration`/`sandbox` werden **nicht explizit** gesetzt (Electron-Standard; ANNAHME: damit `contextIsolation: true`, `nodeIntegration: false`).
- Fensterposition wird in `config.json` gespeichert (`winGame`, `winSettings`), nur wenn der Platz noch auf einem Monitor liegt (`savedBounds`).
- Einzelinstanz (`requestSingleInstanceLock`); zweiter Start holt die Fenster nach vorn.
- Schließt man das Spielfenster, schließt sich das Einstellungsfenster und die App beendet sich (`win.on('closed')`, `window-all-closed`, `before-quit` → `stats.flush()`, `seen.flush()`).
- Das Spielfenster darf TikTok-Bilder nicht direkt laden (kein CORS): `avatar:get` lädt sie im Hauptprozess (Hostliste `tiktokcdn.com`, `tiktokcdn-eu.com`, `tiktokcdn-us.com`, `tiktokv.com`, `ttwstatic.com`, `byteimg.com`; nur https; max. 400 KB; Zeitlimit 6 s; Cache bis 500 Einträge).
- CSP: `game.html` und `control.html` setzen eine Content-Security-Policy (`default-src 'self'`, Spielfenster zusätzlich `img-src data: blob:`, `media-src file: blob:`).

## 3. Module und Verantwortung

### Hauptprozess
| Datei | Verantwortung |
|---|---|
| `main.js` | Fenster, IPC-Handler (Liste unten), Konfiguration (`readCfg`/`writeCfg`), eigene Bilder (`avatars\`), Rahmen (`frames\`), Musik, Video, Avatar-Download, Verdrahtung der `lib/`-Module |
| `lib/store.js` | `readJson(file, {validate})` → `{data, state: ok|missing|restored|corrupt}`; `writeJson(file, data, space)` über Zwischendatei `<file>.<pid>-<n>.tmp`, Sicherung `<file>.bak`, Umbenennen; beschädigte Dateien werden zu `<file>.corrupt-<Zeit>` verschoben; `setWarn(fn)` meldet an die Oberfläche |
| `lib/stats.js` | `createStats({dir, send, now})`: Sitzung `real` (gespeichert) und `test` (nur Speicher); `connected(roomId)`, `disconnected()`, `print(p)`, `recordGift(g)`, `shownDay(key)`, `days()`, `flush()`, `sid()` |
| `lib/chat.js` | `createChat({Connection, WebcastEvent, ControlEvent, stats, send, toGame})`: `start(name)`, `stop(silent)`, `live`. Jeder Versuch hat eine Nummer (`seq`); nur der aktuelle darf Ereignisse und Status weitergeben |
| `lib/seen.js` | `createSeen({file, delayMs})`: `isNew` (nur lesen), `mark` (nach erfolgreichem Druck), `flush` |
| `preload.js` | `window.api` (Liste der Methoden dort); sendet/empfängt IPC, keine Logik |

### Spielfenster (`src/`)
| Datei | Verantwortung |
|---|---|
| `clock.js` | ersetzt `performance.now` und `setTimeout` durch anhaltbare Versionen (`setPaused`) |
| `game.js` | Optionen (`opts`), Warteschlangen, Avatar-Beschaffung, `onMessage/onGift/onLike/onFollow`, `printJob`, `runStep`, `stampDown`, `feedPage`, `inkEmpty`, `paperFire`, `visit`, Worker-Schleife, Hauptschleife, Debug-API `window.__sp` |
| `scene.js` | Three.js-Szene: Tisch, Schienen, Querstange, Druckkopf (6 Werkzeuge), Stempeleinheit, Papierstreifen mit Schatten (`paper3`), Papierpfad mit Biegung, Schacht-Ansicht, Katze, Feuer, Kamera-Verschiebung (`setView`) |
| `printart.js` | Seiten mit Ink-Bild und Zeitbild; Schritte (`stepStroke`, `stepPixels`, `stepRaster`, `stepEvent`, `stepPop`, `stepImage`); Layouts (`layoutPrint`, `layoutTilted`, `collageCells`, `layoutFrame`); Stempel (`stepStamp`, `stepSeal`), Platzhalter-Avatare |
| `deluxe.js` | zehn Deluxe-Seiten (`DELUXE`, `layoutDeluxe`) |
| `mishaps.js` | Druckfehler (`MISHAPS`, `mishapSteps`, `crossSteps`, `scorch`) |
| `visitors.js` | Besucher `cat`, `ufo`, `butterfly` (`VISITORS`) |
| `hud.js` | Einblendungen: Tempo, „PRINTS TODAY“, Tinte, NEXT, Hinweis, Warnung, Einblendung |
| `layout.js` | frei verschiebbare Einblendungen (`LAYOUT_ITEMS`), Bearbeiten-Modus |
| `audio.js` | synthetisierte Druckergeräusche (`sfx`), Motorton, Musik, Video-Ton, Begrenzer |

### Einstellungsfenster
| Datei | Verantwortung |
|---|---|
| `tools/control_body.html` | **Quelle** des Fensters (Deutsch) |
| `control.html` | erzeugt aus Kopf der Datei `..\worldrise\control.html` + `tools/control_body.html` durch `tools/patches/mkctl.py` (gelesen) |
| `control.js` | Chat-Verbindung (Automatik, Wiederholung nach 15 s bzw. 5 s), Optionen (`readOpts` → `saveConfig({printer})` + `ctl`), Test-Knöpfe, Layout, Presets, Musik/Video, Statistik-Anzeige, eigene Bilder, Rahmenliste und -editor, Warnmeldungen (`api.onWarn` → `alert`) |

## 4. Datenfluss der wichtigsten Abläufe

### 4.1 Chat-Nachricht → Druck (gelesen; Warteschlangenfälle gemessen mit `tools/gametest.js`)
1. `lib/chat.js` empfängt `CHAT` → `stats.count('messages')`, `send('chat', {id, sid, uid, user, avatar, text, …})`. `sid` ist `stats.sid()` (Startzeit der echten Sitzung) oder `null`.
2. `game.js: onMessage(m)`. Pause/Bearbeiten → `report(m.id,'paused')`. Alarm-Wörter (FILL/FIX) zählen. `isBusy(uid)` (in Vorbereitung, im Druck oder in einer Warteschlange) → „waiting“.
3. `preparing.add(uid)`, `await avatarFor(job)` (eigenes Bild, TikTok-Avatar über `api.getAvatar`, sonst Platzhalter `placeholderAvatar`). Danach: hat sich der Stream geändert (`epoch`) → „dropped“; wurde inzwischen ein Geschenk eingereiht → „waiting“.
4. Erst-Druck → `fresh`, sonst → `again` (Antwort „queued“ / „again“).
5. `worker()` (Dauerschleife): wartet bei Pause/Bearbeiten/Test-Haltung, behandelt Tinte (`inkEmpty`), Herz-Siegel für Follower, nimmt `takeJob()` (Reihenfolge `gifts` → `fresh` → `again`), setzt `current`, wählt ggf. Rahmen (`job.frame`), schiebt die Seite weiter (`feedPage`), ruft `printJob`.
6. `printJob(job)`: bestimmt Spezialseite (Gold bei jeder 100. Nummer, Zufall: `ticket`/`holo`, Geschenke), Zelle (Raster oder Collage), Variante, Druckkopf, Fehler (`mishap`), Layout (`layoutFrame` | `layoutDeluxe` | `layoutTilted` | `layoutPrint`), führt jeden Schritt mit `runStep` aus, danach Stempel (`stampDown`), Besucher (`visit`), Tinteverbrauch, Buchhaltung: `api.statsPrint({real, sid, gift, firstOfUser})`, `api.seenMark(uid)` (nur Nicht-Test), `api.ctl({type:'printed'})`.
7. `lib/stats.js: print(p)` bucht den Druck in der Sitzung mit `p.sid` (laufend, abgeschlossen oder ältere Sitzung), sonst in die Test-Sitzung.

### 4.2 Geschenk → Auftrag (gelesen + gemessen)
`lib/chat.js` (`GIFT`, Kombos zählen erst bei `repeatEnd`) → `stats.recordGift` (echt: `send('gift', {…, sid})`, gespeichert; Test/ohne Verbindung: nur Speicher) → `game.js: onGift`. Stufen: `coins ≥ 100` = `premium`, `≥ 30` = `full`, sonst `small`. Kleine Geschenke zählen pro Zuschauer (`smallGifts`): ein Druck beim ersten, danach bei jedem 20. Anzahl der Aufträge = `jobs` (höchstens 10 pro Geschenk). Ist `jobs ≤ 0`, bleibt der wartende Chat-Druck bestehen. Sonst wird der Chat-Auftrag **erst nach dem Avatar-Laden** ersetzt. `gifts` ist nach Rang sortiert (premium, full, small).

### 4.3 Streamwechsel (gelesen + gemessen)
`stats.connected(roomId)` meldet „neuer Stream“, wenn sich die Raum-Kennung ändert → `toGame('ctl', {type:'newStream'})` → `game.js: startNewStream()`: `epoch++`, `printed`, `smallGifts`, `again`, `fresh`, `testSeen` werden geleert. **Bezahlte Geschenkaufträge bleiben** und werden über ihre `sid` im alten Stream gebucht.

### 4.4 Wie ein Pixel aufs Papier kommt (gelesen, zentral)
Jede Seite (`createPage` in `src/printart.js`) hat zwei Leinwände (1024×1448 Pixel):
- `ink`: wie die fertige Seite aussieht.
- `time`: pro Pixel Rot = Schrittnummer (1…254, 255 = nie), Grün/Blau = Position im Schritt (16 Bit).
Der Papier-Schattierer in `src/scene.js` zeigt ein Pixel, wenn `id + pos*0.999 ≤ uProg`. `game.js: runStep` bewegt den Druckkopf entlang `step.path` und setzt `scene.setProgress(slot, id + p)` im Gleichschritt. Folge: nichts erscheint, bevor der Kopf (oder die Stempeleinheit) dort war.
Mehrere Linien in einem Schritt (`stepStroke([a, b])`) zeichnet der Kopf **nacheinander**: `strokeTimeline` verbindet sie zu einem Kopfpfad (mit Leerfahrt dazwischen), die Zeit eines Pixels ist die bisher zurückgelegte Strecke geteilt durch die Gesamtstrecke.
`layoutTilted` legt gedrehte Drucke auf einer Hilfsseite an und dreht sie auf die echte Seite (Zeitbild ohne Glättung); `layoutFrame` rastert das Rahmenbild band-weise (`stepRaster`, 1900 px/s) und druckt danach das Profilbild in den Ausschnitt (`stepImage`).

### 4.5 Papiervorschub
(Seit 2026-11-29: die Seite, die hinten vom Streifen fällt, wird freigegeben: `scene.releasePage(page)` gibt ihre zwei Texturen zurück, und der Eintrag in `cellOf` wird gelöscht.)
`feedPage()`: Kopf nach oben, optional Stau (`jamChance`, Alarm „FIX“) oder Papierfeuer, `scene.setFeed(0…1)`, dann Rotation von `strip` (`[neu, neu, …]`, `createPage()` vorn). Der Papierstreifen in `scene.js` besteht aus 5 Slots (4 gebundene Seiten + 1 leere dahinter); der Pfad beginnt 9 Einheiten hinter der Druckerfront, damit beim Vorschub nie ein Papierende sichtbar wird.

### 4.6 Statistik
Dateien `stats\YYYY-MM-DD.json` = `{date, sessions:[{start, end, live, lengthSec, viewersPeak, viewersAvg, prints, giftPrints, printed, messages, likes, follows, gifts[]}]}`. Gespeichert wird nur die echte Sitzung (`real.live` wird beim erfolgreichen Verbinden gesetzt) alle 60 s, bei Verbindungsende, bei Geschenken und beim Beenden. `shownDay` ersetzt den gespeicherten Eintrag der laufenden Sitzung durch den aktuellen Stand und hängt die Testsitzung an (`unsaved: true`).
Speicherort: gepackt ≙ zwei Ebenen über dem Ordner der Exe (`…\speedprint\stats`), sonst `__dirname\stats`; ist er nicht beschreibbar, `userData\stats`. Mit `SP_USERDATA` immer `<SP_USERDATA>\stats`.

## 5. State-Management
- Spielfenster: Modulvariablen in `src/game.js` (`opts`, `strip`, `used`, `ink`, `heat`, `printed`, `gifts/fresh/again`, `preparing`, `current`, `epoch`, `smallGifts`, `cellOf`, `ownFrames`, `ownNames`). Kein Framework.
- Einstellungen: `opts` im Spielfenster wird per `ctl`-Nachricht `{type:'opts', opts}` überschrieben (`Object.assign`), außer `window.__lockOpts` ist gesetzt (nur Tests). Gespeichert wird `config.json → printer` (`readOpts()` in `control.js`).
- Einstellungsfenster: `layCur` (Layout), `layPresets`, Panels mit gespeicherter Reihenfolge (`panelOrder`).
- Tageszähler „PRINTS TODAY“ in `localStorage` des Spielfensters (`printsToday`).
- Hauptprozess: `real`/`test`-Sitzungen im Speicher (`lib/stats.js`), `seen`-Menge (`lib/seen.js`).

## 6. Navigation/Routing
Nicht zutreffend (keine Seiten-Navigation). Gleichwertiges: zwei feste Fenster; im Einstellungsfenster Panels (TikTok-Chat, Drucker, Test ohne TikTok, Video unten, Musik und Ton, Anordnung der Einblendungen) plus Tabs „Chat-Protokoll“ / „Statistik“.

## 7. Backend/API
Nicht zutreffend (kein Server). Gleichwertiges: IPC-Schnittstelle (`main.js`), alle lokal, kein Netzwerkschutz nötig. Ausgehende Verbindungen: TikTok (über die Bibliothek) und Avatar-Downloads (Hostliste, https).

| Kanal | Art | Zweck |
|---|---|---|
| `ctl` | on | Nachrichten zwischen den Fenstern (Spiel→Einstellungen, Einstellungen→Spiel) |
| `config:load`, `config:save` | handle | Konfiguration lesen/zusammenführen und speichern |
| `own:list/add/clear/open/get` | handle | eigene Test-Profilbilder (`userData\avatars`) |
| `frames:list/add/remove/meta/open/get` | handle | eigene Rahmen (`userData\frames`, `frames.json`: `cut {x,y,r}`, `size`, `use`) |
| `video:pick/clear/sound/info`, `music:add/list/remove/play/state`, `vol` | handle/on | Video unten, Musik, Lautstärken |
| `seen:first` (handle), `seen:mark` (on) | | „NEW“-Erkennung: nur nachsehen / nach erfolgreichem Druck merken |
| `stats:print`, `stats:testGift`, `test:likes`, `test:follow` | on | Buchungen und Testereignisse |
| `stats:days`, `stats:day`, `stats:openFolder` | handle | Statistik-Anzeige |
| `chat:start`, `chat:stop`, `chat:live` | handle | Verbindung (`chat:live` wird von der Oberfläche nicht benutzt, gelesen) |
| `avatar:get` | handle | Profilbild über Hostliste laden |
| Hauptprozess → Fenster: `gift`, `like`, `follow`, `chat`, `viewers`, `chat-status`, `warn`, `ctl` | send | Ereignisse und Status |
Dateinamen werden bei `own:*`/`frames:*` mit `path.basename` und Abgleich mit der Dateiliste geprüft (gelesen).

## 8. Datenmodell (Dateien statt Datenbank; Datenbank trifft nicht zu)
Ordner `%APPDATA%\SpeedPrintLive` (gemessen vorhanden; Standard `userData`; mit `SP_USERDATA` überschreibbar):
`config.json` (+ `.bak`), `seen.json`, `avatars\`, `frames\` + `frames.json`, Electron-Caches. Schlüssel in `config.json` (gelesen aus `control.js`/`main.js`): `user`, `printer`, `layout`, `layoutPresets`, `panelOrder`, `musicFiles`, `musicIndex`, `musicMode`, `musicVol`, `sfxVol`, `videoVol`, `videoFile`, `videoSound`, `diamondRate`, `currency`, `winGame`, `winSettings`.

## 9. Hintergrunddienste
- `setInterval(stats.sample, 5000)`: Zuschauerzahl für Spitze/Schnitt (nur bei Verbindung).
- `setInterval(stats.flush, 60000)`: Sitzung speichern.
- `seen`: Schreib-Timer 2 s (feste Verzögerung, wird bei neuen Einträgen nicht verlängert).
- Spielfenster: Worker-Schleife (`worker`) und Hauptschleife (`loop`, `requestAnimationFrame`-gesteuert, gelesen).

## 10. Konfiguration und Laufmodi
| Modus | Aufruf | Besonderheit |
|---|---|---|
| Entwicklung | `npm start` (bündelt, startet Electron) | liest `src/` nur über `game.bundle.js` |
| Entwicklung mit Prüfport | `sh tools/restart.sh` | `--remote-debugging-port=9333` |
| Gepackt | `dist\SpeedPrintLive-win32-x64\SpeedPrintLive.exe` | Daten in `resources\app.asar` |
| Test | `npm test` | reine Node-Tests, kein Electron |
| Test mit Programm | Programm mit `SP_USERDATA=<Wegwerf-Ordner>` und Prüfport, dann `node tools/gametest.js` | getrennte Daten |
| Demo/Test im Programm | Panel „Test ohne TikTok“ | sendet Befehle ohne TikTok (Test-Zuschauer, Test-Geschenke) |
Es gibt keinen Produktions-/Entwicklungsunterschied im Code außer dem Speicherort der Statistik (`app.isPackaged`).

## 11. Abhängigkeiten zwischen Kernmodulen
`game.js` → `scene.js`, `printart.js`, `deluxe.js`, `mishaps.js`, `visitors.js`, `hud.js`, `layout.js`, `audio.js`, `clock.js`. `deluxe.js`, `mishaps.js`, `visitors.js` → `printart.js`. `visitors.js` → `three`. `main.js` → `lib/*`. `lib/chat.js` → (injiziert) `stats`; `lib/stats.js` → `lib/store.js`; `lib/seen.js` → `lib/store.js`. `control.js` ↔ `game.js` nur über `ctl`-Nachrichten.

## 12. Spiele-/Grafik-Abschnitt
- **Hauptschleife**: `loop()` in `src/game.js`: `runTweens(dt)` (alle Animationen, die dem Tempo folgen), `scene.frame(dt)`, Ton `setMotor`, Video, Messung (`frameMs`).
- **Rendering**: Three.js, `ACESFilmicToneMapping`, PCF-Soft-Schatten, Pixelverhältnis ≤ 1,5 (gelesen). Kamera: Verschiebung/Zoom per `setViewOffset` + `zoom` (Einstellung „Gesamtbild“ in `layout.view`).
- **Papier**: eigener Schattierer mit Rand-Löchern, Perforation, Schacht-Abdunklung (`uShaft`).
- **Assets**: alles prozedural erzeugt (Texturen aus Canvas, Töne synthetisiert, Platzhalter-Avatare gezeichnet). Eigene Dateien nur: Musik, Video, eigene Bilder, Rahmen.
- **Eingabe**: nur Chat-/Geschenk-Ereignisse und die Einstellungsfenster-Knöpfe; im Spielfenster gibt es keine Tastatur-/Mausbedienung außer dem Layout-Bearbeitungsmodus.
- **Ton**: Web Audio (`src/audio.js`), Begrenzer gegen Übersteuerung, Musik-Absenkung bei lauten Effekten.

## 13. Tests je Bereich
| Bereich | Test | Stand |
|---|---|---|
| Speicherung (`lib/store.js`), Statistik (`lib/stats.js`), Verbindung (`lib/chat.js`), Gesehen (`lib/seen.js`) | `tests/main.test.js` (16 Tests) | gemessen: 16 bestanden, 0 fehlgeschlagen (2026-11-29, ~0,5 s) |
| Zeitlinie der Striche (`strokeTimeline` in `src/printart.js`) | `tests/printart.test.js` (4 Tests) | gemessen: bestanden (2026-11-30) |
| Warteschlange im Spiel (Rosen, doppelte Nachrichten, Streamwechsel) | `tools/gametest.js` (11 Prüfungen, braucht laufendes Programm) | gemessen am 2026-11-23: alle bestanden; am 2026-11-29 nicht erneut ausgeführt |
| Druckbilder | Screenshot-Skripte `tools/tour.js`, `tools/variants.js`, `tools/feedshot.js`, `tools/frametest.js` | nur Augenprüfung, keine automatische Bewertung |
| **Nicht getestet** | `src/scene.js`, `src/printart.js` (außer visuell), `src/hud.js`, `src/audio.js`, `control.js` (Oberfläche), IPC-Verdrahtung in `main.js` (z. B. `chat:start`), Anzeige der Warnmeldung, Ton, echte TikTok-Verbindung | |

## 14. Technische Annahmen und Randfälle, die die Architektur beeinflussen
- Ereignisse vor Abschluss der Verbindung tragen `sid = null` und gelten in der Statistik als Test (gelesen, `stats.sid()`).
- Ein Druck mit `sid` einer älteren Sitzung wird nur gebucht, wenn deren Eintrag in der Tagesdatei existiert, sonst verworfen (gelesen, `bumpStored`).
- Ein Reset „PRINTS TODAY“ per Tageswechsel stützt sich auf die lokale Uhr (`Date.toDateString`).
- Der Papierstau („FIX“, `feedPage`) wartet höchstens 90 s, der Tinten-Alarm („FILL“, `inkEmpty`) höchstens 60 s; danach geht der Druck weiter (gelesen).
- Rahmen-Drucke sind immer „ganze Seite“ (`full`): kein Fehldruck (`mishap`), aber Stempel und Besucher sind möglich.
