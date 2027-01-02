// Ansicht eines Tagesplans (Ferienplan): zwölf Tage mit Datum, je Tag sechs Schritte: fünf zum Abhaken und die Ampeln. Die Entscheidungen
// (Tag geschafft, nächster Tag, Sterne) stehen in regeln/src/plan.js, hier wird nur gezeichnet und gespeichert.
import { createElement, useEffect, useReducer, useState } from 'react';
import { AMPEL_COLORS, allDaysDone, applyPlan, carryOver, dateState, doneDays, helpLevel, isPlanDayDone, nextPlanDay, setAmpel, toggleStep } from '../regeln/index.js';
import { Heldin } from '../komponenten/heldin.js';
import { Icon } from '../komponenten/icons.js';
import { ProgressBar } from '../komponenten/ui.js';
import { ThemeToggle } from './thema.js';
import { NO_STORAGE } from './name.js';
import { searchOf } from './adresse.js';
import { appDefaults } from './ablauf.js';

const h = createElement;

const AMPEL_ICON = Object.freeze({ green: 'check', yellow: 'star', red: 'flame' });

/** Beschriftung am Tag: heute, noch offen (Tag liegt zurück) oder geschafft. Immer Text, nie nur Farbe. */
export function dayLabel(done, state) {
  if (done) return 'Geschafft';
  if (state === 'today') return 'Heute';
  return state === 'past' ? 'Noch offen' : 'Kommt noch';
}

// Die Erklärung von gestern, wenn die Englisch-Ampel des Vortags nicht grün war. Sonst null.
function carryHelp(state, plan, unitId) {
  const carry = carryOver(state, plan.days, unitId);
  const from = carry && plan.days.find((day) => day.unit === carry.from);
  return from ? { ...carry, help: from.help.english } : null;
}

/** Ein Tag als Daten für die Ansicht. Rein, damit er ohne Browser prüfbar ist. */
export function dayModel({ unit, entry, plan, steps, today, state }) {
  const done = isPlanDayDone(state, unit.id);
  const saved = state && Object.hasOwn(state, unit.id) ? state[unit.id] : { done: [], ampel: null };
  return {
    unit,
    entry,
    done,
    label: dayLabel(done, dateState(entry.date, today)),
    isToday: dateState(entry.date, today) === 'today',
    checked: new Set(saved.done),
    ampel: saved.ampel ?? null,
    ampelEn: saved.ampelEn ?? null,
    ampelFr: saved.ampelFr ?? null,
    carry: carryHelp(state, plan, unit.id),
    steps,
    plan
  };
}

// Ein abhakbarer Schritt: ein Kästchen mit Titel, Dauer und Text. Das ganze Feld ist klickbar (mindestens 44 px).
function CheckStep({ step, text, checked, onToggle, children }) {
  return h(
    'li',
    { className: `plan-step${checked ? ' done' : ''}`, 'data-step': step.id },
    h(
      'label',
      { className: 'plan-check' },
      h('input', { type: 'checkbox', checked, onChange: onToggle }),
      h('span', { className: 'plan-text' },
        h('b', null, step.title, h('small', null, ` · ca. ${step.minutes} Min`)),
        h('span', null, text))
    ),
    children
  );
}

// Eine Reihe der Ampel: Titel des Blocks und drei Farben. Der Text nennt die Bedeutung, das Symbol ist zusätzlich, die Farbe nie allein.
function AmpelRow({ block, label, ampel, value, onChoose }) {
  return h(
    'div',
    { className: 'ampel-row', 'data-block': block },
    h('p', { className: 'ampel-label' }, h('b', null, label), h('span', null, ` · ${ampel.question}`)),
    h(
      'div',
      { className: 'chips', role: 'group', 'aria-label': `${label}: ${ampel.question}` },
      ...AMPEL_COLORS.map((color) => h(
        'button',
        { key: color, type: 'button', className: `chip ampel ${color}`, 'data-ampel': color, 'aria-pressed': value === color, onClick: () => onChoose(block, value === color ? null : color) },
        h(Icon, { name: AMPEL_ICON[color] }),
        ampel[color]
      ))
    )
  );
}

// Die Hilfe zu einem Block. Gelb: Erklärung und Lektion. Rot: dazu die Eltern-Karte mit Fragen, woran es liegt.
function HelpBox({ block, level, help, texts, title }) {
  const parents = level === 'parents';
  return h(
    'div',
    { className: `plan-help ${parents ? 'parents' : 'explain'}`, 'data-help': `${block}-${level}`, role: 'status' },
    h('p', { className: 'plan-help-head' }, h(Icon, { name: parents ? 'flame' : 'star' }), h('b', null, parents ? `Eltern-Karte: ${title}` : `Erklärung: ${title}`)),
    h('p', null, parents ? texts.red : texts.yellow),
    h('p', { className: 'plan-help-tip' }, h('b', null, 'Kurz erklärt: '), help.tip),
    parents ? h('p', { className: 'plan-help-parents' }, h('b', null, 'Für die Eltern: '), help.parents) : null,
    h(MissionLinks, { links: help.links })
  );
}

// Der Ampel-Schritt: je eine Ampel für die Hauptmission, für Englisch und für Französisch, darunter die Hilfe, die zur gewählten Farbe passt.
function AmpelStep({ step, ampel, texts, entry, mission, english, french, onChoose }) {
  const blocks = [['mission', 'Hauptmission', mission], ['english', 'Englisch-Arbeit', english], ['french', 'Französisch-Berichtigung', french]];
  const done = blocks.every(([, , value]) => AMPEL_COLORS.includes(value));
  return h(
    'li',
    { className: `plan-step${done ? ' done' : ''}`, 'data-step': step.id },
    h('div', { className: 'plan-text' }, h('b', null, step.title, h('small', null, ` · ca. ${step.minutes} Min`)), h('span', null, 'Wähle für die drei Teile des Tages je eine Farbe.')),
    ...blocks.map(([block, label, value]) => h(AmpelRow, { key: block, block, label, ampel, value, onChoose })),
    ...blocks.filter(([, , value]) => helpLevel(value)).map(([block, label, value]) => h(HelpBox, { key: `help-${block}`, block, level: helpLevel(value), help: entry.help[block], texts, title: label }))
  );
}

function MissionLinks({ links }) {
  if (!links.length) return null;
  return h('p', { className: 'plan-links' }, ...links.map((link) => h('a', { key: `${link.app}/${link.unit}`, className: 'btn ghost', href: searchOf(link.app, link.unit) }, link.label)));
}

// Ein Tag als aufklappbare Karte. Der nächste offene Tag und ein Tag aus der Adresse sind aufgeklappt.
function Tag({ model, open, onToggle, onChoose }) {
  const { unit, entry, done, label, isToday, checked, ampel, ampelEn, ampelFr, carry, steps, plan } = model;
  const stepOf = (id) => steps.find((s) => s.id === id);
  return h(
    'details',
    { className: `card plan-day${done ? ' done' : ''}${isToday ? ' today' : ''}`, 'data-unit': unit.id, id: unit.id, open: open || undefined, style: { '--lc': unit.color } },
    h('summary', null,
      h('span', { className: 'circ' }, unit.ic),
      h('span', { className: 'plan-head' },
        h('span', { className: 'stitle' }, unit.title),
        h('small', null, unit.de)),
      h('span', { className: `state s-${done ? 'gemeistert' : 'offen'}` }, done ? h(Icon, { name: 'check' }) : h('span', { className: 'dot', 'aria-hidden': 'true' }), label)),
    h('ol', { className: 'plan-steps' },
      h(CheckStep, { step: stepOf('move'), text: entry.move, checked: checked.has('move'), onToggle: () => onToggle(unit.id, 'move') }),
      h(CheckStep, { step: stepOf('mission'), text: entry.mission.text, checked: checked.has('mission'), onToggle: () => onToggle(unit.id, 'mission') }, h(MissionLinks, { links: entry.mission.links })),
      h(CheckStep, { step: stepOf('english'), text: entry.english.text, checked: checked.has('english'), onToggle: () => onToggle(unit.id, 'english') },
        carry ? h(HelpBox, { block: 'carry', level: 'explain', help: carry.help, texts: { yellow: plan.help.carry }, title: 'von gestern' }) : null,
        h(MissionLinks, { links: entry.english.links })),
      h(CheckStep, { step: stepOf('french'), text: entry.french.text, checked: checked.has('french'), onToggle: () => onToggle(unit.id, 'french') }, h(MissionLinks, { links: entry.french.links })),
      h(CheckStep, { step: stepOf('paint'), text: entry.paint, checked: checked.has('paint'), onToggle: () => onToggle(unit.id, 'paint') }),
      h(AmpelStep, { step: stepOf('ampel'), ampel: plan.ampel, texts: plan.help, entry, mission: ampel, english: ampelEn, french: ampelFr, onChoose: (block, color) => onChoose(unit.id, block, color) }))
  );
}

/**
 * Die Seite eines Tagesplans. app.config.plan hat die Tage, app.appStore den Stand (Schlüssel plan in app.state).
 * Ohne Speicher gilt der Stand nur für diesen Besuch, die Seite sagt das.
 */
export function Ferienplan({ app, day, storage, startUnit = null, hint = null }) {
  const { config, appStore } = app;
  const plan = config.plan;
  const [memoryApp] = useState(appDefaults);
  const appState = appStore ? appStore.state : memoryApp;
  const [note, setNote] = useState(null);
  const [, bump] = useReducer((n) => n + 1, 0);
  const unitIds = config.units.map((u) => u.id);
  const state = appState.plan || {};
  const badgeId = config.badges.find((b) => b.rule.type === 'units')?.id ?? null;
  const next = nextPlanDay(state, plan.days);
  const openId = (config.units.some((u) => u.id === startUnit) ? startUnit : next?.unit) ?? null;
  const finished = allDaysDone(state, unitIds);

  // Eine Adresse mit &seite=<Tag> bringt den Tag in den Blick. Sonst beginnt die Seite oben.
  useEffect(() => {
    const target = startUnit && typeof document !== 'undefined' ? document.getElementById(startUnit) : null;
    if (target) target.scrollIntoView({ block: 'start' });
  }, [startUnit]);

  async function save(nextPlan) {
    applyPlan(appState, nextPlan, unitIds, badgeId);
    bump();
    if (!appStore) {
      setNote(NO_STORAGE);
      return;
    }
    const saved = await appStore.save();
    setNote(saved.ok ? null : saved.error || 'Das konnte nicht gespeichert werden.');
  }
  const onToggle = (unitId, step) => save(toggleStep(state, unitId, step));
  const onChoose = (unitId, block, color) => save(setAmpel(state, unitId, block, color));

  const message = note || (storage.status === 'memory' ? storage.message : null);
  return h(
    'div',
    { className: 'shell seiten ferienplan' },
    h('div', { className: 'dashtop' }, h('a', { className: 'link back', href: './' }, '← Zur Startseite'), h(ThemeToggle)),
    h('section', { className: 'card hero plan-hero' },
      h('div', { className: 'row1' },
        h(Heldin, { size: 110 }),
        h('div', null,
          h('h1', null, config.title),
          h('div', { className: 'bubble', style: { marginTop: '10px' } }, plan.intro))),
      h(ProgressBar, { done: doneDays(state, unitIds), total: unitIds.length, label: 'Geschaffte Tage', noun: 'Tage' })),
    next
      ? h('p', { className: 'plan-next' }, 'Als Nächstes: ', h('a', { href: `#${next.unit}` }, config.units.find((u) => u.id === next.unit).title))
      : null,
    message ? h('p', { className: 'notice', role: 'status' }, message) : null,
    hint,
    h('section', { className: 'plan-days', 'aria-label': 'Die Lerntage' },
      ...config.units.map((unit) => {
        const entry = plan.days.find((d) => d.unit === unit.id);
        return h(Tag, {
          key: unit.id,
          model: dayModel({ unit, entry, plan, steps: plan.steps, today: day, state }),
          open: unit.id === openId,
          onToggle,
          onChoose
        });
      })),
    finished
      ? h('section', { className: 'card plan-reward', role: 'status' }, h('h2', null, plan.reward.title), h('p', null, plan.reward.text))
      : null
  );
}

