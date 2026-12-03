// Operations screens: route board, inventory and logs, evening readiness.
import { h, hhmm, pretty } from './util.js';
import { field, check, chip, btn, card, kv, empty, form } from './ui.js';
import { db, actions, toast } from './store.js';

export function route(ctx) {
  const stops = db.cases.filter((c) => c.appt).sort((a, b) => a.appt.stop - b.appt.stop);
  return h('div', { class: 'stack' }, card('Route for Vehicle 1', h('ol', { class: 'route' }, stops.map((c) => h('li', {}, h('span', { class: 'time' }, c.appt.time), h('div', {}, h('strong', {}, `${c.patient.name} · ${c.client}`), h('span', { class: 'sub' }, c.address)), chip(c.appt.time.includes('10:00') ? 'Tomorrow' : 'Today', c.appt.time.includes('10:00') ? 'info' : 'warn'))))),
    h('p', { class: 'hint' }, 'Route order comes from the scheduling module; map and drive-time lookups run through the maps adapter in production.'));
}
export function readiness() {
  const items = [['kit', 'Visit kit packed and checked'], ['drugs', 'Controlled substances signed out and counted'], ['forms', 'Consent and care forms loaded on devices'], ['route', 'Route reviewed with Guide'], ['vehicle', 'Vehicle cooler in range and fuel above half']];
  const open = items.filter(([k]) => !db.ready[k]);
  return h('div', { class: 'stack' }, card('Evening readiness', h('div', {}, h('p', { class: 'gate ' + (open.length ? 'bad' : 'good') }, open.length ? `${open.length} open item${open.length > 1 ? 's' : ''} for tomorrow` : 'Ready for tomorrow'), items.map(([k, l]) => check(l, db.ready[k], (v) => actions.setReady(k, v))))),
    card('Cooler temperature log', h('div', {}, db.temps.map((t) => h('div', { class: 'temp' }, h('div', {}, h('strong', {}, t.unit), h('span', { class: 'sub' }, `Last reading ${hhmm(t.at)} · range ${t.min} to ${t.max} °C (placeholder)`)), chip(`${t.c.toFixed(1)} °C`, t.c < t.min || t.c > t.max ? 'bad' : 'good'))),
      form([field({ label: 'Unit', name: 'unit', options: db.temps.map((t) => t.unit) }), field({ label: 'Reading (°C)', name: 'c', type: 'number', inputmode: 'decimal', step: '0.1', required: true })], 'Record reading', async (d) => { const c = parseFloat(d.c); if (Number.isNaN(c)) return toast('Enter a number', 'bad'); await actions.tempLog(d.unit, c); toast(c < 1 || c > 5 ? 'Out of range. Alert raised.' : 'Reading recorded', c < 1 || c > 5 ? 'bad' : 'ok'); }))));
}
export function inventory() {
  return h('div', { class: 'stack' }, card('Inventory', h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Item', 'On hand', 'Reorder at', 'Lot', 'Expiry', 'Location', 'Adjust'].map((x) => h('th', {}, x)))),
    h('tbody', {}, db.inventory.map((i) => h('tr', { class: i.qty <= i.reorder ? 'low' : '' }, h('td', { 'data-l': 'Item' }, h('strong', {}, i.name), h('span', { class: 'sub' }, i.sku)), h('td', { 'data-l': 'On hand' }, `${i.qty} ${i.unit}`, i.qty <= i.reorder ? chip('Reorder', 'warn') : null), h('td', { 'data-l': 'Reorder at' }, i.reorder), h('td', { 'data-l': 'Lot' }, i.lot), h('td', { 'data-l': 'Expiry' }, i.expiry || 'None'), h('td', { 'data-l': 'Location' }, i.loc),
      h('td', { 'data-l': 'Adjust', class: 'adj' }, btn('−1', () => actions.stock(i.sku, -1), 'secondary', { 'aria-label': `Use one ${i.name}` }), btn('+1', () => actions.stock(i.sku, 1), 'secondary', { 'aria-label': `Add one ${i.name}` })))))))));
}
