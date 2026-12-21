// Tests für den Tagesplan: Abhaken, Ampel, Tag geschafft, Sterne und der nächste offene Tag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allDaysDone, ampelOf, applyPlan, carryOver, dateState, doneDays, doneStepsOf, helpLevel, isPlanDayDone, nextPlanDay, setAmpel, toggleStep } from '../src/plan.js';

const SCHRITTE = ['move', 'mission', 'english', 'french', 'paint'];
const ampeln = (plan, id, mission = 'green', english = 'green', french = 'green') => setAmpel(setAmpel(setAmpel(plan, id, 'mission', mission), id, 'english', english), id, 'french', french);
const komplett = (plan, id) => ampeln(SCHRITTE.reduce((p, step) => toggleStep(p, id, step), plan), id);

test('PLAN: ein Schritt wird an- und wieder abgehakt, der alte Plan bleibt unverändert', () => {
  const leer = {};
  const an = toggleStep(leer, 'tag-01', 'move');
  assert.deepEqual(an['tag-01'].done, ['move']);
  assert.deepEqual(leer, {});
  assert.deepEqual(toggleStep(an, 'tag-01', 'move')['tag-01'].done, []);
});

test('PLAN: die Schritte stehen immer in der Reihenfolge des Tagesablaufs', () => {
  let plan = toggleStep({}, 'tag-01', 'paint');
  plan = toggleStep(plan, 'tag-01', 'move');
  assert.deepEqual(plan['tag-01'].done, ['move', 'paint']);
});

test('PLAN: ein Tag ist erst mit fünf Schritten und allen drei Ampeln geschafft', () => {
  let plan = SCHRITTE.reduce((p, step) => toggleStep(p, 'tag-01', step), {});
  assert.equal(isPlanDayDone(plan, 'tag-01'), false);
  plan = setAmpel(plan, 'tag-01', 'mission', 'yellow');
  assert.equal(isPlanDayDone(plan, 'tag-01'), false, 'eine Ampel reicht nicht');
  plan = setAmpel(plan, 'tag-01', 'english', 'red');
  assert.equal(isPlanDayDone(plan, 'tag-01'), false, 'zwei Ampeln reichen nicht');
  plan = setAmpel(plan, 'tag-01', 'french', 'green');
  assert.equal(isPlanDayDone(plan, 'tag-01'), true, 'Gelb und Rot sind erlaubt');
  assert.equal(isPlanDayDone(setAmpel(plan, 'tag-01', 'english', null), 'tag-01'), false);
  assert.equal(isPlanDayDone(toggleStep(plan, 'tag-01', 'english'), 'tag-01'), false, 'ohne den Englisch-Schritt nicht');
  assert.equal(isPlanDayDone(toggleStep(plan, 'tag-01', 'french'), 'tag-01'), false, 'ohne den Französisch-Schritt nicht');
  assert.equal(isPlanDayDone(setAmpel(plan, 'tag-01', 'french', null), 'tag-01'), false);
});

test('PLAN: die Ampel zählt als erledigter Schritt, sobald alle drei Farben gewählt sind', () => {
  let plan = setAmpel(toggleStep({}, 'tag-01', 'mission'), 'tag-01', 'mission', 'red');
  assert.deepEqual(doneStepsOf(plan, 'tag-01'), ['mission']);
  plan = setAmpel(plan, 'tag-01', 'english', 'green');
  assert.deepEqual(doneStepsOf(plan, 'tag-01'), ['mission'], 'zwei Ampeln reichen nicht');
  plan = setAmpel(plan, 'tag-01', 'french', 'yellow');
  assert.deepEqual(doneStepsOf(plan, 'tag-01'), ['mission', 'ampel']);
  assert.equal(ampelOf(plan, 'tag-01', 'french'), 'yellow');
  assert.deepEqual(doneStepsOf({}, 'tag-01'), []);
  assert.equal(ampelOf(plan, 'tag-01', 'mission'), 'red');
  assert.equal(ampelOf(plan, 'tag-01', 'english'), 'green');
  assert.equal(ampelOf({}, 'tag-01', 'english'), null);
});

test('PLAN: ein alter Stand mit nur einer Ampel (ampel) bleibt lesbar, der Tag zählt aber noch nicht als geschafft', () => {
  const alt = { 'tag-01': { done: ['move', 'mission', 'paint'], ampel: 'green' } };
  assert.equal(ampelOf(alt, 'tag-01', 'mission'), 'green');
  assert.equal(ampelOf(alt, 'tag-01', 'english'), null);
  assert.equal(isPlanDayDone(alt, 'tag-01'), false);
});

test('PLAN: Gelb gibt eine Erklärung, Rot die Eltern-Karte, Grün und keine Wahl keine Hilfe', () => {
  assert.equal(helpLevel('yellow'), 'explain');
  assert.equal(helpLevel('red'), 'parents');
  assert.equal(helpLevel('green'), null);
  assert.equal(helpLevel(null), null);
});

test('PLAN: die Erklärung von gestern kommt nur, wenn die Englisch-Ampel des Vortags nicht grün war', () => {
  const days = [{ unit: 'tag-01' }, { unit: 'tag-02' }, { unit: 'tag-03' }];
  assert.equal(carryOver({}, days, 'tag-01'), null, 'der erste Tag hat keinen Vortag');
  assert.equal(carryOver({}, days, 'tag-02'), null, 'ohne Wahl keine Erklärung');
  assert.deepEqual(carryOver(ampeln({}, 'tag-01', 'green', 'yellow'), days, 'tag-02'), { color: 'yellow', from: 'tag-01' });
  assert.deepEqual(carryOver(ampeln({}, 'tag-02', 'green', 'red'), days, 'tag-03'), { color: 'red', from: 'tag-02' });
  assert.equal(carryOver(ampeln({}, 'tag-01', 'red', 'green'), days, 'tag-02'), null, 'nur die Englisch-Ampel zählt');
  assert.equal(carryOver(ampeln({}, 'tag-01', 'green', 'yellow'), days, 'tag-unbekannt'), null);
});

test('PLAN: unbekannte Schritte und Farben werden abgelehnt', () => {
  assert.throws(() => toggleStep({}, 'tag-01', 'ampel'), RangeError);
  assert.throws(() => toggleStep({}, 'tag-01', 'constructor'), RangeError);
  assert.throws(() => setAmpel({}, 'tag-01', 'mission', 'blau'), RangeError);
  assert.throws(() => setAmpel({}, 'tag-01', 'paint', 'green'), RangeError);
  assert.throws(() => setAmpel({}, 'tag-01', '__proto__', 'green'), RangeError);
});

test('PLAN: geschaffte Tage bekommen Sterne, ein wieder geöffneter Tag verliert sie', () => {
  const ids = ['tag-01', 'tag-02'];
  const app = { stars: { fremd: 2 }, badges: {} };
  applyPlan(app, komplett({}, 'tag-01'), ids, 'ferien-fertig');
  assert.deepEqual(app.stars, { fremd: 2, 'tag-01': 3 });
  assert.deepEqual(app.badges, {});
  applyPlan(app, setAmpel(komplett({}, 'tag-01'), 'tag-01', 'english', null), ids, 'ferien-fertig');
  assert.deepEqual(app.stars, { fremd: 2 });
});

test('PLAN: die Trophäe kommt erst, wenn alle Tage geschafft sind', () => {
  const ids = ['tag-01', 'tag-02'];
  const app = {};
  const plan = komplett(komplett({}, 'tag-01'), 'tag-02');
  applyPlan(app, plan, ids, 'ferien-fertig');
  assert.equal(allDaysDone(plan, ids), true);
  assert.equal(doneDays(plan, ids), 2);
  assert.deepEqual(app.badges, { 'ferien-fertig': true });
  assert.equal(allDaysDone({}, []), false);
});

test('PLAN: der nächste Tag ist der erste noch nicht geschaffte, verpasste Tage bleiben oben', () => {
  const days = [{ unit: 'tag-01', date: '2026-12-23' }, { unit: 'tag-02', date: '2026-12-25' }, { unit: 'tag-03', date: '2026-12-26' }];
  const plan = komplett({}, 'tag-02');
  assert.equal(nextPlanDay(plan, days).unit, 'tag-01');
  assert.equal(nextPlanDay(komplett(plan, 'tag-01'), days).unit, 'tag-03');
  assert.equal(nextPlanDay(komplett(komplett(plan, 'tag-01'), 'tag-03'), days), null);
});

test('PLAN: ein Tag liegt in der Vergangenheit, ist heute oder kommt noch', () => {
  assert.equal(dateState('2026-12-23', '2026-12-25'), 'past');
  assert.equal(dateState('2026-12-25', '2026-12-25'), 'today');
  assert.equal(dateState('2027-01-02', '2026-12-25'), 'future');
});
