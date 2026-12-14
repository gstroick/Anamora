// Operations screens: route board, inventory with item entry, evening readiness and cooler logs.
import { h, hhmm, pretty } from './util.js';
import { field, check, chip, btn, card, kv, empty, form } from './ui.js';
import * as TB from './tables.js';
import { db, actions, toast, inventoryRows, tempRows, isDrug } from './store.js';
import { appointments, apptView, caseDetails } from './view.js';
import { ymd, addDays } from './capture.js';

export function route(ctx) {
  const t0 = ymd(new Date()), days = [t0, addDays(t0, 1)];
  const list = (d) => appointments().filter((a) => ymd(new Date(a.window_start)) === d).sort((a, b) => new Date(a.window_start) - new Date(b.window_start));
  const stop = (a) => { const v = apptView(a), D = caseDetails(a.case_id), n = D && D.service;
    const note = n ? [n.access_obstacles && `Access: ${n.access_obstacles}`, n.safety_notes && `Safety: ${n.safety_notes}`].filter(Boolean).join(' · ') : '';
    return h('li', {}, h('span', { class: 'time' }, v.start), h('div', {}, h('strong', {}, `${v.pet} · ${v.client}`), h('span', { class: 'sub' }, `${v.team} · ${v.typeText} · ${v.address || 'No service address'}`), h('span', { class: 'sub' }, D && D.primary ? `Call ${D.primary.text} (${D.primary.labelText})` : 'No phone on file'), note ? h('span', { class: 'sub' }, note) : null)); };
  return h('div', { class: 'stack' }, days.map((d, i) => card(i ? 'Tomorrow' : 'Today', list(d).length ? h('ol', { class: 'route' }, list(d).map(stop)) : empty('No appointments.'))),
    h('p', { class: 'hint' }, 'Route order comes from the schedule; map and drive-time lookups run through the maps adapter in production.'));
}

export function readiness() {
  const items = [['kit', 'Visit kits packed and checked'], ['route', 'Route reviewed with Guide'], ['forms', 'Consent and care forms loaded on devices'], ['vehicle', 'Vehicle cooler in range and fuel above half'], ['sanitation', 'Vehicle and equipment sanitation done']];
  const open = items.filter(([k]) => !db.ready[k]), temps = tempRows(), areas = temps.map((t) => [t.id, t.unit]);
  const today = TB.one('inv.daily_readiness', (r) => r.service_date === ymd(new Date()));
  return h('div', { class: 'stack' }, card('Evening readiness', h('div', {}, h('p', { class: 'gate ' + (open.length ? 'bad' : 'good') }, open.length ? `${open.length} open item${open.length > 1 ? 's' : ''} for tomorrow` : 'Ready for tomorrow'), items.map(([k, l]) => check(l, db.ready[k], (v) => actions.setReady(k, v))),
      field({ label: 'Exceptions or notes', name: 'exceptions', rows: 2, full: true, value: today ? today.exceptions || '' : '', onInput: (e) => actions.readyNote(e.target.value) }))),
    card('Cooler temperature log', h('div', {}, temps.map((t) => h('div', { class: 'temp' }, h('div', {}, h('strong', {}, t.unit), h('span', { class: 'sub' }, `Last reading ${t.at ? hhmm(t.at) : 'none'} · range ${t.min} to ${t.max} °C (placeholder)`)), chip(`${Number(t.c).toFixed(1)} °C`, t.c < t.min || t.c > t.max ? 'bad' : 'good'))),
      form([field({ label: 'Unit', name: 'unit', options: areas, mic: false }), field({ label: 'Reading (°C)', name: 'c', type: 'number', inputmode: 'decimal', step: '0.1', required: true })], 'Record reading', async (d) => { const c = parseFloat(d.c); if (Number.isNaN(c)) return toast('Enter a number', 'bad'); const t = temps.find((x) => x.id === d.unit); await actions.tempLog(d.unit, c); const bad = t && (c < t.min || c > t.max); toast(bad ? 'Out of range. Alert raised.' : 'Reading recorded', bad ? 'bad' : 'ok'); }))));
}

function itemForm() {
  const cats = TB.meta['inv.item'].columns.category.enum || TB.meta['inv.item'].columns.category.in || ['supply'];
  const locs = TB.options('inv.stock_location'), drugs = [['', 'Not a drug product'], ...TB.options('cs.drug_product')];
  const exp = field({ label: 'Expiration date', name: 'expiry', type: 'date', mic: false, hint: 'Required for drugs only. Leave blank for every other item.' });
  const el = form([field({ label: 'SKU', name: 'sku', required: true, mic: false }), field({ label: 'Item name', name: 'name', required: true }), field({ label: 'Category', name: 'category', options: cats.map((c) => [c, pretty(c)]), mic: false }),
    field({ label: 'Unit', name: 'unit', required: true, placeholder: 'each, box, mL' }), field({ label: 'Drug product', name: 'drug_product_id', options: drugs, mic: false, hint: 'Choose one if this item is a drug' }),
    field({ label: 'Starting quantity', name: 'qty', type: 'number', inputmode: 'decimal', min: 0 }), field({ label: 'Reorder at', name: 'reorder', type: 'number', inputmode: 'decimal', min: 0 }), field({ label: 'Stock location', name: 'location_id', options: locs, mic: false }),
    field({ label: 'Lot number', name: 'lot' }), exp], 'Add item', async (d, f) => {
      const r = await actions.addItem(d); if (r && r.error) { const i = f.querySelector('[name=expiry]'); i.classList.add('invalid'); i.focus(); return toast(r.error, 'bad'); } toast('Item added'); });
  el.addEventListener('change', () => { const drug = el.querySelector('[name=category]').value === 'controlled_substance' || !!el.querySelector('[name=drug_product_id]').value; const i = el.querySelector('[name=expiry]'); i.required = drug; i.setAttribute('aria-required', String(drug)); el.querySelector('[name=expiry]').closest('.field').querySelector('.hint').textContent = drug ? 'Required because this item is a drug.' : 'Required for drugs only. Leave blank for every other item.'; });
  return el;
}

export function inventory() {
  const rows = inventoryRows();
  return h('div', { class: 'stack' }, card('Inventory', h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Item', 'On hand', 'Reorder at', 'Lot', 'Expiry', 'Location', 'Adjust'].map((x) => h('th', {}, x)))),
    h('tbody', {}, rows.map((i) => h('tr', { class: i.qty <= i.reorder ? 'low' : '' }, h('td', { 'data-l': 'Item' }, h('strong', {}, i.name), h('span', { class: 'sub' }, i.sku)), h('td', { 'data-l': 'On hand' }, `${i.qty} ${i.unit}`, i.qty <= i.reorder ? chip('Reorder', 'warn') : null), h('td', { 'data-l': 'Reorder at' }, i.reorder), h('td', { 'data-l': 'Lot' }, i.lot), h('td', { 'data-l': 'Expiry' }, i.expiry || (i.drug ? 'Missing' : 'Not applicable')), h('td', { 'data-l': 'Location' }, i.loc),
      h('td', { 'data-l': 'Adjust', class: 'adj' }, btn('−1', () => actions.stock(i.id, -1), 'secondary', { 'aria-label': `Use one ${i.name}` }), btn('+1', () => actions.stock(i.id, 1), 'secondary', { 'aria-label': `Add one ${i.name}` })))))))),
    card('Add inventory item', itemForm()));
}
