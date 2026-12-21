# Spec: Eltern-Blick (Lernstand und Arbeitsweise der Lernenden)

Status: Phase 1 (Messpunkte) ist gebaut, Phase 2 bis 4 sind offen. Stand 21.12.2026.

## 1. Problem

Als Elternteil will ich wissen,
1. wie der **Lernstand** der Lernenden ist (was sitzt, was nicht), und
2. **wie** sie die App nutzt: arbeitet sie die Aufgaben gewissenhaft durch oder klickt sie nur darüber?

Heute geht beides nicht. Die App zeigt der Lernenden Sterne und XP, aber es gibt keine Elternsicht. Und die Frage „gewissenhaft oder durchgeklickt“ lässt sich mit den vorhandenen Daten nicht beantworten (siehe 2).

## 2. Ist-Stand der Daten (im Code geprüft)

| Was | Wo | Reicht für |
|---|---|---|
| Sterne je Seite, Genauigkeit je Seite (`acc`), letzter Übungstag (`last`), Leitner-Box (`box`), falsch gemachte Fragen (`missed`) | App-Stand (`speicher/src/schema.js`) | Lernstand je Seite |
| Ferienplan: abgehakte Schritte, drei Ampeln je Tag | `plan` im App-Stand | Planerfüllung |
| Eine Protokollzeile je **beendeter Runde**: Genauigkeit, Sterne, `failed`, Score, XP, `gapDays`, `prevAcc` | `settleRound` in `seiten/ablauf.js`, `speicher/src/log.js` | Lernstand, Behalten nach Pausen |
| Zeit pro Antwort, Dauer einer Runde, welche Frage wann falsch war, Lektion gelesen | **wird nicht gespeichert** | fehlt für „gewissenhaft“ |

Folgerung: Lernstand ist fast fertig. Für die Arbeitsweise müssen neue Messpunkte dazu.

## 3. Entscheidungen (vom Elternteil getroffen)

- **Datenweg:** Eltern-Bereich **auf dem Gerät der Lernenden**, geschützt mit PIN. Kein Server, keine Übertragung.
- **Was „gewissenhaft“ heißt:** (a) **Zeit pro Aufgabe** und (b) **Fehler und Wiederholung**.

Nicht gewählt und deshalb nicht im Umfang: Lektion gelesen/Verweildauer, Ampel-Ehrlichkeit (siehe Abschnitt 10, geparkt).

## 4. Ziele und Nicht-Ziele

Ziele
- Auf einen Blick: Wo steht die Lernende je Fach und Seite, und wo hakt es?
- Auf einen Blick: Arbeitet die Lernende sorgfältig, gemischt oder klickt sie durch? Mit sichtbarer, nachvollziehbarer Regel dahinter.
- Gesprächsanlass statt Kontrolle: Der Bereich nennt konkrete Stellen („Zahlen 60–100: 4 Fehler, 2 davon schon zum zweiten Mal“), über die ihr sprechen könnt.

Nicht-Ziele
- Kein Server, kein Konto, kein Tracking durch Dritte.
- Kein Gesamt-„Fleißscore“ als einzelne Zahl und keine Rangliste.
- Kein Sperren oder Bestrafen der Lernenden durch die App.
- Keine Überwachung außerhalb der App.

## 5. Metriken (alle deterministisch, jede mit fester Formel)

Alle Schwellenwerte stehen in **einer** Konfigurationsdatei und sind in 5.4 als **Anfangswerte** gekennzeichnet. Sie sind nicht belegt. Sie werden in einer Pilotwoche an die Lernendes echten Daten kalibriert (Abschnitt 9), bevor der Eltern-Bereich Urteile wie „durchgeklickt“ anzeigt.

### 5.1 Lernstand
- **Stand je Seite:** `acc` der letzten Runde und Sterne (0–3), wie schon in der App.
- **Sitzt es?** Behalten nach Pause: Genauigkeit einer Runde nach `gapDays ≥ 3` im Vergleich zu `prevAcc`. Fällt sie um mehr als `RETENTION_DROP`, gilt die Seite als „wackelt“.
- **Offene Fehler:** Anzahl Fragen in `missed` je Seite.

### 5.2 Wiederholung nach Fehlern (Wahl b)
- **Fehlerabbau-Quote:** Anteil der Fragen, die einmal falsch waren und beim **nächsten** Auftreten richtig beantwortet wurden. Fenster: innerhalb von `REPEAT_WINDOW_DAYS`.
- **Wiederholfehler:** Fragen, die zum zweiten Mal oder öfter falsch sind. Das sind die „Problemstellen“ (Top 5 je Seite).
- **Fehler ohne Nacharbeit:** Fragen, die falsch waren und innerhalb des Fensters gar nicht wieder geübt wurden.

### 5.3 Zeit pro Aufgabe (Wahl a)
Gemessen wird `ms` von „Frage erscheint“ bis „Antwort abgeschickt“.
- **Mindestzeit** `T_min` je Fragetyp. Eine Antwort schneller als `T_min` ist „zu schnell“.
- **Durchklicken** zählt nur, wenn die Antwort **zu schnell UND falsch** ist. Eine schnelle richtige Antwort ist kein Durchklicken (Zahlen und bekannte Vokabeln kann man schnell wissen).
- **Durchklick-Serie:** drei oder mehr „zu schnell und falsch“ in Folge innerhalb einer Runde.
- **Durchklick-Quote je Tag:** Anteil „zu schnell und falsch“ an allen Antworten des Tages.

### 5.4 Sorgfalt-Status (je Tag und je Woche, drei Stufen, Regel sichtbar)

| Status | Regel (Anfangswerte, zu kalibrieren) |
|---|---|
| **Sorgfältig** | Durchklick-Quote ≤ 10 % und keine Durchklick-Serie |
| **Gemischt** | Quote 10–25 % oder genau eine Serie |
| **Durchgeklickt** | Quote > 25 % oder zwei oder mehr Serien |
| **Zu wenig Daten** | weniger als 15 beantwortete Fragen an dem Tag |

Der Eltern-Bereich zeigt die Regel in einem Satz direkt neben dem Status. Es gibt keine versteckte Gewichtung.

Anfangswerte, nicht belegt: `T_min` Auswahlfrage 2 s, Eintippen 3 s, `RETENTION_DROP` 0,2, `REPEAT_WINDOW_DAYS` 7, 10 % / 25 % / 15 Fragen. Sie sind Platzhalter für die Pilotwoche.

## 6. Datenmodell

Neue Messpunkte (Datensparsamkeit: nur was die Metriken brauchen, keine Freitexte, keine Antworten im Klartext).

**Entscheidung beim Bau (weicht vom ersten Entwurf ab):** Eine Protokollzeile je Antwort war geplant. Das Protokoll hält aber nur 200 Zeilen (`DEFAULT_EVENT_LIMIT`), das wären bei ~80 Antworten pro Tag in unter drei Tagen die Rundenzeilen verdrängt. Darum wird nicht roh protokolliert, sondern direkt aggregiert. Dadurch ist die Aufbewahrung kein offenes Thema mehr, und es steht kein Fragetext im Speicher.

**Gespeichert im App-Stand** (`app.eltern`, Schema in `speicher/src/schema.js`, Logik in `regeln/src/eltern.js`):
- `days[YYYY-MM-DD] = { n, fast, bad, series, wrong, fixed }`: Antworten, zu schnell, schnell und falsch, Durchklick-Serien, falsch, abgebaute Fehler. Höchstens 60 Tage.
- `open[kennung] = { d, n }`: offene Fehler mit Tag des letzten Fehlers und Anzahl. Die Kennung ist ein Kurz-Hash der Frage (`keyHash`), kein Klartext. Höchstens 150, die ältesten fallen zuerst heraus.

Erfasst werden Auswahl-, Eintipp- und Zuordnungsfragen in normalen Runden. **Nicht erfasst** sind Blitz-Runden und das Auffrischen außerhalb von Runden. Das ist Phase 2 zu klären.

Folge: „Top-5-Problemstellen mit Fragetext“ (Abschnitt 7) geht mit diesen Daten **nicht**, weil kein Fragetext gespeichert wird. Dafür gibt es `missed` je Seite (Fragetexte der falsch gemachten Aufgaben), das die App schon führt. Die Oberfläche nutzt `missed` für den Text und `eltern.open` für die Wiederholzahl.

**PIN:** Nur der Hash der PIN wird gespeichert (nie die PIN selbst).

## 7. Oberfläche

Zugang: kleines Schloss-Symbol in den Einstellungen, PIN-Eingabe (4 Stellen). Nach 5 Minuten Inaktivität wieder gesperrt.

Ansichten (Mobil 375 px zuerst, hell und dunkel):
1. **Übersicht:** je Fach eine Zeile mit Stand (Sterne, Trend) und Sorgfalt-Status der letzten 7 Tage.
2. **Verlauf:** 14 Tage, Spalten „Fragen“, „zu schnell und falsch“, Status. Kein Diagramm nötig, eine Tabelle genügt.
3. **Problemstellen:** je Seite die Top 5 Wiederholfehler mit Seite und Fragetext, damit man sie am Tisch durchgehen kann.
4. **Ferienplan:** Status je Tag (abgehakt, Ampeln) und wo Gelb oder Rot gewählt wurde, mit der Eltern-Karte dazu.
5. **Gesprächsimpulse:** 2–3 feste Sätze, abhängig von den Metriken („Heute viele sehr schnelle Fehlversuche bei Zahlen: wollt ihr die Seite zusammen anschauen?“). Keine KI-Texte, nur Vorlagen mit eingesetzten Zahlen.

## 8. Risiken und Gegenmaßnahmen

- **Vertrauen und Datenschutz (Kind).** Gemessen wird das Verhalten eines Kindes. Die Lernende soll es wissen: einmaliger Hinweistext beim ersten Start („Die App misst, wie lange du für Aufgaben brauchst. Deine Eltern können das sehen, damit sie dir helfen können.“). Daten bleiben auf dem Gerät. Kein Fremdzugriff, kein Versand.
- **PIN ist kein Sicherheitsmerkmal.** localStorage/IndexedDB lässt sich mit Browser-Werkzeugen lesen. Die PIN hält nur neugierige Blicke ab. Das steht so im Spec und in der Oberfläche.
- **Ein Gerät.** Der Eltern-Bereich sieht nur die Daten dieses Browsers. Nutzt die Lernende ein anderes Gerät, fehlen diese Daten (wie beim Fortschritt heute). Gegenmaßnahme für später: „Fortschritt sichern“ (`seiten/sicherung.js`) um die neuen Daten erweitern, Eltern-Bereich kann eine Sicherung ansehen. Phase 2, nicht in diesem Umfang.
- **Goodhart (Messung wird zum Spiel).** die Lernende könnte künstlich langsam klicken. Darum zählt „zu schnell“ nur **zusammen mit falsch**, und es gibt keinen XP-Bonus für Langsamkeit.
- **Falsch-Positive.** Zeit ist nur ein Indikator für Aufmerksamkeit. Der Status sagt „Hinweis“, nicht „Beweis“, und zeigt immer Zahlen daneben. Bei „zu wenig Daten“ kein Urteil.
- **Falsche Sicherheit bei Fehlerabbau.** Ein richtig geratener zweiter Versuch (Auswahl) zählt als Abbau. Darum wird Abbau nur bei Typ „Eintippen“ oder nach Ablauf `REPEAT_WINDOW_DAYS` als belegt gewertet (zu entscheiden, siehe offene Fragen).

## 9. Erfolgsmessung (KPIs für das Feature)

- Eltern-Bereich wird mindestens einmal pro Woche geöffnet (Zähler lokal, nur für dich sichtbar).
- Fehlerabbau-Quote steigt über vier Wochen.
- Durchklick-Quote sinkt oder bleibt unter 10 %.
- Kalibrierung: In der Pilotwoche (7 Tage) liegt der Anteil Tage mit Status „Durchgeklickt“ bei Tagen, an denen die Eltern beim Üben dabei waren und sie ernsthaft gearbeitet hat, bei höchstens 10 %. Sonst Schwellen anpassen.

## 10. Geparkt

- **Ampel-Ehrlichkeit:** passt die gewählte Ampel zur echten Genauigkeit an dem Tag? Nicht gewählt, aber sehr billig nachzurüsten, weil beide Werte schon da sind.
- **Lektion gelesen / Verweildauer:** braucht neue Ereignisse, nicht gewählt.
- **Übertragung auf dein Gerät** (Export-Datei oder Server).
- **Mehrere Geräte zusammenführen.**

## 11. Offene Fragen (nicht raten, bitte entscheiden)

1. Soll die Lernende den Eltern-Bereich **sehen** (Schloss sichtbar) oder soll er unauffällig bleiben? Empfehlung: sichtbar, mit Hinweistext.
2. Zählt der zweite Versuch (Auswahl) als Fehlerabbau? Empfehlung: nein, nur Eintippen oder späteres richtiges Wiederauftreten.
3. (erledigt) Aufbewahrung: Es gibt keine Rohzeilen, nur Tageszähler (60 Tage) und offene Fehler (150).
4. Pilotwoche: Möchten die Eltern in den Ferien einige Tage mitbeobachten, damit wir die Schwellen an dem echten Verhalten prüfen? Ohne das sind die Anfangswerte nur Platzhalter.
5. PIN vergessen: Zurücksetzen durch Löschen des Eltern-Datensatzes (Lernstand bleibt)? Empfehlung: ja.

## 12. Umsetzung in Phasen

| Phase | Inhalt | Aufwand (Schätzung) |
|---|---|---|
| 1 | **Gebaut.** Messpunkte je Antwort (Zeit, richtig/falsch, Fragetyp) in Tageszähler und offene Fehler, Schema, 14 Tests. Keine Oberfläche. Sammelt ab sofort Daten für die Kalibrierung. | erledigt |
| 2 | Auswertung (reine Funktionen in `regeln/`) mit Tests je Formel aus Abschnitt 5, Schwellen in einer Konfig. | klein bis mittel |
| 3 | Oberfläche: PIN, Übersicht, Verlauf, Problemstellen, Ferienplan, Impulse. | mittel |
| 4 | Pilotwoche, Schwellen kalibrieren, Hinweistext für die Lernende, Doku. | Beobachtung |
| später | Sicherung mit Eltern-Daten, Ansicht auf deinem Gerät. | offen |

Empfehlung: Phase 1 **vor** den Ferien einbauen und veröffentlichen, weil dann die Ferientage die Daten für die Kalibrierung liefern.

## 13. Akzeptanzkriterien (prüfbar)

- Jede beantwortete Frage zählt genau einmal in `eltern.days`. Ein Fehler beim Verbuchen stört die Runde nie.
- Die Sicherung nimmt das neue Feld an, ein alter Stand ohne `eltern` bleibt ladbar.
- Jede Formel aus Abschnitt 5 hat einen Test mit festen Zahlen, auch für die Grenzfälle „genau auf der Schwelle“ und „zu wenig Daten“.
- „Schnell und richtig“ ergibt nie „Durchgeklickt“.
- Der Eltern-Bereich ist ohne PIN nicht erreichbar, nach 5 Minuten Inaktivität gesperrt, zeigt keinen Fragetext in der Übersicht.
- 375 px, hell und dunkel, kein horizontaler Überlauf, keine Konsolenfehler.
- Ein Hinweistext für die Lernende erscheint einmalig vor der ersten Messung.
