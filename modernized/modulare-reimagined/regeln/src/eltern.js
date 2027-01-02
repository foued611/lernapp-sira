// Messpunkte für den Eltern-Blick (siehe docs/spec-eltern-blick.md). Reine Funktionen: Sie ändern nichts am
// übergebenen Stand und lesen keine Uhr. Zeit und Tag bekommen sie von außen.
// Gespeichert werden Zähler je Tag, die Themen mit Fehlern und die Verteilung der Antwortzeiten. Ein Thema kann ein
// Übungssatz aus der App sein. Nie gespeichert wird, was die Lernende geantwortet hat.
import { assertDay, dayDiff } from './dates.js';

/**
 * Mindestzeit je Fragetyp in Millisekunden. Antworten darunter sind "zu schnell".
 * ANFANGSWERTE, nicht belegt: Sie werden in der Pilotwoche an echten Daten geprüft (Spec 3.3 und 7).
 */
export const MIN_MS = Object.freeze({ choice: 2000, type: 3000, match: 4000 });
/** Mindestzeit, wenn der Fragetyp unbekannt ist. */
export const MIN_MS_DEFAULT = 2000;
/** So viele "zu schnell und falsch" in Folge sind eine Durchklick-Serie. */
export const SERIES_LENGTH = 3;
/** Obergrenzen, damit der Stand klein bleibt. */
export const MAX_DAYS = 60;
export const MAX_TOPICS = 150;
/** So viele Tage zählt ein abgebautes Thema in der Auswertung. Danach fällt es bei Platzmangel zuerst heraus. */
export const FIXED_DAYS = 14;
/** So viele Zeichen eines Themas werden für die Anzeige gespeichert. */
export const TOPIC_TEXT_MAX = 80;
/** Grenzen der Zeitklassen in Millisekunden. Ein Wert auf der Grenze gehört zur höheren Klasse. Nur zur Kalibrierung. */
export const TIME_EDGES = Object.freeze([1000, 2000, 3000, 4000, 6000]);

const EMPTY_DAY = Object.freeze({ n: 0, fast: 0, bad: 0, series: 0, wrong: 0 });

/** Der gespeicherte Eltern-Stand, ergänzt um fehlende Felder. Das frühere Feld open wird nicht übernommen. */
export function elternOf(app) {
  const e = (app && app.eltern) || {};
  return { days: { ...(e.days || {}) }, topics: { ...(e.topics || {}) }, times: { ...(e.times || {}) } };
}

/** Kurze Kennung eines Textes (djb2). */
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
 * @param {object} a       { day, ms, kind, outcome ('ok'|'almost'|'bad'), unit, topic, run }
 *                         unit: Seite, ohne sie (2-Minuten-Runde, Endgegner) bleiben die Themen unberührt
 *                         run: laufende Zahl "zu schnell und falsch" in Folge innerhalb der Runde
 * @returns {{ eltern: object, run: number }}
 */
export function recordAnswer(eltern, { day, ms, kind, outcome, unit = null, topic = null, run = 0 }) {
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

  return {
    eltern: {
      days: trimDays({ ...eltern.days, [day]: d }),
      topics: unit && topic ? recordTopic(eltern.topics, { day, unit, topic, wrong }) : eltern.topics,
      times: recordTime(eltern.times, { kind, ms, wrong })
    },
    run: nextRun
  };
}

/**
 * Führt das Thema einer Seite nach (Tabelle im Spec, 3.4): d letzter Fehlertag, n Fehlertage seit dem letzten Abbau,
 * ok Tag des Abbaus. Abgebaut ist ein Fehler erst durch eine richtige Antwort an einem späteren Tag.
 */
export function recordTopic(topics, { day, unit, topic, wrong }) {
  const key = keyHash(JSON.stringify([unit, topic]));
  const prev = Object.hasOwn(topics, key) ? topics[key] : null;
  if (!wrong) {
    return prev && !prev.ok && prev.d < day ? { ...topics, [key]: { ...prev, ok: day } } : topics;
  }
  const s = [...String(topic)].slice(0, TOPIC_TEXT_MAX).join('');
  return trimTopics({ ...topics, [key]: { u: unit, s, d: day, n: wrongDays(prev, day) } }, day);
}

function wrongDays(prev, day) {
  if (!prev) return 1;
  if (prev.d >= day) return prev.n; // derselbe Tag oder eine zurückgestellte Uhr
  return prev.ok && prev.ok < day ? 1 : prev.n + 1;
}

/** Zählt eine Antwort in ihre Zeitklasse: je Fragetyp sechs Paare [Antworten, falsch]. */
export function recordTime(times, { kind, ms, wrong }) {
  const at = TIME_EDGES.filter((edge) => ms >= edge).length;
  const row = Object.hasOwn(times, kind) ? times[kind] : Array.from({ length: TIME_EDGES.length + 1 }, () => [0, 0]);
  return { ...times, [kind]: row.map(([n, bad], i) => (i === at ? [n + 1, bad + (wrong ? 1 : 0)] : [n, bad])) };
}

function trimDays(days) {
  const keys = Object.keys(days).sort();
  return keys.length <= MAX_DAYS ? days : Object.fromEntries(keys.slice(keys.length - MAX_DAYS).map((k) => [k, days[k]]));
}

// Zuerst fallen Themen heraus, deren Abbau nicht mehr zählt, dann die mit dem ältesten Fehler.
function trimTopics(topics, day) {
  const entries = Object.entries(topics);
  if (entries.length <= MAX_TOPICS) return topics;
  const settled = (t) => Boolean(t.ok) && dayDiff(t.ok, day) >= FIXED_DAYS;
  const byAge = (a, b) => (settled(a[1]) === settled(b[1]) ? a[1].d.localeCompare(b[1].d) : settled(a[1]) ? -1 : 1);
  return Object.fromEntries(entries.sort(byAge).slice(entries.length - MAX_TOPICS));
}
