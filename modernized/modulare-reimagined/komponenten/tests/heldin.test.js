import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HELDIN_FARBEN, Heldin } from '../heldin.js';

const h = createElement;
const draw = (props = {}) => renderToStaticMarkup(h(Heldin, props));

test('KOMP-HELDIN Die Heldin hat schwarze Haare, grüne Augen und schwarze Fußballschuhe', () => {
  const markup = draw();
  assert.ok(markup.includes(`fill="${HELDIN_FARBEN.hair}"`), 'Haare');
  assert.ok(markup.includes(`fill="${HELDIN_FARBEN.eyes}"`), 'Augen');
  assert.ok(markup.includes(`fill="${HELDIN_FARBEN.boots}"`), 'Schuhe');
  assert.match(HELDIN_FARBEN.hair, /^#1[0-9A-F]{5}$/i, 'Haare sind sehr dunkel');
});

test('KOMP-HELDIN Die Heldin trägt ein einfarbiges Trikot ohne Wappen oder Namen', () => {
  const markup = draw();
  assert.ok(markup.includes('>10<'), 'Nummer');
  assert.doesNotMatch(markup, /<image|<use|href/i, 'keine Bilder oder Verweise');
});

test('KOMP-HELDIN Die Heldin ist Dekoration: aria-hidden, kein role="img", kein aria-label', () => {
  const markup = draw();
  assert.match(markup, /aria-hidden="true"/);
  assert.doesNotMatch(markup, /role="img"|aria-label/);
});

test('KOMP-HELDIN Die Größe bestimmt Breite und Höhe im festen Verhältnis', () => {
  assert.match(draw({ size: 100 }), /width="100" height="134"/);
  assert.match(draw({ size: 50 }), /width="50" height="67"/);
});
