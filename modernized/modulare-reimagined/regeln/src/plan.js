// Tagesplan (z. B. Ferienplan): welche Schritte eines Tages abgehakt sind, wann ein Tag geschafft ist und welcher Tag als
// Nächstes dran ist. Reine Funktionen: Sie ändern nichts am übergebenen Stand und lesen keine Uhr. Den heutigen Tag
// bekommen sie von außen (siehe dates.js).
import { dayDiff } from './dates.js';

/** Schritte zum Abhaken. Der vierte Schritt, die Ampel, wird nicht angehakt, sondern gewählt (AMPEL_COLORS). */
export const PLAN_CHECK_STEPS = Object.freeze(['move', 'mission', 'paint']);
export const AMPEL_COLORS = Object.freeze(['green', 'yellow', 'red']);
/** Sterne, die ein geschaffter Tag in app.stars bekommt. So zählt ihn die Kachel der Startseite als erledigt (ab 2 Sternen). */
export const PLAN_DONE_STARS = 3;

const dayOf = (plan, unitId) => (plan && Object.hasOwn(plan, unitId) && plan[unitId]) || { done: [], ampel: null };

/** Ist dieser Tag geschafft: alle drei Schritte abgehakt und eine Ampelfarbe gewählt? */
export function isPlanDayDone(plan, unitId) {
  const day = dayOf(plan, unitId);
  return PLAN_CHECK_STEPS.every((step) => day.done.includes(step)) && AMPEL_COLORS.includes(day.ampel);
}

/** Welche der vier Schritte sind für diesen Tag erledigt? Die Ampel zählt, sobald eine Farbe gewählt ist. */
export function doneStepsOf(plan, unitId) {
  const day = dayOf(plan, unitId);
  return [...PLAN_CHECK_STEPS.filter((step) => day.done.includes(step)), ...(AMPEL_COLORS.includes(day.ampel) ? ['ampel'] : [])];
}

/** Hakt einen Schritt an oder wieder ab. Gibt einen neuen Plan zurück. */
export function toggleStep(plan, unitId, step) {
  if (!PLAN_CHECK_STEPS.includes(step)) throw new RangeError(`Unbekannter Schritt: ${step}`);
  const day = dayOf(plan, unitId);
  const done = day.done.includes(step) ? day.done.filter((item) => item !== step) : [...day.done, step];
  // Die Reihenfolge im Speicher ist immer die des Tagesablaufs, egal in welcher Reihenfolge angehakt wurde.
  return { ...plan, [unitId]: { ...day, done: PLAN_CHECK_STEPS.filter((item) => done.includes(item)) } };
}

/** Setzt die Ampelfarbe eines Tages. null nimmt sie zurück. Gibt einen neuen Plan zurück. */
export function setAmpel(plan, unitId, color) {
  if (color !== null && !AMPEL_COLORS.includes(color)) throw new RangeError(`Unbekannte Ampelfarbe: ${color}`);
  return { ...plan, [unitId]: { ...dayOf(plan, unitId), ampel: color } };
}

/** Anzahl geschaffter Tage unter den angegebenen Seiten. */
export const doneDays = (plan, unitIds) => unitIds.filter((id) => isPlanDayDone(plan, id)).length;

/** Sind alle Tage geschafft? Ohne Tage nie. */
export const allDaysDone = (plan, unitIds) => unitIds.length > 0 && doneDays(plan, unitIds) === unitIds.length;

/**
 * Schreibt den Plan in den Stand der App: ein geschaffter Tag bekommt PLAN_DONE_STARS, ein nicht (mehr) geschaffter keine.
 * Die Ferien-Trophäe steht in badges, sobald alle Tage geschafft sind (badgeId). Ändert app, gibt nichts zurück.
 */
export function applyPlan(app, plan, unitIds, badgeId = null) {
  app.plan = plan;
  const stars = { ...(app.stars || {}) };
  for (const id of unitIds) {
    if (isPlanDayDone(plan, id)) stars[id] = PLAN_DONE_STARS;
    else delete stars[id];
  }
  app.stars = stars;
  if (badgeId && allDaysDone(plan, unitIds)) app.badges = { ...(app.badges || {}), [badgeId]: true };
}

/**
 * Der Tag, der als Nächstes dran ist: der erste Tag der Liste, der noch nicht geschafft ist. Verpasste Tage bleiben so oben,
 * statt zu verfallen. days sind { unit, date } in zeitlicher Reihenfolge. Ohne offenen Tag null.
 */
export function nextPlanDay(plan, days) {
  return days.find((day) => !isPlanDayDone(plan, day.unit)) || null;
}

/** Steht der Tag in der Vergangenheit, ist er heute oder kommt er noch? Für das Etikett am Tag. */
export function dateState(date, today) {
  const diff = dayDiff(today, date);
  if (diff === 0) return 'today';
  return diff < 0 ? 'past' : 'future';
}
