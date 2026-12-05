// Tests für den Tagesplan: Abhaken, Ampel, Tag geschafft, Sterne und der nächste offene Tag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allDaysDone, applyPlan, dateState, doneDays, doneStepsOf, isPlanDayDone, nextPlanDay, setAmpel, toggleStep } from '../src/plan.js';

const komplett = (plan, id) => setAmpel(['move', 'mission', 'paint'].reduce((p, step) => toggleStep(p, id, step), plan), id, 'green');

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

test('PLAN: ein Tag ist erst mit drei Schritten und einer Ampelfarbe geschafft', () => {
  let plan = ['move', 'mission', 'paint'].reduce((p, step) => toggleStep(p, 'tag-01', step), {});
  assert.equal(isPlanDayDone(plan, 'tag-01'), false);
  plan = setAmpel(plan, 'tag-01', 'yellow');
  assert.equal(isPlanDayDone(plan, 'tag-01'), true);
  assert.equal(isPlanDayDone(setAmpel(plan, 'tag-01', null), 'tag-01'), false);
});

test('PLAN: die Ampel zählt als vierter erledigter Schritt, sobald eine Farbe gewählt ist', () => {
  const plan = setAmpel(toggleStep({}, 'tag-01', 'mission'), 'tag-01', 'red');
  assert.deepEqual(doneStepsOf(plan, 'tag-01'), ['mission', 'ampel']);
  assert.deepEqual(doneStepsOf({}, 'tag-01'), []);
});

test('PLAN: unbekannte Schritte und Farben werden abgelehnt', () => {
  assert.throws(() => toggleStep({}, 'tag-01', 'ampel'), RangeError);
  assert.throws(() => toggleStep({}, 'tag-01', 'constructor'), RangeError);
  assert.throws(() => setAmpel({}, 'tag-01', 'blau'), RangeError);
});

test('PLAN: geschaffte Tage bekommen Sterne, ein wieder geöffneter Tag verliert sie', () => {
  const ids = ['tag-01', 'tag-02'];
  const app = { stars: { fremd: 2 }, badges: {} };
  applyPlan(app, komplett({}, 'tag-01'), ids, 'ferien-fertig');
  assert.deepEqual(app.stars, { fremd: 2, 'tag-01': 3 });
  assert.deepEqual(app.badges, {});
  applyPlan(app, setAmpel(komplett({}, 'tag-01'), 'tag-01', null), ids, 'ferien-fertig');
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
