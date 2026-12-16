// Missionen der Python-Werkstatt: Aufgabe, Startcode, Musterlösung und die Prüfung von Siras Ergebnis.
// Die Missionen stehen als Daten in content/info-python/data.json (data.missions). Das Ziel wird nie von Hand gezeichnet,
// sondern aus der Musterlösung berechnet. So kann Ziel und Aufgabentext nicht auseinanderlaufen (ein Test prüft jede Lösung).
import { runProgram } from './python-mini.js';
import { compareDrawings, compareFills } from './zeichnung.js';

/** Missionen einer Seite in Datenreihenfolge (leicht nach schwer ist die Reihenfolge im Inhalt). */
export const missionsOf = (data, unitId) => (data?.missions || []).filter((m) => m.unit === unitId);

const squash = (code) => String(code).replace(/\s+/g, '');
// Ein Pflichtwort wie for darf nicht in forward stecken: Wörter zählen nur als ganzes Wort, Rechnungen ohne Leerzeichen.
const contains = (code, part) => (/^[\p{L}_]+$/u.test(part)
  ? new RegExp(`(^|[^\\p{L}\\p{N}_])${part}($|[^\\p{L}\\p{N}_])`, 'u').test(code)
  : squash(code).includes(squash(part)));

// Zeilenweise statt mit einem verschachtelten Ausdruck: Der wäre bei vielen Leerzeilen exponentiell langsam und würde die Seite einfrieren.
const startsWithImport = (code) => {
  for (const line of String(code).split('\n')) {
    const t = line.trim();
    if (t === '' || t.startsWith('#')) continue;
    return /^from\s+turtle\s+import\s+\*\s*(#.*)?$/.test(t);
  }
  return false;
};
const mirror = (d) => ({
  ...d,
  segments: d.segments.map((s) => ({ ...s, y1: -s.y1, y2: -s.y2 })),
  dots: d.dots.map((p) => ({ ...p, y: -p.y })),
  fills: (d.fills || []).map((f) => ({ ...f, points: f.points.map((q) => ({ x: q.x, y: -q.y })) }))
});

/** Ergebnis der Musterlösung: Zeichnung und Ausgabe. */
export const targetOf = (mission) => runProgram(mission.solution);

/**
 * Prüft Siras Programm gegen eine Mission.
 * @param {object} mission
 * @param {string} code  Siras Quelltext
 * @param {object} [result]  Ergebnis von runProgram(code), falls schon vorhanden
 * @returns {{ ok: boolean, status: string, text: string }} status: ok, fehler, leer, ausgabe, fehlt, zuviel, farbe, fuellung, import, regel
 */
export function checkMission(mission, code, result = runProgram(code)) {
  let mirrored = false;
  if (result.error) return { ok: false, status: 'fehler', text: 'Dein Programm hat noch einen Fehler. Lies die Meldung und verbessere die Zeile.' };
  const missing = (mission.must || []).filter((m) => !contains(code, m));
  if (mission.kind === 'print') {
    const want = mission.expect;
    const got = result.output;
    const same = want.length === got.length && want.every((line, i) => line === got[i]);
    if (!got.length) return { ok: false, status: 'leer', text: 'Es wurde noch nichts ausgegeben. Dafür brauchst du print(…).' };
    if (!same) return { ok: false, status: 'ausgabe', text: `Die Ausgabe stimmt noch nicht. Erwartet: ${want.join(' / ')}. Bekommen: ${got.join(' / ')}.` };
  } else {
    const first = targetOf(mission);
    // Ohne Richtungsangabe zählt auch das gespiegelte Bild (right statt left zeichnet dieselbe Figur nach unten).
    const options = mission.richtung ? [first] : [first, mirror(first)];
    const scored = options.map((t) => ({ t, v: compareDrawings(t, result) }));
    const best = scored.find((s) => s.v.ok) || scored.reduce((a, b) => (b.v.cover > a.v.cover ? b : a));
    const verdict = best.v;
    const target = best.t;
    mirrored = verdict.ok && target !== first;
    if (verdict.empty) return { ok: false, status: 'leer', text: 'Noch nichts gezeichnet. Die Schildkröte zeichnet nur, wenn der Stift unten ist.' };
    if (verdict.cover < 0.97) return { ok: false, status: 'fehlt', text: 'Es fehlt noch ein Stück vom Ziel (das gestrichelte Bild).' };
    if (!verdict.ok) return { ok: false, status: 'zuviel', text: 'Du hast etwas gezeichnet, das nicht zum Ziel gehört.' };
    if (mission.farbe) {
      const colorsOf = (d) => [...new Set(d.segments.filter((x) => x.color !== '#FFFFFF').map((x) => x.color))].sort().join();
      if (colorsOf(target) !== colorsOf(result)) return { ok: false, status: 'farbe', text: 'Die Linien haben noch nicht die verlangte Farbe. Die Stiftfarbe stellst du mit pencolor(…) ein.' };
    }
    if (result.fillOpen) return { ok: false, status: 'fuellung', text: 'Es fehlt end_fill(). Erst damit wird die Fläche gefüllt.' };
    const fill = compareFills(target, result);
    if (!fill.ok) {
      const text = fill.wrongColor ? 'Die Fläche ist gefüllt, aber in der falschen Farbe. Die Füllfarbe stellst du mit fillcolor(…) ein.'
        : fill.missing ? 'Die Fläche ist noch nicht gefüllt. Du brauchst fillcolor(…), begin_fill() vor dem Zeichnen und end_fill() danach.'
          : 'Es wurde mehr gefüllt als verlangt.';
      return { ok: false, status: 'fuellung', text };
    }
  }
  if (mission.importZeile && !startsWithImport(code)) return { ok: false, status: 'import', text: 'Das Bild stimmt. Es fehlt aber die erste Zeile: from turtle import *. In Python und in der Klassenarbeit steht sie ganz am Anfang.' };
  if (missing.length) return { ok: false, status: 'regel', text: `Das Bild stimmt. Die Aufgabe will aber, dass du es mit ${missing.join(' und ')} löst.` };
  if (mirrored) return { ok: true, status: 'ok', text: 'Geschafft! Dein Bild ist gespiegelt, weil du in die andere Richtung gedreht hast. Das ist auch richtig.' };
  return { ok: true, status: 'ok', text: 'Geschafft! Dein Programm macht genau das, was verlangt war.' };
}
