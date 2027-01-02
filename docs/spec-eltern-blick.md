# Spec: Eltern-Blick (Lernstand und Arbeitsweise der Lernenden)

Status: Phase 1 (Messpunkte) ist gebaut, Phase 2 bis 4 sind offen. Stand 02.01.2027, mit dem Code abgeglichen. Arbeitspakete: `docs/plan-eltern-blick.md`. Codepfade gelten ab `modernized/modulare-reimagined/`.

## 1. Problem

Als Elternteil will ich wissen,
1. wie der **Lernstand** ist (was sitzt, was nicht), und
2. **wie** die Lernende die App nutzt: arbeitet sie gewissenhaft oder klickt sie nur durch?

Die App zeigt der Lernenden Sterne und XP, eine Elternsicht gibt es nicht.

## 2. Ist-Stand der Daten (im Code geprüft)

| Was | Wo | Reicht für |
|---|---|---|
| Je Seite: Sterne (`stars`), Genauigkeit der letzten Lektionsrunde (`acc`), letzter Übungstag (`last`), Stufe (`box`) | App-Stand, geschrieben in `regeln/src/round.js` | Lernstand, Fälligkeit |
| Je Seite: **Themen**, die in der letzten Lektionsrunde im ersten Versuch falsch waren (`missed`) | App-Stand | „zuletzt schwer“ |
| Ferienplan: Schritte und drei Ampeln je Tag (`plan`) | App-Stand von `ferien-2026` | Planerfüllung |
| Eine Protokollzeile je beendeter Runde: Genauigkeit, Sterne, `gapDays`, `prevAcc` … | `settleRound` in `seiten/ablauf.js` | Behalten nach Pausen |
| Zähler je Tag und offene Fehler (`eltern`) | App-Stand, `regeln/src/eltern.js` | Arbeitsweise (5.3, 5.4) |

`missed` enthält keine Fragetexte, sondern Themen: das Feld `skill` einer Frage, sonst ihr Etikett. Einige Pool-Apps setzen dort mangels `skill` das Wort oder den Satz der Aufgabe ein (`skillOf` in `runde/src/pool.js`).

## 3. Entscheidungen (vom Elternteil getroffen)

- **Datenweg:** Eltern-Bereich auf dem Gerät der Lernenden, geschützt mit PIN. Kein Server, keine Übertragung.
- **„Gewissenhaft“ heißt:** (a) Zeit pro Aufgabe und (b) Fehler und Wiederholung.

## 4. Ziele und Nicht-Ziele

Ziele
- Auf einen Blick: Was sitzt je Fach, wo hakt es?
- Auf einen Blick: sorgfältig, gemischt oder durchgeklickt, mit sichtbarer Regel dahinter.
- Gesprächsanlass statt Kontrolle: Der Bereich nennt konkrete Themen.

Nicht-Ziele
- Kein Server, kein Konto, kein Tracking durch Dritte.
- Kein „Fleißscore“ als einzelne Zahl, keine Rangliste.
- Kein Sperren oder Bestrafen durch die App.
- Keine Überwachung außerhalb der App.

## 5. Metriken

Alle Formeln sind deterministisch und stehen als reine Funktionen in `regeln/`. `heute` ist der Tag aus `boot.state.day`. Ein Zeitraum von D Tagen umfasst heute und die D − 1 Tage davor. Werte werden über alle Apps summiert. Tage nach `heute` (verstellte Uhr) zählen nicht.

**Was zählt als Antwort?** Jede abgeschlossene Frage in Lektion, 2-Minuten-Runde, Kapitel-Test und Endgegner, auch der zweite Versuch und auch in abgebrochenen Runden.

- **Auffrischen ist erfasst.** Es ist im Code eine normale Lektionsrunde auf einer fälligen Seite.
- **Blitz bleibt draußen.** Dort läuft eine Uhr (45 s). Schnelles Raten gehört zum Spiel und würde die Durchklick-Quote verfälschen. Die Zahl der Blitz-Runden steht im Protokoll.
- **Mini-Check und Theorie-Spielzeuge bleiben draußen.** Sie sind bewusst ohne Druck und ohne Wertung.

### 5.1 Lernstand
- **Geübt:** Seiten mit mindestens 1 Stern / alle Seiten. **Sitzt:** Seiten mit mindestens 2 Sternen / alle Seiten (`doneUnits`, dieselbe Grenze wie auf der Startseite).
- **Fällig:** `isRefreshDue(app, seite, heute)`. Nutzt `last`, `box`, `acc` und `stars`.
- **Wackelt:** Maßgeblich ist die letzte Protokollzeile der Seite mit `type: 'round'` und `mode: 'lesson'`. Die Seite wackelt, wenn `gapDays ≥ 3` und `round(100·prevAcc) − round(100·accuracy) > RETENTION_DROP`. Gerechnet wird in ganzen Prozentpunkten, sonst kippt die Grenze durch Rundungsfehler. Fehlt `gapDays` oder `prevAcc` (erste Runde), gibt es kein Urteil. Die nächste Runde auf der Seite ersetzt das Urteil.

### 5.2 Fehler und Wiederholung (Wahl b)

**Befund:** Die Phase-1-Daten tragen diese Metrik nicht. Die Zahlen stammen aus einer einmaligen Simulation mit den echten Aufgaben (37 bis 296 Fehler je App), nicht aus echter Nutzung.
1. *Der zweite Versuch zählt als Abbau.* Eine falsche Frage kommt am Rundenende noch einmal, kurz nachdem die Lösung zu sehen war. In einer Simulation, in der jeder zweite Versuch gelingt, galten je App 72 bis 100 % der Fehler noch in derselben Runde als abgebaut. Die Quote wäre fast immer hoch und sagt nichts.
2. *Dieselbe Frage kommt oft nicht wieder.* `mathe` und `info-zahlen` würfeln die Zahlen neu. In der Simulation (3 Folgerunden auf derselben Seite) kehrte dort dieselbe Frage in 0 bis 2 % der Fälle zurück, dasselbe **Thema** je App in 92 bis 100 %.
3. *Der offene Fehler kennt weder Seite noch Thema.* Er lässt sich nicht anzeigen.

**Regel (Phase 2):** Gezählt wird je **Thema** einer Seite, und Abbau gibt es erst **ab dem Folgetag**. Erfasst werden Lektion und Kapitel-Test, weil nur dort die Seite bekannt ist. Je Thema steht gespeichert: `d` letzter Fehlertag, `n` Zahl der Tage mit Fehler, `ok` erster späterer Tag mit richtiger Antwort.

| Antwort | Wirkung |
|---|---|
| falsch, Thema neu | `d = heute`, `n = 1` |
| falsch, `d < heute` | `n + 1`, `d = heute`, `ok` entfällt |
| falsch, `d = heute` | nur `ok` entfällt |
| richtig, `d < heute`, `ok` fehlt | `ok = heute` |
| sonst | keine Änderung |

Knapp richtig gilt als richtig, wie in der Runde.

- **Abgebaut (A):** Themen mit `ok` im Zeitraum und `dayDiff(d, ok) ≤ REPEAT_WINDOW_DAYS`.
- **Nicht rechtzeitig (V):** Themen, die nicht innerhalb der Frist ein `ok` bekamen und deren Frist im Zeitraum ablief, also `REPEAT_WINDOW_DAYS + 1 ≤ dayDiff(d, heute) ≤ REPEAT_WINDOW_DAYS + D`.
- **Fehlerabbau-Quote** = A / (A + V), D = 14. Unter `MIN_CASES` Fällen (A + V) erscheinen nur die Zahlen. Themen mit laufender Frist zählen nicht.
- **Problemstelle:** Thema ohne `ok` mit `n ≥ 2`, also an mindestens zwei Tagen falsch. Je Seite höchstens 5, nach `n` und dann nach `d` absteigend.

### 5.3 Zeit pro Aufgabe (Wahl a)
`ms` läuft von „Frage erscheint“ bis „Antwort abgeschickt“.
- **Zu schnell:** `ms < MIN_MS[Fragetyp]`. Genau auf der Schwelle ist nicht zu schnell.
- **Durchklicken:** zu schnell **und** falsch. Schnell und richtig ist Können.
- **Serie:** drei Durchklick-Antworten in Folge in einer Runde. Auch eine längere Folge zählt einmal.
- **Durchklick-Quote** = Σ `bad` / Σ `n`.

Grenze der Messung: Eine Zuordnung endet nur falsch, wenn dabei das letzte Herz verloren geht. Sonst zählt sie trotz Fehlgriffen als knapp richtig. Durchklicken ist dort praktisch nicht sichtbar.

### 5.4 Sorgfalt-Status

Je Tag, mit N = Σ `n`, B = Σ `bad`, S = Σ `series`. Die erste zutreffende Zeile gilt:

| Status | Regel |
|---|---|
| **Keine Aufgaben erfasst** | N = 0 (auch an Tagen, an denen nur Blitz gespielt wurde) |
| **Zu wenig Daten** | N < 15 |
| **Durchgeklickt** | 100·B > 25·N oder S ≥ 2 |
| **Gemischt** | 100·B > 10·N oder S = 1 |
| **Sorgfältig** | sonst |

Für die Woche gibt es keine zweite Formel, sondern die Auszählung der letzten 7 Tage: „5 Tage geübt: 3 sorgfältig, 1 gemischt, 1 mit zu wenig Daten“. Je Fach erscheinen nur die Zahlen (B von N), weil ein Fach pro Tag selten 15 Antworten erreicht.

**Anfangswerte, nicht belegt.** Sie werden in der Pilotwoche geprüft (Abschnitt 9): `MIN_MS` Auswahl 2 s, Eintippen 3 s, Zuordnung 4 s; `SERIES_LENGTH` 3; `REPEAT_WINDOW_DAYS` 7; `RETENTION_DROP` 20 Prozentpunkte; `MIN_CASES` 5; 10 %, 25 % und 15 Antworten. Die ersten drei stehen in `regeln/src/eltern.js`, die übrigen kommen mit Phase 2 dorthin. Bis zur Kalibrierung zeigt der Bereich nur Zahlen, keinen Status. Eine geänderte Mindestzeit gilt nur für neue Tage, alte Zähler lassen sich nicht umrechnen.

## 6. Datenmodell

Gespeichert wird im App-Stand unter `eltern` (Schema in `speicher/src/schema.js`). Es gibt keine Protokollzeile je Antwort: Das Protokoll hat keine Obergrenze und wird beim Lesen ganz geladen (`BACKLOG.md`, A-5). `DEFAULT_EVENT_LIMIT` (200) begrenzt nur das Lesen.

**Phase 1, gebaut**
- `days[YYYY-MM-DD] = { n, fast, bad, series, wrong, fixed }`, höchstens 60 Tage.
- `open[hash] = { d, n }`, höchstens 150 offene Fehler je Frage.

**Phase 2, geplant**
- `topics[hash] = { u, s, d, n, ok? }` ersetzt `open`: `u` Seite, `s` Thema (höchstens 80 Zeichen), Schlüssel `keyHash` aus beidem. Höchstens 150, die mit dem ältesten `d` fallen zuerst heraus. `open` und `fixed` werden nicht mehr geschrieben. Alte Werte fließen nicht ein, der Fehlerabbau beginnt mit diesem Paket neu.
- `times[fragetyp] = [[n, falsch], …]` mit den Grenzen 1, 2, 3, 4 und 6 s (sechs Klassen). Ohne diese Verteilung ließen sich die Mindestzeiten nicht kalibrieren: Die Tageszähler kennen nur „unter der heutigen Schwelle“.

Das Thema im Klartext ist vertretbar: `missed` und `seen` enthalten im selben Dokument schon Thema und Fragetext.

**Sicherung:** „Fortschritt sichern“ nimmt `eltern` schon heute mit, weil es ganze Dokumente exportiert. „Zurücksetzen“ einer App löscht auch ihr `eltern`.

**PIN:** liegt wie das Farbschema in `localStorage` unter einem eigenen Schlüssel und ist damit nicht in der Sicherung. Gespeichert werden Salz und PBKDF2-Hash (`crypto.subtle`), nie die PIN.

## 7. Oberfläche

**Zugang:** Textlink „Für Eltern“ am Ende der Startseite, Adresse `?ansicht=eltern`. Ohne PIN wird zuerst eine vierstellige PIN festgelegt (zweimal eingeben). Der Bereich sperrt nach 5 Minuten ohne Eingabe und bei jedem Neuladen. Einstellungen als eigene Seite gibt es in der App nicht.

**Eine Seite, vier Abschnitte** (375 px zuerst, hell und dunkel):

| Abschnitt | Inhalt | Quelle |
|---|---|---|
| **Übersicht** | Auszählung der letzten 7 Tage (5.4), Fehlerabbau der letzten 14 Tage (5.2) | `eltern.days`, `eltern.topics` |
| | Je Fach mit Übung (ohne Ferienplan): geübt, sitzt, fällig | `stars`, `last`, `box`, `acc`; Fach und Seiten aus dem Katalog |
| | Je Fach: Zahl der Seiten, die wackeln | Protokoll (`listEvents`) |
| | Je Fach: „3 von 64 Antworten zu schnell und falsch (7 Tage)“ | `eltern.days` |
| | Bis zu 3 Gesprächsimpulse | siehe unten |
| **Verlauf** | Tabelle, 14 Tage: Antworten, zu schnell und falsch, Serien, Status | `eltern.days` |
| **Problemstellen** | Je Seite: letzte Genauigkeit, Problemstellen mit „an n Tagen falsch, zuletzt am …“ | `acc`, `eltern.topics` |
| | Darunter „zuletzt schwer“: Themen der letzten Runde, die nicht schon darüber stehen | `missed` |
| **Ferienplan** | Je Tag: geschafft oder offen, drei Ampeln als Wort, Link zum Tag. Dort steht bei Rot die Eltern-Karte. | `plan`; Titel aus dem Katalog |

Neben dem Status steht die Regel in einem Satz. Abschnitte ohne Daten sagen das in einem Satz, der Ferienplan entfällt ohne Daten ganz. Bei Speicherausfall erscheint die Meldung aus `storage.message` statt leerer Zahlen.

**Gesprächsimpulse** sind feste Sätze mit eingesetzten Zahlen, keine KI-Texte. In dieser Reihenfolge, höchstens drei:
1. A ≥ 3: „In den letzten 14 Tagen sitzen 6 Themen, die vorher falsch waren. Das ist ein Lob wert.“
2. Jüngster Ferienplan-Tag mit roter Ampel: „Bei Tag 7 steht die Ampel für Englisch auf Rot. Schaut euch die Eltern-Karte an.“
3. Problemstelle mit dem höchsten `n`: „Vorzeichen war an 3 Tagen falsch. Lasst euch einen Rechenweg erklären.“
4. Letzter Tag mit Antworten ist „Durchgeklickt“ (erst nach der Kalibrierung): „Gestern gab es viele schnelle Fehlversuche. War es zu schwer, zu viel oder langweilig?“

## 8. Risiken und Gegenmaßnahmen

- **Transparenz gegenüber dem Kind.** Phase 1 misst seit dem 21.12.2026, **ohne dass die App es sagt**. Der Hinweis ist deshalb das erste Paket von Phase 2. Text: „Die App zählt mit, wie schnell du antwortest und welche Themen noch schwer sind. Das bleibt auf diesem Gerät. Deine Eltern können es ansehen, damit sie dir helfen können.“ Bis zum Klick auf „Verstanden“ wird nicht gemessen.
- **Die PIN ist kein Sicherheitsmerkmal.** Der Browserspeicher ist mit Werkzeugen lesbar, und vier Ziffern sind schnell durchprobiert. Die Oberfläche sagt das und rät von einer PIN ab, die auch anderswo gilt.
- **Ein Gerät.** Der Bereich sieht nur diesen Browser.
- **Messung wird zum Spiel.** „Zu schnell“ zählt nur zusammen mit falsch. Für Langsamkeit gibt es keinen Bonus.
- **Falsch-Positive.** Zeit ist ein Hinweis, kein Beweis. Neben jedem Status stehen die Zahlen.
- **Zufallstreffer.** Auch am Folgetag kann eine Auswahl geraten sein. Ein neuer Fehler öffnet das Thema wieder.
- **Breite Themen.** Ein Etikett kann mehrere Aufgabenarten umfassen. Die Anzeige nennt deshalb immer die Seite dazu.

## 9. Pilotwoche und Erfolg

**Pilotwoche:** 7 Übungstage nach Phase 2. Die Eltern notieren an Tagen, an denen sie dabei sind, ob ernsthaft gearbeitet wurde. Danach:
- Kein Tag, der als ernsthaft notiert ist, ergibt „Durchgeklickt“. Sonst Schwellen anpassen.
- Mindestzeiten anhand von `times`: In den Klassen unter der Schwelle soll der Fehleranteil deutlich höher sein als darüber. Sonst trennt die Schwelle nichts.
- Weniger als 3 notierte Tage: Pilot verlängern, kein Status.

**Erfolg nach vier Wochen:** Die Fehlerabbau-Quote steigt, die Durchklick-Quote bleibt unter 10 % oder sinkt. Mit einer Lernenden ist das eine Beobachtung, kein Nachweis.

## 10. Geparkt

- **Ampel-Ehrlichkeit:** passt die Ampel zur Genauigkeit des Tages?
- **Lektion gelesen, Verweildauer:** braucht neue Ereignisse.
- **Ansicht auf einem anderen Gerät.** Das Einspielen der Sicherung brächte die Daten schon mit, ersetzt dort aber den vorhandenen Stand.
- **Mehrere Geräte zusammenführen.**

## 11. Offene Fragen (bitte entscheiden)

1. **Sieht die Lernende den Eltern-Bereich?** Empfehlung: ja, als Textlink mit Hinweis (Abschnitt 8). Wer eine heimliche Messung entdeckt, verliert Vertrauen, und die Daten werden unbrauchbar.
2. **Zählt der zweite Versuch in derselben Runde als Fehlerabbau?** Heute zählt er. Empfehlung: nein, erst eine richtige Antwort ab dem Folgetag (5.2), auch bei Auswahlfragen. Nur der Abstand zeigt, ob etwas hängen blieb.
3. **Thema statt Frage zählen und im Klartext speichern?** Empfehlung: ja. Sonst bleiben Mathe und die Zahlenwerkstatt ohne Aussage.
4. **Pilotwoche: An welchen Tagen könnt ihr mitbeobachten?** Empfehlung: mindestens 3 Tage. Ohne Beobachtung bleiben die Schwellen Platzhalter und der Status ausgeblendet.
5. **PIN vergessen?** Empfehlung: Zurücksetzen löscht PIN und alle `eltern`-Daten, der Lernstand bleibt. So kommt niemand über das Zurücksetzen an die Auswertung, und ein Zurücksetzen fällt auf. Preis: Der Verlauf ist weg.

## 12. Phasen

| Phase | Inhalt | Stand |
|---|---|---|
| 1 | Messpunkte je Antwort, Schema, Anbindung | gebaut, auf `main` |
| 2 | Hinweis für die Lernende, Messpunkte je Thema, Auswertung | offen |
| 3 | PIN, Zugang, Ansicht | offen |
| 4 | Pilotwoche auswerten, Schwellen setzen, Status einschalten | offen |

## 13. Akzeptanzkriterien

**Phase 1 (erfüllt)**
- Jede erfasste Antwort zählt genau einmal in `eltern.days`. Ein Fehler beim Verbuchen stört die Runde nie.
- Ein ungültiger Tag landet nie im Stand.
- Ein alter Stand ohne `eltern` bleibt ladbar, die Sicherung nimmt das Feld an.

**Phase 2**
- Vor „Verstanden“ ändert sich `eltern` nicht. Danach erscheint der Hinweis nicht wieder.
- Falsch und im zweiten Versuch richtig ergibt keinen Abbau. Richtig an Tag 1 und Tag 7 nach dem Fehler ergibt Abbau, an Tag 8 nicht.
- Jede Formel aus Abschnitt 5 hat Tests mit festen Zahlen: auf der Schwelle, knapp daneben, ohne Daten, zu wenig Daten.
- Ohne zu schnelle falsche Antwort ist der Status nie „Durchgeklickt“.
- Ein Stand aus Phase 1 (mit `open`) lädt ohne Verlust von Sternen und XP.

**Phase 3**
- Ohne richtige PIN steht kein Wert des Bereichs im HTML der Seite. Nach 5 Minuten ohne Eingabe und nach Neuladen ist er gesperrt.
- Die Sicherungsdatei enthält weder PIN noch Hash.
- Zurücksetzen löscht PIN und `eltern` in allen Apps, Sterne und XP bleiben.
- Vor der Kalibrierung erscheint kein Status-Wort.
- 375 px, hell und dunkel: kein horizontaler Überlauf, keine Konsolenfehler, Ziele mindestens 44 px, mit Tastatur bedienbar.

**Phase 4**
- Das Ergebnis der Pilotwoche und die gewählten Schwellen stehen in 5.4, ohne Namen und ohne Rohdaten.

## 14. Teststrategie

- **Regeln** (`regeln/tests/`): reine Funktionen mit festen Tagen, ohne Uhr. Hier liegt der Schwerpunkt.
- **Speicher** (`speicher/tests/`): Schema nimmt alte und neue Form an, PIN-Modul mit injiziertem Speicher.
- **Seiten** (`seiten/tests/`, Präfix `SEITE-ELTERN`): Ansichtsmodelle als reine Funktionen und `renderToStaticMarkup`, wie bei den übrigen Seiten.
- **Im Browser von Hand:** Sperre, Tastatur, 375 px, hell und dunkel. Einen Browser-Testlauf hat das Projekt nicht.
