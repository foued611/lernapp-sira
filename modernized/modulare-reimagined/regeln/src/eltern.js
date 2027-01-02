// Messpunkte für den Eltern-Blick (Phase 1, siehe docs/spec-eltern-blick.md). Reine Funktionen: Sie ändern nichts am
// übergebenen Stand und lesen keine Uhr. Zeit und Tag bekommen sie von außen.
// Gespeichert wird nichts Persönliches und kein Fragetext, nur Zähler je Tag und die Kennung offener Fehler.
import { assertDay, dayDiff } from './dates.js';

/**
 * Mindestzeit je Fragetyp in Millisekunden. Antworten darunter sind "zu schnell".
 * ANFANGSWERTE, nicht belegt: Sie werden in der Pilotwoche an echten Daten geprüft (Spec 5.4).
 */
export const MIN_MS = Object.freeze({ choice: 2000, type: 3000, match: 4000 });
/** Mindestzeit, wenn der Fragetyp unbekannt ist. */
export const MIN_MS_DEFAULT = 2000;
/** So viele "zu schnell und falsch" in Folge sind eine Durchklick-Serie. */
export const SERIES_LENGTH = 3;
/** Ein Fehler zählt als abgebaut, wenn er innerhalb dieser Tage richtig beantwortet wird. */
export const REPEAT_WINDOW_DAYS = 7;
/** Obergrenzen, damit der Stand klein bleibt. */
export const MAX_DAYS = 60;
export const MAX_OPEN = 150;

const EMPTY_DAY = Object.freeze({ n: 0, fast: 0, bad: 0, series: 0, wrong: 0, fixed: 0 });

/** Der gespeicherte Eltern-Stand, ergänzt um fehlende Felder. */
export function elternOf(app) {
  const e = (app && app.eltern) || {};
  return { days: { ...(e.days || {}) }, open: { ...(e.open || {}) } };
}

/** Kurze Kennung einer Frage (djb2 über den Schlüsseltext). Kein Klartext im Speicher. */
export function keyHash(text) {
  let h = 5381;
  for (const ch of String(text)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return h.toString(36);
}

/** Mindestzeit für einen Fragetyp. */
export const minMsOf = (kind) => (Object.hasOwn(MIN_MS, kind) ? MIN_MS[kind] : MIN_MS_DEFAULT);

/**
 * Verbucht eine beantwortete Frage.
 * @param {object} eltern  Stand aus elternOf
 * @param {object} a       { day, ms, kind, outcome ('ok'|'almost'|'bad'), key (keyHash), run }
 *                         run: laufende Zahl "zu schnell und falsch" in Folge innerhalb der Runde
 * @returns {{ eltern: object, run: number }}
 */
export function recordAnswer(eltern, { day, ms, kind, outcome, key, run = 0 }) {
  // Ein ungültiger Tag im Stand fiele beim nächsten Laden durch das Schema, und der ganze App-Stand finge neu an.
  assertDay(day);
  if (!Number.isFinite(ms) || ms < 0) throw new RangeError(`ms muss eine Zahl ab 0 sein: ${ms}`);
  const wrong = outcome === 'bad';
  const fast = ms < minMsOf(kind);
  const fastBad = fast && wrong;
  const nextRun = fastBad ? run + 1 : 0;
  const d = { ...EMPTY_DAY, ...(eltern.days[day] || {}) };
  d.n += 1;
  if (fast) d.fast += 1;
  if (fastBad) d.bad += 1;
  if (fastBad && nextRun === SERIES_LENGTH) d.series += 1; // genau einmal je Serie
  if (wrong) d.wrong += 1;

  const open = { ...eltern.open };
  const prev = Object.hasOwn(open, key) ? open[key] : null;
  if (wrong) {
    open[key] = { d: day, n: (prev ? prev.n : 0) + 1 };
  } else if (prev) {
    // Richtig nach einem Fehler: nur im Zeitfenster ist es ein Abbau. Danach ist der Fehler erledigt, aber nicht belegt.
    if (dayDiff(prev.d, day) <= REPEAT_WINDOW_DAYS) d.fixed += 1;
    delete open[key];
  }

  const days = { ...eltern.days, [day]: d };
  return { eltern: { days: trimDays(days), open: trimOpen(open) }, run: nextRun };
}

function trimDays(days) {
  const keys = Object.keys(days).sort();
  return keys.length <= MAX_DAYS ? days : Object.fromEntries(keys.slice(keys.length - MAX_DAYS).map((k) => [k, days[k]]));
}

// Die ältesten offenen Fehler fallen zuerst heraus.
function trimOpen(open) {
  const keys = Object.keys(open);
  if (keys.length <= MAX_OPEN) return open;
  const sorted = keys.sort((a, b) => (open[a].d < open[b].d ? -1 : open[a].d > open[b].d ? 1 : 0));
  return Object.fromEntries(sorted.slice(sorted.length - MAX_OPEN).map((k) => [k, open[k]]));
}
