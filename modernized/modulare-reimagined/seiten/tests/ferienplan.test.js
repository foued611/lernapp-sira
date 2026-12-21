// Ferienplan "Weihnachtsferien 2026": zwölf Tage, je Tag fünf Schritte.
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

test('SEITE-FERIENPLAN Die Seite zeigt zwölf Tage mit Datum und je fünf Schritten', () => {
  const markup = html();
  assert.equal(plan.days.length, 12);
  assert.equal((markup.match(/class="card plan-day/g) || []).length, 12);
  assert.equal((markup.match(/data-step="move"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="mission"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="english"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="french"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="paint"/g) || []).length, 12);
  assert.equal((markup.match(/data-step="ampel"/g) || []).length, 12);
  assert.match(markup, /Mi 23\.12\./);
  assert.match(markup, /Sa 9\.1\./);
});

test('SEITE-FERIENPLAN Die Ampel nennt jede Farbe als Text und ist ein Schalter', () => {
  const markup = html();
  assert.match(markup, /aria-pressed="false"/);
  // Drei Ampeln je Tag: Hauptmission, Englisch-Arbeit und Französisch-Berichtigung.
  assert.equal((markup.match(/chip ampel green/g) || []).length, 36);
  assert.equal((markup.match(/chip ampel yellow/g) || []).length, 36);
  assert.equal((markup.match(/chip ampel red/g) || []).length, 36);
  assert.equal((markup.match(/data-block="mission"/g) || []).length, 12);
  assert.equal((markup.match(/data-block="english"/g) || []).length, 12);
  assert.equal((markup.match(/data-block="french"/g) || []).length, 12);
});

const stand = (plan, unit, werte) => ({ ...plan, [unit]: { done: [], ampel: null, ampelEn: null, ampelFr: null, ...werte } });
const htmlMit = (state) => {
  const appMit = { ...app, appStore: { state: { plan: state }, save: async () => ({ ok: true }) } };
  return renderToStaticMarkup(h(Ferienplan, { app: appMit, day: '2026-12-23', storage })).replace(/\s+/g, ' ');
};

test('SEITE-FERIENPLAN Ohne gelbe oder rote Ampel erscheint keine Hilfe', () => {
  const markup = htmlMit({});
  assert.doesNotMatch(markup, /data-help=/);
  assert.doesNotMatch(markup, /Eltern-Karte/);
});

test('SEITE-FERIENPLAN Gelb zeigt die Erklärung mit Lektion, Rot zusätzlich die Eltern-Karte', () => {
  const gelb = htmlMit(stand({}, 'tag-03', { ampelEn: 'yellow' }));
  assert.match(gelb, /data-help="english-explain"/);
  assert.match(gelb, /Erklärung: Englisch-Arbeit/);
  assert.doesNotMatch(gelb, /Eltern-Karte/);
  assert.match(gelb, /href="\?app=englisch&amp;seite=present-perfect"/);
  const rot = htmlMit(stand({}, 'tag-06', { ampel: 'red' }));
  assert.match(rot, /data-help="mission-parents"/);
  assert.match(rot, /Eltern-Karte: Hauptmission/);
  assert.match(rot, /Für die Eltern:/);
  assert.match(rot, /Zahlenstrahl, Vorzeichenregel oder Kopfrechnen/);
});

test('SEITE-FERIENPLAN Am Folgetag beginnt Englisch mit der Erklärung von gestern', () => {
  const markup = htmlMit(stand({}, 'tag-01', { ampelEn: 'red' }));
  assert.match(markup, /data-help="carry-explain"/);
  assert.match(markup, /Gestern war deine Ampel bei Englisch nicht grün/);
  assert.equal((markup.match(/data-help="carry-explain"/g) || []).length, 1, 'nur am Tag 2');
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
  const model = dayModel({ unit, entry, plan, steps: plan.steps, today: entry.date, state: { [unit.id]: { done: ['move'], ampel: 'green', ampelEn: 'yellow' } } });
  assert.equal(model.isToday, true);
  assert.equal(model.done, false);
  assert.deepEqual([...model.checked], ['move']);
  assert.equal(model.ampel, 'green');
  assert.equal(model.ampelEn, 'yellow');
  assert.equal(model.ampelFr, null);
  assert.equal(model.carry, null);
});

test('SEITE-FERIENPLAN Ein unbekannter Tag in der Adresse stört die Seite nicht', () => {
  assert.doesNotThrow(() => html({ startUnit: '__proto__' }));
});
