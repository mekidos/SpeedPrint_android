# CHANGELOG – SpeedPrint Live

## 2026-11-30 – Rahmenstrich ohne Druckkopf behoben (Claude, Patch `p15a.py`)
- Behoben: Bei mehreren Linien in einem Schritt erschienen alle gleichzeitig, der Kopf fuhr aber nur die erste ab (Strich auf der Gegenseite „aus dem Nichts“). Betroffen: Druckreihenfolge 5 (Rahmen und innerer Rahmen von unten nach beiden Seiten) und die gespiegelten Ranken/Schnörkel auf ganzseitigen Drucken (`ornateSteps`) in allen Reihenfolgen.
- Neu `strokeTimeline()` in `src/printart.js`: die Linien werden nacheinander gezeichnet, der Kopfpfad enthält alle Linien (Leerfahrt dazwischen), die Zeit läuft über die Gesamtstrecke. Eine einzige Änderung in `stepStroke`.
- Getestet: `npm test` 20 bestanden (4 neue in `tests/printart.test.js`); Vorher/Nachher-Aufnahme mitten im Rahmenschritt (Reihenfolge 5): Strich nur noch dort, wo der Kopf war; ein Doughnut-Druck (ganze Seite mit Ranken) lief ohne Fehler durch. Exe neu gebaut.

## 2026-11-29 – Texturen freigeben, Kopierfehler melden (Claude, Patch `p14a.py`)
- Behoben: Alte Seiten gaben ihre zwei Grafik-Texturen nie frei (Grafikspeicher wuchs mit jeder Seite, gemessen: +2 Texturen pro Seite). Neu `scene.releasePage(page)`, aufgerufen im Papiervorschub (`feedPage`) für die Seite, die vom Streifen fällt. Gleichzeitig wird die Seite aus `cellOf` entfernt, das sie bisher samt ihrer beiden großen Leinwände im Arbeitsspeicher festhielt.
- Eigene Bilder und Rahmen hinzufügen: Konnte eine Datei nicht kopiert werden, erscheint jetzt eine Meldung (vorher still verschluckt).
- Anlass: Fehlerbericht von Qwen (Web-App, nur lesend). Von zehn Funden bestätigt: Nr. 1 (gemessen), Nr. 3, 5, 6 (klein); widerlegt: Nr. 2, 4, 7 (Vorschlag schädlich), 8, 9 kein Handlungsbedarf, Nr. 10 bekannt (F6). Siehe `KNOWN_ISSUES.md`.
- Neu: `tools/texturetest.js` (Textur-Zähler im laufenden Programm). Getestet: `npm test` 16 bestanden; `tools/texturetest.js 40`: Texturen 15 → 20 und danach gleichbleibend (vorher stetig wachsend); `tools/gametest.js` 11 Prüfungen bestanden. Exe neu gebaut.

## 2026-11-29 – Einstellungs-Tabs und Blöcke (Codex)
- SpeedPrint-Einstellungen in eigene Tabs und verschiebbare, umbenennbare, einklappbare Blöcke aufgeteilt; Tab-Anordnung, Blockgröße und Schriftgröße werden gespeichert. Bestehende Bedienelemente bleiben erhalten.
- Einstellungsseite wird nun aus lokalen Vorlagen erzeugt. Windows-Build am normalen EXE-Pfad aktualisiert; 16 automatisierte Tests sowie Tab-, Verschiebe- und Speichertest mit isolierten Daten bestanden.

## 2026-11-29 – Gemeinsame Übergabe für Codex und Claude Code

- `AGENTS.md`, `CLAUDE.md` und `HANDOFF.md` eingerichtet. Beide Assistenten sollen den Projektstand zu Beginn selbstständig lesen und Änderungen sowie Builds für die Übergabe dokumentieren.
- Keine Spieländerung, kein Build und kein Test in dieser Dokumentationsarbeit. Das gewünschte Tab- und Blocksystem ist noch offen.

Bis 2026-11-29 gab es **kein Git** (gemessen), seit dem Tag gibt es eines. Eine Versionsgeschichte gibt es nicht: `package.json` steht auf `0.1.0`, es gab nie eine zweite Version. Die Übersicht stützt sich auf Dateizeiten (Windows, lokale Uhr), die Patch-Skripte in `tools/patches/` (`p4`–`p13a`) und die Arbeitssitzungen. Daten sind Dateizeiten und können von echten Arbeitstagen abweichen. Neueste zuerst.

## Aktueller Zustand (Startpunkt)
- Version: `0.1.0` (`package.json`).
- Letzter Stand der Dateien: 2026-11-23 (`src/game.js`, `main.js`, `lib/*`, `tests/main.test.js`); Dokumentation: 2026-11-29.
- Letzter Commit beim Schreiben dieser Zeile: `170a783` „Doku: Repository, Lizenz und Git-Hinweise ergänzt“ (2026-11-29), Branch `main`, auf GitHub gepusht: https://github.com/mekidos/SpeedPrint_android (öffentlich). Davor `fed3cc3` (MIT-Lizenz) und `abe1d65` (erster Commit). Neuere Commits: `git log`.
- Teststand (2026-11-29, gemessen): `npm test` 16 bestanden, 0 fehlgeschlagen; `npm run bundle` Ergebnis identisch mit `game.bundle.js` (1.550.256 Byte); Syntaxprüfung mit `node --check` ohne Fehler. Warteschlangentest `tools/gametest.js`: 11 Prüfungen am 2026-11-23 bestanden (heute nicht erneut).
- Exe: `dist\SpeedPrintLive-win32-x64\SpeedPrintLive.exe`, am 2026-11-23 gebaut; `app.asar` war mit dem Quellstand bytegleich (damals geprüft). Echte TikTok-Verbindung und Bedienung der Einstellungsoberfläche per Hand: nicht geprüft.

## 2026-11-29 – Dokumentation, Git, GitHub, Lizenz
- Neue Dokumente: `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `RUNBOOK.md`, `DECISIONS.md`, `KNOWN_ISSUES.md`, `CHANGELOG.md`. Programmcode unverändert.
- `git init`, `.gitignore` (`node_modules`, `dist`, `stats`, `preview`, `*.tmp`, `*.corrupt-*`), erster Commit `abe1d65` (63 Dateien). Autor auf `mekidos <mekidos@users.noreply.github.com>` gesetzt, damit keine private E-Mail im Verlauf steht.
- Öffentliches GitHub-Repository `mekidos/SpeedPrint_android` angelegt (`gh repo create`), `main` gepusht.
- Commit `170a783`: Dokumente um Repository-, Lizenz- und Git-Hinweise ergänzt.
- `LICENSE` (MIT, Copyright 2026 mekidos) ergänzt, Commit `fed3cc3`, gepusht; `KNOWN_ISSUES.md` Punkt V3 als erledigt markiert.

## 2026-11-23 – Prüfbericht-Reparaturen (Patch `p13a.py`, `lib/`, `tests/`)
Grundlage: `SpeedPrint-Live-Claude-Code.md` (acht Befunde).
- Chat-Druck bleibt, wenn eine weitere Rose keinen neuen Druck auslöst; Ersetzen erst nach dem Einreihen (`onGift`).
- Zuschauer „belegt“ während Bildabruf, Warteschlange und Druck (`preparing`, `current`, `isBusy`).
- Verbindungsversuche mit Nummer; abgebrochene Versuche werden geschlossen (`lib/chat.js`).
- Stream-Kennung `sid` an Ereignissen; Buchung im Ursprungsstream; Streamwechsel verwirft Chat-Drucke, Geschenke bleiben (`startNewStream`).
- Alle JSON-Dateien atomar mit `.bak` und `.corrupt-…` (`lib/store.js`); `main.js` nutzt sie für `config.json`, `frames.json`, `seen.json`, Statistik.
- Echte Sitzung wird bei erfolgreicher Verbindung gespeichert; Statistik-Anzeige ersetzt den gespeicherten Eintrag der laufenden Sitzung; „gesehen“ in zwei Schritten (`seen:first`/`seen:mark`) mit begrenztem Schreibabstand und Sicherung beim Beenden.
- Neu: `lib/store.js`, `lib/stats.js`, `lib/chat.js`, `lib/seen.js`, `tests/main.test.js` (16 Tests), `tools/gametest.js`, `package-lock.json`, Skript `npm test`, Umgebungsvariable `SP_USERDATA`, Debug-Hilfen `__sp.q`, `__sp.hold`, `__sp.startNewStream`.
- Exe neu gebaut.

## 2026-11-17 (später Vormittag) – Papierlücke, Rahmen (Patches `p12a.py`, `p12b.py`)
- Papierstreifen endlos: Pfad 9 Einheiten hinter der Front, fünfter leerer Slot; keine Lücke und kein „Aufpoppen“ beim Vorschub.
- Kabel am Druckkopf entfernt, Arbeitslampe größer und heller.
- Eigene Rahmen: Schalter „Eigene Rahmen drucken“, Namensoption, Liste mit Haken, Editor mit Kreis-Ausschnitt und Druckgröße (`layoutFrame`, IPC `frames:*`, `userData\frames`).

## 2026-11-17 (Vormittag) – Gesamtbild, Metall-Look, Collage, eigene Bilder (Patches `p11a`–`p11d`)
- Stempel erscheinen erst beim Aufschlag (Position 0.5 im Schritt, `stepEvent`); Ornamente druckt der Kopf (`stepPop` = Raster).
- Gesamtbild per Kamera verschiebbar/zoombar („Gesamtbild“-Regler, in Presets gespeichert); Messingrahmen des Schachts geschlossen.
- Metall-Optik (Chrom, gebürstetes Alu), realistischerer Druckkopf mit Lampe.
- Optionale Collage-Anordnung (`collageCells`, `layoutTilted`), eigene Test-Profilbilder (`own:*`).

## 2026-11-17 (Nacht bis Vormittag) – Besucher, Fehler, Schacht (Patches `p10a`–`p10d`)
- Besucher auf Katze, UFO, Schmetterling reduziert; Druckerfehler und Tintenauffüllen schaltbar; Kopf-Stempel entfernt, nur rechte Stempeleinheit; Kamin durch Schacht-Ansicht ersetzbar; Papierkurve (`BEND_R`).
- Reparatur: Muster ohne Druckkopf (Zeitbild), Stempeleinheit „pompöser“ (Lack/Gold, Zahnrad, Feder).

## 2026-11-17 (Nacht, ca. 00:00–03:00) – Grundspiel (Patches `p4`–`p9`, Module `deluxe`, `audio`, `layout`, `hud`)
- Dateizeiten: `src/clock.js` 2026-11-16 23:55, `game.html` 23:56, `README.md` 00:19 (2026-11-17); `tools/cdp.js`, `restart.sh`, `variants.js` 00:09–00:17.
- Sechs Druckköpfe, fünf Reihenfolgen, Deluxe-Seiten (zehn Designs), Tinte, Papierstau, Feuer, Ton, frei verschiebbare Einblendungen, Presets, Prüfskripte (`tools/tour.js`, `tools/sheet.py`).
- Genauer Verlauf: **nicht rekonstruierbar** (keine Historie).

## Lücken und Hinweise
- Es gibt keine Versionsnummern außer `0.1.0` und keine Git-Tags.
- Vor dem 2026-11-16 23:55 gibt es keine Spuren (Projektordner älteren Datums sind andere Apps).
- Ob die World-Rise-Einstellungen beim ersten Start übernommen wurden (`importOldConfig`), ist nicht festgehalten.
