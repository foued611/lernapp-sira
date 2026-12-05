// Die Fußballheldin des Ferienplans: eine eigene Figur, kein Abbild einer echten Person oder eines Vereins.
// Mit hohem Pferdeschwanz, schwarzen Haaren, grünen Augen, schwarzen Fußballschuhen und einem einfarbigen Trikot mit Nummer.
// Dekoration wie Minou: aria-hidden, die Aussage steht im Text daneben.
import { createElement } from 'react';

const h = createElement;

// Die Farben gehören zur Figur. Sie sind keine Oberflächenfarben und kommen deshalb nicht aus den Tokens.
export const HELDIN_FARBEN = Object.freeze({
  ink: '#2A1A63',
  hair: '#17141F',
  skin: '#E9B88F',
  eyes: '#2FA866',
  jersey: '#3DD6B0',
  shorts: '#2A1A63',
  sock: '#FFFFFF',
  boots: '#101014',
  ball: '#FFFFFF'
});

const C = HELDIN_FARBEN;
const OUTLINE = { stroke: C.ink, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' };

// Teile als [Tag, Attribute]. Reihenfolge = Zeichenreihenfolge, hinten zuerst.
const PARTS = [
  // Pferdeschwanz hinter dem Kopf, hoch angesetzt und nach rechts geschwungen
  ['path', { d: 'M56 20C74 4 94 14 88 40C86 52 80 58 76 62C80 48 76 34 62 30Z', fill: C.hair, ...OUTLINE }],
  // Arme
  ['path', { d: 'M30 66L16 86', fill: 'none', stroke: C.skin, strokeWidth: 7, strokeLinecap: 'round' }],
  ['path', { d: 'M70 66L84 84', fill: 'none', stroke: C.skin, strokeWidth: 7, strokeLinecap: 'round' }],
  // Beine, Stutzen und Schuhe
  ['rect', { x: 38, y: 98, width: 9, height: 18, rx: 3, fill: C.skin, ...OUTLINE }],
  ['rect', { x: 53, y: 98, width: 9, height: 18, rx: 3, fill: C.skin, ...OUTLINE }],
  ['rect', { x: 37, y: 112, width: 11, height: 8, rx: 2, fill: C.sock, ...OUTLINE }],
  ['rect', { x: 52, y: 112, width: 11, height: 8, rx: 2, fill: C.sock, ...OUTLINE }],
  ['path', { d: 'M33 128C33 122 38 120 44 120L50 120L50 128Z', fill: C.boots, ...OUTLINE }],
  ['path', { d: 'M67 128C67 122 62 120 56 120L50 120L50 128Z', fill: C.boots, ...OUTLINE }],
  // Hose und Trikot mit Nummer
  ['rect', { x: 34, y: 88, width: 32, height: 14, rx: 4, fill: C.shorts, ...OUTLINE }],
  ['path', { d: 'M32 62L68 62L72 94L28 94Z', fill: C.jersey, ...OUTLINE }],
  ['text', { x: 50, y: 85, textAnchor: 'middle', fontSize: 20, fontWeight: 800, fill: C.ink, fontFamily: 'system-ui, sans-serif' }, '10'],
  // Kopf mit Haaransatz
  ['circle', { cx: 50, cy: 40, r: 19, fill: C.skin, ...OUTLINE }],
  ['path', { d: 'M31 40C31 24 42 18 52 18C62 18 69 26 69 38C62 36 56 30 54 26C50 32 40 36 31 40Z', fill: C.hair, ...OUTLINE }],
  // Augen: weiß, grüne Iris, dunkle Pupille
  ['ellipse', { cx: 42, cy: 43, rx: 4.6, ry: 5.2, fill: '#FFFFFF', stroke: C.ink, strokeWidth: 1.5 }],
  ['ellipse', { cx: 58, cy: 43, rx: 4.6, ry: 5.2, fill: '#FFFFFF', stroke: C.ink, strokeWidth: 1.5 }],
  ['circle', { cx: 42.6, cy: 43.4, r: 3.3, fill: C.eyes }],
  ['circle', { cx: 58.6, cy: 43.4, r: 3.3, fill: C.eyes }],
  ['circle', { cx: 42.8, cy: 43.6, r: 1.4, fill: C.hair }],
  ['circle', { cx: 58.8, cy: 43.6, r: 1.4, fill: C.hair }],
  // Lächeln
  ['path', { d: 'M44 53Q50 58 56 53', fill: 'none', stroke: C.ink, strokeWidth: 2.4, strokeLinecap: 'round' }],
  // Ball am Fuß
  ['circle', { cx: 84, cy: 120, r: 8, fill: C.ball, ...OUTLINE }],
  ['path', { d: 'M84 114L88 117L86.5 122L81.5 122L80 117Z', fill: C.ink }]
];

/** Die Heldin. size ist die Breite in Pixeln, die Höhe folgt aus dem Seitenverhältnis. */
export function Heldin({ size = 120 }) {
  return h(
    'svg',
    { className: 'heldin', viewBox: '0 0 100 134', width: size, height: Math.round((size * 134) / 100), 'aria-hidden': 'true', focusable: 'false' },
    ...PARTS.map(([tag, props, text], i) => h(tag, { key: i, ...props }, text))
  );
}
