// Vertragstest für die Vorlage apps/_template: die Vorlage muss mit ihrem eigenen Lernstoff laufen, sonst ist sie
// kein Startpunkt für eine neue App (AGENTS.md: "Neue App anlegen").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../../helfer/index.js';
import logic from '../logic.js';
import { paketVon } from '../../tests/laden.js';

const paket = paketVon('franzoesisch-arbeit');
const app = logic.create(paket);
const UNITS = paket.manifest.units;

test('FRANZÖSISCH-ARBEIT: Runden und Blitz liefern gültige Fragen', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rng = createRng(seed);
    assert.equal(app.rounds.lesson(UNITS[seed % UNITS.length], rng).length, 8);
    assert.equal(app.rounds.quick(rng).length, 5);
    assert.equal(app.blitz(rng).kind, 'choice');
  }
});

test('FRANZÖSISCH-ARBEIT: das Beispieldiagramm hat einen Alternativtext', () => {
  const element = logic.diagrams.tableDiagram(['a'], [['b']], [1], 'Test');
  assert.equal(element.props.role, 'img');
  assert.match(element.props['aria-label'], /Test/);
});
