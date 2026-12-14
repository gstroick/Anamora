// Records screens: schema-driven capture for every table a role owns that does not have a purpose-built screen.
import { h, pretty } from './util.js';
import { btn, card, empty, field, kv } from './ui.js';
import * as TB from './tables.js';
import { actions, toast } from './store.js';
import { RECORDS } from './capture-map.js';
import { tableForm, rowTable, formColumns, colLabel } from './tform.js';

const sel = {};   // role -> table
export function records(role) {
  return (ctx) => {
    const groups = RECORDS[role], all = Object.values(groups).flat(), table = sel[role] && all.includes(sel[role]) ? sel[role] : all[0];
    const m = TB.meta[table], editable = m.pk.length === 1, edit = ctx.edit ? TB.find(table, ctx.edit) : null;
    const pick = h('select', { id: 'rec-table', 'aria-label': 'Record type', onChange: (e) => { sel[role] = e.target.value; ctx.go('records'); } },
      Object.entries(groups).map(([g, ts]) => h('optgroup', { label: g }, ts.map((t) => h('option', { value: t, selected: t === table }, pretty(t.split('.')[1]))))));
    const cols = formColumns(table).map(([c]) => c).filter((c) => !/_by$/.test(c)).slice(0, 5);
    return h('div', { class: 'stack' },
      h('div', { class: 'toolbar' }, h('div', { class: 'field inline' }, h('label', { for: 'rec-table' }, 'Record type'), h('div', { class: 'ctl' }, pick)), h('span', { class: 'hint' }, `Stored in ${table}`)),
      card(edit ? `Edit ${pretty(table.split('.')[1])}` : `Add ${pretty(table.split('.')[1])}`, tableForm({ table, row: edit, submit: edit ? 'Save changes' : 'Add record', onSaved: () => ctx.go('records') })),
      card('Recent records', rowTable(table, { cols, onEdit: editable ? (r) => ctx.go('records', { edit: r[m.pk[0]] }) : null, onDelete: editable ? async (r) => { await actions.deleteRow(table, r[m.pk[0]]); toast('Deleted'); } : null })));
  };
}
