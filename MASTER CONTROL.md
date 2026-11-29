# MASTER CONTROL – Logbuch für Claude Code, Codex und Qwen

Projekt: SpeedPrint Live (Windows-App, Electron + Three.js). Repository: https://github.com/mekidos/SpeedPrint_android (öffentlich, Branch `main`).
Drei KI-Agenten arbeiten abwechselnd an diesem Programm. Diese Datei ist das gemeinsame Logbuch: Wer etwas ändert, schreibt es hier auf. Das stabile Wissen steht in `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `RUNBOOK.md`, `DECISIONS.md`, `KNOWN_ISSUES.md`. Die Wahrheit über den Code ist immer `git log`; diese Datei ist die Erklärung dazu.

**In dieser Datei dürfen keine Zugangsdaten, Schlüssel oder privaten Daten stehen (das Repository ist öffentlich).**

## Regeln für alle drei Agenten

1. **Vor der Arbeit**
   - Im Projektordner `git pull`, `git log -5 --oneline`, `git status`.
   - Diese Datei ganz lesen, danach `HANDOFF.md` (Übergabe, falls vorhanden), den neuesten Abschnitt in `CHANGELOG.md`, `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `KNOWN_ISSUES.md`.
   - `git status` zeigt auch **nicht eingecheckte Änderungen eines anderen Agenten**. Nicht überschreiben, nicht zurücksetzen. Dateien, die schon existieren, vor dem Schreiben lesen.
   - Steht unten bei „Aktiv“ ein anderer Agent, nicht weiterarbeiten, sondern den Nutzer fragen.
   - Eigene Zeile bei „Aktiv“ eintragen: `Aktiv: <agent> seit <Datum Uhrzeit>`.
2. **Während der Arbeit**
   - Nur ändern, was der Nutzer verlangt. Andere Fehler gehören in `KNOWN_ISSUES.md`, nicht in den Code.
   - `..\chatflap\` und `..\worldrise\` nie anfassen.
   - Fenstertitel „SpeedPrint Live Game“ und „SpeedPrint Live Settings“ nie ändern.
   - Spiel-Texte Englisch, Einstellungsfenster Deutsch.
   - Erzeugte Dateien nie von Hand ändern oder mischen: `game.bundle.js` (`npm run bundle`) und `control.html` (aus `tools/control_body.html`, siehe `RUNBOOK.md`). Bei Konflikten neu erzeugen.
   - Dateien nur über `lib/store.js` schreiben; Tests nie mit den echten Nutzerdaten (Umgebungsvariable `SP_USERDATA`, siehe `RUNBOOK.md`).
3. **Nach der Arbeit (Pflicht)**
   - `npm test` ausführen, Ergebnis ehrlich eintragen, auch bei Fehlern.
   - Unten oben im Abschnitt „Einträge“ einen **neuen** Eintrag anlegen. Alte Einträge nie bearbeiten oder löschen.
   - `HANDOFF.md` (Übergabe) und den Abschnitt in `CHANGELOG.md` mit aktualisieren, wenn gebaut oder das Programm geändert wurde.
   - „Aktiv“-Zeile entfernen.
   - Passen Dokumentationsdateien durch die Änderung nicht mehr, anpassen.
   - Commit und Push nur auf ausdrückliche Anweisung des Nutzers. Commit-Text beginnt mit `[claude]`, `[codex]` oder `[qwen]`. Autor: `mekidos <mekidos@users.noreply.github.com>`. Commit-Text endet mit der Attributionszeile des jeweiligen Werkzeugs, falls es eine verlangt.
   - Der Nutzer entscheidet, wann gebaut wird (Codewort „Bau“): vorher nichts einbauen, bauen oder committen.

## Vorlage für einen Eintrag

```
## <Datum Uhrzeit> – <claude | codex | qwen>
- Was geändert: ...
- Dateien: ...
- Getestet: ... (was ausgeführt wurde, Ergebnis; was NICHT geprüft wurde)
- Offen / Hinweis für den Nächsten: ...
- Commit: <Hash oder „nicht committet“>
```

## Aktiv

Niemand.

## Einträge (neueste oben)

## 2026-11-30 – claude
- Was geändert: Fehler „Strich erscheint auf der Gegenseite ohne Druckkopf“ behoben. Ursache: `stepStroke(page, [a, b], …)` gab beiden Linien dieselben Zeitwerte, der Kopf folgte nur `lines[0]`. Neu `strokeTimeline()` (Linien nacheinander, Kopfpfad über alle, Zeit = zurückgelegte Strecke / Gesamtstrecke). Betrifft Druckreihenfolge 5 (Rahmen, innerer Rahmen) und `ornateSteps` (Ranken, Schnörkel) auf ganzen Seiten.
- Dateien: `src/printart.js`, `game.bundle.js` (erzeugt), `tests/printart.test.js` (neu), `tools/patches/p15a.py`, `CHANGELOG.md`, `KNOWN_ISSUES.md`, `ARCHITECTURE.md`, `PROJECT_CONTEXT.md`, `RUNBOOK.md`, `HANDOFF.md`.
- Getestet: `npm test` 20 bestanden (4 neue). Aufnahme mitten im Rahmenschritt (Reihenfolge 5) vorher/nachher: Gegenstrich weg. Doughnut-Druck (ganze Seite) ohne Fehler. Nicht einzeln angesehen: die Ranken mitten im Schritt; die übrigen Reihenfolgen 1–4 nicht mit Bildern.
- Offen / Hinweis für den Nächsten: Der Fehlerbericht kam als Text mit Vermutungen; Hypothesen B und C (Zeit nach Position, Schattierer `0.999`) waren falsch, die Ursache lag in `stepStroke`. Nutzer soll weiter beobachten, ob noch etwas „aus dem Nichts“ erscheint.
- Commit: siehe `git log` (`[claude]`).

## 2026-11-29 – claude
- Was geändert: Fehler aus dem Qwen-Bericht geprüft (10 Funde; Urteile in `KNOWN_ISSUES.md`). Behoben: (1) Grafik-Texturen und Arbeitsspeicher alter Seiten wurden nie freigegeben: `scene.releasePage()` in `src/scene.js`, Aufruf und Bereinigung von `cellOf` in `feedPage` (`src/game.js`); (3) Meldung, wenn Bilder/Rahmen nicht kopiert werden konnten (`main.js`, `warnUser`).
- Dateien: `src/scene.js`, `src/game.js`, `main.js`, `game.bundle.js` (erzeugt), `tools/texturetest.js`, `tools/patches/p14a.py`, `KNOWN_ISSUES.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, `HANDOFF.md`.
- Getestet: `npm test` 16 bestanden; `node tools/texturetest.js 40`: Texturen 15 → 20, danach gleichbleibend (vorher +2 pro Seite, gemessen); `node tools/gametest.js` 11 bestanden. Exe neu gebaut. Nicht geprüft: Meldung bei Kopierfehlern in der echten Oberfläche; Verhalten über Stunden.
- Offen / Hinweis für den Nächsten: Qwen-Funde 5, 6, 9 bewusst nicht behoben (klein). Qwen kann in der Web-App nur lesen und nichts testen: Funde immer gegen den Code prüfen (zwei von zehn waren falsch, einer hätte Schaden angerichtet).
- Commit: siehe `git log` (`[claude]`).

## 2026-11-29 – claude (Commit der Codex-Arbeit)
- Was geändert: Die nicht eingecheckte Arbeit von Codex (Einstellungs-Tabs und -Blöcke: `settings-layout.js`, `settings-layout.css`, `tools/control_head.html`, `control.js`, `control.html`, `tools/patches/mkctl.py`, `HANDOFF.md`, `CHANGELOG.md`, `RUNBOOK.md`) wurde auf Anweisung des Nutzers eingecheckt. Inhaltlich nichts verändert.
- Getestet: `npm test` 16 bestanden; `node --check` für `control.js` und `settings-layout.js` ohne Fehler. Die Oberfläche selbst wurde von mir nicht bedient.
- Offen / Hinweis für den Nächsten: Der Eintrag von Codex unten nennt „nicht committet“. Er ist seit Commit `776c6ee` überholt.
- Commit: `776c6ee` (Autor-Präfix `[codex]`, eingecheckt von Claude).

## 2026-11-29 – claude (Korrektur)
- Was geändert: Beim Anlegen dieser Datei, von `CLAUDE.md` und `AGENTS.md` habe ich **bereits vorhandene Dateien von Codex versehentlich überschrieben** (sie lagen nicht in Git, der alte Wortlaut ist weg). Wiederhergestellt aus `HANDOFF.md`/`CHANGELOG.md`: Pflicht, Übergabe und Changelog zu lesen und nach Änderungen/Builds zu aktualisieren; Codewort „Bau“; Commit/Push nur auf ausdrückliche Anweisung. Ob in der alten `MASTER CONTROL.md` weitere Einträge standen, ist unbekannt.
- Dateien: `MASTER CONTROL.md`, `CLAUDE.md`, `AGENTS.md`.
- Getestet: nichts am Programm geändert. Nicht committet wurden die nicht eingecheckten Änderungen von Codex (`control.js`, `control.html`, `tools/patches/mkctl.py`, `tools/control_head.html`, `settings-layout.js`, `settings-layout.css`, `HANDOFF.md`, `CHANGELOG.md`, `RUNBOOK.md`).
- Offen / Hinweis für den Nächsten: Codex bitte prüfen, ob in der überschriebenen Fassung etwas fehlt, und es unten als eigenen Eintrag ergänzen. Es lief gleichzeitig ein zweiter Agent im Ordner: künftig nur nacheinander arbeiten (Zeile „Aktiv“).
- Commit: siehe `git log`.

## 2026-11-29 – codex (rekonstruiert aus `HANDOFF.md` und `CHANGELOG.md`, nicht von Codex selbst hier eingetragen)
- Was geändert: Einstellungsfenster mit Tabs und Blöcken (Standardtabs Start, Test und Bots, Ton und Video, Ansicht; neue Tabs, Umbenennen, Blöcke ziehen, auf-/zuklappen, Breite/Höhe/Textgröße). Neu: `settings-layout.js`, `settings-layout.css`, `tools/control_head.html`; `control.js`, `tools/control_body.html`, `tools/patches/mkctl.py` angepasst (`control.html` wird jetzt ohne World Rise erzeugt); Konfiguration `settingsWorkspace`; `RUNBOOK.md` angepasst. `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md` eingerichtet.
- Getestet (laut Codex): `npm test` 16 bestanden; Tab-/Verschiebetest mit eigenem `SP_USERDATA` und mit gepacktem Programm. Offen laut Codex: vollständige Sicht- und Funktionsprüfung aller Einstellungen, echter TikTok-LIVE.
- Hinweis: Neuer Build unter `dist/SpeedPrintLive-win32-x64/SpeedPrintLive.exe`, Vorversion unter `dist/SpeedPrintLive-backup-20261129-100309`. Zum Stand dieses Eintrags **nicht committet**.
- Commit: nicht committet.

## 2026-11-29 – claude
- Was geändert: Einführung dieser Datei und der Hinweiszeilen in `CLAUDE.md`, `AGENTS.md`, `QWEN.md`. Davor am selben Tag: Dokumentation (`PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `RUNBOOK.md`, `DECISIONS.md`, `KNOWN_ISSUES.md`, `CHANGELOG.md`), Git-Repository angelegt, öffentliches GitHub-Repository `mekidos/SpeedPrint_android`, MIT-`LICENSE`. Programmcode wurde dabei nicht geändert.
- Dateien: `MASTER CONTROL.md`, `CLAUDE.md`, `AGENTS.md`, `QWEN.md` (neu); `PROJECT_CONTEXT.md`, `CHANGELOG.md` (Verweis auf diese Datei).
- Getestet: `npm test` am 2026-11-29: 16 bestanden, 0 fehlgeschlagen (vor dieser Änderung; Programmcode seither unverändert). Nicht geprüft: ob Codex und Qwen die Hinweiszeilen in `AGENTS.md`/`QWEN.md` tatsächlich beachten (hängt vom jeweiligen Werkzeug ab).
- Offen / Hinweis für den Nächsten: Stand des Programms und frühere Änderungen stehen in `CHANGELOG.md` (letzte Programmänderungen am 2026-11-23: Reparaturen nach dem Prüfbericht, `lib/`, `tests/`). Offene Probleme: `KNOWN_ISSUES.md`. Die Einstellungsoberfläche und eine echte TikTok-Verbindung wurden nie von Hand geprüft.
- Commit: siehe `git log` (Commit-Text beginnt mit `[claude]`).
