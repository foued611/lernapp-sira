// Der Tag wechselt mit, wenn die App über Mitternacht offen bleibt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setDayPorts, watchDay } from '../tag.js';

const at = (d, h, m) => new Date(2027, 0, d, h, m).getTime();

test('SEITE-TAG watchDay meldet den neuen Tag nach Mitternacht und hört nach der Abmeldung auf', () => {
  let time = at(2, 23, 59);
  const wakes = new Set();
  setDayPorts({ now: () => time, onWake: (fn) => { wakes.add(fn); return () => wakes.delete(fn); } });
  try {
    const seen = [];
    const stop = watchDay((day) => seen.push(day));
    time = at(3, 0, 0);
    wakes.forEach((fn) => fn());
    assert.deepEqual(seen, ['2027-01-02', '2027-01-03']);
    stop();
    assert.equal(wakes.size, 0);
  } finally {
    setDayPorts({ now: null, onWake: () => () => {} });
  }
});

test('SEITE-TAG Ohne Ports meldet watchDay nichts, die Seite behält den Tag aus dem Start', () => {
  const seen = [];
  watchDay((day) => seen.push(day))();
  assert.deepEqual(seen, []);
});
