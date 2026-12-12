// Schema-driven record forms. Fields, required flags, lists and foreign-key pickers come from schema-meta.json, so a form can only
// write values the database will accept. Used by the Records screens and by the role screens for the less common tables.
import { h, pretty } from './util.js';
import { field, check, btn, card, empty, chip } from './ui.js';
import { meta, columns, options, labelFor, rows, find } from './tables.js';
import { me } from './session.js';
import { actions, toast } from './store.js';

const ACTOR = /(_by|^owner_id|^author_id|^actor_id)$/;
const SKIP_TYPES = new Set(['bytea', '_uuid', '_text', 'tsvector']);
const NOTE = /(notes?|description|summary|facts|reason|circumstances|body|guidance|conditions|question|history|findings|diagnosis|plan|complications|instructions|resolution|text)$/;
export const colLabel = (c) => pretty(c.replace(/_id$/, '').replace(/_e164$/, '').replace(/_at$/, ' time').replace(/_enc$/, '').replace(/_c$/, ' (C)').replace(/_kg$/, ' (kg)').replace(/_cents$/, ' (cents)').replace(/\bdea\b/g, 'DEA').replace(/^cs /, 'CS '));

/** Columns a person enters for a table. */
export function formColumns(table, { only, skip = [], fixed = {} } = {}) {
  const pk = meta[table].pk;
  return columns(table).filter(([c, i]) => {
    if (only && !only.includes(c)) return false; if (skip.includes(c) || c in fixed) return false;
    if (i.generated || SKIP_TYPES.has(i.type)) return false;
    if (pk.length === 1 && pk[0] === c && i.type !== 'text') return false;
    if (/^(created_at|updated_at)$/.test(c)) return false;
    if (ACTOR.test(c) && i.fk && i.fk.startsWith('hr.employee')) return false;
    return true;
  });
}
const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

function control(table, c, i, val) {
  const label = colLabel(c), req = !i.nullable && !i.hasDefault;
  if (i.fk) { const rt = i.fk.split('.').slice(0, 2).join('.'); const opts = options(rt); return { el: field({ label, name: c, options: [['', req ? 'Select...' : 'None'], ...opts], value: val ?? '', required: req }), get: (n) => n.value || null }; }
  if (i.type === 'jsonb') return { el: field({ label: label + ' (JSON)', name: c, rows: 3, value: val == null ? '' : JSON.stringify(val), required: req, full: true, mic: false }), get: (n) => { const s = n.value.trim(); if (!s) return null; try { return JSON.parse(s); } catch { return s; } } };
  if (i.type === 'bool') { const box = check(label, !!val, () => {}); box.querySelector('input').name = c; return { el: box, get: (n) => n.checked }; }
  if (i.enum || i.in) return { el: field({ label, name: c, options: [['', req ? 'Select...' : 'None'], ...(i.enum || i.in).map((v) => [v, pretty(v)])], value: val ?? '', required: req }), get: (n) => n.value || null };
  if (/^(int|numeric|float)/.test(i.type)) return { el: field({ label, name: c, type: 'number', inputmode: 'decimal', step: 'any', value: val ?? '', required: req }), get: (n) => (n.value === '' ? null : Number(n.value)) };
  if (i.type === 'date') return { el: field({ label, name: c, type: 'date', value: val ?? '', required: req, mic: false }), get: (n) => n.value || null };
  if (i.type === 'timestamptz') return { el: field({ label, name: c, type: 'datetime-local', value: toLocalInput(val), required: req, mic: false }), get: (n) => (n.value ? new Date(n.value).toISOString() : null) };
  if (NOTE.test(c)) return { el: field({ label, name: c, rows: 3, value: val ?? '', required: req, full: true }), get: (n) => n.value.trim() || null };
  const isPhone = /_e164$/.test(c);
  return { el: field({ label, name: c, type: isPhone ? 'tel' : /email/.test(c) ? 'email' : 'text', inputmode: isPhone ? 'tel' : undefined, value: val ?? '', required: req, mic: !isPhone }), get: (n) => n.value.trim() || null };
}

/** A form for one table. `fixed` values are written without being shown (context such as the current case). */
export function tableForm({ table, row, fixed = {}, only, skip, defaults = {}, submit = 'Save', onSaved, extra }) {
  const m = meta[table], cols = formColumns(table, { only, skip, fixed }), ctl = {};
  const body = cols.map(([c, i]) => { const k = control(table, c, i, row ? row[c] : defaults[c]); ctl[c] = k; return k.el; });
  const errors = h('ul', { class: 'errors', role: 'alert' });
  const f = h('form', { class: 'grid', noValidate: true, onSubmit: async (e) => {
    e.preventDefault(); const vals = { ...fixed }, bad = [];
    for (const [c, i] of cols) { const n = f.querySelector(`[name="${c}"]`); const v = ctl[c].get(n); const req = !i.nullable && !i.hasDefault; if (req && (v == null || v === '')) bad.push(`${colLabel(c)} is required`); vals[c] = v;
      if (i.in && v && !i.in.includes(v)) bad.push(`${colLabel(c)} is not an allowed value`); }
    for (const [c, i] of columns(table)) if (!(c in vals) && ACTOR.test(c) && i.fk && i.fk.startsWith('hr.employee')) vals[c] = row ? row[c] ?? me() : me();
    if (extra) bad.push(...(extra(vals) || []));
    errors.replaceChildren(...bad.map((x) => h('li', {}, x))); if (bad.length) return;
    const saved = await actions.saveRow(table, vals, row ? row[m.pk[0]] : null); toast('Saved'); if (onSaved) onSaved(saved, f);
  } }, body, errors, h('div', { class: 'actions full' }, h('button', { class: 'btn primary', type: 'submit', 'data-primary': '' }, submit)));
  return f;
}

/** Compact table of recent rows. */
export function rowTable(table, { cols, filter, limit = 8, onEdit, onDelete } = {}) {
  const use = cols || formColumns(table).slice(0, 4).map(([c]) => c);
  let list = rows(table).filter(filter || (() => true)); const total = list.length; list = list.slice(-limit).reverse();
  if (!list.length) return empty('No records yet.');
  const cell = (r, c) => { const i = meta[table].columns[c], v = r[c]; if (v == null) return ''; if (i.fk) return labelFor(i.fk.split('.').slice(0, 2).join('.'), find(i.fk.split('.').slice(0, 2).join('.'), v)); if (i.type === 'timestamptz') return new Date(v).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); if (i.type === 'bool') return v ? 'Yes' : 'No'; return pretty(String(v)).slice(0, 60); };
  return h('div', {}, h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, use.map((c) => h('th', {}, colLabel(c))), onEdit || onDelete ? h('th', {}, '') : null)),
    h('tbody', {}, list.map((r) => h('tr', {}, use.map((c) => h('td', { 'data-l': colLabel(c) }, cell(r, c))), onEdit || onDelete ? h('td', { class: 'adj' }, onEdit ? btn('Edit', () => onEdit(r), 'secondary') : null, onDelete ? btn('Delete', () => onDelete(r), 'ghost') : null) : null))))), total > limit ? h('p', { class: 'hint' }, `Showing the latest ${limit} of ${total}.`) : null);
}
