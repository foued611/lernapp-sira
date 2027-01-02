// Eltern-Blick: noteAnswer verbucht Antworten im App-Stand, und gemessen wird erst nach der Bestätigung des Hinweises.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { firstBadField } from '../../speicher/src/schema.js';
import { needsHint, noteAnswer } from '../ablauf.js';
import { confirmHint } from '../hinweis.js';
import { Seiten } from '../startseite.js';
import { DAY, bootFixture } from './helpers.js';

const frage = { kind: 'choice', label: 'Auswahl', skill: 'Zahlen ab 60', prompt: 'Wie heißt 69?', answer: 'soixante-neuf' };
const profile = { messHinweis: '2027-01-03' };
const HINWEIS = /Gut zu wissen/;
const VERWEIS = /Hinweis lesen/;
const zeige = (boot) => renderToStaticMarkup(createElement(Seiten, { boot }));
// Der Testspeicher liegt im Arbeitsspeicher. Der Hinweis erscheint nur mit dauerhaftem Speicher.
const dauerhaft = async (options) => {
  const boot = await bootFixture(options);
  boot.state.storage = { ...boot.state.storage, status: 'ok' };
  return boot;
};

test('SEITE-ELTERN noteAnswer zählt Zeit und Thema, der zweite Versuch derselben Runde baut nichts ab', () => {
  const app = {};
  const saves = [];
  const basis = { profile, app, appStore: { save: () => saves.push(1) }, question: frage, unit: { id: 'zahlen' } };
  const erst = noteAnswer({ ...basis, day: '2027-01-04', outcome: 'bad', asked: { at: 1000, run: 0 }, now: 1400 });
  assert.deepEqual(erst, { at: 1400, run: 1 });
  assert.equal(app.eltern.days['2027-01-04'].bad, 1, '400 ms sind zu schnell und falsch');
  assert.equal(saves.length, 1);
  const zweit = noteAnswer({ ...basis, day: '2027-01-04', outcome: 'ok', asked: erst, now: 9400 });
  assert.deepEqual(zweit, { at: 9400, run: 0 });
  const [thema] = Object.values(app.eltern.topics);
  assert.deepEqual(thema, { u: 'zahlen', s: 'Zahlen ab 60', d: '2027-01-04', n: 1 });
  noteAnswer({ ...basis, day: '2027-01-05', outcome: 'ok', asked: zweit, now: 19400 });
  assert.equal(Object.values(app.eltern.topics)[0].ok, '2027-01-05');
  // Ein Feld, das das Schema ablehnt, kostete beim nächsten Laden Sterne und XP.
  assert.equal(firstBadField('lernwerkstatt:app:x', JSON.parse(JSON.stringify(app))), null);
});

test('SEITE-ELTERN ohne skill zählt das Etikett, ohne Seite gibt es kein Thema, im Kapitel-Test nennt sie die Frage', () => {
  const app = {};
  const basis = { profile, app, day: '2027-01-04', outcome: 'bad', asked: { at: 0, run: 0 }, now: 5000 };
  noteAnswer({ ...basis, question: { kind: 'type', label: 'Terme' }, unit: { id: 'terme' } });
  noteAnswer({ ...basis, question: frage });
  noteAnswer({ ...basis, question: { ...frage, unitId: 'kapitelseite' } });
  assert.deepEqual(Object.values(app.eltern.topics).map((t) => [t.u, t.s]), [['terme', 'Terme'], ['kapitelseite', 'Zahlen ab 60']]);
  assert.equal(app.eltern.days['2027-01-04'].n, 3);
});

test('SEITE-ELTERN ohne bestätigten Hinweis wird nichts gemessen und nichts verändert', () => {
  const alt = { days: {}, open: {} };
  const app = { eltern: alt };
  const stand = noteAnswer({ profile: {}, app, day: '2027-01-04', question: frage, unit: { id: 'zahlen' }, outcome: 'bad', asked: { at: 0, run: 1 }, now: 100 });
  assert.deepEqual(stand, { at: 100, run: 0 });
  assert.equal(app.eltern, alt);
});

test('SEITE-ELTERN ein Fehler beim Verbuchen bricht die Runde nicht ab', () => {
  const app = {};
  const stand = noteAnswer({ profile, app, day: 'kein-tag', question: { kind: 'choice' }, outcome: 'ok', asked: { at: 0, run: 2 }, now: 50 });
  assert.equal(stand.run, 0);
  assert.equal(app.eltern, undefined, 'ein ungültiger Tag würde beim nächsten Laden den ganzen App-Stand verwerfen');
  assert.equal(noteAnswer({ profile, app, day: '2026-12-23', question: null, outcome: 'ok', asked: { at: 0, run: 0 }, now: 5 }).run, 0);
});

test('SEITE-ELTERN der Hinweis steht auf der Startseite, bis er bestätigt ist, und löscht dann nur die Messdaten', async () => {
  const boot = await dauerhaft();
  const { profileStore, apps } = boot.state;
  const mathe = apps.find((a) => a.entry.id === 'mathe').appStore;
  Object.assign(mathe.state, { xp: 70, stars: { start: 2 }, eltern: { days: { [DAY]: { n: 3 } }, open: {} } });
  assert.match(zeige(boot), HINWEIS);
  assert.deepEqual(await confirmHint(profileStore, apps.map((a) => a.appStore), DAY), { ok: true });
  assert.equal(needsHint(profileStore.state), false);
  assert.equal(mathe.state.eltern, undefined);
  assert.deepEqual([mathe.state.xp, mathe.state.stars.start], [70, 2]);
  assert.doesNotMatch(zeige(boot), HINWEIS);
});

test('SEITE-ELTERN eine App verweist auf den Hinweis, bis er bestätigt ist', async () => {
  const boot = await dauerhaft({ search: '?app=mathe' });
  assert.match(zeige(boot), VERWEIS);
  boot.state.profileStore.state.messHinweis = DAY;
  assert.doesNotMatch(zeige(boot), VERWEIS);
});

test('SEITE-ELTERN ohne dauerhaften Speicher gibt es keinen Hinweis und keinen Fehler', async () => {
  assert.doesNotMatch(zeige(await bootFixture()), HINWEIS);
  assert.equal((await confirmHint(null, [], DAY)).ok, false);
});

test('SEITE-ELTERN scheitert das Löschen, bleibt der Hinweis stehen und nichts geht verloren', async () => {
  const eltern = { days: {} };
  const profile = { state: {}, save: async () => ({ ok: true }) };
  const app = { state: { eltern }, save: async () => ({ ok: false, error: 'Speicher voll' }) };
  assert.equal((await confirmHint(profile, [null, app], DAY)).error, 'Speicher voll');
  assert.equal(needsHint(profile.state), true);
  assert.equal(app.state.eltern, eltern);
});
