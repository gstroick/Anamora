// Customer care (Care Coordinator) screens: case queue, new inquiry, case detail with Ready-for-Service gate and quote.
import { h, pretty, money, hhmm } from './util.js';
import { field, check, chip, btn, card, kv, empty, form } from './ui.js';
import { db, getCase, actions, toast } from './store.js';
import { RFS_ITEMS, rfsMissing, intakeGuard, nextIntake, QUOTE_CATALOG, quoteTotals, TAX_RATE } from './domain.js';

const stateKind = (s) => (['ready_for_service', 'scheduled', 'completed'].includes(s) ? 'good' : ['inquiry', 'contact_attempted'].includes(s) ? 'info' : 'warn');
export function queue(ctx) {
  const mode = ctx.filter || 'all';
  const list = db.cases.filter((c) => mode === 'all' ? !['closed', 'completed'].includes(c.state) : mode === 'action' ? c.due < Date.now() + 8 * 3600e3 && !['scheduled', 'completed'].includes(c.state) : c.state === 'ready_for_service' || c.state === 'scheduled');
  return h('div', { class: 'stack' },
    h('div', { class: 'toolbar' }, h('div', { class: 'seg', role: 'tablist' }, [['all', 'All open'], ['action', 'Due soon'], ['ready', 'Ready or scheduled']].map(([k, l]) => h('button', { role: 'tab', 'aria-selected': mode === k, class: mode === k ? 'on' : '', onClick: () => ctx.go('queue', { filter: k }) }, l))),
      btn('New inquiry', () => ctx.go('new'), 'primary')),
    list.length ? h('div', { class: 'cardlist' }, list.map((c) => h('button', { class: 'row-card', onClick: () => ctx.go('case', { id: c.id }) },
      h('div', { class: 'rc-main' }, h('strong', {}, `${c.patient.name} · ${c.client}`), h('span', { class: 'sub' }, `${c.id} · ${c.patient.species}, ${c.patient.age} yr, ${c.patient.weight} kg`)),
      h('div', { class: 'rc-side' }, chip(pretty(c.state), stateKind(c.state)), h('span', { class: 'sub' }, `${c.next} · ${hhmm(c.due)}`), c.urgency === 'Today' ? chip('Today', 'bad') : null)))) : empty('No cases match this filter.'));
}

export function newCase(ctx) {
  return card('New inquiry', form([
    field({ label: 'Client name', name: 'client', required: true, placeholder: 'e.g. Rivera family' }),
    field({ label: 'Phone', name: 'phone', type: 'tel', inputmode: 'tel', required: true, mic: false }),
    field({ label: 'Pet name', name: 'pet', required: true }),
    field({ label: 'Species', name: 'species', options: ['dog', 'cat'] }),
    field({ label: 'Age (years)', name: 'age', type: 'number', inputmode: 'decimal', step: '0.5', min: 0 }),
    field({ label: 'Weight (kg)', name: 'weight', type: 'number', inputmode: 'decimal', step: '0.1', min: 0 }),
    field({ label: 'Service address', name: 'address', full: true, hint: 'Twin Cities metro only in Release 1' }),
    field({ label: 'Referring clinic', name: 'clinic' }),
    field({ label: 'Authorizer if not client', name: 'authorizer' }),
    field({ label: 'Urgency', name: 'urgency', options: ['Today', 'Tomorrow', 'This week', 'Planning ahead'] }),
    field({ label: 'Reason for call', name: 'reason', rows: 3, full: true }),
  ], 'Create case', async (d) => { const id = await actions.newCase(d); toast(`Case ${id} created`); ctx.go('case', { id }); }), null);
}

export function detail(ctx) {
  const c = getCase(ctx.id); if (!c) return empty('Case not found.');
  const to = nextIntake(c.state), why = to ? intakeGuard(c, to) : null, miss = rfsMissing(c);
  const t = quoteTotals(c.quote, c.bundled);
  return h('div', { class: 'stack' },
    h('div', { class: 'toolbar' }, btn('Back to queue', () => ctx.go('queue'), 'ghost'), h('div', { class: 'grow' }),
      to ? btn(`Move to ${pretty(to)}`, () => actions.advanceCase(c.id), why ? 'secondary' : 'primary', { 'data-primary': '' }) : null),
    h('div', { class: 'two' },
      card(`${c.patient.name} · ${c.client}`, h('div', {}, chip(pretty(c.state), stateKind(c.state)),
        kv('Case', c.id), kv('Pet', `${pretty(c.patient.species)}, ${c.patient.age} yr, ${c.patient.weight} kg`), kv('Phone', c.phone), kv('Address', c.address || 'Not yet recorded'), kv('Clinic', c.clinic || 'None'), kv('Next action', c.next))),
      card('Ready for Service gate', h('div', {}, h('p', { class: 'gate ' + (miss.length ? 'bad' : 'good') }, miss.length ? `Blocked: ${miss.length} item${miss.length > 1 ? 's' : ''} open` : 'All gate items complete'),
        RFS_ITEMS.map(([k, l]) => check(l, !!c.flags[k], (v) => actions.setFlag(c.id, k, v))),
        c.tasks.length ? h('div', { class: 'sublist' }, h('h4', {}, 'Tasks'), c.tasks.map((tk, i) => check(tk.t + (tk.blocking ? ' (blocking)' : ''), tk.done, () => actions.toggleTask(c.id, i)))) : null))),
    h('div', { class: 'two' },
      card('Quote', h('div', {}, QUOTE_CATALOG.map((i) => check(`${i.label} · ${money(i.cents)}`, c.quote.includes(i.id), (v) => actions.setQuote(c.id, v ? [...c.quote, i.id] : c.quote.filter((x) => x !== i.id), c.bundled))),
        check('Sold as one bundled price (cremation plus urn)', c.bundled, (v) => actions.setQuote(c.id, c.quote, v)),
        h('div', { class: 'totals' }, kv('Subtotal', money(t.sub)), kv(`Tax (${(TAX_RATE / 1000).toFixed(3)}% placeholder)`, money(t.tax)), kv('Total', money(t.total))),
        h('p', { class: 'hint' }, 'Cremation service is not taxable and urns are; a one-price bundle is wholly taxable. Rates need accountant approval.'))),
      card('Contact log', h('div', {}, form([
        field({ label: 'Channel', name: 'channel', options: ['phone', 'text', 'email', 'in person'] }),
        field({ label: 'Note', name: 'text', rows: 3, required: true, full: true }),
      ], 'Add to log', async (d, f) => { await actions.addLog(c.id, d.text, d.channel); toast('Contact logged'); }),
      c.log.length ? h('ul', { class: 'log' }, c.log.map((l) => h('li', {}, h('strong', {}, `${pretty(l.channel)} · ${hhmm(l.at)}`), ' ', l.text))) : empty('No contacts logged yet.')))));
}
