// Gemerkte Aufgaben: richtige Antworten werden je App gespeichert und bei neuen Runden bevorzugt übergangen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choiceQuestion, questionKey } from '../../runde/index.js';
import { createRng } from '../../helfer/index.js';
import { SEEN_MAX, knownOf, rememberRight, startRound } from '../ablauf.js';

const ask = (n) => choiceQuestion({ label: 'Test', prompt: `Frage ${n}`, answer: 'a', choices: ['a', 'b'], rng: createRng(n) });

test('SEITE-VIELFALT rememberRight merkt eine Aufgabe und knownOf liefert sie wieder', () => {
  const app = { seen: {} };
  rememberRight(app, ask(1));
  assert.equal(knownOf(app).has(questionKey(ask(1))), true);
  assert.equal(knownOf(app).has(questionKey(ask(2))), false);
});

test('SEITE-VIELFALT rememberRight begrenzt den Stand und wirft die ältesten Schlüssel weg', () => {
  const app = { seen: {} };
  for (let n = 0; n < SEEN_MAX + 5; n++) rememberRight(app, ask(n));
  assert.equal(Object.keys(app.seen).length, SEEN_MAX);
  assert.equal(knownOf(app).has(questionKey(ask(0))), false);
  assert.equal(knownOf(app).has(questionKey(ask(SEEN_MAX + 4))), true);
});

test('SEITE-VIELFALT startRound: eine neue Lektion nimmt bekannte Aufgaben nur, wenn es nicht genug neue gibt', () => {
  const fresh = Array.from({ length: 10 }, (_, i) => ask(300 + i));
  const old = ask(900);
  const config = { units: [{ id: 'u' }], rounds: { lesson: () => [old, ...fresh.slice(0, 8)] } };
  const known = new Set([questionKey(old)]);
  const started = startRound({ config, mode: 'lesson', unit: { id: 'u' }, app: {}, profile: {}, rng: createRng(5), known });
  assert.equal(started.ok, true);
  const keys = [];
  for (let k = 0; k < 8; k++) {
    keys.push(questionKey(started.round.current().question));
    started.round.submit({ pick: started.round.current().question.answer });
    started.round.next();
  }
  assert.equal(keys.includes(questionKey(old)), false);
});

// Eltern-Blick Phase 1: noteAnswer verbucht Zeit und Ergebnis im App-Stand und stört die Runde nie.
import { noteAnswer } from '../ablauf.js';

test('SEITE-ELTERN noteAnswer zählt Zeit und Fehler und gibt den neuen Zeitstand zurück', () => {
  const app = {};
  const saves = [];
  const frage = { kind: 'choice', label: 'Zahlen', prompt: 'Wie heißt 69?', answer: 'soixante-neuf' };
  const erst = noteAnswer({ app, appStore: { save: () => saves.push(1) }, day: '2026-12-23', question: frage, outcome: 'bad', asked: { at: 1000, run: 0 }, now: 1400 });
  assert.deepEqual(erst, { at: 1400, run: 1 });
  assert.equal(app.eltern.days['2026-12-23'].bad, 1, '400 ms sind zu schnell und falsch');
  assert.equal(saves.length, 1);
  assert.equal(Object.keys(app.eltern.open).length, 1);
  const zweit = noteAnswer({ app, day: '2026-12-23', question: frage, outcome: 'ok', asked: erst, now: 9400 });
  assert.deepEqual(zweit, { at: 9400, run: 0 });
  assert.equal(app.eltern.days['2026-12-23'].fixed, 1);
  assert.equal(JSON.stringify(app.eltern).includes('Wie heißt'), false, 'kein Fragetext im Speicher');
});

test('SEITE-ELTERN ein Fehler beim Verbuchen bricht die Runde nicht ab', () => {
  const app = {};
  const stand = noteAnswer({ app, day: 'kein-tag', question: { kind: 'choice' }, outcome: 'ok', asked: { at: 0, run: 2 }, now: 50 });
  assert.equal(stand.run, 0);
  assert.equal(app.eltern, undefined, 'ein ungültiger Tag würde beim nächsten Laden den ganzen App-Stand verwerfen');
  assert.equal(noteAnswer({ app, day: '2026-12-23', question: null, outcome: 'ok', asked: { at: 0, run: 0 }, now: 5 }).run, 0);
});
