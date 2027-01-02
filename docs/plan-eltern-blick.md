# Plan: Eltern-Blick, Phase 1 (Nachbesserung) bis 4

Grundlage: `docs/spec-eltern-blick.md`. Codepfade gelten ab `modernized/modulare-reimagined/`. Stand 02.01.2027.

## Reihenfolge

| Paket | Inhalt | Phase | Braucht | Umfang |
|---|---|---|---|---|
| P0 | Korrekturen an Phase 1 | 1 | – | **live** |
| P1 | Hinweis für das Kind | 2 | Frage 6 | klein |
| P2 | Messpunkte je Thema und Zeitverteilung | 2 | P1, Fragen 2 und 3 | mittel |
| P3 | Auswertung | 2 | P2 | mittel |
| P4 | PIN | 3 | – | klein |
| P5 | Zugang, Sperre, neue PIN | 3 | P4, Frage 1 | mittel |
| P6 | Ansicht | 3 | P3, P5 | groß |
| P7 | Kalibrierung | 4 | P2, 7 Übungstage, Frage 4 | klein |

Die Fragen stehen in Abschnitt 9 des Specs. Die Pakete beschreiben die empfohlene Antwort. Fällt sie anders aus, wird zuerst das Spec angepasst.

**Veröffentlichungen**, jede nach Freigabe:
1. **P0**: live seit dem 02.01.2027.
2. **P1 und P2** zusammen. Danach beginnt die Pilotwoche, sie läuft, während P3 bis P6 entstehen.
3. **P3 bis P6** zusammen: Der Eltern-Bereich erscheint, zuerst nur mit Zahlen.
4. **P7**: Der Status erscheint.

**Für jedes Paket gilt (Definition of Done):** `npm test` und `npm run build` sind grün, neue Logik hat Tests, `AGENTS.md` (Abschnitt Speicher) und der Phasenstand im Spec (Abschnitt 10) stimmen wieder, keine Namen im Repo. Veröffentlicht wird nur nach Freigabe, denn ein Push auf `main` geht sofort live.

**Testtitel:** in `seiten/tests/` immer `SEITE-ELTERN …` (steht schon in `PREFIXES` von `traceability.test.js`, die Kennung endet vor dem ersten Leerzeichen). In `regeln/tests/` wie bisher `ELTERN: …`, in `speicher/tests/` `SCHEMA: …` und `PIN: …`.

## Phase 1, Nachbesserung

### P0 Korrekturen (live)
- **Ungültiger Tag:** `recordAnswer` lehnt ihn ab (`assertDay`). Im Stand hätte er beim nächsten Laden Sterne und XP gekostet.
- **Tageswechsel:** Der Tag stand seit dem Laden der Seite fest. Blieb die App über Nacht offen, zählten XP, Serie, Auffrischen und `eltern` zum Vortag. Jetzt liefert `useDay` (`seiten/tag.js`) den laufenden Tag an alle Ansichten, auch an den Ferienplan. Geprüft wird jede Minute und beim Zurückkehren auf die Seite.
- **Tests:** `SEITE-TAG`, `ELTERN: … ungültiger Tag`. Im Browser mit gestellter Uhr geprüft: eine Runde über Mitternacht verteilt ihre Antworten auf beide Tage.

## Phase 2

### P1 Hinweis für das Kind
- **Dateien:** `seiten/hinweis.js` (neu), `seiten/startseite.js`, `seiten/rahmen.js`, `speicher/src/schema.js`
- **Funktionen:** Profilfeld `messHinweis` (Tag der Bestätigung, in `PROFILE_TYPES` mit `isOptionalDate`). `needsHint(profile)`, `confirmHint(profileStore, appStores, day)`, Komponente `MessHinweis` auf der Startseite und der App-Startseite. `confirmHint` leert dabei `eltern` in allen App-Ständen (Frage 6). Auf der App-Startseite ist nur der eigene Stand geladen, deshalb bestätigt dort ein Link zur Startseite. `answer()` in `rahmen.js` ruft `noteAnswer` nur nach Bestätigung auf.
- **Tests:** `SEITE-ELTERN`: Hinweis erscheint ohne Feld und verschwindet danach; ohne Bestätigung bleibt `eltern` unverändert; die Bestätigung leert `eltern` und lässt Sterne und XP stehen; ohne Speicher kein Fehler. `SCHEMA:` Feldtyp.
- **Risiko:** Wer den Hinweis nicht bestätigt, liefert keine Daten. Gewollt, aber für die Pilotwoche ansprechen.
- **Fertig, wenn** das Kriterium zum Hinweis in Abschnitt 10 erfüllt ist.

### P2 Messpunkte je Thema und Zeitverteilung
- **Dateien:** `regeln/src/eltern.js`, `seiten/ablauf.js`, `seiten/rahmen.js`, `speicher/src/schema.js`
- **Funktionen:**
  - `recordAnswer` bekommt `unit` und `topic` statt `key` und pflegt `topics` nach der Tabelle in 3.4. Der Schlüssel entsteht aus dem ungekürzten Thema. Ohne `unit` (2-Minuten-Runde, Endgegner) bleibt `topics` unberührt. `open` und `fixed` entfallen beim Schreiben.
  - `recordTime(times, { kind, ms, wrong })` für die sechs Zeitklassen.
  - `noteAnswer` bekommt `unitId`. `rahmen.js` übergibt `question.unitId ?? session.unit?.id ?? null` (Kapitel-Test, Lektion, sonst). Thema ist `question.skill ?? question.label`, wie in `runde/src/round.js`.
  - Kommentare in `eltern.js` und `schema.js` sowie `AGENTS.md` sagen „kein Fragetext“. Das stimmt mit Themen im Klartext nicht mehr und wird angepasst.
  - Schema: `topics` und `times` prüfen, `open` und `fixed` weiter annehmen.
- **Tests:** `ELTERN:` jede Zeile der Tabelle, verstellte Uhr, Obergrenze 150 mit Reihenfolge beim Entfernen, Zeitklassen auf der Grenze. `SCHEMA:` alte und neue Form. `SEITE-ELTERN`: zweiter Versuch baut nichts ab; Lektion und Kapitel-Test liefern die Seite.
- **Risiko:** Ein zu strenges Schema verwirft beim Laden den **ganzen** App-Stand (Sterne, XP), er bleibt nur als Rohkopie erhalten. Deshalb ein Test, der geschriebene Stände aus `noteAnswer` wieder durch `firstBadField` schickt.
- **Fertig, wenn** ein Phase-1-Stand lädt und nach einer Runde `topics` statt `open` enthält.

### P3 Auswertung
- **Dateien:** `regeln/src/elternblick.js` (neu), `regeln/src/eltern.js` (Schwellen), `regeln/index.js`
- **Funktionen**, alle rein. `apps` ist eine Liste von App-Ständen:
  - `dayCounts(apps, today, count)`: Summen je Tag, auch leere Tage
  - `careStatus({ n, bad, series })`: `none`, `few`, `clicked`, `mixed`, `careful`
  - `topicCounts(app, today)`: `{ fixed, open, openDue }` (3.4)
  - `troubleSpots(app)`: Problemstellen je Seite
  - `isShaky(app, unitId)`: 3.1, aus `stars` und `acc`
  - `REPEAT_WINDOW_DAYS` entfällt mit `fixed`.
- **Tests:** `ELTERN:` je Funktion mit festen Zahlen. Auf der Schwelle: 10 von 100 ist sorgfältig, 11 gemischt, 25 gemischt, 26 durchgeklickt; 14 und 15 Antworten; 1 Serie bei 3 von 100 ist gemischt, 2 Serien bei 6 von 100 gemischt, bei 11 von 100 durchgeklickt; Genauigkeit 70 % wackelt nicht, 69 % schon; Abbau vor 13 und vor 14 Tagen; Tage in der Zukunft.
- **Risiko:** gering, keine Oberfläche.
- **Fertig, wenn** jede Formel aus Abschnitt 3 eine Funktion mit Grenzfall-Tests hat.

## Phase 3

### P4 PIN
- **Dateien:** `speicher/src/pin.js` (neu, nach dem Muster von `thema.js`), `speicher/index.js`
- **Funktionen:** `hasPin`, `savePin(pin, day)` (überschreibt eine vorhandene PIN), `checkPin(pin)`, `pinSince()`. Salz und PBKDF2 über `crypto.subtle`, Speicher als Parameter. Der Schlüssel heißt `lernwerkstatt-pin`: Mit dem Präfix `lernwerkstatt:` käme er in die Sicherung.
- **Tests:** `PIN:` richtig, falsch, nicht vier Ziffern, kein Klartext im Speicher, ohne Speicher kein Absturz. Dazu: Export enthält den Schlüssel nicht.
- **Risiko:** `crypto.subtle` gibt es nur über HTTPS und auf localhost. Sonst meldet der Bereich, dass er nicht verfügbar ist.
- **Fertig, wenn** kein Modul außerhalb von `speicher/` auf den PIN-Schlüssel zugreift.

### P5 Zugang, Sperre, neue PIN
- **Dateien:** `seiten/eltern.js` (neu), `seiten/startseite.js` (Link und Weiche in `Seiten`), `seiten/boot.js` (`route.view` aus `?ansicht=eltern`)
- **Funktionen:** `Eltern({ state })` mit PIN festlegen, eingeben, entsperrt. Sperre nach `LOCK_MS` (5 Minuten) ohne Eingabe. „PIN vergessen“ führt zum Festlegen einer neuen PIN, die Daten bleiben. Entsperrt steht oben „PIN gilt seit …“.
- **Tests:** `SEITE-ELTERN`: Adresse führt zur PIN; gesperrt steht kein Wert im Markup; eine neue PIN lässt `eltern`, Sterne und XP unverändert; das Datum der PIN ist zu sehen; ohne Speicher steht die Meldung da.
- **Risiko:** Ohne `?app=` lädt `boot.js` schon heute alle App-Stände. Das muss für die neue Adresse so bleiben.
- **Fertig, wenn** die Kriterien zu PIN und Sperre in Abschnitt 10 erfüllt sind.

### P6 Ansicht
- **Dateien:** `seiten/elternmodell.js` (neu, ohne React), `seiten/eltern.js`, `seiten/design/styles/eltern.css` (neu, Import in `app.css`)
- **Funktionen:** `elternModel({ apps, day })` liefert die drei Abschnitte aus Abschnitt 5 des Specs, `impulse(model)` höchstens drei Sätze. Der Ferienplan (`entry.fach === 'ferienplan'`) bleibt außen vor. Den Status schaltet die Konstante `CALIBRATED` in `regeln/src/eltern.js`, Startwert `false`.
- **Wiederverwenden:** `doneUnits`, `isRefreshDue`. Fach, Titel und Seiten stehen in `app.entry`, Inhalte werden nicht geladen.
- **Tests:** `SEITE-ELTERN`: Modell mit vollen, leeren und zu wenigen Daten; Reihenfolge und Obergrenze der Impulse; kein Status-Wort bei `CALIBRATED = false`. Von Hand: 375 px, hell und dunkel, Tastatur.
- **Risiko:** größtes Paket. Reihenfolge darin: Übersicht und Verlauf, dann Problemstellen, dann Impulse. Jeder Schritt ist für sich nutzbar.
- **Fertig, wenn** jede Zeile der Tabelle in Abschnitt 5 zu sehen ist und die Kriterien der Phase 3 erfüllt sind.

## Phase 4

### P7 Kalibrierung
- **Dateien:** `regeln/src/eltern.js` (Schwellen, `CALIBRATED`, `times` entfernen), Spec 3.3
- **Vorgehen:** Nach 7 Übungstagen eine Sicherung auswerten (`times`, `days`) und mit den Notizen der Eltern vergleichen (Spec, Abschnitt 7). Die Datei bleibt außerhalb des Repos.
- **Tests:** Grenzfälle aus P3 an die neuen Werte anpassen.
- **Risiko:** zu wenige beobachtete Tage. Dann bleibt `CALIBRATED = false`, und der Pilot läuft weiter.
- **Fertig, wenn** das Kriterium der Phase 4 erfüllt ist und der Status erscheint.
