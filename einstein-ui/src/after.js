// Aftercare screens: 18-state pipeline, holds, identity and partner confirmation.
import { h, pretty } from './util.js';
import { field, check, chip, btn, card, kv, empty } from './ui.js';
import { db, actions } from './store.js';
import { caseDetails, petOf, appointments, apptView } from './view.js';
import * as TB from './tables.js';
import { toast } from './store.js';
import { addAftercareVisit } from './schedule.js';
import { staffWithRole, fullName, shiftsOn, shiftHours, shiftLoad, personDuty, defaultOffice, travelOf } from './availability.js';
import { ymd, dayText } from './capture.js';
import { AFTERCARE_STATES, HOLDS, aftercareGuard, nextAftercare } from './domain.js';

const stage = (s) => { const i = AFTERCARE_STATES.indexOf(s); return i < 4 ? 'Handoff' : i < 8 ? 'Disposition' : i < 13 ? 'Return and quality' : 'Family return'; };
export function pipeline(ctx) {
  const groups = ['Handoff', 'Disposition', 'Return and quality', 'Family return'];
  return h('div', { class: 'stack' }, h('div', { class: 'board' }, groups.map((g) => h('section', { class: 'col' }, h('h3', {}, g, h('span', { class: 'count' }, db.aftercare.filter((a) => stage(a.state) === g).length)),
    db.aftercare.filter((a) => stage(a.state) === g).map((a) => h('button', { class: 'row-card', onClick: () => ctx.go('detail', { id: a.id }) }, h('div', { class: 'rc-main' }, h('strong', {}, a.pet), h('span', { class: 'sub' }, `${a.family} · ${a.id}`)), h('div', { class: 'rc-side' }, chip(pretty(a.state), 'info'), a.hold ? chip('Hold: ' + pretty(a.hold), 'bad') : null)))))));
}
function family(a) {
  const D = caseDetails(a.caseId), p = petOf(a.patientId); if (!D || !p) return null;
  return card('Family and pet identity', h('div', {}, kv('Client', D.client.display_name), D.phones.map((x) => kv(`${x.labelText}${x.is_primary ? ' (primary)' : ''}`, x.text)), D.reps.map((r) => kv(`${r.roleText}: ${r.name}`, r.phones.map((x) => `${x.text} ${x.labelText}`).join(', ') || r.email || '')),
    kv('Return address', D.service ? D.service.text : D.home ? D.home.text : 'Not recorded'), kv('Pet', `${p.name}, ${p.species}, ${p.sex}, ${p.breed}`), kv('Weight', p.weight), kv('Coat', p.coat_description || 'Not recorded'), kv('Microchip', p.microchip_no || 'None'),
    kv('Primary veterinarian', D.primaryVet ? D.primaryVet.name : 'None'), kv('Referring veterinarian', D.referringVet ? D.referringVet.name : 'None')));
}
export function detail(ctx) {
  const a = db.aftercare.find((x) => x.id === ctx.id); if (!a) return empty('Case not found.');
  const to = nextAftercare(a.state), why = to ? aftercareGuard(a, to) : null, i = AFTERCARE_STATES.indexOf(a.state);
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to pipeline', () => ctx.go('pipeline'), 'ghost'), h('div', { class: 'grow' }), to ? btn(`Advance to ${pretty(to)}`, () => actions.advanceAftercare(a.id), why ? 'secondary' : 'primary', { 'data-primary': '' }) : null),
    h('div', { class: 'two' }, family(a), card(`${a.pet} · ${a.family}`, h('div', {}, kv('Aftercare case', a.id), kv('Intake case', a.caseNo), kv('Plan', pretty(a.plan)), kv('State', `${pretty(a.state)} (${i + 1} of 18)`), h('div', { class: 'meter', role: 'img', 'aria-label': `Step ${i + 1} of 18` }, h('span', { style: `width:${((i + 1) / 18) * 100}%` })),
      why ? h('p', { class: 'gate bad' }, why) : null, a.note ? h('p', { class: 'hint' }, a.note) : null)),
      card('Checks and holds', h('div', {}, check('Custody tag verified by two people', a.tagVerified, (v) => actions.aftercareFlag(a.id, 'tagVerified', v)), check('Recipient identity verified', a.identityVerified, (v) => actions.aftercareFlag(a.id, 'identityVerified', v)), check('Crematory completion confirmed', a.partnerConfirmed, (v) => actions.aftercareFlag(a.id, 'partnerConfirmed', v)),
        field({ label: 'Hold', name: 'hold', options: [['', 'No hold'], ...HOLDS.map((x) => [x, pretty(x)])], value: a.hold || '', onInput: (e) => actions.setHold(a.id, e.target.value) }),
        field({ label: 'Note', name: 'note', rows: 2, value: a.note, full: true, onInput: (e) => { a.note = e.target.value; } })))));
}

const V = { date: ymd(new Date()) };
export function visits(ctx) {
  const office = defaultOffice(), day = field({ label: 'Show date', name: 'av_day', type: 'date', value: V.date, mic: false });
  day.querySelector('input').addEventListener('change', (e) => { if (e.target.value) { V.date = e.target.value; ctx.go('visits'); } });
  const person = (e) => {
    const list = appointments().filter((a) => a.employee_id === e.employee_id && ymd(new Date(a.window_start)) === V.date).sort((a, b) => new Date(a.window_start) - new Date(b.window_start));
    const loads = shiftsOn(office, V.date, 'aftercare').filter((s) => TB.rows('sched.shift_assignment').some((a) => a.shift_id === s.shift_id && a.employee_id === e.employee_id && a.service_date === V.date))
      .map((s) => { const l = shiftLoad(s, V.date, e.employee_id); return `${shiftHours(s)}: ${l.booked} of about ${l.capacity} visits`; });
    return card(fullName(e.employee_id), h('div', {}, h('p', { class: 'hint' }, loads.join(' · ') || 'Not on a shift this day'),
      list.length ? h('ul', { class: 'records' }, list.map((a) => { const v = apptView(a); return h('li', {}, h('div', {}, h('strong', {}, `${v.start} · ${v.client} · ${v.pet}`), h('span', { class: 'sub' }, `${travelOf(a)} minutes travel · ${v.address || 'No service address'}`)), btn('Cancel visit', async () => { await actions.cancelAppointment(a.appointment_id); toast('Visit cancelled'); ctx.go('visits'); }, 'ghost')); })) : empty('No visits this day.')));
  };
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar wrap' }, day, h('div', { class: 'grow' }), btn('Add aftercare visit', () => addAftercareVisit(ctx, { date: V.date, screen: 'visits' }), 'primary', { 'data-primary': '' })),
    h('p', { class: 'hint' }, dayText(V.date)), staffWithRole('aftercare', office).map(person));
}
