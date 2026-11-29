# KNOWN_ISSUES – SpeedPrint Live

Stand: 2026-11-29. Nur dokumentiert, **nicht behoben**. Sicherheit: **gemessen** = ausgeführt/beobachtet, **gelesen** = aus dem Code gelesen (nicht ausgelöst), **unbekannt** = nicht prüfbar.
Repository: https://github.com/mekidos/SpeedPrint_android (öffentlich). Backlog-Dateien im Projekt: keine vorhanden (gesucht: `*.md` im Projektstamm; nur `README.md`). TODO/FIXME/XXX/HACK-Marker in `src/`, `lib/`, `main.js`, `control.js`, `preload.js`, `tests/`, `tools/`: **keine vorhanden** (gemessen mit `grep`).

## Bekannte Fehler und Auffälligkeiten
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| K1 | Die Oberfläche (Regler „Gesamtbild“, Knöpfe „Bilder hinzufügen“, „Rahmen hinzufügen“, Rahmen-Editor, Warn-`alert`) wurde nie von Hand bedient; geprüft wurde nur, was dahinter im Spiel passiert (Druck mit Rahmen, Versatz). | `control.js`, `tools/control_body.html` | unbekannt |
| K2 | Eine echte TikTok-Verbindung wurde nie aufgebaut. Ob echte `CHAT`/`GIFT`/`ROOM_USER`/`DISCONNECTED`-Ereignisse die erwarteten Felder tragen und wie schnell `connect()` abbricht, ist ungeprüft. Alle Verbindungstests nutzen eine Attrappe. | `lib/chat.js`, `tests/main.test.js` | unbekannt |
| K3 | Ereignisse, die vor Abschluss von `connect()` eintreffen, tragen `sid = null` und werden in der Statistik als Test gebucht. | `lib/chat.js` (`stats.sid()`), `lib/stats.js` | gelesen |
| K4 | Ein Druck, dessen Stream-Kennung nicht mehr in der Tagesdatei steht, wird kommentarlos verworfen. | `lib/stats.js: bumpStored` | gelesen |
| K5 | Bei beschädigten Dateien erscheint eine Meldung per `alert()` im Einstellungsfenster; mehrere beschädigte Dateien ergeben mehrere Fenster nacheinander. Die Meldung wurde nie in der Oberfläche gesehen. | `main.js` (`store.setWarn`), `control.js` (`api.onWarn`) | gelesen |
| K6 | Die Bibliothek `tiktok-live-connector` wird beim Start geladen (statt erst beim Verbinden). Fehlt sie oder wirft sie beim Laden, startet das Programm nicht. | `main.js` (`createChat({ Connection: require('tiktok-live-connector')… })`) | gelesen; Start mit installierter Bibliothek gemessen |
| K7 | Bei „Collage“ ist das obere, größere Bild im normalen Ausschnitt erst sichtbar, wenn das Papier weiterläuft (Hinweis aus der Arbeitssitzung; nicht als Fehler bestätigt). | `src/printart.js: collageCells`, Kamera in `src/scene.js` | gemessen (Screenshot `preview\t-collage.jpg`), Bewertung offen |
| K8 | Rahmen kennen nur einen **Kreis** als Ausschnitt. `frames:meta` erlaubt Radius 0,03–0,7, der Editor nur 0,05–0,6 (Bruchteil der Bildbreite). | `main.js`, `control.js`, `src/printart.js: layoutFrame` | gelesen |
| K9 | Rahmen-Drucke sind immer Ganzseiten; Fehldrucke (`mishap`) gibt es dort nicht. | `src/game.js: printJob` (`mishap` nur bei `!full`) | gelesen |
| K10 | Ein Zuschauer, der mit **abgeschaltetem** NEW-Stempel gedruckt wurde, gilt jetzt als „gesehen“. Bereits gedruckte Zuschauer **vor** dem 2026-11-23 sind nur erfasst, wenn sie damals den Stempel aktiv hatten. | `lib/seen.js`, `src/game.js` | gelesen |
| K11 | Das Warten auf Alarm (Papierstau 90 s, Tinte 60 s) ist fest eingebaut; der Druck geht danach ohne Reparatur weiter. | `src/game.js: feedPage, inkEmpty` | gelesen |

### Prüfung des Qwen-Berichts (2026-11-29)
Qwen (Web-App, nur lesend) meldete 10 Funde; jeder wurde gegen den Code geprüft.
| Nr | Befund | Urteil |
|---|---|---|
| 1 | Grafik-Texturen alter Seiten werden nie freigegeben (`src/scene.js`, `bindPage`) | **Bestätigt (gemessen), behoben** am 2026-11-29 (`releasePage`). Qwens Korrekturvorschlag war falsch (Texturen hängen an der Seite, nicht am Slot). Ursache zusätzlich: `cellOf` hielt alte Seiten im Arbeitsspeicher fest, ebenfalls behoben. |
| 2 | `todayCount()` abhängig von der Systemsprache | **Widerlegt:** `toDateString()` ist sprachunabhängig (gemessen: „Mon Jan 01 2024“) |
| 3 | `own:add`/`frames:add` verschlucken Kopierfehler | Bestätigt, **behoben** (Meldung im Einstellungsfenster) |
| 4 | NaN durch `normalize()` im Schlauch (`inkSwap` 3) | **Widerlegt:** `normalize()` in three.js teilt bei Länge 0 durch 1; die Schlauchenden liegen nie aufeinander |
| 5 | `statsDir()` prüft den Ausweichordner nicht | Bestätigt, sehr klein, nicht behoben (Schreiben ist in `try/catch`) |
| 6 | `flush()` doppelt beim Beenden (`window-all-closed` und `before-quit`) | Bestätigt, harmlos, nicht behoben |
| 7 | `real.gifts` wächst im Stream | Vernachlässigbar (~1 MB nach 8 h, Schätzung). **Qwens Vorschlag (Leeren nach `flush`) wäre schädlich:** `flush` schreibt den ganzen Stand der Sitzung, die Geschenke gingen aus der Datei verloren. |
| 8 | Musikpfad aus `config.json` nicht eingeschränkt | Kein echtes Risiko (lokale App, die Datei schreibt nur das Programm), kein Handlungsbedarf |
| 9 | Avatar-Cache ohne Ablaufzeit | Wunsch, kein Fehler; nicht behoben |
| 10 | `readCfg()` liest jedes Mal von der Platte | Bekannt als F6 |

### Behoben am 2026-11-30
- Rahmenstriche/Ranken erschienen auf der Gegenseite, ohne dass der Druckkopf dort war (`stepStroke` mit mehreren Linien, `src/printart.js`). Behoben mit `strokeTimeline` (siehe CHANGELOG). Weitere Prüfung: nur Druckreihenfolge 5 und ein Doughnut-Druck wurden angesehen; die Ranken wurden nicht einzeln mitten im Schritt aufgenommen.

## Tote Reste / ungenutzte Teile
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| T1 | `has` in `createSeen` wird nirgends benutzt. | `lib/seen.js` | gelesen (Suche nach Aufrufen) |
| T2 | IPC `chat:live` und `window.api.chatLive` werden von keinem Fenster aufgerufen. | `main.js`, `preload.js` | gelesen |
| T3 | `tools/patches/` (p4–p13a, `*.js`, `mkctl.py`): einmalige Änderungsskripte, bereits angewendet; Wiederholung bricht ab oder ist teilweise (Anker `assert count == 1`). `p12b.py` wurde nach einem Teilfehler per Hand zu Ende geführt (Zwischenskript gelöscht). | `tools/patches/` | gelesen; Teilfehler gemessen |
| T4 | Wegwerf-Prüfskripte `tools/feedshot.js`, `tools/frametest.js` (setzen Testdateien/Zustände voraus). | `tools/` | gelesen |
| T5 | `preview/` (119 Dateien) sind Screenshots der Entwicklung, nicht Teil des Pakets. | `preview/` | gemessen |
| T7 | Das Repository heißt `SpeedPrint_android`, enthält aber die Windows-App (Namensabweichung). | GitHub-Name | gemessen |
| T6 | `game.bundle.js` ist erzeugt und liegt im Projektstamm (Größe 1.550.256 Byte); sie kann veralten, wenn `src/` geändert und nicht neu gebündelt wird. | Projektstamm | gemessen |

## Veraltete Dokumentation
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| V1 | `README.md` beschreibt „four small prints per page“ und nennt weder Rahmen, Collage, Tests, `lib/`, `SP_USERDATA` noch die Prüfskripte nach 2026-11-17; der Satz „sh tools/restart.sh“ erwähnt keinen Test. | `README.md` | gelesen |
| V2 | Der Kopfkommentar von `src/game.js` nennt „four small prints per page“ und erwähnt weder Collage noch eigene Rahmen. | `src/game.js` (Zeilen 1–5) | gelesen |
| V3 | (erledigt am 2026-11-29) `package.json` nannte die Lizenz `MIT` ohne `LICENSE`-Datei; die Datei `LICENSE` (MIT, 2026, mekidos) wurde ergänzt. | `LICENSE` | gemessen |

## Fragile Stellen
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| F1 | `control.html` ist erzeugt und hängt von `..\worldrise\control.html` ab. Wird dort etwas verändert oder verschoben, ändert sich das Aussehen oder `mkctl.py` bricht ab. Nur aus dem **übergeordneten** Ordner ausführbar. | `tools/patches/mkctl.py` | gemessen (Fehler im falschen Ordner), sonst gelesen |
| F2 | Die Historie **vor** 2026-11-29 ist nur über Dateizeiten und `tools/patches/` rekonstruierbar (kein Git davor). Seit 2026-11-29 gibt es Git, lokal und auf GitHub (öffentlich). | Projekt | gemessen |
| F3 | Optionsnamen stehen an vier Stellen (siehe DECISIONS, Einschränkung 1); ein vergessener Eintrag fällt nicht auf (kein Test). | `src/game.js`, `tools/control_body.html`, `control.js` | gelesen |
| F4 | Die Einzelinstanz-Sperre: eine übrig gebliebene `SpeedPrintLive.exe`/`electron.exe` lässt jeden weiteren Start sofort enden, ohne Meldung. | `main.js` | gemessen |
| F5 | Statistikordner liegt im gepackten Betrieb **im Projektordner** (`…\speedprint\stats`, zwei Ebenen über dem Exe-Ordner). Wird die Exe woanders hin kopiert, liegt er entsprechend zwei Ebenen darüber, bei Schreibschutz im Ausweichordner. | `main.js: statsDir` | gelesen |
| F6 | `readCfg()` liest und parst `config.json` bei jedem Aufruf von der Platte (auch bei Fensterbewegung, Musikaufrufen). | `main.js` | gelesen; Auswirkung nicht gemessen |
| F7 | `window.__sp` (Debug-API) und `window.__lockOpts` sind im Produktions-Bundle enthalten. Erreichbar nur über Entwicklerwerkzeuge/Prüfport; es gibt kein Netzwerk-Angebot (gelesen). | `src/game.js` | gelesen |
| F8 | `tools/gametest.js` wartet in Schleifen auf Zustände (bis ~100 s) und setzt ein laufendes Programm mit Prüfport sowie freie Warteschlange voraus. | `tools/gametest.js` | gelesen |
| F9 | Das Programm erzeugt `.bak`-Dateien neben `config.json` usw. Wer Dateien von Hand ersetzt, sollte die `.bak` mitbedenken (sie werden beim nächsten Schreiben überschrieben). | `lib/store.js` | gemessen (`config.json.bak` im echten Datenordner) |

## Performance
- **Gemessen:** `npm run bundle` und `npm test` (~0,5 s) laufen ohne Auffälligkeit; Paket: `app.asar` 41.224 KB, `dist\` insgesamt ca. 398 MB (Electron-Laufzeit).
- **Gelesen, aber nicht gemessen:** Bildrate und Last der 3D-Szene (Schatten, MeshPhysicalMaterial mit Clearcoat, Spot-Licht am Druckkopf); `frameMs` wird im Status gemeldet (`src/game.js`), wurde aber nicht ausgewertet. Pixelverhältnis begrenzt auf 1,5.
- **Nicht gemessen:** Speicherverbrauch über viele Seiten (jede Seite hält zwei 1024×1448-Leinwände), Dauer von `layoutFrame` für große Rahmenbilder, Dauerbetrieb („soak“-Test: nur ein Screenshot `preview\40-soak.jpg` vorhanden, Messwerte unbekannt).

## Testlücken
- Keine automatischen Tests für: `src/scene.js`, `src/printart.js` (nur Bildprüfung per Hand), `src/hud.js`, `src/audio.js`, `src/layout.js`, `src/deluxe.js`, `src/mishaps.js`, `src/visitors.js`, `control.js`, `preload.js`, IPC-Verdrahtung in `main.js` (z. B. Handler `chat:start`), `frames:*`/`own:*`.
- `tools/gametest.js` ist kein Teil von `npm test` (braucht das laufende Programm).
- Keine CI, kein Linter, kein Formatierer.
- Kein Test für das Anzeigen der Warnmeldung, für Paketbau und Start der gepackten Exe (nur von Hand geprüft).
- Töne: nie gehört/geprüft (unbekannt).

## Randfälle
- Zuschauer, die in derselben Millisekunde Nachrichten senden: durch `preparing` abgedeckt (gemessen).
- Geschenk-Kombos: werden erst bei `repeatEnd` gezählt; ein abgerissener Kombo ohne `repeatEnd` zählt nie (gelesen, `lib/chat.js`).
- Kleine Geschenke zählen pro Zuschauer **im Stream** (`smallGifts` wird beim Streamwechsel geleert).
- Ein 20-Rosen-Sprung über mehrere Schwellen in einem Geschenk ergibt mehrere Aufträge, höchstens 10 (`Math.min(jobs, 10)`).
- „PRINTS TODAY“ steht im `localStorage` des Spielfensters und geht verloren, wenn dieser gelöscht wird.
