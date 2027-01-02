// Tests für die Messpunkte des Eltern-Blicks: schnell und falsch, Serien, Fehlerabbau, Grenzen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DAYS, MAX_TOPICS, MIN_MS, SERIES_LENGTH, TOPIC_TEXT_MAX, elternOf, keyHash, minMsOf, recordAnswer, recordTime, recordTopic } from '../src/eltern.js';

const leer = () => elternOf({});
const antwort = (e, extra) => recordAnswer(e, { day: '2026-12-23', ms: 5000, kind: 'choice', outcome: 'ok', unit: 'u', topic: 'a', run: 0, ...extra });

test('ELTERN: eine langsame richtige Antwort zählt nur als Antwort', () => {
  const { eltern, run } = antwort(leer());
  assert.deepEqual(eltern.days['2026-12-23'], { n: 1, fast: 0, bad: 0, series: 0, wrong: 0 });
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
  for (let i = 0; i < SERIES_LENGTH + 2; i++) ({ eltern: e, run } = recordAnswer(e, { day: '2026-12-23', ms: 100, kind: 'choice', outcome: 'bad', topic: `k${i}`, run }));
  assert.equal(e.days['2026-12-23'].series, 1, 'die Serie zählt nur einmal, auch bei fünf Fehlern');
  ({ eltern: e, run } = recordAnswer(e, { day: '2026-12-23', ms: 100, kind: 'choice', outcome: 'ok', topic: 'x', run }));
  assert.equal(run, 0);
  for (let i = 0; i < SERIES_LENGTH; i++) ({ eltern: e, run } = recordAnswer(e, { day: '2026-12-23', ms: 100, kind: 'choice', outcome: 'bad', topic: `m${i}`, run }));
  assert.equal(e.days['2026-12-23'].series, 2);
});

// Kurzform für ein Thema über mehrere Antworten: [Tag, falsch?].
const verlauf = (...schritte) => Object.values(schritte.reduce((topics, [day, wrong]) => recordTopic(topics, { day, unit: 'u', topic: 't', wrong }), {}))[0];

test('ELTERN: Themen folgen der Tabelle im Spec, Zeile für Zeile', () => {
  const basis = { u: 'u', s: 't' };
  assert.deepEqual(verlauf(['2027-01-04', true]), { ...basis, d: '2027-01-04', n: 1 }, 'falsch, neu');
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-04', true]), { ...basis, d: '2027-01-04', n: 1 }, 'zweimal am selben Tag ist ein Fehlertag');
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-05', true]), { ...basis, d: '2027-01-05', n: 2 }, 'falsch an einem späteren Tag');
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-05', false]), { ...basis, d: '2027-01-04', n: 1, ok: '2027-01-05' }, 'richtig an einem späteren Tag baut ab');
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-05', false], ['2027-01-05', true]), { ...basis, d: '2027-01-05', n: 2 }, 'am Tag des Abbaus wieder falsch');
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-05', false], ['2027-01-06', true]), { ...basis, d: '2027-01-06', n: 1 }, 'nach dem Abbau beginnt ein neuer Fehler');
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-05', false], ['2027-01-06', false]).ok, '2027-01-05', 'der Tag des Abbaus bleibt');
  assert.equal(verlauf(['2027-01-04', false]), undefined, 'richtig ohne Fehler legt nichts an');
});

test('ELTERN: richtig am selben Tag baut nichts ab, auch nicht der zweite Versuch der Runde', () => {
  assert.equal(verlauf(['2027-01-04', true], ['2027-01-04', false]).ok, undefined);
});

test('ELTERN: eine zurückgestellte Uhr zählt keinen Fehlertag dazu und baut nichts ab', () => {
  assert.deepEqual(verlauf(['2027-01-04', true], ['2027-01-02', true]), { u: 'u', s: 't', d: '2027-01-02', n: 1 });
  assert.equal(verlauf(['2027-01-04', true], ['2027-01-02', false]).ok, undefined);
});

test('ELTERN: knapp richtig baut ab wie richtig, ohne Seite bleiben die Themen unberührt', () => {
  let { eltern } = antwort(leer(), { outcome: 'bad' });
  const ohneSeite = antwort(eltern, { day: '2026-12-24', unit: null }).eltern;
  assert.deepEqual(ohneSeite.topics, eltern.topics);
  assert.equal(ohneSeite.days['2026-12-24'].n, 1, 'gezählt wird die Antwort trotzdem');
  ({ eltern } = antwort(eltern, { day: '2026-12-24', outcome: 'almost' }));
  assert.equal(Object.values(eltern.topics)[0].ok, '2026-12-24');
});

test('ELTERN: gleiche Themen auf zwei Seiten und lange Themen mit gleichem Anfang bleiben getrennt', () => {
  const falsch = (topics, unit, topic) => recordTopic(topics, { day: '2027-01-04', unit, topic, wrong: true });
  const lang = 'x'.repeat(TOPIC_TEXT_MAX);
  let topics = falsch(falsch({}, 'u1', 't'), 'u2', 't');
  topics = falsch(falsch(topics, 'u1', `${lang}1`), 'u1', `${lang}2`);
  assert.equal(Object.keys(topics).length, 4);
  assert.ok(Object.values(topics).every((t) => t.s.length <= TOPIC_TEXT_MAX));
});

test('ELTERN: Zeitklassen: ein Wert auf der Grenze gehört zur höheren Klasse', () => {
  let times = {};
  for (const ms of [0, 999, 1000, 1999, 2000, 3000, 4000, 5999, 6000, 90000]) times = recordTime(times, { kind: 'choice', ms, wrong: ms < 2000 });
  assert.deepEqual(times, { choice: [[2, 2], [2, 2], [1, 0], [1, 0], [2, 0], [2, 0]] });
  assert.deepEqual(Object.keys(recordTime(times, { kind: 'type', ms: 1, wrong: false })), ['choice', 'type']);
});

test('ELTERN: ein Stand aus Phase 1 wird weitergeführt, offene Fehler je Frage fallen weg', () => {
  const alt = { eltern: { days: { '2026-12-22': { n: 3, fast: 0, bad: 0, series: 0, wrong: 1, fixed: 1 } }, open: { abc: { d: '2026-12-22', n: 1 } } } };
  const { eltern } = antwort(elternOf(alt));
  assert.equal(eltern.days['2026-12-22'].n, 3);
  assert.equal(Object.hasOwn(eltern, 'open'), false);
});

test('ELTERN: Aufruf ändert den übergebenen Stand nicht, und ms muss eine Zahl ab 0 sein', () => {
  const e = leer();
  antwort(e, { outcome: 'bad', key: 'f' });
  assert.deepEqual(e, { days: {}, topics: {}, times: {} });
  assert.throws(() => antwort(e, { ms: -1 }), RangeError);
  assert.throws(() => antwort(e, { ms: NaN }), RangeError);
});

test('ELTERN: ein ungültiger Tag wirft und landet nie im Stand', () => {
  assert.throws(() => antwort(leer(), { day: 'kein-tag' }), TypeError);
  assert.throws(() => antwort(leer(), { day: '2026-02-31' }), TypeError);
});

test('ELTERN: der Stand bleibt klein: höchstens 60 Tage und 150 Themen', () => {
  let e = leer();
  for (let i = 0; i < MAX_DAYS + 5; i++) {
    const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    ({ eltern: e } = recordAnswer(e, { day, ms: 5000, kind: 'choice', outcome: 'ok', key: 'k' }));
  }
  assert.equal(Object.keys(e.days).length, MAX_DAYS);
  assert.equal(Object.hasOwn(e.days, '2026-01-01'), false, 'die ältesten Tage fallen zuerst heraus');
  // Voll: zuerst geht ein Thema, dessen Abbau 14 Tage her ist, dann das mit dem ältesten Fehler.
  const am = (topics, day, topic, wrong = true) => recordTopic(topics, { day, unit: 'u', topic, wrong });
  const namen = (topics) => Object.values(topics).map((t) => t.s);
  let t = am(am({}, '2027-01-01', 'alt'), '2027-01-02', 'abgebaut');
  t = am(t, '2027-01-03', 'abgebaut', false);
  for (let i = 0; i < MAX_TOPICS - 2; i++) t = am(t, '2027-01-10', `k${i}`);
  t = am(t, '2027-01-17', 'neu1');
  assert.equal(Object.keys(t).length, MAX_TOPICS);
  assert.deepEqual([namen(t).includes('abgebaut'), namen(t).includes('alt')], [false, true]);
  t = am(t, '2027-01-17', 'neu2');
  assert.deepEqual([namen(t).includes('alt'), namen(t).includes('neu1'), namen(t).includes('neu2')], [false, true, true]);
});

test('ELTERN: keyHash ist stabil, kurz und enthält keinen Klartext', () => {
  assert.equal(keyHash('Wie heißt 69?'), keyHash('Wie heißt 69?'));
  assert.notEqual(keyHash('a'), keyHash('b'));
  assert.ok(keyHash('Ein sehr langer Fragetext '.repeat(20)).length <= 8);
  assert.doesNotMatch(keyHash('Wie heißt 69?'), /heißt/);
});
