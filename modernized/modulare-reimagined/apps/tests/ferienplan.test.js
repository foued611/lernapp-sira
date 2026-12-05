// Ferienplan: Querverweise und Kalender des Tagesplans ferien-2026 gegen die echten Pakete prüfen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paketVon } from './laden.js';

const { manifest } = paketVon('ferien-2026');
const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const AUSGELASSEN = ['2026-12-24', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-03', '2027-01-10'];

test('FERIENPLAN: Jede Hauptmission verweist auf eine Seite, die in der Ziel-App wirklich existiert', () => {
  for (const day of manifest.plan.days) {
    assert.ok(day.mission.links.length >= 1, `${day.unit}: kein Link`);
    for (const { app, unit } of day.mission.links) {
      const ids = paketVon(app).manifest.units.map((u) => u.id);
      assert.ok(ids.includes(unit), `${day.unit}: ${app}/${unit} gibt es nicht`);
    }
  }
});

test('FERIENPLAN: Zwölf Tage, aufsteigende Daten, keine freien Tage, Wochentag im Titel stimmt', () => {
  const days = manifest.plan.days;
  assert.equal(days.length, 12);
  assert.deepEqual(days.map((d) => d.date), [...days.map((d) => d.date)].sort());
  for (const day of days) {
    assert.ok(!AUSGELASSEN.includes(day.date), `${day.unit}: ${day.date} ist ein freier Tag`);
    const unit = manifest.units.find((u) => u.id === day.unit);
    const date = new Date(`${day.date}T12:00:00`);
    const kurz = `${WOCHENTAG[date.getDay()]} ${date.getDate()}.${date.getMonth() + 1}.`;
    assert.ok(unit.title.includes(kurz), `${day.unit}: Titel "${unit.title}" enthält nicht "${kurz}"`);
  }
});

test('FERIENPLAN: Jeder Tag hat Bewegung mit Verben-Zeit, Mal-Moment und die Reihenfolge Französisch, Mathe, Englisch', () => {
  for (const day of manifest.plan.days) {
    assert.match(day.move, /Verben-Zeit/, `${day.unit}: Verben-Zeit fehlt`);
    assert.ok(day.paint.length > 10, `${day.unit}: Mal-Moment fehlt`);
  }
  const rang = { 'frankreich-express': 0, zahlenland: 1, 'verben-insel': 2 };
  const gruppen = manifest.units.map((u) => rang[u.group]);
  assert.deepEqual(gruppen, [...gruppen].sort((a, b) => a - b));
});
