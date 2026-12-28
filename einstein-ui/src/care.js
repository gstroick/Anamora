// Customer care (Care Coordinator) screens: case queue, new inquiry, case detail with Ready-for-Service gate and quote.
import { h, pretty, money, hhmm } from './util.js';
import { field, check, chip, btn, card, kv, empty, form } from './ui.js';
import { db, getCase, actions, toast } from './store.js';
import { intakeForm } from './intakeform.js';
import { guidedIntake } from './wizard.js';
import { caseDetails, petOf, appointments, apptView } from './view.js';
import { weightText, ageText, labelOf, PHONE_LABELS } from './capture.js';
import { RFS_ITEMS, rfsMissing, intakeGuard, nextIntake, QUOTE_CATALOG, quoteTotals } from './domain.js';
import { COUNTIES, caseRate, guessJurisdiction, fmtPct, RATES_EFFECTIVE } from './taxrates.js';

const rowPet = (c) => { const p = petOf(c.patientId); return p ? `${p.species}, ${p.sex}, ${p.breed}, ${p.age}, ${p.weight}` : ''; };
const stateKind = (s) => (['ready_for_service', 'scheduled', 'completed'].includes(s) ? 'good' : ['inquiry', 'contact_attempted'].includes(s) ? 'info' : 'warn');
export function queue(ctx) {
  const mode = ctx.filter || 'all';
  const list = db.cases.filter((c) => mode === 'all' ? !['closed', 'completed'].includes(c.state) : mode === 'action' ? c.due < Date.now() + 8 * 3600e3 && !['scheduled', 'completed'].includes(c.state) : c.state === 'ready_for_service' || c.state === 'scheduled');
  return h('div', { class: 'stack' },
    h('div', { class: 'toolbar' }, h('div', { class: 'seg', role: 'tablist' }, [['all', 'All open'], ['action', 'Due soon'], ['ready', 'Ready or scheduled']].map(([k, l]) => h('button', { role: 'tab', 'aria-selected': mode === k, class: mode === k ? 'on' : '', onClick: () => ctx.go('queue', { filter: k }) }, l))),
      btn('New inquiry', () => ctx.go('new'), 'primary')),
    list.length ? h('div', { class: 'cardlist' }, list.map((c) => h('button', { class: 'row-card', onClick: () => ctx.go('case', { id: c.id }) },
      h('div', { class: 'rc-main' }, h('strong', {}, `${c.patient.name} · ${c.client}`), h('span', { class: 'sub' }, `${c.id} · ${rowPet(c)}`)),
      h('div', { class: 'rc-side' }, chip(pretty(c.state), stateKind(c.state)), h('span', { class: 'sub' }, `${c.next} · ${hhmm(c.due)}`), c.urgency === 'Today' ? chip('Today', 'bad') : null)))) : empty('No cases match this filter.'));
}

export function newCase(ctx) {
  const c = ctx.id && getCase(ctx.id);
  return h('div', { class: 'stack' }, c ? h('div', { class: 'toolbar' }, btn('Back to case', () => ctx.go('case', { id: c.id }), 'ghost'), btn('Start a new inquiry', () => ctx.go('new'), 'ghost')) : null, card(c ? `Guided intake · ${c.patient.name} · ${c.client}` : 'Guided intake', guidedIntake(ctx)));
}
export function editCase(ctx) {
  const c = getCase(ctx.id); if (!c) return empty('Case not found.');
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to case', () => ctx.go('case', { id: c.id }), 'ghost')),
    card(`Edit ${c.id}`, intakeForm({ caseId: c.caseId, submitLabel: 'Save changes', onSubmit: async (d) => { await actions.editCase(c.id, d); toast('Case updated'); ctx.go('case', { id: c.id }); } })));
}

function profile(c) {
  const D = caseDetails(c.caseId), p = D.pet || { name: 'Not yet recorded', species: 'Not recorded', sex: 'Not recorded', breed: 'Unknown', weight: 'Not recorded', age: 'Not recorded' }, v = (x) => (x ? `${x.name}${x.clinic ? `, ${x.clinic}` : ''}${x.phone ? ` · ${x.phone}` : ''}` : 'None');
  const A = (a) => (a ? a.text : 'Not recorded'), notes = (a) => (a ? [a.residence_type && `Residence: ${pretty(a.residence_type)}`, a.access_obstacles && `Access: ${a.access_obstacles}`, a.pet_location_notes && `Pet location: ${a.pet_location_notes}`, a.safety_notes && `Safety: ${a.safety_notes}`].filter(Boolean).join(' · ') : '');
  const appts = appointments().filter((a) => a.case_id === c.caseId).map(apptView);
  return h('div', { class: 'two' },
    card('Client and contact', h('div', {}, kv('Client', D.client.display_name), kv('Email', D.client.email || 'None'),
      h('h4', {}, 'Phone numbers'), D.phones.length ? D.phones.map((x) => kv(`${x.labelText}${x.is_primary ? ' (primary)' : ''}`, x.text)) : empty('No phone numbers.'),
      h('h4', {}, 'Communication preferences'), kv('Email', D.prefs.email.join(', ') || 'None'), kv('Text message', D.prefs.sms.join(', ') || 'None'),
      h('h4', {}, 'Authorized representatives'), D.reps.length ? D.reps.map((r) => h('div', { class: 'sublist' }, kv(`${r.name} (${r.roleText})`, r.phones.map((x) => `${x.text} ${x.labelText}${x.is_primary ? ' primary' : ''}`).join(', ') || r.email || ''), r.sms_ok ? h('p', { class: 'hint' }, 'Willing to receive SMS on primary phone') : null, r.notes ? h('p', { class: 'hint' }, r.notes) : null)) : empty('None recorded.'))),
    card('Addresses', h('div', {}, kv('Home address', A(D.home)), notes(D.home) ? h('p', { class: 'hint' }, notes(D.home)) : null, kv('Service address', D.serviceSameAsHome ? 'Same as home address' : A(D.service)), !D.serviceSameAsHome && notes(D.service) ? h('p', { class: 'hint' }, notes(D.service)) : null,
      h('h4', {}, 'Request'), kv('Urgency', D.urgency || 'Not set'), kv('Reason for call', D.reason || 'Not recorded'), kv('Preferred team', D.preferredTeam || 'No preference'),
      h('h4', {}, 'Appointments'), appts.length ? appts.map((a) => kv(`${a.team} · ${a.typeText}`, `${new Date(a.window_start).toLocaleDateString([], { month: 'short', day: 'numeric' })} ${a.start} to ${a.end}`)) : empty('Not scheduled yet. Use the Schedule screen.'))),
    card('Pet', h('div', {}, kv('Name', p.name), kv('Species', p.species), kv('Sex', p.sex), kv('Breed', p.breed), kv('Weight', `${p.weight}${p.weight_basis ? ` (${p.weight_basis})` : ''}`), kv('Age', p.age), kv('Microchip', p.microchip_no || 'None'), kv('Coat', p.coat_description || 'Not recorded'), kv('Behavior', p.behavior_history || 'Not recorded'), kv('Mobility', p.mobility_notes || 'Not recorded'))),
    card('Veterinarians', h('div', {}, kv('Primary veterinarian', v(D.primaryVet)), kv('Referring veterinarian', D.referringVet ? (D.referringSame ? 'Same as primary' : v(D.referringVet)) : 'None'))));
}

export function detail(ctx) {
  const c = getCase(ctx.id); if (!c) return empty('Case not found.');
  const to = nextIntake(c.state), why = to ? intakeGuard(c, to) : null, miss = rfsMissing(c);
  const jr = caseRate(c), t = quoteTotals(c.quote, c.bundled, jr.total), cj = c.taxJ || guessJurisdiction(c.address) || { county: 'other', city: '' };
  return h('div', { class: 'stack' },
    h('div', { class: 'toolbar' }, btn('Back to queue', () => ctx.go('queue'), 'ghost'), h('div', { class: 'grow' }),
      to ? btn(`Move to ${pretty(to)}`, () => actions.advanceCase(c.id), why ? 'secondary' : 'primary', { 'data-primary': '' }) : null),
    h('div', { class: 'two' },
      card(`${c.patient.name} · ${c.client}`, h('div', {}, chip(pretty(c.state), stateKind(c.state)), kv('Case', c.id), kv('Next action', c.next), h('div', { class: 'actions' }, btn('Continue guided intake', () => ctx.go('new', { id: c.id }), 'secondary'), btn('Edit client and pet', () => ctx.go('edit', { id: c.id }), 'secondary')))),
      card('Ready for Service gate', h('div', {}, h('p', { class: 'gate ' + (miss.length ? 'bad' : 'good') }, miss.length ? `Blocked: ${miss.length} item${miss.length > 1 ? 's' : ''} open` : 'All gate items complete'),
        RFS_ITEMS.map(([k, l]) => check(l, !!c.flags[k], (v) => actions.setFlag(c.id, k, v))),
        c.tasks.length ? h('div', { class: 'sublist' }, h('h4', {}, 'Tasks'), c.tasks.map((tk, i) => check(tk.t + (tk.blocking ? ' (blocking)' : ''), tk.done, () => actions.toggleTask(c.id, i)))) : null))),
    profile(c),
    h('div', { class: 'two' },
      card('Quote', h('div', {}, QUOTE_CATALOG.map((i) => check(`${i.label} · ${money(i.cents)}`, c.quote.includes(i.id), (v) => actions.setQuote(c.id, v ? [...c.quote, i.id] : c.quote.filter((x) => x !== i.id), c.bundled))),
        check('Sold as one bundled price (cremation plus urn)', c.bundled, (v) => actions.setQuote(c.id, c.quote, v)),
        h('div', { class: 'sublist' }, h('h4', {}, 'Tax location'),
          h('div', { class: 'grid' },
            h('div', { class: 'field' }, h('label', { for: 'tx-county' }, 'County'), h('div', { class: 'ctl' }, h('select', { id: 'tx-county', onChange: (e) => { const k = e.target.value; actions.setTaxJ(c.id, k, k === 'other' ? '' : Object.keys(COUNTIES[k].cities)[0]); } },
              [['other', 'Outside metro (state rate only)'], ...Object.entries(COUNTIES).map(([k, v]) => [k, v.label])].map(([k, l]) => h('option', { value: k, selected: k === cj.county }, l))))),
            h('div', { class: 'field' }, h('label', { for: 'tx-city' }, 'City or township'), h('div', { class: 'ctl' }, h('select', { id: 'tx-city', disabled: cj.county === 'other', onChange: (e) => actions.setTaxJ(c.id, cj.county, e.target.value) },
              cj.county === 'other' ? [h('option', {}, 'Not applicable')] : Object.keys(COUNTIES[cj.county].cities).map((n) => h('option', { value: n, selected: n === cj.city }, n.replace('*', ''))))))),
          h('p', { class: 'hint' }, c.taxJ ? 'Set manually. ' : 'Matched from the service address. ', jr.known ? '' : 'No metro match: state rate only. ', jr.straddle ? 'This city spans more than one taxing area; confirm by street address. ' : '', c.taxJ ? btn('Use address match', () => actions.setTaxJ(c.id, 'auto'), 'ghost') : null)),
        h('div', { class: 'totals' }, kv('Subtotal', money(t.sub)), kv(`Sales tax (${fmtPct(jr.total)})`, money(t.tax)), kv('Total', money(t.total))),
        h('details', {}, h('summary', {}, 'Rate breakdown'), jr.parts.map(([l, r]) => kv(l, fmtPct(r)))),
        h('p', { class: 'hint' }, `Rates effective ${RATES_EFFECTIVE} (MN Dept. of Revenue metro guide). Cremation service is not taxable and urns are; a one-price bundle is wholly taxable. Confirm with your accountant and the DOR rate calculator.`))),
      card('Contact log', h('div', {}, form([
        field({ label: 'Channel', name: 'channel', options: [['phone', 'Phone'], ['sms', 'Text message'], ['email', 'Email'], ['portal', 'Portal'], ['letter', 'Letter']], mic: false }),
        field({ label: 'Direction', name: 'direction', options: [['outbound', 'Outbound'], ['inbound', 'Inbound']], mic: false }),
        field({ label: 'Reached the family', name: 'connected', options: [['yes', 'Yes'], ['no', 'No answer or voicemail']], mic: false }),
        field({ label: 'Note', name: 'text', rows: 3, required: true, full: true }),
      ], 'Add to log', async (d, f) => { await actions.addLog(c.id, d.text, d.channel, d.direction, d.connected === 'yes'); toast('Contact logged'); }),
      c.log.length ? h('ul', { class: 'log' }, c.log.map((l) => h('li', {}, h('strong', {}, `${pretty(l.channel)} · ${hhmm(l.at)}`), ' ', l.text))) : empty('No contacts logged yet.')))));
}
