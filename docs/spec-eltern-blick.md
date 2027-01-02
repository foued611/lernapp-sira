# Spec: Eltern-Blick (Lernstand und Arbeitsweise)

Status: Phase 1 (Messpunkte) ist live, Phase 2 bis 4 sind nicht gebaut. Stand 02.01.2027, mit dem Code abgeglichen. Arbeitspakete: `docs/plan-eltern-blick.md`. Codepfade gelten ab `modernized/modulare-reimagined/`.

Was mit **(Frage n)** markiert ist, ist ein Vorschlag. Es gilt erst, wenn die Eltern die Frage in Abschnitt 9 beantwortet haben.

## 1. Worum es geht

Die Eltern wollen zwei Dinge wissen:
1. Wie ist der **Lernstand**: Was sitzt, was nicht?
2. Arbeitet das Kind **gewissenhaft** oder klickt es nur durch?

**Von den Eltern entschieden**
- Der Eltern-Bereich liegt auf dem Gerät des Kindes, geschützt mit einer PIN. Kein Server, keine Übertragung.
- „Gewissenhaft“ heißt: (a) Zeit pro Aufgabe und (b) Fehler und Wiederholung.
- Ist die PIN vergessen, legt man eine neue fest. Alle Daten bleiben erhalten.

**Nicht-Ziele:** kein Konto, kein Tracking durch Dritte, kein „Fleißscore“ als einzelne Zahl, keine Rangliste, kein Sperren oder Bestrafen, keine Überwachung außerhalb der App. Der Bereich soll Gespräche anstoßen, nicht kontrollieren.

## 2. Welche Daten es gibt

| Was | Feld im App-Stand |
|---|---|
| Je Seite: Sterne, Genauigkeit der letzten Lektionsrunde, letzter Übungstag, Auffrisch-Stufe | `stars`, `acc`, `last`, `box` |
| Je Seite: Themen, die in der letzten Lektionsrunde im ersten Versuch falsch waren | `missed` |
| Zähler je Tag und offene Fehler je Frage (Phase 1) | `eltern` |

**Thema** ist das Feld `skill` einer Frage, sonst ihr Etikett (`label`). Wie fein das ist, hängt von der App ab: `mathe`, `geometrie` und `info-zahlen` haben kein `skill`, dort teilen sich die Aufgaben einer Seite nur wenige Etiketten. Viele andere Apps nehmen mangels `skill` das Wort oder den ganzen Satz der Aufgabe (`skillOf` in `runde/src/pool.js`).

**Was als Antwort zählt:** jede abgeschlossene Frage in Lektion, Auffrischen, 2-Minuten-Runde, Kapitel-Test und Endgegner, auch der zweite Versuch und auch in abgebrochenen Runden. **Nicht erfasst** sind der Blitz (dort läuft eine Uhr, Raten gehört zum Spiel), der Mini-Check und die Spielzeuge in der Theorie.

## 3. Metriken

Alle Formeln sind reine Funktionen in `regeln/`. `heute` ist der laufende Kalendertag (`useDay` in `seiten/tag.js`), er wechselt auch in einer offenen App. „Die letzten D Tage“ sind heute und die D − 1 Tage davor. Spätere Tage (verstellte Uhr) zählen nicht. Tageszähler werden über alle Apps summiert.

### 3.1 Lernstand
- **Geübt:** Seiten mit mindestens 1 Stern.
- **Sitzt:** Seiten mit mindestens 2 Sternen (`doneUnits`, wie auf der Startseite).
- **Wackelt:** Seiten, die sitzen, deren letzte Genauigkeit `acc` aber unter 70 % liegt (`STAR_THRESHOLDS.two`). Genau 70 % wackelt nicht, ohne `acc` gibt es kein Urteil. Nötig, weil Sterne nie sinken.
- **Fällig:** `isRefreshDue(app, seite, heute)`.

### 3.2 Zeit pro Aufgabe
Die Zeit läuft von „Frage erscheint“ bis „Antwort abgeschickt“, bei Zuordnungen bis zum letzten Paar.
- **Zu schnell:** unter der Mindestzeit des Fragetyps (`MIN_MS`). Genau auf der Schwelle ist nicht zu schnell.
- **Durchgeklickt** ist eine Antwort nur, wenn sie zu schnell **und** falsch ist. Schnell und richtig ist Können.
- **Serie:** drei solche Antworten in Folge in einer Runde. Eine längere Folge zählt einmal.

Grenze: Zuordnungen enden nur dann als falsch, wenn dabei das letzte Herz verloren geht. Durchklicken ist dort kaum sichtbar.

### 3.3 Status je Tag
N = Antworten (`n`), B = zu schnell und falsch (`bad`), S = Serien (`series`). Die erste zutreffende Zeile gilt:

| Status | Regel |
|---|---|
| **Keine Aufgaben erfasst** | N = 0 |
| **Zu wenig Daten** | N < 15 |
| **Durchgeklickt** | 100·B > 25·N, oder S ≥ 2 und 100·B > 10·N |
| **Gemischt** | 100·B > 10·N oder S ≥ 1 |
| **Sorgfältig** | sonst |

Für die Woche werden die Tage ausgezählt, es gibt keine zweite Formel: „5 Tage geübt: 3 sorgfältig, 1 gemischt, 1 mit zu wenig Daten“. Je Fach stehen nur Zahlen, weil ein Fach am Tag selten 15 Antworten erreicht.

**Alle Schwellen sind unbelegte Anfangswerte:** Mindestzeit 2 s (Auswahl), 3 s (Eintippen), 4 s (Zuordnung); Serie ab 3; 10 %, 25 % und 15 Antworten. Bis die Pilotwoche ausgewertet ist (Abschnitt 7), zeigt der Bereich nur Zahlen und **kein Status-Wort**.

### 3.4 Fehler und Wiederholung

Die Zähler aus Phase 1 (`open`, `fixed`) beantworten das nicht:
- Der zweite Versuch am Rundenende zählt als Abbau, obwohl die Lösung kurz vorher zu sehen war.
- Gezählt wird je Frage. In `mathe` und `info-zahlen` werden die Zahlen neu gewürfelt, dieselbe Frage kommt kaum wieder. In einer Simulation mit den echten Aufgaben (3 Folgerunden, 15 und 30 % Fehler) kehrte dort dieselbe Frage in 1 bis 8 % der Fälle zurück, das Thema in allen. Über alle Apps kam das Thema in 91 bis 100 % wieder.
- Seite und Thema sind nicht gespeichert, der Fehler lässt sich also nicht benennen.

**Vorschlag (Fragen 2 und 3):** Gezählt wird je **Thema einer Seite**, und abgebaut ist ein Fehler erst durch eine richtige Antwort **an einem späteren Tag**. Erfasst werden Lektion und Kapitel-Test, weil nur dort die Seite bekannt ist. Je Thema steht gespeichert: `d` letzter Fehlertag, `n` Fehlertage seit dem letzten Abbau, `ok` Tag des Abbaus.

| Antwort | Wirkung (erste zutreffende Zeile) |
|---|---|
| falsch, Thema neu | `d = heute`, `n = 1` |
| falsch, `d ≥ heute` | `d = heute`, `ok` entfällt, `n` bleibt |
| falsch, `ok < heute` | neuer Fehler: `d = heute`, `n = 1`, `ok` entfällt |
| falsch, sonst | `d = heute`, `n + 1`, `ok` entfällt |
| richtig, `d < heute`, `ok` fehlt | `ok = heute` |
| richtig, sonst | keine Änderung |

Knapp richtig gilt als richtig, wie in der Runde. Daraus entstehen drei Zahlen, bewusst ohne Quote und ohne Frist: Die App selbst lässt zwischen zwei Übungen einer Seite bis zu 60 Tage Abstand (`REVIEW_STEPS`), eine feste Frist würde also auch ein Kind tadeln, das sich an den Plan hält.
- **Abgebaut:** Themen mit `ok` in den letzten 14 Tagen.
- **Offen:** Themen ohne `ok`. Dazu die Angabe, wie viele davon auf fälligen Seiten liegen.
- **Problemstelle:** offenes Thema mit `n ≥ 2` (Anfangswert, nicht belegt). Je Seite höchstens 5, nach `n`, dann nach `d` absteigend.

## 4. Datenmodell

Alles liegt im App-Stand unter `eltern` (Schema: `speicher/src/schema.js`).

**Phase 1, live**
- `days[YYYY-MM-DD] = { n, fast, bad, series, wrong, fixed }`, höchstens 60 Tage.
- `open[hash] = { d, n }`, höchstens 150.

**Phase 2, geplant**
- `topics[hash] = { u, s, d, n, ok? }` ersetzt `open`: `u` Seite, `s` Thema im Klartext, für die Anzeige auf 80 Zeichen gekürzt (Frage 3). Der Schlüssel ist `keyHash` aus Seite und **ungekürztem** Thema. Höchstens 150 je App: Beim Schreiben fallen zuerst Themen heraus, deren `ok` 14 Tage oder länger zurückliegt, dann die mit dem ältesten `d`.
- `open` und `fixed` werden nicht mehr geschrieben. Alte Werte fließen nicht ein, ein Stand mit ihnen bleibt ladbar.
- `times[fragetyp]`: sechs Paare `[Antworten, falsch]` mit den Grenzen 1, 2, 3, 4 und 6 s (ein Wert auf der Grenze gehört zur höheren Klasse). Nur damit lassen sich die Mindestzeiten prüfen. Nach der Kalibrierung entfällt das Feld.

**PIN:** eigener Schlüssel in `localStorage`, wie das Farbschema, und damit nicht in der Sicherung. Gespeichert werden nur Salz und Hash.

## 5. Oberfläche

**Zugang (Frage 1):** Textlink „Für Eltern“ am Ende der Startseite, Adresse `?ansicht=eltern`. Ohne PIN wird zuerst eine vierstellige PIN festgelegt (zweimal eingeben). Der Bereich sperrt nach 5 Minuten ohne Eingabe und bei jedem Neuladen.

**Eine Seite, drei Abschnitte:**

| Abschnitt | Inhalt |
|---|---|
| **Übersicht** | Letzte 7 Tage: Tage mit Antworten, Antworten, zu schnell und falsch; nach der Kalibrierung die Auszählung aus 3.3 |
| | Themen: abgebaut (14 Tage), offen, davon auf fälligen Seiten |
| | Je Fach: geübt, sitzt, wackelt, fällig, jeweils von allen Seiten; „3 von 64 Antworten zu schnell und falsch (7 Tage)“ |
| | Bis zu 3 Gesprächsimpulse |
| **Verlauf** | Tabelle, 14 Tage: Antworten, zu schnell und falsch, Serien, nach der Kalibrierung der Status |
| **Problemstellen** | Je Seite: letzte Genauigkeit und Problemstellen mit „an n Tagen falsch, zuletzt am …“ |
| | Darunter „zuletzt schwer“: Themen aus `missed`, die nicht schon darüber stehen |

Je Fach zählen nur Apps, in denen es mindestens einen Stern oder eine erfasste Antwort gibt. Der Ferienplan zählt nicht mit. Neben jedem Status steht seine Regel in einem Satz. Ein Abschnitt ohne Daten sagt das in einem Satz. Ist der Speicher nicht nutzbar, erscheint die Meldung der App statt leerer Zahlen.

**Gesprächsimpulse** sind feste Sätze mit eingesetzten Zahlen, keine KI-Texte. In dieser Reihenfolge:
1. Mindestens 3 Themen abgebaut: „In den letzten 14 Tagen sitzen 6 Themen, die vorher falsch waren. Das ist ein Lob wert.“
2. Problemstelle mit dem höchsten `n`, bei Gleichstand die jüngste: „‚Ausklammern‘ (Seite …) war an 3 Tagen falsch. Lasst es euch erklären.“
3. Nach der Kalibrierung, wenn der letzte Tag mit Antworten „Durchgeklickt“ ist: „Am 05.01. gab es viele schnelle Fehlversuche. War es zu schwer, zu viel oder langweilig?“

## 6. Risiken

- **Das Kind weiß noch nichts davon.** Phase 1 misst seit der Veröffentlichung am 22.12.2026, und die App sagt es nicht. Der Hinweis ist deshalb das erste Paket. Text: „Die App zählt mit, wie schnell du antwortest und welche Themen noch schwer sind. Das bleibt auf diesem Gerät. Deine Eltern können es ansehen, damit sie dir helfen können.“ Ob die Messung bis dahin pausiert, ist Frage 6.
- **Die PIN ist kein Sicherheitsmerkmal.** Der Browserspeicher ist mit Werkzeugen lesbar, vier Ziffern sind schnell durchprobiert. Die Oberfläche sagt das und rät von einer PIN ab, die auch anderswo gilt.
- **Auch das Kind kann eine neue PIN festlegen** und sieht dann die Auswertung. Das folgt aus der Entscheidung, dass bei vergessener PIN die Daten bleiben. Der Bereich zeigt deshalb, seit wann die PIN gilt, so fällt ein Wechsel auf.
- **Wer zuerst kommt, legt die PIN fest.** Die Eltern sollten sie gleich nach der Veröffentlichung setzen.
- **Die Sicherungsdatei ist offen lesbar.** „Fortschritt sichern“ nimmt `eltern` mit, mit Phase 2 auch die Themen im Klartext. Die PIN schützt die Datei nicht.
- **Daten können fehlen.** Der Bereich sieht nur diesen Browser. Das Zurücksetzen einer App löscht auch ihre `eltern`-Daten. Üben mehrere Kinder im selben Browser, vermischen sich die Zahlen.
- **Fehlalarme.** Zeit ist ein Hinweis, kein Beweis. Auch Problemstellen entstehen durch Zufall: In der Simulation bekam ein Kind, das immer 85 % richtig hat, nach fünf Übungstagen etwa auf jeder zweiten bis fünften Seite eine. Deshalb stehen überall Zahlen und die Seite dabei.
- **Abbau durch Glück.** Auch am Folgetag kann eine Auswahl geraten sein, und bei breiten Themen genügt eine leichte Aufgabe. Ein neuer Fehler öffnet das Thema wieder.
- **Messung wird zum Spiel.** Langsamkeit bringt keinen Bonus, „zu schnell“ zählt nur zusammen mit falsch.

## 7. Pilotwoche und Erfolg

**Pilotwoche (Frage 4):** 7 Übungstage nach Phase 2. Die Eltern notieren an Tagen, an denen sie dabei sind, ob ernsthaft gearbeitet wurde. Es zählen Tage mit mindestens 15 Antworten. Der Status wird eingeschaltet, wenn alles zutrifft:
- Mindestens 3 Tage sind notiert. Sonst läuft der Pilot weiter.
- Kein als ernsthaft notierter Tag ergibt „Durchgeklickt“. Sonst Schwellen anpassen und erneut prüfen.
- Je Fragetyp ist der Fehleranteil unter der Mindestzeit mindestens doppelt so hoch wie darüber, bei mindestens 20 Antworten auf jeder Seite (beides gesetzt, nicht belegt). Sonst eine andere Klassengrenze aus `times` wählen. Ein Fragetyp mit zu wenig Antworten behält den Anfangswert, und das steht im Ergebnis.

Eine geänderte Mindestzeit gilt nur für neue Tage, alte Zähler lassen sich nicht umrechnen.

**Erfolg nach vier Wochen:** Die Eltern können beide Fragen aus Abschnitt 1 mit dem Bereich beantworten, Themen werden abgebaut, und der Anteil „zu schnell und falsch“ bleibt unter 10 % oder sinkt. Bei einem Kind ist das eine Beobachtung, kein Nachweis.

## 8. Geparkt

- **Ferienplan im Eltern-Bereich:** Der Plan endet am 09.01.2027, voraussichtlich bevor der Bereich fertig ist. Schritte, Ampeln und Eltern-Karten stehen schon im Ferienplan selbst.
- **Ampel-Ehrlichkeit:** Passt die Ampel zur Genauigkeit des Tages?
- **Verweildauer, Lektion gelesen:** braucht neue Messpunkte.
- **Ansicht auf einem anderen Gerät, mehrere Geräte zusammenführen.**

## 9. Offene Fragen an die Eltern

1. **Sieht das Kind den Eltern-Bereich?** Empfehlung: ja, als Textlink. Wer eine heimliche Messung entdeckt, verliert Vertrauen. Bei Nein entfällt nur der Link, der Hinweis an das Kind bleibt empfohlen.
2. **Zählt der zweite Versuch derselben Runde als Fehlerabbau?** Heute zählt er. Empfehlung: nein, erst eine richtige Antwort an einem späteren Tag. Nur der Abstand zeigt, ob etwas hängen blieb.
3. **Fehler je Thema statt je Frage zählen und das Thema im Klartext speichern?** Empfehlung: ja. Sonst bleiben Mathe und die Zahlen-App ohne Aussage, und der Bereich kann keine Stelle nennen. Das Thema kann ein Übungssatz aus der App sein, nie eine Antwort des Kindes. `missed` und `seen` enthalten solche Texte schon heute.
4. **An welchen Tagen der Pilotwoche könnt ihr mitbeobachten?** Empfehlung: mindestens 3. Ohne Beobachtung bleibt der Status ausgeblendet.
5. **Entschieden am 02.01.2027:** Ist die PIN vergessen, legt man eine neue fest, die Daten bleiben.
6. **Pausiert die Messung, bis das Kind den Hinweis bestätigt hat?** Heute läuft sie. Empfehlung: ja, und die bis dahin gesammelten `eltern`-Daten werden bei der Bestätigung gelöscht, weil das Kind nichts davon wusste. Preis: Ohne Bestätigung gibt es keine Daten. Sagen könnt ihr es dem Kind schon jetzt.

## 10. Phasen und Akzeptanzkriterien

Kriterien mit einer Frage gelten in der empfohlenen Form und werden angepasst, falls die Antwort anders ausfällt.

**Phase 1, Messpunkte je Antwort: live**
- Jede erfasste Antwort zählt genau einmal in `eltern.days`. Ein Fehler beim Verbuchen stört die Runde nie.
- Ein Stand ohne `eltern` bleibt ladbar, die Sicherung nimmt das Feld an.
- Ein ungültiger Tag landet nie im Stand. Bleibt die App über Nacht offen, zählen Antworten zum neuen Tag (höchstens eine Minute verzögert). Beides ist seit dem 02.01.2027 live.

**Phase 2, Hinweis, Themen, Auswertung: offen**
- Der Hinweis erscheint bis „Verstanden“ und danach nicht wieder. Vorher ändert sich `eltern` nicht, mit der Bestätigung ist es leer (Frage 6).
- Falsch und im zweiten Versuch richtig ergibt keinen Abbau, richtig am nächsten Tag schon (Frage 2).
- Falsch an zwei Tagen ergibt eine Problemstelle. Falsch, an einem späteren Tag richtig, danach wieder falsch ergibt `n = 1` (Frage 3).
- Jede Zeile der Tabellen in 3.3 und 3.4 hat Tests: auf der Schwelle, knapp daneben, ohne Daten.
- Ein Stand aus Phase 1 (mit `open`) lädt mit unveränderten Sternen und XP.

**Phase 3, PIN, Zugang, Ansicht: offen**
- Ohne richtige PIN steht kein Wert des Bereichs im HTML der Seite. Nach 5 Minuten ohne Eingabe und nach Neuladen ist er gesperrt.
- Die Sicherungsdatei enthält weder PIN noch Hash.
- Über „PIN vergessen“ lässt sich eine neue PIN festlegen. `eltern`, Sterne und XP bleiben unverändert, und der Bereich zeigt das Datum der PIN.
- Vor der Kalibrierung erscheint kein Status-Wort.
- 375 px, hell und dunkel: kein horizontaler Überlauf, keine Konsolenfehler, Ziele mindestens 44 px, mit Tastatur bedienbar. Das wird von Hand geprüft, einen Browser-Testlauf hat das Projekt nicht.

**Phase 4, Kalibrierung: offen**
- Die Bedingungen aus Abschnitt 7 sind erfüllt. Ergebnis und Schwellen stehen in 3.3, ohne Namen und ohne Rohdaten. `times` ist entfernt.
