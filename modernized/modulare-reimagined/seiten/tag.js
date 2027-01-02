// Der aktuelle Kalendertag für die ganze Seite. Bleibt die App über Nacht offen, wechselt er mit. Sonst zählten XP,
// Serie, Auffrischen und Eltern-Daten zum Vortag. Uhr und Weckrufe kommen von main.js über setDayPorts, wie in adresse.js.
// Ohne Ports bleibt es beim Tag aus dem Start, so läuft die Ansicht auch in den Tests.
import { useEffect, useState } from 'react';
import { dayOf } from './ablauf.js';

const ports = { now: null, onWake: () => () => {} };

export function setDayPorts(next) {
  Object.assign(ports, next);
}

/** Meldet den Tag sofort und bei jedem Weckruf. Gibt die Abmeldung zurück. */
export function watchDay(listener) {
  if (!ports.now) return () => {};
  const check = () => listener(dayOf(ports.now()));
  check();
  return ports.onWake(check);
}

/** Der aktuelle Tag. React zeichnet nur neu, wenn er sich ändert. */
export function useDay(initial) {
  const [day, setDay] = useState(initial);
  useEffect(() => watchDay(setDay), []);
  return day;
}
