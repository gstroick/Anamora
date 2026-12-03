// Aftercare screens: 18-state pipeline, holds, identity and partner confirmation.
import { h, pretty } from './util.js';
import { field, check, chip, btn, card, kv, empty } from './ui.js';
import { db, actions } from './store.js';
import { AFTERCARE_STATES, HOLDS, aftercareGuard, nextAftercare } from './domain.js';

const stage = (s) => { const i = AFTERCARE_STATES.indexOf(s); return i < 4 ? 'Handoff' : i < 8 ? 'Disposition' : i < 13 ? 'Return and quality' : 'Family return'; };
export function pipeline(ctx) {
  const groups = ['Handoff', 'Disposition', 'Return and quality', 'Family return'];
  return h('div', { class: 'stack' }, h('div', { class: 'board' }, groups.map((g) => h('section', { class: 'col' }, h('h3', {}, g, h('span', { class: 'count' }, db.aftercare.filter((a) => stage(a.state) === g).length)),
    db.aftercare.filter((a) => stage(a.state) === g).map((a) => h('button', { class: 'row-card', onClick: () => ctx.go('detail', { id: a.id }) }, h('div', { class: 'rc-main' }, h('strong', {}, a.pet), h('span', { class: 'sub' }, `${a.family} · ${a.id}`)), h('div', { class: 'rc-side' }, chip(pretty(a.state), 'info'), a.hold ? chip('Hold: ' + pretty(a.hold), 'bad') : null)))))));
}
export function detail(ctx) {
  const a = db.aftercare.find((x) => x.id === ctx.id); if (!a) return empty('Case not found.');
  const to = nextAftercare(a.state), why = to ? aftercareGuard(a, to) : null, i = AFTERCARE_STATES.indexOf(a.state);
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to pipeline', () => ctx.go('pipeline'), 'ghost'), h('div', { class: 'grow' }), to ? btn(`Advance to ${pretty(to)}`, () => actions.advanceAftercare(a.id), why ? 'secondary' : 'primary', { 'data-primary': '' }) : null),
    h('div', { class: 'two' }, card(`${a.pet} · ${a.family}`, h('div', {}, kv('Aftercare case', a.id), kv('Intake case', a.caseId), kv('Plan', pretty(a.plan)), kv('State', `${pretty(a.state)} (${i + 1} of 18)`), h('div', { class: 'meter', role: 'img', 'aria-label': `Step ${i + 1} of 18` }, h('span', { style: `width:${((i + 1) / 18) * 100}%` })),
      why ? h('p', { class: 'gate bad' }, why) : null, a.note ? h('p', { class: 'hint' }, a.note) : null)),
      card('Checks and holds', h('div', {}, check('Custody tag verified by two people', a.tagVerified, (v) => actions.aftercareFlag(a.id, 'tagVerified', v)), check('Recipient identity verified', a.identityVerified, (v) => actions.aftercareFlag(a.id, 'identityVerified', v)), check('Crematory completion confirmed', a.partnerConfirmed, (v) => actions.aftercareFlag(a.id, 'partnerConfirmed', v)),
        field({ label: 'Hold', name: 'hold', options: [['', 'No hold'], ...HOLDS.map((x) => [x, pretty(x)])], value: a.hold || '', onInput: (e) => actions.setHold(a.id, e.target.value) }),
        field({ label: 'Note', name: 'note', rows: 2, value: a.note, full: true, onInput: (e) => { a.note = e.target.value; } })))));
}
