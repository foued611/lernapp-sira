// Hinweis an die Lernende, dass die App für die Eltern mitzählt (docs/spec-eltern-blick.md, Abschnitt 6).
// Vor der Bestätigung misst die App nichts (needsHint in ablauf.js). Im Profil steht danach messHinweis mit dem Tag der Bestätigung.
import { createElement } from 'react';
import { NO_STORAGE } from './name.js';

const h = createElement;

/**
 * Merkt die Bestätigung. Was vorher ohne Wissen der Lernenden gezählt wurde (eltern), wird dabei in allen Apps gelöscht,
 * Sterne und XP bleiben. Die Bestätigung kommt zuletzt: Scheitert das Löschen, bleibt der Hinweis stehen.
 */
export async function confirmHint(profileStore, appStores, day) {
  if (!profileStore) return { ok: false, error: NO_STORAGE };
  for (const store of appStores) {
    if (!store || !store.state.eltern) continue;
    const before = store.state.eltern;
    delete store.state.eltern;
    const saved = await store.save();
    if (!saved.ok) {
      store.state.eltern = before;
      return saved;
    }
  }
  profileStore.state.messHinweis = day;
  const saved = await profileStore.save();
  if (!saved.ok) delete profileStore.state.messHinweis;
  return saved;
}

/** Die Karte auf der Startseite. note ist eine Fehlermeldung oder null. */
export function MessHinweis({ onConfirm, note = null }) {
  return h(
    'section',
    { className: 'card heute messhinweis', 'aria-labelledby': 'mess-h' },
    h('h2', { id: 'mess-h' }, 'Gut zu wissen'),
    h('p', null, 'Die App zählt mit, wie schnell du antwortest und welche Themen noch schwer sind. Das bleibt auf diesem Gerät. Deine Eltern können es ansehen, damit sie dir helfen können.'),
    h('div', null, h('button', { type: 'button', className: 'btn', onClick: onConfirm }, 'Verstanden')),
    note ? h('p', { className: 'notice', role: 'status' }, note) : null
  );
}

/** Der Verweis in einer App und im Ferienplan. Bestätigt wird auf der Startseite. */
export function MessVerweis() {
  return h('p', { className: 'notice' }, 'Auf der Startseite wartet ein kurzer Hinweis für dich. ', h('a', { href: './' }, 'Hinweis lesen'));
}
