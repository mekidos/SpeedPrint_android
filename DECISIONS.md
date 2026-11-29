# DECISIONS – SpeedPrint Live

Stand: 2026-11-29. Bis 2026-11-29 gab es kein Git (jetzt ja, siehe D30); „belegt“ heißt: steht in einem Code-Kommentar, in `README.md`, in einem Test, in den Patch-Skripten oder wurde vom Nutzer in dieser Arbeit ausdrücklich verlangt. „Vermutet“ = Begründung nicht dokumentiert, nur erschlossen.

| Nr | Entscheidung | Begründung | Sicherheit | Folgen / Trade-offs |
|---|---|---|---|---|
| D1 | Electron + Three.js, zwei Fenster (Spiel + Einstellungen) | `README.md`: Spielfenster 9:16 wird von TikTok LIVE Studio aufgenommen; Einstellungen getrennt | belegt | Das Spielfenster bleibt frei von Bedienelementen; Kommunikation nur über IPC (`ctl`) |
| D2 | Fenstertitel „SpeedPrint Live Game“ und „SpeedPrint Live Settings“ nie ändern; `page-title-updated` wird unterdrückt | `main.js`-Kommentar „keep the title stable for LIVE Studio“; Nutzerregel | belegt | Titel dürfen weder im HTML noch im Code geändert werden |
| D3 | Originelles Design, keine Nachbildung fremder Streams/Logos | Nutzerregel zu Beginn der Arbeit | belegt (Nutzer) | Alle Texturen/Modelle sind eigene, prozedurale Erzeugnisse |
| D4 | Ink-Bild + Zeitbild je Seite; Pixel erscheinen nur, wenn der Kopf sie erreicht hat | Kopf von `src/printart.js` erklärt das Verfahren; Nutzer: „Alle Drucke müssen von dem Druckkopf erstellt werden … Keine Magie“ | belegt | Jedes neue Element braucht einen Druckschritt; Stempel haben Position 0.5 und erscheinen erst beim Aufschlag |
| D5 | Anhaltbare Uhr (`src/clock.js`) ersetzt `performance.now` und `setTimeout` | Kopfkommentar: „Pause“ stoppt alles | belegt | `clock.js` muss der erste Import sein; echte Zeit nur über `realNow` im Modul |
| D6 | Spiel englisch, Einstellungen deutsch | Nutzerregel | belegt (Nutzer) | Neue Texte folgen dieser Aufteilung |
| D7 | Profilbilder werden im Hauptprozess geladen (Hostliste, 400 KB, 6 s) | Kommentar in `main.js`: kein CORS im Spielfenster | belegt | Weitere Bildquellen brauchen eine Erweiterung von `AVATAR_HOSTS` |
| D8 | Mehrere Druckköpfe (6 Verfahren) und 5 Reihenfolgen | `METHODS` in `printart.js`, Kopfkommentar in `game.js` | belegt (Code) | Optionen `head`/`variant` mit „mix“ |
| D9 | Nur echte Streams werden gespeichert, Tests nur im Speicher | `main.js`-Altkommentar „Only what happens in a real TikTok LIVE is written to disk“, `lib/stats.js` | belegt | Test-Zuschauer verfälschen die Statistik nicht |
| D10 | Besucher nur Katze, UFO, Schmetterling; Frosch, Ente, Papierflieger, Fliege, Schnecke, Roboter, Konfettikanone, Maus entfernt | Nutzer verlangte die Entfernung (Anfrage A) | belegt (Nutzer) | `VISITORS` in `src/visitors.js` hat 3 Einträge |
| D11 | Druckerfehler als Ganzes schaltbar (`faultsOn`); Tinte unendlich schaltbar (`inkInfinite`) | Nutzerwunsch Anfrage A | belegt | Erzwungene Tests (`forceJam` usw.) laufen auch bei `faultsOn: false` |
| D12 | Nur die rechte Stempeleinheit stempelt; der Kopf fährt dabei immer nach links (`away = max(-140, s.x-400)`); Kopf-Stempel entfernt | Nutzerwunsch | belegt (Nutzer) | `stampDown` ist reine Armbewegung |
| D13 | Kamin/Feuer ersetzbar durch „Schacht“-Ansicht (Boden, Papier fällt in dunklen Schacht); Papierkurve mit `BEND_R = 0.3` | Nutzerwunsch (Lücke an der Tischkante) | belegt (Nutzer + Code) | `setFire(-1)` schaltet den Schacht ein; Klemmebene (`clip`) wird dann aufgehoben |
| D14 | „Gesamtbild“ verschiebbar über Kamera (`setViewOffset` + `zoom`), nicht über CSS | Nutzer: oberer TikTok-Bereich verdeckt das Bild; Kommentar in `scene.js` „moving never leaves an empty edge“ | belegt | Wert `layout.view` gehört zu den Presets |
| D15 | Papierstreifen: 5 Slots, Pfad 9 Einheiten hinter der Front | Nutzer meldete Lücke beim Vorschub (2026-11-17) | belegt (Nutzer + Code) | Größerer Pfad kostet nur Geometrie; das fünfte Blatt ist leer |
| D16 | Optionale Collage-Anordnung (1 groß + 2 gedreht), Raster bleibt Standard | Nutzerwunsch „als Option“ | belegt | Hilfsseite + Drehung (`layoutTilted`); `cap()` = 3 bei Collage |
| D17 | Eigene Rahmen als Ganzseiten-Druck mit Kreis-Ausschnitt; ein/ausschaltbar; zufällig unter den angehakten | Nutzer: Ausprobieren mit Schalter; Zufall und „ersetzt das Layout“ als Standard gewählt, weil der Nutzer beide Punkte offen ließ und „erstmal testen“ sagte | Ziel belegt; **Form „nur Kreis“ vermutet** | Quadrat/abgerundete Form fehlt; Rahmen haben keine Fehldrucke |
| D18 | Eigene Test-Profilbilder statt generierter (Schalter), je Zuschauer ein fester Treffer über Hash | Nutzerwunsch | belegt | Echte TikTok-Zuschauer behalten ihr Bild |
| D19 | Atomares Schreiben aller JSON-Dateien mit `.bak` und `.corrupt-<Zeit>` | Prüfbericht Befund 5 (`SpeedPrint-Live-Claude-Code.md`), Tests in `tests/main.test.js` | belegt | Alle Schreibzugriffe laufen über `lib/store.js`; es entstehen `.bak`-Dateien neben den Originalen |
| D20 | Logik aus `main.js` in `lib/` ausgelagert (Fabriken mit Einspeisung von `send`, `dir`, `Connection`) | Zweck „ohne Electron testen“ (Tests nutzen Attrappen) | **vermutet** (Begründung nicht schriftlich außer in den Tests) | Neue Hauptprozess-Logik gehört in `lib/` und braucht Tests |
| D21 | Jeder Verbindungsversuch bekommt eine Nummer; veraltete Versuche werden geschlossen und `cancelled` gemeldet | Prüfbericht Befund 3 | belegt | Die Oberfläche muss `r.cancelled` ignorieren |
| D22 | Ereignisse tragen die Stream-Kennung `sid`; Drucke werden dort gebucht, wo sie begannen | Prüfbericht Befund 4 | belegt | Ereignisse vor Abschluss der Verbindung (`sid = null`) zählen als Test |
| D23 | Beim Streamwechsel werden Chat-Drucke verworfen, **bezahlte Geschenkaufträge bleiben** | Prüfbericht: „kein bezahlter Auftrag, der unbemerkt verschwindet“; Entscheidung der konkreten Behandlung nach dem Bericht | Prinzip belegt, Umsetzung eigene Wahl | Alte Geschenke laufen im neuen Stream weiter (gebucht im alten) |
| D24 | Zuschauer gelten als „belegt“ (`preparing`, `current`, Warteschlangen) | Prüfbericht Befund 2 | belegt | Ein Wiederholungsdruck ist erst nach dem Ende des laufenden Drucks möglich |
| D25 | „Gesehen“ in zwei Schritten: `seen:first` schaut nur, `seen:mark` merkt nach erfolgreichem Druck; Schreiben alle 2 s, plus beim Beenden | Prüfbericht Befund 8 | belegt | NEW-Erkennung hängt nicht mehr vom Stempel-Schalter ab |
| D26 | Testdaten-Ordner per `SP_USERDATA` | Auftrag „getrennter Datenordner“ | belegt (Nutzer) | Einzige Umgebungsvariable des Projekts |
| D27 | Änderungen als einmalige Python-Patches in `tools/patches/` statt Git | zu der Zeit kein Git vorhanden; Muster `assert count == 1` stellt eindeutige Anker sicher | **vermutet** (Begründung nicht dokumentiert) | Patches sind nicht wiederholbar; Historie nur über Dateizeiten |
| D28 | `control.html` wird aus `tools/control_body.html` plus dem Kopf von `worldrise\control.html` erzeugt | `tools/patches/mkctl.py` | Mechanismus belegt, **Grund vermutet** (gemeinsames Aussehen mit World Rise) | Abhängigkeit vom Nachbarprojekt; dort darf nichts geändert werden |
| D29 | Der Nutzer entscheidet, wann gebaut wird („Bau“) | Auto-Memory vom 2026-11-22 | belegt | Keine Änderung/Baulauf ohne dieses Wort |
| D30 | Öffentliches GitHub-Repository `mekidos/SpeedPrint_android`, Commit-Autor mit GitHub-Noreply-Adresse, MIT-Lizenz, Ausschlüsse per `.gitignore` | Ausdrücklicher Auftrag des Nutzers am 2026-11-29 (Name, „öffentlich“, Lizenz „ja“); Noreply-Adresse aus Datenschutzgründen gewählt (eigene Entscheidung, nicht verlangt) | Auftrag belegt, Noreply und Ausschlüsse eigene Wahl | Code ist öffentlich lesbar; `game.bundle.js` (erzeugt, 1,5 MB) ist eingecheckt und muss nach Änderungen an `src/` neu gebündelt und neu committet werden |

## Einschränkungen für künftige Änderungen (doppelt vorhandene Logik)
1. **Optionsnamen** stehen an vier Stellen und müssen zusammen geändert werden: `opts` in `src/game.js`, die Elemente in `tools/control_body.html` (danach `control.html` erzeugen), `readOpts()` und der Ladecode in `control.js` sowie die Liste der `onchange`-Elemente (`'optHead', …` in `control.js`).
2. **Goldene Seite (jeder 100. Druck)**: `number % 100` in `printJob` und `(todayCount() + 1) % 100` in `worker` (Entscheidung „ganze Seite“) müssen gemeinsam geändert werden.
3. **Geschenkstufen** (Münzen 30 / 100) stehen in `onGift` (`src/game.js`); die Test-Knöpfe in `tools/control_body.html` (`data-gift`, `data-coins`) und die Rangfolge `{premium: 0, full: 1, small: 2}` müssen dazu passen.
4. **Seitengröße** `PW×PH = 1024×1448` (`src/printart.js`) und `W`, `H` in `src/scene.js` hängen zusammen (`H = W*PH/PW`).
5. **Fensterränder**: der bedruckbare Bereich der Rahmen (`AX = 62`, `AY = 22` in `layoutFrame`) folgt den Lochreihen des Papier-Schattierers (`0.022`/`0.046` der Breite in `src/scene.js`).
6. **Statistik-Format** wird in `lib/stats.js` geschrieben und gelesen; die Anzeige in `control.js` erwartet dieselben Felder.
7. **`AVATAR_HOSTS`** (Hauptprozess) bestimmt, welche TikTok-Bilder überhaupt ankommen.
8. **Die Stempelposition** (`park = 1175` in `stampDown`) liegt an der Position der Stempeleinheit in `src/scene.js`.
