// Tests für die Messpunkte des Eltern-Blicks: schnell und falsch, Serien, Fehlerabbau, Grenzen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DAYS, MAX_OPEN, MIN_MS, REPEAT_WINDOW_DAYS, SERIES_LENGTH, elternOf, keyHash, minMsOf, recordAnswer } from '../src/eltern.js';

const leer = () => elternOf({});
const antwort = (e, extra) => recordAnswer(e, { day: '2026-12-23', ms: 5000, kind: 'choice', outcome: 'ok', key: 'a', run: 0, ...extra });

test('ELTERN: eine langsame richtige Antwort zählt nur als Antwort', () => {
  const { eltern, run } = antwort(leer());
  assert.deepEqual(eltern.days['2026-12-23'], { n: 1, fast: 0, bad: 0, series: 0, wrong: 0, fixed: 0 });
  assert.equal(run, 0);
});

test('ELTERN: schnell und richtig ist kein Durchklicken', () => {
  const { eltern } = antwort(leer(), { ms: 300 });
  assert.equal(eltern.days['2026-12-23'].fast, 1);
  assert.equal(eltern.days['2026-12-23'].bad, 0);
});

test('ELTERN: schnell und falsch zählt als Durchklicken, langsam und falsch nicht', () => {
  const schnell = antwort(leer(), { ms: 300, outcome: 'bad' });
  assert.equal(schnell.eltern.days['2026-12-23'].bad, 1);
  assert.equal(schnell.run, 1);
  const langsam = antwort(leer(), { ms: 9000, outcome: 'bad' });
  assert.equal(langsam.eltern.days['2026-12-23'].bad, 0);
  assert.equal(langsam.eltern.days['2026-12-23'].wrong, 1);
});

test('ELTERN: die Mindestzeit gilt je Fragetyp und genau auf der Schwelle ist die Antwort nicht zu schnell', () => {
  assert.equal(minMsOf('type'), MIN_MS.type);
  assert.equal(minMsOf('unbekannt'), 2000);
  assert.equal(antwort(leer(), { ms: MIN_MS.choice - 1, outcome: 'bad' }).eltern.days['2026-12-23'].bad, 1);
  assert.equal(antwort(leer(), { ms: MIN_MS.choice, outcome: 'bad' }).eltern.days['2026-12-23'].bad, 0);
  assert.equal(antwort(leer(), { ms: MIN_MS.type - 1, kind: 'type', outcome: 'bad' }).eltern.days['2026-12-23'].bad, 1);
});

test('ELTERN: drei schnelle Fehler in Folge sind genau eine Serie, eine richtige Antwort unterbricht sie', () => {
  let e = leer();
  let run = 0;
  for (let i = 0; i < SERIES_LENGTH + 2; i++) ({ eltern: e, run } = recordAnswer(e, { day: '2026-12-23', ms: 100, kind: 'choice', outcome: 'bad', key: `k${i}`, run }));
  assert.equal(e.days['2026-12-23'].series, 1, 'die Serie zählt nur einmal, auch bei fünf Fehlern');
  ({ eltern: e, run } = recordAnswer(e, { day: '2026-12-23', ms: 100, kind: 'choice', outcome: 'ok', key: 'x', run }));
  assert.equal(run, 0);
  for (let i = 0; i < SERIES_LENGTH; i++) ({ eltern: e, run } = recordAnswer(e, { day: '2026-12-23', ms: 100, kind: 'choice', outcome: 'bad', key: `m${i}`, run }));
  assert.equal(e.days['2026-12-23'].series, 2);
});

test('ELTERN: ein Fehler wird offen, richtig im Zeitfenster zählt als abgebaut und schließt ihn', () => {
  let { eltern } = antwort(leer(), { outcome: 'bad', key: 'f' });
  assert.deepEqual(eltern.open.f, { d: '2026-12-23', n: 1 });
  ({ eltern } = recordAnswer(eltern, { day: '2026-12-30', ms: 5000, kind: 'choice', outcome: 'ok', key: 'f' }));
  assert.equal(eltern.days['2026-12-30'].fixed, 1);
  assert.equal(Object.hasOwn(eltern.open, 'f'), false);
  assert.equal(REPEAT_WINDOW_DAYS, 7);
});

test('ELTERN: richtig erst nach dem Zeitfenster schließt den Fehler, zählt aber nicht als Abbau', () => {
  let { eltern } = antwort(leer(), { outcome: 'bad', key: 'f' });
  ({ eltern } = recordAnswer(eltern, { day: '2027-01-01', ms: 5000, kind: 'choice', outcome: 'ok', key: 'f' }));
  assert.equal(eltern.days['2027-01-01'].fixed, 0);
  assert.equal(Object.hasOwn(eltern.open, 'f'), false);
});

test('ELTERN: ein wiederholter Fehler erhöht den Zähler, knapp richtig gilt als richtig', () => {
  let { eltern } = antwort(leer(), { outcome: 'bad', key: 'f' });
  ({ eltern } = recordAnswer(eltern, { day: '2026-12-24', ms: 5000, kind: 'choice', outcome: 'bad', key: 'f' }));
  assert.deepEqual(eltern.open.f, { d: '2026-12-24', n: 2 });
  ({ eltern } = recordAnswer(eltern, { day: '2026-12-24', ms: 5000, kind: 'choice', outcome: 'almost', key: 'f' }));
  assert.equal(Object.hasOwn(eltern.open, 'f'), false);
});

test('ELTERN: Aufruf ändert den übergebenen Stand nicht, und ms muss eine Zahl ab 0 sein', () => {
  const e = leer();
  antwort(e, { outcome: 'bad', key: 'f' });
  assert.deepEqual(e, { days: {}, open: {} });
  assert.throws(() => antwort(e, { ms: -1 }), RangeError);
  assert.throws(() => antwort(e, { ms: NaN }), RangeError);
});

test('ELTERN: ein ungültiger Tag wirft und landet nie im Stand', () => {
  assert.throws(() => antwort(leer(), { day: 'kein-tag' }), TypeError);
  assert.throws(() => antwort(leer(), { day: '2026-02-31' }), TypeError);
});

test('ELTERN: der Stand bleibt klein: höchstens 60 Tage und 150 offene Fehler', () => {
  let e = leer();
  for (let i = 0; i < MAX_DAYS + 5; i++) {
    const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    ({ eltern: e } = recordAnswer(e, { day, ms: 5000, kind: 'choice', outcome: 'ok', key: 'k' }));
  }
  assert.equal(Object.keys(e.days).length, MAX_DAYS);
  assert.equal(Object.hasOwn(e.days, '2026-01-01'), false, 'die ältesten Tage fallen zuerst heraus');
  let f = leer();
  for (let i = 0; i < MAX_OPEN + 10; i++) ({ eltern: f } = recordAnswer(f, { day: '2026-12-23', ms: 5000, kind: 'choice', outcome: 'bad', key: `k${i}` }));
  assert.equal(Object.keys(f.open).length, MAX_OPEN);
});

test('ELTERN: keyHash ist stabil, kurz und enthält keinen Klartext', () => {
  assert.equal(keyHash('Wie heißt 69?'), keyHash('Wie heißt 69?'));
  assert.notEqual(keyHash('a'), keyHash('b'));
  assert.ok(keyHash('Ein sehr langer Fragetext '.repeat(20)).length <= 8);
  assert.doesNotMatch(keyHash('Wie heißt 69?'), /heißt/);
});
