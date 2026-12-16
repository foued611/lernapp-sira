# Lehrplan-Abgleich Informatik, Python-Werkstatt (Gymnasium BW, Klasse 7)

Stand: 2026-11-21. App: `info-python` (Python-Werkstatt).

## Quellen und Stand der Prüfung

- Im Bildungsplan 2016 Baden-Württemberg gibt es für Klasse 7 im Aufbaukurs Informatik den Punkt "3.1.2 Algorithmen". Der genaue Wortlaut der Standards konnte nicht abgerufen werden (bildungsplaene-bw.de verlangte eine Freigabe, das PDF von schule-bw.de wurde weitergeleitet). Die Zuordnung unten ist deshalb nicht amtlich geprüft.
- Welche Programmiersprache die Schule nutzt, schreibt der Bildungsplan nach heutigem Kenntnisstand nicht vor. Dass Sira Python mit Turtle verwendet, stammt aus der Angabe der Familie. Ein Foto der Schul-App liegt nicht vor.
- Ein Lehrwerk wurde nicht festgelegt. Die Themenliste ist eigener Text, kein Buchinhalt.

## Zuordnung

| Seite in der App | Grundbaustein | Inhalt |
|---|---|---|
| python-start | Sequenz | Programm, print, Zeile für Zeile |
| variablen | Variable | Zuweisung, Rechnen, Text und Zahl |
| turtle-start | Sequenz | forward, left, right, Stift, Farbe |
| schleifen | Wiederholung | for, range, Einrückung |
| muster | Wiederholung | Vielecke und Muster mit Schleife |
| entscheiden | Verzweigung | if, elif, else, Vergleiche |
| zeichnen | Sequenz | Koordinatensystem, goto, home, setheading, backward, circle, dot, pensize, Figuren planen |
| farben | Sequenz | from turtle import *, pencolor, fillcolor, begin_fill, end_fill, Figuren ohne Verbindungslinie |
| arbeit-befehle | Sequenz | Klassenarbeit-Training: Dreieck, Viereck und Farben von Hand aufschreiben, englische Bedeutung der Befehle |
| arbeit-zahlen | (Zahlensysteme) | Klassenarbeit-Training: Dezimal, Binär, Hexadezimal umrechnen, ohne Code-Labor |

## Klassenarbeit-Training

- Die Seiten `arbeit-befehle` und `arbeit-zahlen` stehen in der Gruppe "Klassenarbeit-Training". Grundlage ist der Lernzettel der Klassenarbeit (Dreieck und Viereck programmieren, Dezimal, Hex und Binär umrechnen, pencolor und fillcolor). Der Zettel stammt von der Schülerin, nicht von der Lehrkraft.
- Die Umrechnungsaufgaben werden im Test aus der Frage unabhängig nachgerechnet (`apps/info-python/tests/inhalt.test.js`).
- Nicht belegt: ob die Schule die Befehle genau so schreibt wie der Zettel, und welche Zahlenbereiche in der Arbeit vorkommen.

## Aufbau

- Gruppen: Grundlagen, Turtle, Denken.
- Jede Seite hat eine Lektion, Übungsaufgaben und ein Code-Labor. Das Labor führt Python-Code in einem eigenen kleinen Interpreter aus (kein `eval`, kein echtes Python). Es versteht nur die Teilmenge, die die Seiten brauchen.
- Missionen vergleichen das gezeichnete Bild mit dem Zielbild der Musterlösung (Raster, kein Pixelvergleich). Bei Schleifen-Missionen muss das Wort `for` im Code stehen. Gefüllte Flächen (begin_fill bis end_fill) werden nach Farbe, Größe und Lage verglichen. Ohne Richtungsangabe in der Aufgabe gilt auch das gespiegelte Bild (right statt left); Aufgaben mit Richtung (Treppe, Haus, Winkel) prüfen streng. In den Aufgaben des Klassenarbeit-Trainings muss `from turtle import *` oben stehen. Weiße Linien zählen im Vergleich nicht, weil sie auf dem weißen Blatt unsichtbar sind. Seiten mit `labor.none` in `data.json` zeigen kein Code-Labor.

## Nicht enthalten

- Füllen mit begin_fill gilt nur für geschlossene Linienzüge, die Füllfarbe wird beim Aufruf von end_fill gelesen.
- while-Schleifen, Funktionen (def), input, Listen, Zufall, Dateien.
- Stoff ab Klasse 8.
- Fortschritt der Missionen wird nicht gespeichert, es gibt dafür keine XP.

## Nicht geprüft

- Amtlicher Wortlaut von 3.1.2 Algorithmen und ob die Schule Python oder blockbasierte Programmierung nutzt.
- Ob das Verhalten des Mini-Interpreters in Randfällen genau dem echten Python entspricht. Die Missionslösungen und die Beispiele der Seiten sind durch Tests abgesichert.
- Fachliche Durchsicht durch eine Lehrkraft.
