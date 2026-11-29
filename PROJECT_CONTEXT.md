# PROJECT_CONTEXT – SpeedPrint Live

Stand: 2026-11-29. Ordner: `D:\.CODEX NEU APPS\Android Apps\TIK TOK LIVE GAME\speedprint`.
Kennzeichnung: **gemessen** = ausgeführt/beobachtet, **gelesen** = aus dem Code gelesen, nicht ausgelöst, **unbekannt** = nicht prüfbar. **ANNAHME** und **OFFEN** sind ausdrücklich so markiert.

> Der übergeordnete Ordner `TIK TOK LIVE GAME` enthält mehrere Apps (`speedprint`, `worldrise`, `worldrise-android`, `chatflap`, `VibeVoice`). Dieses Dokument gilt **nur für `speedprint`** (ANNAHME: gemeint ist diese App, weil die ganze Arbeitssitzung daran lief). `worldrise\` und `chatflap\` dürfen nicht verändert werden (Regel des Nutzers).

## Kurzbeschreibung
SpeedPrint Live ist ein Windows-Desktop-Spiel (Electron + Three.js) für TikTok LIVE. Ein 3D-Drucker druckt Profilbilder von Zuschauern aus dem Chat auf Endlospapier. Das Spielfenster wird von TikTok LIVE Studio aufgenommen. Ein zweites Fenster dient als Einstellungsfenster.

## Was die App konkret tut (gelesen aus `src/game.js`, `main.js`)
- Die erste Chat-Nachricht eines Zuschauers erzeugt einen Druckauftrag (Profilbild + Name). Spätere Nachrichten desselben Zuschauers erzeugen einen Wiederholungsdruck (`again`-Warteschlange), solange er nicht schon wartet oder gerade gedruckt wird.
- Geschenke haben Vorrang (Warteschlange `gifts`): Rose (< 30 Münzen) = kleiner Druck beim ersten Geschenk und danach bei 20, 40, 60 … Rosen pro Zuschauer; Doughnut (≥ 30) = ganze Seite; Hand Heart (≥ 100) = Deluxe-Seite mit zehn Designs (`src/deluxe.js`).
- Vier kleine Drucke pro Seite (Raster 2×2) oder Collage (3 Drucke, einer größer oben, zwei leicht gedreht darunter).
- Sechs Druckkopf-Arten, fünf Druckreihenfolgen (Varianten), Tintenstand mit Nachfüllen per Chat-Wort „FILL“, Papierstau mit „FIX“, optionale Fehlfunktionen (Fehldruck, Loch, Klecks, Feuer, Papierfeuer …), drei Besucher (Katze, UFO, Schmetterling), Stempeleinheit (NEW, Herz-Siegel, Geschenk-Stempel), eigene Rahmen-Bilder mit Ausschnitt für das Profilbild, eigene Test-Profilbilder, Musik, Video unten, Statistik pro Stream.
- Zuschauer-Tempo: Likes beschleunigen den Druck (`heat`, Faktor 1…3), nach `coolSec` Sekunden ohne Likes sinkt es wieder.

## Zielgruppe
Eine Person (der Nutzer), die das Spiel in einem TikTok LIVE zeigt (gelesen: `README.md`, Fensterformat 9:16 in `main.js`).

## Repository und Lizenz
- GitHub: https://github.com/mekidos/SpeedPrint_android (**öffentlich**, Branch `main`, Remote `origin`, angelegt am 2026-11-29 mit `gh repo create`). Das Git-Repository liegt im Ordner `speedprint` (nicht im übergeordneten Ordner).
- Commits (Stand beim Schreiben): `abe1d65` (Stand mit Dokumentation), `fed3cc3` (MIT-Lizenz), `170a783` (Doku-Ergänzung); neuere siehe `git log`. Autor der Commits: `mekidos <mekidos@users.noreply.github.com>` (GitHub-Noreply-Adresse; keine private E-Mail im Verlauf).
- Lizenz: MIT, Datei `LICENSE` (Copyright 2026 mekidos).
- Nicht im Repository (`.gitignore`): `node_modules/`, `dist/`, `stats/`, `preview/`, `*.tmp`, `*.corrupt-*`. `game.bundle.js` ist eingecheckt.
- Öffentlich bedeutet: Der Code ist für alle lesbar. Es stehen keine Schlüssel, Passwörter oder Benutzerpfade im Repository (geprüft mit `git grep` am 2026-11-29).
- Der Repository-Name enthält „android“, die App ist aber die Windows-Desktop-App (OFFEN: Absicht des Namens).
- Projektregel des Nutzers: Commit/Push nur auf ausdrückliche Anweisung.

## Tech-Stack
| Bereich | Technik | Beleg |
|---|---|---|
| Laufzeit | Electron ^45.3.2 (installiert in `node_modules`), Node v24.18.0 (gemessen) | `package.json` |
| 3D | three ^0.187.0 | `package.json`, `src/scene.js` |
| TikTok | tiktok-live-connector ^2.5.0 (`TikTokLiveConnection`) | `main.js`, `lib/chat.js` |
| Bündeln | esbuild ^0.28.2, IIFE-Bundle `game.bundle.js` | Skript `bundle` |
| Paketieren | @electron/packager ^20.3.0 → `dist\SpeedPrintLive-win32-x64\SpeedPrintLive.exe` (Daten in `resources\app.asar`) | Skript `pack` |
| Tests | `node:test` (eingebaut), eigene CDP-Skripte in `tools\` | `package.json`, `tests/`, `tools/` |
| Sprache | JavaScript (ES-Module in `src/`, CommonJS in `main.js`, `preload.js`, `lib/`, `control.js` als normales Skript) | gelesen |
| Sprachen der Oberfläche | Spiel: Englisch; Einstellungsfenster: Deutsch | gelesen, Nutzerregel |

## Einstiegspunkte
| Einstieg | Datei | Rolle |
|---|---|---|
| Hauptprozess | `main.js` (`package.json` → `main`) | Fenster, IPC, Dateien, Chat, Statistik |
| Spielfenster | `game.html` → `game.bundle.js` (aus `src/game.js`) | 3D-Szene, Druckablauf, HUD, Ton |
| Einstellungsfenster | `control.html` + `control.js` | Einstellungen, Test-Knöpfe, Chat-Verbindung, Statistik |
| Preload (beide Fenster) | `preload.js` | `window.api` über `contextBridge` |
| Testeinstieg | `npm test` → `tests/main.test.js` | Node-Tests der Dateien in `lib/` |
| Debug-Einstieg | `window.__sp` im Spielfenster (`src/game.js` ganz unten) | nur für Tests/CDP |
| Hilfsskripte | `tools/*.js`, `tools/restart.sh`, `tools/sheet.py` | Screenshots, Warteschlangentest |

Fenstertitel **dürfen nie geändert werden**: „SpeedPrint Live Game“ (TikTok LIVE Studio erkennt das Fenster daran) und „SpeedPrint Live Settings“ (Nutzerregel; `main.js` unterdrückt `page-title-updated`).

## Wichtigste Ordner und Dateien
| Pfad | Inhalt |
|---|---|
| `main.js` | Hauptprozess (262 Zeilen) |
| `lib/store.js, stats.js, chat.js, seen.js` | Speicherung, Statistik, TikTok-Verbindung, „gesehene“ Zuschauer (ohne Electron testbar) |
| `src/game.js` | Spielsteuerung (597 Zeilen) |
| `src/scene.js` | 3D-Szene: Drucker, Papier, Tisch, Schacht (810 Zeilen) |
| `src/printart.js` | Was auf dem Papier landet: Ink-/Zeitbild, Layouts (587 Zeilen) |
| `src/deluxe.js, mishaps.js, visitors.js` | Deluxe-Seiten, Druckfehler, Besucher |
| `src/hud.js, layout.js, audio.js, clock.js` | Einblendungen, frei verschiebbare Einblendungen, Ton, anhaltbare Uhr |
| `control.js`, `tools/control_body.html` → `control.html` | Einstellungsfenster (`control.html` wird **erzeugt**, siehe ARCHITECTURE) |
| `tests/main.test.js`, `tests/printart.test.js` | 20 Tests (16 + 4) |
| `tools/` | Prüfwerkzeuge; `tools/patches/` = historische Einmal-Änderungsskripte (nicht wiederholbar) |
| `preview/` | Screenshots der Entwicklung (nicht im Paket) |
| `dist/` | Build-Ausgabe (nicht im Paket) |
| `game.bundle.js` | **Erzeugte** Datei (1.550.256 Byte, gemessen); nie von Hand ändern |

## Worauf bei Änderungen zu achten ist
1. **Keine Magie beim Drucken** (Nutzerregel): Alles auf dem Papier muss vom Druckkopf bzw. der Stempeleinheit erzeugt werden. Das Zeitbild (`page.time`) bestimmt, wann ein Pixel sichtbar wird. Wer neue Elemente zeichnet, muss sie über `stepStroke`/`stepPixels`/`stepRaster`/`stepEvent` in `src/printart.js` erzeugen und die Schritt-ID/Position setzen. Ein Stempel hat Position 0.5 im Schritt und erscheint erst im Aufschlag (`stampDown`).
2. **`src/clock.js` muss der erste Import in `src/game.js` bleiben**: ersetzt `performance.now` und `window.setTimeout`, damit „Pause“ alles anhält.
3. **Nach jeder Änderung an `src/`** `npm run bundle` ausführen (`game.html` lädt `game.bundle.js`, nicht `src/`).
4. **Nach jeder Änderung an `tools/control_body.html`** `control.html` neu erzeugen (siehe RUNBOOK). `control.html` direkt zu bearbeiten wird beim nächsten Erzeugen überschrieben.
5. **Wirkungen auf die Warteschlange** immer mit `node tools/gametest.js` prüfen (Konkurrenz-Fälle: Rosen, doppelte Nachrichten, Streamwechsel).
6. **Dateien schreiben** nur über `lib/store.js` (`writeJson`), nie direkt mit `fs.writeFileSync` auf die Zieldatei.
7. **Tests nie mit den echten Nutzerdaten** laufen lassen: Umgebungsvariable `SP_USERDATA` auf einen Wegwerf-Ordner setzen (siehe RUNBOOK).
8. Zweisprachigkeit beibehalten: Spielfenster Englisch, Einstellungsfenster Deutsch.
9. Ein Stand-Exe, das noch läuft, hält die Einzelinstanz-Sperre. Vor Tests `SpeedPrintLive.exe` und `electron.exe` beenden (gemessen: sonst beendet sich der zweite Start sofort).
10. Projektregel des Nutzers (Auto-Memory, Stand 2026-11-22): nichts einbauen, bauen oder committen, bevor er das Codewort „Bau“ schreibt. Der Stand dieser Sitzung wurde nach „Bau“ umgesetzt.

## Stabil zu haltende Bereiche
- `lib/store.js` (atomares Schreiben, Sicherung): alle Konfigurations-, Rahmen-, Gesehen- und Statistikdateien hängen davon ab.
- Der Datenformat-Vertrag Ink-/Zeitbild in `src/printart.js` und der Schattierer in `src/scene.js` (`paperMaterial`, Schlüssel `paper3`).
- `preload.js` / `window.api`: wird von beiden Fenstern benutzt.
- Statistikdateien (`stats\YYYY-MM-DD.json`): Format wird von `lib/stats.js` gelesen und geschrieben.

## Am häufigsten geänderte Bereiche
Vor dem 2026-11-29 gab es **kein Git** (gemessen). Die Historie davor stützt sich auf Dateizeiten und `tools/patches/`. Seit 2026-11-29 gibt es ein Git-Repository mit zwei Commits (siehe Abschnitt „Repository und Lizenz“); echte Änderungshäufigkeit lässt sich erst mit künftigen Commits belegen.
- `src/scene.js`, `src/printart.js`, `src/game.js`, `control.js`, `tools/control_body.html` (Patches p4–p13a ändern sie immer wieder).
- Zuletzt geändert: `lib/*`, `main.js`, `preload.js`, `control.js`, `src/game.js`, `tests/` (2026-11-23).
