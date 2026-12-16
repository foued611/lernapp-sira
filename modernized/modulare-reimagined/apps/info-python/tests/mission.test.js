// Missionen: Jede Musterlösung muss laufen, ihre eigene Prüfung bestehen und die Pflichtwörter enthalten. Der Startcode und
// leere oder falsche Antworten dürfen nicht bestehen. So fällt eine Mission auf, die man ohne Aufgabe lösen könnte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runProgram } from '../python-mini.js';
import { checkMission, missionsOf } from '../mission.js';
import { paketVon } from '../../tests/laden.js';

const paket = paketVon('info-python');
const MISSIONS = paket.data.missions;
const UNITS = paket.manifest.units;

// Seiten ohne Code-Labor (labor.none, etwa das Umrechnen von Zahlensystemen) haben bewusst keine Missionen.
test('Jede Seite hat mindestens vier Missionen mit Stufen von leicht nach schwer', () => {
  for (const unit of UNITS.filter((u) => !paket.data.labor[u.id]?.none)) {
    const list = missionsOf(paket.data, unit.id);
    assert.ok(list.length >= 4, `${unit.id}: ${list.length} Missionen`);
    const levels = list.map((m) => m.level);
    assert.deepEqual(levels, [...levels].sort((a, b) => a - b), `${unit.id}: Stufen steigen nicht`);
    assert.ok(levels.every((l) => [1, 2, 3].includes(l)));
    assert.ok(Math.max(...levels) >= 2, `${unit.id}: keine schwierigere Mission`);
  }
});

test('Missionen: eindeutige Kennungen, bekannte Seiten, alle Felder', () => {
  const ids = MISSIONS.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const m of MISSIONS) {
    assert.ok(UNITS.some((u) => u.id === m.unit), m.id);
    for (const f of ['title', 'task', 'hint', 'solution']) assert.ok(String(m[f]).trim().length > 4, `${m.id}: ${f}`);
    assert.ok(m.id.startsWith(`${m.unit}-`), `${m.id}: Kennung beginnt mit der Seite`);
    if (m.kind === 'print') assert.ok(Array.isArray(m.expect) && m.expect.length, `${m.id}: expect fehlt`);
  }
});

for (const m of MISSIONS) {
  test(`Mission ${m.id}: Lösung besteht, Startcode und Leeres bestehen nicht`, () => {
    const solved = runProgram(m.solution);
    assert.equal(solved.error, null, `Musterlösung fehlerhaft: ${solved.error?.message}`);
    const verdict = checkMission(m, m.solution);
    assert.equal(verdict.ok, true, `${m.id}: ${verdict.text}`);
    assert.equal(checkMission(m, '').ok, false, 'leerer Code darf nicht bestehen');
    assert.equal(checkMission(m, m.start ?? '').ok, false, 'der Startcode allein darf nicht bestehen');
    assert.equal(checkMission(m, 'forwad(1)').status, 'fehler');
  });
}

test('Pflichtwörter: Ein richtiges Bild ohne for gilt bei Schleifen-Missionen nicht', () => {
  const m = MISSIONS.find((x) => x.id === 'schleifen-quadrat-schleife');
  const ohne = 'forward(80)\nleft(90)\nforward(80)\nleft(90)\nforward(80)\nleft(90)\nforward(80)\nleft(90)';
  const v = checkMission(m, ohne);
  assert.equal(v.ok, false);
  assert.equal(v.status, 'regel');
  assert.match(v.text, /for/);
  assert.equal(checkMission(m, m.solution.replace('range(4)', 'range(4)  ')).ok, true, 'Leerzeichen zählen nicht');
});

test('Rückmeldungen: Ausgabe, zu wenig, zu viel', () => {
  const hallo = MISSIONS.find((x) => x.id === 'python-start-hallo-welt');
  assert.equal(checkMission(hallo, 'print("hallo welt")').status, 'ausgabe');
  assert.equal(checkMission(hallo, 'x = 1').status, 'leer');
  const linie = MISSIONS.find((x) => x.id === 'turtle-start-linie');
  assert.equal(checkMission(linie, 'forward(50)').status, 'fehlt');
  assert.equal(checkMission(linie, 'forward(100)\nforward(50)').status, 'zuviel');
  assert.equal(checkMission(linie, 'penup()\nforward(100)').status, 'leer');
});

const farbMission = (id) => missionsOf(paket.data, 'farben').find((m) => m.id.endsWith(id));
const SQ = 'forward(80)\nleft(90)\nforward(80)\nleft(90)\nforward(80)\nleft(90)\nforward(80)\nleft(90)';

test('Füllen: richtige Farbe und Fläche besteht, andere Füllfarbe nicht', () => {
  const m = farbMission('rotes-quadrat');
  assert.equal(checkMission(m, `fillcolor("red")\nbegin_fill()\n${SQ}\nend_fill()`).ok, true);
  const blau = checkMission(m, `fillcolor("blue")\nbegin_fill()\n${SQ}\nend_fill()`);
  assert.equal(blau.ok, false);
  assert.equal(blau.status, 'fuellung');
});

test('Füllen: nur Rand ohne Füllung und fehlendes end_fill werden erkannt', () => {
  const m = farbMission('rotes-quadrat');
  assert.equal(checkMission(m, SQ).status, 'fuellung');
  const offen = checkMission(m, `fillcolor("red")\nbegin_fill()\n${SQ}`);
  assert.equal(offen.status, 'fuellung');
  assert.match(offen.text, /end_fill/);
});

test('Füllen: zwei Figuren mit penup bestehen, mit Verbindungslinie nicht, mit weißem Stift schon', () => {
  const m = farbMission('zwei-figuren');
  const quadrat = 'fillcolor("red")\nbegin_fill()\nfor i in range(4):\n    forward(60)\n    left(90)\nend_fill()\n';
  const dreieck = 'fillcolor("blue")\nbegin_fill()\nfor i in range(3):\n    forward(60)\n    left(120)\nend_fill()';
  assert.equal(checkMission(m, `${quadrat}penup()\nforward(100)\npendown()\n${dreieck}`).ok, true);
  assert.equal(checkMission(m, `${quadrat}forward(100)\n${dreieck}`).ok, false);
  assert.equal(checkMission(m, `${quadrat}pencolor("white")\nforward(100)\npencolor("black")\n${dreieck}`).ok, true);
});

test('Stiftfarbe: Missionen mit farbe-Flag prüfen die Linienfarbe, andere nicht', () => {
  const rot = farbMission('stiftfarbe');
  assert.equal(checkMission(rot, 'pencolor("red")\nforward(100)').ok, true);
  assert.equal(checkMission(rot, 'forward(100)').status, 'farbe');
  const linie = missionsOf(paket.data, 'turtle-start').find((m) => m.id.endsWith('linie'));
  assert.equal(checkMission(linie, 'pencolor("red")\nforward(100)').ok, true);
});

test('Seiten ohne Code-Labor haben keine Missionen', () => {
  for (const unit of UNITS.filter((u) => paket.data.labor[u.id]?.none)) assert.equal(missionsOf(paket.data, unit.id).length, 0, unit.id);
});

test('Gespiegelte Lösungen (right statt left) gelten, wenn die Aufgabe keine Richtung nennt', () => {
  const quadrat = missionsOf(paket.data, 'arbeit-befehle').find((m) => m.id.endsWith('viereck'));
  assert.equal(checkMission(quadrat, 'from turtle import *\nfor i in range(4):\n    forward(100)\n    right(90)').ok, true);
  const dreieck = missionsOf(paket.data, 'arbeit-befehle').find((m) => m.id.endsWith('dreieck'));
  assert.equal(checkMission(dreieck, 'from turtle import *\nfor i in range(3):\n    forward(100)\n    right(120)').ok, true);
});

test('Aufgaben mit Richtung (Treppe, Haus, Winkel) prüfen streng, auch das Spiegelbild gilt dort nicht', () => {
  const winkel = MISSIONS.find((m) => m.id === 'turtle-start-winkel');
  assert.equal(winkel.richtung, true);
  assert.equal(checkMission(winkel, 'forward(100)\nright(90)\nforward(60)').ok, false);
  assert.equal(checkMission(winkel, 'forward(100)\nleft(90)\nforward(60)').ok, true);
});

test('Importzeile: in den Aufgaben zur Klassenarbeit muss from turtle import * oben stehen', () => {
  const m = missionsOf(paket.data, 'arbeit-befehle').find((x) => x.id.endsWith('dreieck'));
  const code = 'for i in range(3):\n    forward(100)\n    left(120)';
  assert.equal(checkMission(m, code).status, 'import');
  assert.equal(checkMission(m, `from turtle import *\n${code}`).ok, true);
  assert.equal(checkMission(m, `# Dreieck\n\nfrom turtle import *\n${code}`).ok, true);
  assert.equal(checkMission(m, `${code}\nfrom turtle import *`).status, 'import');
});

test('Rechteck: Seitenlängen wechseln, das Quadrat besteht nicht', () => {
  const m = missionsOf(paket.data, 'arbeit-befehle').find((x) => x.id.endsWith('rechteck'));
  assert.equal(checkMission(m, 'from turtle import *\nfor i in range(2):\n    forward(120)\n    left(90)\n    forward(60)\n    left(90)').ok, true);
  assert.notEqual(checkMission(m, 'from turtle import *\nfor i in range(4):\n    forward(120)\n    left(90)').ok, true);
});

test('Importzeile: sehr viele Leerzeilen am Anfang rechnen schnell (kein exponentielles Verhalten)', () => {
  const m = missionsOf(paket.data, 'arbeit-befehle').find((x) => x.id.endsWith('dreieck'));
  const code = `${'  \n'.repeat(200)}for i in range(3):\n    forward(100)\n    left(120)`;
  const start = Date.now();
  assert.equal(checkMission(m, code).status, 'import');
  assert.ok(Date.now() - start < 500, 'Prüfung dauert zu lange');
});

test('Gespiegelte Lösung: Erfolgstext erklärt die Spiegelung', () => {
  const m = missionsOf(paket.data, 'arbeit-befehle').find((x) => x.id.endsWith('viereck'));
  assert.match(checkMission(m, 'from turtle import *\nfor i in range(4):\n    forward(100)\n    right(90)').text, /gespiegelt/);
  assert.doesNotMatch(checkMission(m, 'from turtle import *\nfor i in range(4):\n    forward(100)\n    left(90)').text, /gespiegelt/);
});
