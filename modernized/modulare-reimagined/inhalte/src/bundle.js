// Prüft ein Inhaltspaket (Bundle) als Ganzes (RULE-143). Ein Fehler lehnt das ganze Paket ab, nie Teile davon.
// Warum: Eine App mit halb geladenem Inhalt wirkt kaputt und speichert Fortschritt auf fehlende Seiten.
//
// Legacy-Vorlage: core/js/validate.js:11-45 (bundleErrors). Ergänzt um Felder, die das Schema verlangt
// (card, color, notes) und um die Prüfungen für Materiallinks (RULE-144) und Markup (SEC-003).
// Das JSON-Schema selbst prüft nur der Test (INHALTE-SCHEMA), zur Laufzeit gibt es keine Schema-Bibliothek.
import { materialErrors } from './material.js';
import { bundleMarkupErrors } from './markup.js';
import { ruleErrors } from './rule.js';

const LESSON_KEYS = ['goal', 'tldr', 'analogy', 'figure', 'steps', 'pitfall', 'rule', 'check'];
// Kennungen: Kleinbuchstaben, Ziffern, Bindestrich. Sie stehen in gespeicherten Daten und werden nie umbenannt.
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COLOR = /^#[0-9A-Fa-f]{6}$/;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isId = (v) => typeof v === 'string' && ID.test(v);
const hasDuplicates = (list) => new Set(list).size !== list.length;

/** Alle Fehler des Pakets. Leere Liste heißt gültig. Es werden alle Fehler gesammelt, nicht nur der erste. */
export function bundleErrors(bundle) {
  if (!isObj(bundle)) return ['Inhaltspaket fehlt'];
  const errors = [];
  if (bundle.data !== undefined && !isObj(bundle.data)) errors.push('data muss ein Objekt sein');
  const manifest = manifestErrors(bundle.manifest);
  errors.push(...manifest.errors);
  errors.push(...lessonErrors(bundle.lessons, manifest.unitIds, isObj(bundle.manifest) && bundle.manifest.plan !== undefined));
  errors.push(...badgeErrors(bundle.badges, manifest.unitIds));
  errors.push(...bundleMarkupErrors(bundle));
  return errors;
}

/** Prüft das Manifest. unitIds sind die gültigen Seiten-IDs, die Lektionen und Trophäen brauchen. */
function manifestErrors(manifest) {
  if (!isObj(manifest)) return { errors: ['manifest fehlt'], unitIds: [] };
  const errors = [];
  if (manifest.schema !== 1) errors.push('manifest.schema muss 1 sein');
  if (!isId(manifest.id)) errors.push('manifest.id: Kleinbuchstaben, Ziffern, Bindestrich');
  ['title', 'greeting', 'intro'].forEach((k) => { if (!isText(manifest[k])) errors.push(`manifest.${k} fehlt`); });
  if (!Array.isArray(manifest.units) || !manifest.units.length) return { errors: [...errors, 'manifest.units fehlt'], unitIds: [] };

  const unitIds = manifest.units.map((u) => (isObj(u) ? u.id : undefined));
  if (hasDuplicates(unitIds)) errors.push('Seiten-IDs sind nicht eindeutig');
  manifest.units.forEach((u, i) => errors.push(...unitErrors(u, i)));

  const tracks = manifest.tracks === undefined ? {} : manifest.tracks;
  if (!isObj(tracks)) errors.push('manifest.tracks muss ein Objekt sein');
  else errors.push(...trackErrors(tracks));
  manifest.units.forEach((u) => {
    if (isObj(u) && u.track !== undefined && !(isObj(tracks) && Object.hasOwn(tracks, u.track))) errors.push(`Seite ${u.id}: Strang "${u.track}" ist in tracks nicht definiert`);
  });

  errors.push(...groupErrors(manifest.groups, manifest.units));
  manifest.units.filter(isObj).forEach((u) => {
    (Array.isArray(u.needs) ? u.needs : []).filter((id) => !unitIds.includes(id) || id === u.id).forEach((id) => errors.push(`Seite ${u.id}: Voraussetzung "${id}" gibt es nicht`));
  });
  errors.push(...resourceErrors(manifest.resources, isObj(tracks) ? tracks : {}));
  errors.push(...notesErrors(manifest.notes, unitIds));
  if (manifest.plan !== undefined) errors.push(...planErrors(manifest.plan, unitIds));
  return { errors, unitIds: unitIds.filter(isId) };
}

function unitErrors(u, i) {
  if (!isObj(u)) return [`Seite ${i}: kein Objekt`];
  const name = u.id ?? `#${i}`;
  const errors = [];
  if (!isId(u.id)) errors.push(`Seite ${name}: id ungültig`);
  ['title', 'de', 'ic'].forEach((k) => { if (!isText(u[k])) errors.push(`Seite ${name}: ${k} fehlt`); });
  if (typeof u.color !== 'string' || !COLOR.test(u.color)) errors.push(`Seite ${name}: color muss #RRGGBB sein`);
  if (!isObj(u.card) || !isText(u.card.name) || !isText(u.card.fact)) errors.push(`Seite ${name}: card mit name und fact fehlt`);
  return errors;
}

// Kapitel: Jede Seite verweist auf ein vorhandenes Kapitel, und kein Kapitel bleibt leer.
function groupErrors(groups, units) {
  const used = units.filter(isObj).map((u) => u.group).filter((g) => g !== undefined);
  if (groups === undefined) return used.length ? ['manifest.groups fehlt, obwohl Seiten group nutzen'] : [];
  if (!Array.isArray(groups)) return ['manifest.groups muss eine Liste sein'];
  const ids = groups.map((g) => (isObj(g) ? g.id : undefined));
  const errors = ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `groups: Kennung "${id}" doppelt`);
  units.filter(isObj).forEach((u) => {
    if (u.group !== undefined && !ids.includes(u.group)) errors.push(`Seite ${u.id}: Kapitel "${u.group}" ist in groups nicht definiert`);
  });
  ids.filter((id) => !used.includes(id)).forEach((id) => errors.push(`groups: Kapitel "${id}" hat keine Seite`));
  return errors;
}

const PLAN_STEPS = ['move', 'mission', 'english', 'french', 'paint', 'ampel'];
const isCalendarDay = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [year, month, day] = v.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === v;
};

/**
 * Tagesplan (manifest.plan): sechs feste Schritte, zu jeder Seite genau ein Tag, Tage in zeitlicher Reihenfolge.
 * Ob die verlinkten Seiten anderer Apps existieren, prüft der Test apps/tests/ferienplan.test.js, denn dieses Paket kennt nur sich selbst.
 */
const linkOk = (l) => isObj(l) && isId(l.app) && isId(l.unit) && isText(l.label);

function planErrors(plan, unitIds) {
  if (!isObj(plan)) return ['manifest.plan muss ein Objekt sein'];
  const errors = [];
  if (!isText(plan.intro)) errors.push('plan.intro fehlt');
  const stepIds = Array.isArray(plan.steps) ? plan.steps.map((s) => (isObj(s) ? s.id : undefined)) : [];
  if (stepIds.join() !== PLAN_STEPS.join()) errors.push(`plan.steps: erwartet ${PLAN_STEPS.join(', ')} in dieser Reihenfolge`);
  (Array.isArray(plan.steps) ? plan.steps : []).forEach((s, i) => {
    if (!isObj(s) || !isText(s.title) || !isText(s.short) || !Number.isInteger(s.minutes) || s.minutes < 1) errors.push(`plan.steps[${i}]: title, short und minutes fehlen oder sind ungültig`);
  });
  if (!isObj(plan.ampel) || !['question', 'green', 'yellow', 'red'].every((k) => isText(plan.ampel[k]))) errors.push('plan.ampel: question, green, yellow und red fehlen');
  if (!isObj(plan.help) || !['yellow', 'red', 'carry'].every((k) => isText(plan.help[k]))) errors.push('plan.help: yellow, red und carry fehlen');
  if (!isObj(plan.reward) || !isText(plan.reward.title) || !isText(plan.reward.text)) errors.push('plan.reward: title und text fehlen');
  if (!Array.isArray(plan.days) || !plan.days.length) return [...errors, 'plan.days fehlt'];
  const days = plan.days.filter(isObj);
  const planned = days.map((d) => d.unit);
  if (hasDuplicates(planned)) errors.push('plan.days: eine Seite kommt doppelt vor');
  unitIds.filter((id) => !planned.includes(id)).forEach((id) => errors.push(`plan.days: Seite "${id}" hat keinen Tag`));
  planned.filter((id) => !unitIds.includes(id)).forEach((id) => errors.push(`plan.days: Seite "${id}" gibt es nicht`));
  days.forEach((d, i) => {
    const name = d.unit ?? `#${i}`;
    if (!isCalendarDay(d.date)) errors.push(`plan.days ${name}: date ist kein Kalendertag (JJJJ-MM-TT)`);
    if (i > 0 && isCalendarDay(d.date) && isCalendarDay(days[i - 1].date) && d.date <= days[i - 1].date) errors.push(`plan.days ${name}: Tage müssen aufsteigend nach Datum stehen`);
    if (!isText(d.move) || !isText(d.paint)) errors.push(`plan.days ${name}: move und paint fehlen`);
    for (const block of ['mission', 'english', 'french']) {
      const b = d[block];
      if (!isObj(b) || !isText(b.text) || !Array.isArray(b.links)) errors.push(`plan.days ${name}: ${block} mit text und links fehlt`);
      else b.links.forEach((l, j) => { if (!linkOk(l)) errors.push(`plan.days ${name}: ${block}.links[${j}] braucht app, unit und label`); });
      const help = isObj(d.help) ? d.help[block] : undefined;
      if (!isObj(help) || !isText(help.tip) || !isText(help.parents) || !Array.isArray(help.links)) errors.push(`plan.days ${name}: help.${block} braucht tip, parents und links`);
      else help.links.forEach((l, j) => { if (!linkOk(l)) errors.push(`plan.days ${name}: help.${block}.links[${j}] braucht app, unit und label`); });
    }
  });
  return errors;
}

function trackErrors(tracks) {
  return Object.entries(tracks).filter(([, t]) => !isObj(t) || !isText(t.label)).map(([k]) => `tracks.${k}: label fehlt`);
}

/** Materiallinks: nur relative Pfade in files/ (RULE-144). Jeder Grund wird einzeln gemeldet. */
function resourceErrors(resources, tracks) {
  if (resources === undefined) return [];
  if (!Array.isArray(resources)) return ['manifest.resources muss eine Liste sein'];
  return resources.flatMap((r, i) => {
    if (!isObj(r)) return [`resources[${i}]: kein Objekt`];
    const errors = [];
    if (!isText(r.title)) errors.push(`resources[${i}]: title fehlt`);
    errors.push(...materialErrors(r.href).map((reason) => `resources[${i}].href: ${reason}`));
    if (r.track !== undefined && !Object.hasOwn(tracks, r.track)) errors.push(`resources[${i}]: Strang "${r.track}" ist in tracks nicht definiert`);
    return errors;
  });
}

/** Merkzettel: je Seite eine Liste aus [Überschrift, Text]. */
function notesErrors(notes, unitIds) {
  if (notes === undefined) return [];
  if (!isObj(notes)) return ['manifest.notes muss ein Objekt sein'];
  return Object.entries(notes).flatMap(([unitId, pairs]) => {
    if (!unitIds.includes(unitId)) return [`notes: Seite "${unitId}" gibt es nicht`];
    const ok = Array.isArray(pairs) && pairs.every((p) => Array.isArray(p) && p.length === 2 && p.every(isText));
    return ok ? [] : [`notes.${unitId}: Liste aus [Überschrift, Text] erwartet`];
  });
}

function lessonErrors(lessons, unitIds, isPlan = false) {
  if (!isObj(lessons)) return ['lessons fehlt'];
  // Ein Tagesplan hat keine Lektionen, seine Tage stehen in manifest.plan.
  if (isPlan) return [];
  return unitIds.flatMap((id) => {
    const lesson = lessons[id];
    if (!isObj(lesson)) return [`Lektion fehlt: ${id}`];
    const errors = LESSON_KEYS.filter((k) => !lesson[k]).map((k) => `Lektion ${id}: ${k} fehlt`);
    // Ein Bild braucht entweder einen Verweis auf logic.diagrams oder fertiges svg (Schema: oneOf).
    if (lesson.figure && !lesson.figure.svg && !lesson.figure.diagram) errors.push(`Lektion ${id}: figure braucht diagram oder svg`);
    return errors;
  });
}

function badgeErrors(badges, unitIds) {
  if (!Array.isArray(badges) || !badges.length) return ['badges fehlen'];
  const errors = [];
  if (hasDuplicates(badges.map((b) => (isObj(b) ? b.id : undefined)))) errors.push('Trophäen-IDs sind nicht eindeutig');
  badges.forEach((b, i) => {
    if (!isObj(b)) { errors.push(`Trophäe ${i}: kein Objekt`); return; }
    if (!isId(b.id)) errors.push(`Trophäe ${i}: id ungültig`);
    ['n', 'd'].forEach((k) => { if (!isText(b[k])) errors.push(`Trophäe ${b.id ?? i}: ${k} fehlt`); });
    errors.push(...ruleErrors(b.rule, unitIds, `Trophäe ${b.id ?? i}.rule`));
  });
  return errors;
}

/** Wirft bei jedem Fehler. Die Liste aller Fehler hängt am Fehler als errors. */
export function assertBundle(bundle) {
  const errors = bundleErrors(bundle);
  if (errors.length) {
    const error = new Error(`Inhalte ungültig, das ganze Paket wird abgelehnt:\n- ${errors.slice(0, 10).join('\n- ')}`);
    error.errors = errors;
    throw error;
  }
  return bundle;
}
