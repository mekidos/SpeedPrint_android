# RUNBOOK – SpeedPrint Live

Stand: 2026-11-29. Arbeitsordner für alle Befehle: `D:\.CODEX NEU APPS\Android Apps\TIK TOK LIVE GAME\speedprint`.
**Geprüft** = in dieser Dokumentationsrunde oder früher in dieser Arbeit tatsächlich ausgeführt. Alles andere ist als **ANNAHME** oder **nicht ausgeführt** gekennzeichnet. Plattform: Windows 11 (gemessen). Shell: Git Bash und PowerShell; Unterschiede stehen unten.

## Voraussetzungen
- Windows 11, Node.js v24.18.0 und npm 12.0.2 (gemessen). Andere Node-Versionen: nicht geprüft.
- Python 3 nur für die alten Patch-Skripte und `tools/sheet.py` (nicht nötig für Bau und Test). Pillow wurde nur für ein Testbild benutzt.
- Git (gemessen vorhanden) und die GitHub-Befehlszeile `gh` 2.97.0, angemeldet als `mekidos` (Schlüsselbund). Kein Docker, kein Datenbank-Server.
- Für einen echten Stream: ein TikTok-Konto, das live ist (nicht geprüft, siehe KNOWN_ISSUES).

## Installation
```
npm install
```
Nicht in dieser Runde ausgeführt (`node_modules` ist vorhanden). Eine Lockdatei `package-lock.json` existiert seit 2026-11-23 (erzeugt mit `npm install --package-lock-only`, ausgeführt). Die Bibliothek `tiktok-live-connector` und Electron werden dadurch geladen; Netzwerk nötig (ANNAHME).

## Start
| Zweck | Befehl | Stand |
|---|---|---|
| Normal (bündelt, dann Electron) | `npm start` | nicht als Ganzes ausgeführt; die Teile `npm run bundle` und `./node_modules/.bin/electron .` wurden geprüft |
| Mit Prüfport 9333 (für Skripte) | `sh tools/restart.sh` | Skript gelesen; gleichwertig von Hand geprüft (siehe nächste Zeile) |
| Von Hand mit Prüfport | `./node_modules/.bin/electron . --remote-debugging-port=9333` (im Hintergrund starten) | geprüft |
| Gepackte Exe | `dist\SpeedPrintLive-win32-x64\SpeedPrintLive.exe` | geprüft (Start, zwei Fenster) |
| Mit getrennten Daten | Umgebungsvariable `SP_USERDATA` auf einen leeren Ordner setzen, dann starten | geprüft |

Wichtig: Läuft schon eine Instanz (auch eine alte `SpeedPrintLive.exe`), beendet sich der zweite Start sofort (Einzelinstanz-Sperre, gemessen). Zuerst beenden:
- Git Bash: `taskkill //F //IM SpeedPrintLive.exe` und `taskkill //F //IM electron.exe`
- PowerShell: `taskkill /F /IM SpeedPrintLive.exe` und `taskkill /F /IM electron.exe`

## Build
```
npm run bundle      # src/game.js -> game.bundle.js (geprüft: ~1,55 MB, Ergebnis identisch mit vorhandener Datei)
npm run pack        # bundle + electron-packager -> dist\SpeedPrintLive-win32-x64 (geprüft)
```
`pack` schließt `tools`, `tests`, `src`, `dist`, `preview`, `stats` vom Paket aus (Regex im Skript). Das Paket liegt als `resources\app.asar` (gemessen: 41.224 KB). Prüfen, ob das Paket die aktuelle Fassung enthält: asar entpacken (`npx @electron/asar extract dist\SpeedPrintLive-win32-x64\resources\app.asar <Ordner>`) und mit `cmp` gegen `main.js`, `control.js`, `preload.js`, `game.bundle.js`, `lib\*.js` vergleichen (geprüft am 2026-11-23: bytegleich).

### Einstellungsfenster neu erzeugen
`control.html` entsteht aus dem lokalen Kopf `tools/control_head.html` und `tools/control_body.html`. Das Tab-/Blocksystem liegt in `settings-layout.js` und `settings-layout.css`; Anordnung und Darstellung werden in `settingsWorkspace` in der bestehenden Konfiguration gespeichert. Erzeugen im Projektordner:
```
python tools/patches/mkctl.py
```
Die Erzeugung benötigt World Rise nicht und verändert dessen Dateien nicht.

## Test
```
npm test                       # = node --test tests/*.test.js ; geprüft am 2026-11-30: 20 Tests bestanden, 0 fehlgeschlagen, ~0,5 s
```
Nicht `node --test tests` verwenden (gemessen: unter Node 24 „Cannot find module …\tests“).

Warteschlangentest im laufenden Programm (11 Prüfungen, am 2026-11-23 bestanden):
```
# 1) Programm mit eigenen Daten und Prüfport starten (SP_USERDATA auf einen Wegwerf-Ordner)
# 2) node tools/gametest.js
```
Das Skript schaltet `window.__lockOpts`, setzt die Haltefunktion `__sp.hold`, sendet Test-Nachrichten/-Geschenke und liest `__sp.q`. Es ändert Spieloptionen nur im Speicher.

Bildprüfungen (Augenprüfung, schreiben nach `preview\`): `node tools/cdp.js "<js>" shot.jpg`, `node tools/tour.js <heads|mishaps|visitors|deluxe|ink|stamp|fire>`, `node tools/variants.js`, `node tools/feedshot.js`, `node tools/frametest.js` (Letzteres erwartet eine Testdatei `testframe.png` im Rahmen-Ordner; die Skripte `feedshot`/`frametest` sind Wegwerf-Prüfungen). Früher in dieser Arbeit ausgeführt, nicht in dieser Runde.

## Lint / Format
Nicht vorhanden (kein ESLint, kein Prettier, keine Konfiguration). Ersatz: `node --check <datei>` für Syntax (am 2026-11-29 für `main.js`, `preload.js`, `control.js`, `lib/*.js`, `src/*.js`, `tests/*.js` ohne Fehler ausgeführt).

## Umgebungsvariablen
| Name | Wirkung | Pflicht |
|---|---|---|
| `SP_USERDATA` | Setzt den Daten-Ordner (`app.setPath('userData')`); Statistik liegt dann in `<SP_USERDATA>\stats`. Nur für Tests gedacht. | nein |
Weitere Variablen liest der Code nicht (gesucht: `process.env` in `main.js`, `lib/`, `src/`, `tools/`: nur dieser Treffer). Es gibt keine `.env`-Datei, keine Schlüssel und keine Zugangsdaten im Projekt.

## Daten- und Dateiorte
| Was | Ort |
|---|---|
| Einstellungen | `%APPDATA%\SpeedPrintLive\config.json` (+ `config.json.bak`) |
| Gesehene Zuschauer | `%APPDATA%\SpeedPrintLive\seen.json` |
| Eigene Test-Bilder | `%APPDATA%\SpeedPrintLive\avatars\` |
| Rahmen | `%APPDATA%\SpeedPrintLive\frames\` (`frames.json`) |
| Statistik | gepackt: `<Ordner über dist\SpeedPrintLive-win32-x64>\stats\` = `…\speedprint\stats\`; Entwicklung: `speedprint\stats\`; Ausweich: `%APPDATA%\SpeedPrintLive\stats\` |
(`speedprint\stats` existiert derzeit nicht, gemessen: noch keine echte Sitzung gespeichert.)

## Häufige Fehler
| Symptom | Ursache | Abhilfe |
|---|---|---|
| Programm startet, Fenster erscheinen nicht / beendet sich sofort | alte Instanz hält die Einzelinstanz-Sperre | alte `SpeedPrintLive.exe` und `electron.exe` beenden (gemessen) |
| `ECONNREFUSED 127.0.0.1:9333` in den Skripten | Programm läuft nicht oder ohne `--remote-debugging-port=9333` | mit Prüfport starten, ein paar Sekunden warten |
| `node --test tests` → „Cannot find module“ | Node 24 behandelt den Ordner als Modul | `npm test` benutzen (Muster `tests/*.test.js`) |
| `esbuild`: „The symbol "frames" has already been declared“ (Beispiel) | doppelter Name im selben Modul `src/game.js` | anderen Namen wählen (gemessen) |
| Änderungen am Kopf oder am Inhalt fehlen | `control.html` nicht neu erzeugt | `python tools/patches/mkctl.py` ausführen |
| Änderung in `src/` wirkt nicht | `game.bundle.js` nicht neu erzeugt | `npm run bundle` |
| Änderung in `control.html` verschwindet | `control.html` wird erzeugt | in `tools/control_body.html` ändern und neu erzeugen |
| Meldung „Die Datei … war beschädigt …“ im Einstellungsfenster | JSON-Datei war unlesbar; Kopie liegt als `…corrupt-<Zeit>` daneben | Datei prüfen; ggf. die Sicherung `.bak` bzw. die `.corrupt-…` Datei zurückkopieren |
| Chat verbindet nicht („Kein Live-Raum gefunden“, „nicht live“) | Name falsch geschrieben oder Konto nicht live (Meldungstexte in `main.js`) | Schreibweise prüfen; erst live gehen (nicht gemessen mit echtem Konto) |
| Profilbilder erscheinen als Platzhalter | Download nicht möglich (Host nicht in der Liste, > 400 KB, Zeitlimit 6 s) | gelesen; nicht gemessen |
| Eigene Bilder fehlen nach Hinzufügen | Liste wird beim Spielstart und bei `ownChanged` geladen | Programm neu starten oder Meldung abwarten |

## Troubleshooting und Debugging
- `window.__sp` im Spielfenster (über CDP): `opts`, `q` (Warteschlangen), `stepInfo`, `strip`, `pause(true/false)`, `hold`, `startNewStream()`, `onMessage`, `onGift` usw.
- Fehler im Spielablauf landen in `window.__err` (letzter Fehler der Worker-Schleife).
- `%TEMP%\sp.log` enthält die Konsolenausgabe, wenn man mit `tools/restart.sh` startet.
- Ton: bei Tests Lautstärke im Einstellungsfenster auf 0 stellen (ANNAHME: kein Stummschalter per Umgebungsvariable vorhanden).

## Deployment
Nicht zutreffend im Sinn eines Servers. Gleichwertig: den Ordner `dist\SpeedPrintLive-win32-x64` kopieren; es gibt keinen Installer und keinen Auto-Updater (gelesen: nichts dergleichen im Code). Die Exe in TikTok LIVE Studio als Fensteraufnahme „SpeedPrint Live Game“ einbinden (laut `README.md`; nicht ausgeführt).

## Backup/Restore
- `lib/store.js` legt bei jedem Schreiben eine Sicherung `<datei>.bak` an (nur wenn die alte Datei gültig war) und hält beschädigte Dateien als `<datei>.corrupt-<Zeit>`.
- Von Hand sichern: `%APPDATA%\SpeedPrintLive\` (Einstellungen, Rahmen, eigene Bilder, gesehene Zuschauer) und den Ordner `stats\`.

## Git und GitHub
Repository: https://github.com/mekidos/SpeedPrint_android (öffentlich, Branch `main`, Remote `origin`). Alle Befehle im Ordner `speedprint`.
```
git status -sb
git add <Dateien>
git -c user.name=mekidos -c user.email=mekidos@users.noreply.github.com commit -m "<Text>"
git push origin main
```
Geprüft am 2026-11-29: `git init`, Commit, `gh repo create SpeedPrint_android --public --source . --remote origin --push`, danach ein weiterer Commit und Push. Die Noreply-Adresse bewusst benutzen, damit keine private E-Mail in den öffentlichen Verlauf gelangt. `.gitignore` schließt `node_modules`, `dist`, `stats`, `preview`, `*.tmp`, `*.corrupt-*` aus. Git meldet LF/CRLF-Warnungen unter Windows (harmlos, gemessen). Commit und Push nur auf ausdrückliche Anweisung des Nutzers.
