// Logik der Englisch-Arbeit Unit 1 (English G Access 3). Fragen, Lektionen, Trophäen und Seiten liegen in content/englisch-unit-1/.
// Aufgaben und Diagramme wie in der Englisch-Werkstatt: Vokabel-Seiten fragen 8 verschiedene Wörter, alle anderen Seiten ziehen aus ihrem Pool.
import { logicOf } from '../../runde/index.js';
import { createBuilders } from './builders.js';
import * as diagrams from './diagrams.js';

export default { diagrams, create: (paket) => logicOf(createBuilders(paket)) };
