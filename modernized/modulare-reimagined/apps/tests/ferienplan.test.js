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

test('FERIENPLAN: Englisch-Arbeit und Hilfe verweisen nur auf Seiten, die es wirklich gibt', () => {
  for (const day of manifest.plan.days) {
    assert.ok(day.english.links.length >= 1, `${day.unit}: Englisch ohne Link`);
    const links = [...day.english.links, ...day.help.mission.links, ...day.help.english.links];
    for (const { app, unit } of links) {
      const ids = paketVon(app).manifest.units.map((u) => u.id);
      assert.ok(ids.includes(unit), `${day.unit}: ${app}/${unit} gibt es nicht`);
    }
    for (const block of ['mission', 'english']) {
      assert.ok(day.help[block].links.length >= 1, `${day.unit}: ${block} hat keine Lektion in der Hilfe`);
      assert.ok(day.help[block].tip.length > 40, `${day.unit}: ${block} hat keine Erklärung`);
      assert.ok(day.help[block].parents.length > 40, `${day.unit}: ${block} hat keine Eltern-Karte`);
    }
  }
});

test('FERIENPLAN: Ein Tag dauert höchstens 45 Minuten, und die Minuten im Englisch-Text ergeben genau den Block', () => {
  const steps = manifest.plan.steps;
  assert.deepEqual(steps.map((s) => s.id), ['move', 'mission', 'english', 'paint', 'ampel']);
  assert.equal(steps.reduce((sum, s) => sum + s.minutes, 0), 45);
  const englisch = steps.find((s) => s.id === 'english').minutes;
  for (const day of manifest.plan.days) {
    const minuten = [...day.english.text.matchAll(/ca\. (\d+) Min/g)].map((m) => Number(m[1]));
    assert.ok(minuten.length >= 2, `${day.unit}: Englisch ohne Minutenangaben`);
    assert.equal(minuten.reduce((a, b) => a + b, 0), englisch, `${day.unit}: Minuten ergeben nicht ${englisch}`);
  }
});

test('FERIENPLAN: Die Englisch-Arbeit baut auf: Grammatik vor Lückentext vor E-Mail, alle Vokabelseiten kommen vor', () => {
  const days = manifest.plan.days;
  const erster = (app, unit) => days.findIndex((d) => d.english.links.some((l) => l.app === app && l.unit === unit));
  assert.ok(erster('englisch', 'simple-past') < erster('englisch', 'present-perfect'));
  assert.ok(erster('englisch', 'present-perfect') < erster('englisch', 'past-or-perfect'));
  assert.ok(erster('englisch-unit-1', 'luecke-1') < erster('englisch-unit-1', 'luecke-2'));
  assert.ok(erster('englisch-unit-1', 'mail-aufbau') <= erster('englisch-unit-1', 'mail-london'));
  assert.ok(erster('englisch-unit-1', 'luecke-2') < days.findIndex((d) => /Schreibe auf Papier/.test(d.english.text)));
  for (const unit of ['vok-1', 'vok-2', 'vok-3', 'vok-4', 'vok-5', 'vok-kompass']) assert.ok(erster('englisch-unit-1', unit) >= 0, `${unit} kommt im Plan nicht vor`);
  // Die E-Mail wird vor dem Vokabeltest (Mo 11.1.) fertig und von den Eltern gelesen.
  assert.match(days.find((d) => d.date === '2027-01-07').english.text, /Eltern-Blick/);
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
