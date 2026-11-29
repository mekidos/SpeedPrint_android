# SpeedPrint Live – gemeinsame Übergabe

Stand: 30.11.2026 · Claude · Strich ohne Druckkopf behoben (`stepStroke` mit mehreren Linien)

- Geändert: `src/printart.js` (`strokeTimeline`, `stepStroke`), `tests/printart.test.js` (neu), `tools/patches/p15a.py`. Windows-Build neu gebaut.
- Ursache: mehrere Linien in einem Schritt hatten dieselben Zeiten, der Kopf folgte nur der ersten. Betroffen: Druckreihenfolge 5 und Ranken auf ganzseitigen Drucken.
- Geprüft: `npm test` 20 bestanden; Aufnahme mitten im Rahmenschritt vorher/nachher; Doughnut-Druck ohne Fehler. Nicht einzeln angesehen: Ranken mitten im Schritt.

--- Davor (Claude, 29.11.) ---

Stand: 29.11.2026 · Claude · Speicherleck behoben (Texturen), Kopierfehler gemeldet; Qwen-Fehlerbericht geprüft

- Neuester Stand des Codes: Commit nach `1e8ef0c`. Der Windows-Build unter `dist/SpeedPrintLive-win32-x64/SpeedPrintLive.exe` ist neu gebaut (enthält Codex' Tabs und diese Änderungen).
- Geändert: `src/scene.js` (`releasePage`), `src/game.js` (`feedPage` ruft es auf, `cellOf` wird bereinigt), `main.js` (`warnUser`, Meldung bei Kopierfehlern). Neu `tools/texturetest.js`, `tools/patches/p14a.py`.
- Geprüft: `npm test` 16 bestanden; `tools/texturetest.js 40` (Texturen steigen nur bis 20 und bleiben dann); `tools/gametest.js` 11 bestanden. Nicht geprüft: die Meldung bei Kopierfehlern in der Oberfläche; Dauerbetrieb über Stunden.
- Qwen (Web-App) kann nur lesen: Funde kommen als Text, werden hier geprüft (Ergebnis in `KNOWN_ISSUES.md`).

--- Frühere Übergabe (Codex) ---

Stand: 29.11.2026 · Codex · Tab- und Blocksystem eingebaut

- Nutzer wünschte World-Rise-artige Tabs und Blöcke für die vorhandenen SpeedPrint-Einstellungen; keine World-Rise-Einstellungen wurden übernommen. Standardtabs: Start, Test und Bots, Ton und Video, Ansicht und 1. Neue Tabs, Umbenennen (Tab per Doppelklick), Ziehen von Blöcken auf Tabs oder andere Blöcke, Reihenfolge, Auf-/Zuklappen, Blockbreite, Höhe und Textgröße sind vorhanden. Höhen-Griff doppelklicken setzt die Höhe zurück.
- `settings-layout.js`, `settings-layout.css`; `control.js` ersetzt die frühere Panel-Anordnung; `tools/control_head.html`, `tools/control_body.html`, `tools/patches/mkctl.py` erzeugen `control.html` lokal. Konfiguration unter `settingsWorkspace`; vorherige `panelOrder` wird bei erstmaliger Übernahme berücksichtigt. `RUNBOOK.md` angepasst.
- `npm test`: 16 bestanden. `node --check` für die geänderten Skripte bestanden. Getestet mit getrenntem `SP_USERDATA`: eigener Tab angelegt, Block verschoben, Einstellungen gespeichert und nach Neustart wiederhergestellt. Das fertige Paket wurde mit getrennten Daten gestartet und derselbe Anlege-/Verschiebetest ausgeführt. Eine vollständige Sicht- und Funktionserprobung aller Einstellungen und eines echten TikTok-LIVEs steht noch aus.
- Neuer Windows-Build installiert unter `dist/SpeedPrintLive-win32-x64/SpeedPrintLive.exe`; vorherige Version gesichert unter `dist/SpeedPrintLive-backup-20261129-100309`. Kein Commit/Push. Tests nutzten eigene Testprozesse; keine Nutzerdaten oder World-Rise-Dateien absichtlich verändert.
- Zusammenarbeit: `AGENTS.md` und `CLAUDE.md` verpflichten beide Assistenten, Übergabe und aktuellen Changelog zu lesen und nach Änderungen/Builds zu aktualisieren. Für neue Änderungen gilt das Codewort „Bau“, sofern der Nutzer nichts anderes ausdrücklich anweist; Commit/Push nur auf ausdrückliche Anweisung.
