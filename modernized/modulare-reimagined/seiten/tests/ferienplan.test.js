// Ferienplan "Weihnachtsferien 2026": zwölf Tage, je Tag vier Schritte zum Abhaken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildConfig } from '../../inhalte/index.js';
import { paketVon, logicFor } from '../../apps/tests/laden.js';
import { dayLabel, dayModel, Ferienplan } from '../ferienplan.js';

const h = createElement;
const config = buildConfig(paketVon('ferien-2026'), logicFor('ferien-2026'));
const plan = config.plan;
const app = { config, entry: { id: 'ferien-2026', title: config.title }, appStore: null };
const storage = { status: 'ok' };
const html = (props = {}) => renderToStaticMarkup(h(Ferienplan, { app, day: '2026-12-23', storage, ...props }));

test('SEITE-FERIENPLAN Die Seite zeigt zwölf Tage mit Datum und je vier Schritten', () => {
  const markup = html();
  assert.equal(plan.days.length, 12);
  assert.equal((markup.match(/class="card plan-day/g) || []).length, 12);
  assert.equal((markup.match(/data-step="move"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="mission"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="paint"/g) || []).length, 12);
  assert.match(markup, /Mi 23\.12\./);
  assert.match(markup, /Sa 9\.1\./);
});

test('SEITE-FERIENPLAN Die Ampel nennt jede Farbe als Text und ist ein Schalter', () => {
  const markup = html();
  assert.match(markup, /aria-pressed="false"/);
  assert.equal((markup.match(/chip ampel green/g) || []).length, 12);
  assert.equal((markup.match(/chip ampel yellow/g) || []).length, 12);
  assert.equal((markup.match(/chip ampel red/g) || []).length, 12);
});

test('SEITE-FERIENPLAN Der Tag in der Adresse ist offen, die Hauptmission verlinkt auf vorhandene Seiten', () => {
  const markup = html({ startUnit: 'tag-03' });
  assert.match(markup, /id="tag-03"[^>]*open|open[^>]*id="tag-03"/);
  assert.match(markup, /href="\?app=decouvertes-1&amp;seite=g-artikel"/);
});

test('SEITE-FERIENPLAN Beschriftung und Tagesmodell: heute, offen, kommt noch, geschafft', () => {
  assert.equal(dayLabel(true, 'past'), 'Geschafft');
  assert.equal(dayLabel(false, 'today'), 'Heute');
  assert.equal(dayLabel(false, 'past'), 'Noch offen');
  assert.equal(dayLabel(false, 'future'), 'Kommt noch');
  const unit = config.units[0];
  const entry = plan.days.find((d) => d.unit === unit.id);
  const model = dayModel({ unit, entry, plan, steps: plan.steps, today: entry.date, state: { [unit.id]: { done: ['move'], ampel: 'green' } } });
  assert.equal(model.isToday, true);
  assert.equal(model.done, false);
  assert.deepEqual([...model.checked], ['move']);
  assert.equal(model.ampel, 'green');
});

test('SEITE-FERIENPLAN Ein unbekannter Tag in der Adresse stört die Seite nicht', () => {
  assert.doesNotThrow(() => html({ startUnit: '__proto__' }));
});
