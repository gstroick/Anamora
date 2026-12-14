// Relational demo store. One array of rows per schema table (names match db/01_schema.sql); column metadata comes from schema-meta.json,
// which is exported from the validated schema, so what the screens write is what the database accepts. No DOM access: usable from tests.
import META from './schema-meta.json' with { type: 'json' };
export const meta = META;
export const T = Object.fromEntries(Object.keys(META).map((k) => [k, []]));
const listeners = new Set(); export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
const fire = (t, op) => listeners.forEach((f) => f(t, op));
let n = 0;
export const uuid = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'));
export const nowIso = () => new Date().toISOString();
const STAMPS = new Set(['created_at', 'updated_at', 'recorded_at', 'attempted_at', 'changed_at', 'moved_at', 'granted_at', 'registered_at', 'opened_at', 'requested_at', 'received_at', 'raised_at', 'quoted_at', 'issued_at', 'ordered_at', 'submitted_at', 'reconciled_at', 'counted_at']);
const pk = (t) => META[t].pk;
export const columns = (t) => Object.entries(META[t].columns);

function derive(t, r) {
  if (t === 'party.client') r.display_name = `${r.first_name || ''} ${r.last_name || ''}`.trim();
  if (t === 'casework.case_file') r.updated_at = nowIso();
}
export function ins(t, row = {}) {
  const m = META[t]; if (!m) throw new Error('Unknown table ' + t);
  const r = {};
  for (const [c, i] of columns(t)) {
    let v = row[c];
    if (v === undefined) { if (pk(t).length === 1 && pk(t)[0] === c && i.type === 'uuid') v = uuid(); else if (i.hasDefault && i.type === 'timestamptz' && STAMPS.has(c)) v = nowIso(); else v = null; }
    r[c] = v;
  }
  derive(t, r); T[t].push(r); fire(t, 'insert'); return r;
}
export const rows = (t) => T[t];
export const find = (t, id) => { const k = pk(t); return k.length === 1 ? T[t].find((r) => r[k[0]] === id) : undefined; };
export const where = (t, f) => T[t].filter(typeof f === 'function' ? f : (r) => Object.entries(f).every(([k, v]) => r[k] === v));
export const one = (t, f) => where(t, f)[0];
export function upd(t, id, patch) { const r = typeof id === 'object' ? id : find(t, id); if (!r) throw new Error(`No ${t} row ${id}`); Object.assign(r, patch); derive(t, r); fire(t, 'update'); return r; }
export function del(t, id) { const k = pk(t)[0], i = T[t].findIndex((r) => r[k] === id); if (i >= 0) { T[t].splice(i, 1); fire(t, 'delete'); } }
export function replaceWhere(t, f, newRows) { T[t] = T[t].filter((r) => !(typeof f === 'function' ? f(r) : Object.entries(f).every(([k, v]) => r[k] === v))); for (const r of newRows) ins(t, r); T[t] = T[t]; }

// ---------- labels ----------
const full = (r) => `${r.first_name} ${r.last_name}`;
const LABELS = {
  'party.client': (r) => r.display_name, 'party.patient': (r) => r.name, 'hr.employee': full,
  'party.veterinarian': (r) => `Dr. ${full(r)}${r.clinic_id && find('party.referring_clinic', r.clinic_id) ? ' · ' + find('party.referring_clinic', r.clinic_id).name : ''}`,
  'party.referring_clinic': (r) => `${r.name}${r.city ? ' · ' + r.city : ''}`,
  'party.authorized_representative': full, 'casework.case_file': (r) => `${r.case_number}${r.client_id && find('party.client', r.client_id) ? ' · ' + find('party.client', r.client_id).display_name : ''}`,
  'party.address': (r) => [r.line1, r.line2_apt_suite, r.city].filter(Boolean).join(', '),
  'sched.team': (r) => `${r.service_date} ${r.service_team_id && find('sched.service_team', r.service_team_id) ? find('sched.service_team', r.service_team_id).name : ''}`.trim(),
  'sched.appointment': (r) => { const c = find('casework.case_file', r.case_id); return `${c ? c.case_number : ''} ${new Date(r.window_start).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`; },
  'visit.visit': (r) => { const c = find('casework.case_file', r.case_id); return `Visit ${c ? c.case_number : r.visit_id.slice(0, 6)}`; },
  'visit.medical_record': (r) => { const p = find('party.patient', r.patient_id); return `Record · ${p ? p.name : ''}`; },
  'custody.aftercare_case': (r) => { const c = find('casework.case_file', r.case_id); return `Aftercare ${c ? c.case_number : ''}`; },
  'custody.return_appointment': (r) => `Return ${r.return_id.slice(0, 6)}`, 'cs.field_transfer': (r) => `Transfer ${r.business_date}`,
  'inv.stock_location': (r) => r.name, 'inv.purchase_order': (r) => r.po_number, 'inv.po_line': (r) => { const i = find('inv.item', r.item_id); return `${i ? i.name : ''} x ${r.quantity_ordered}`; },
  'inv.lot': (r) => { const i = find('inv.item', r.item_id); return `${i ? i.name : ''} · ${r.lot_number}`; }, 'inv.kit': (r) => `Kit ${r.kit_id.slice(0, 6)}`,
  'cs.container': (r) => r.container_code, 'cs.use_entry': (r) => `Use ${r.use_id.slice(0, 6)}`, 'comms.survey': (r) => `Survey ${r.survey_id.slice(0, 6)}`,
  'fin.quote': (r) => `Quote v${r.version || 1}`, 'fin.invoice': (r) => r.invoice_number, 'fin.payment': (r) => `Payment ${r.payment_id.slice(0, 6)}`,
};
const FALLBACK = ['label', 'name', 'title', 'sku', 'tag_code', 'unit_code', 'po_number', 'invoice_number', 'lot_number', 'description', 'container_code', 'code', 'kind', 'species_code', 'type_code', 'sex_code'];
export function labelFor(t, r) {
  if (!r) return ''; if (LABELS[t]) return LABELS[t](r);
  for (const c of FALLBACK) if (META[t].columns[c] && r[c]) return String(r[c]);
  return String(r[pk(t)[0]] || '').slice(0, 8);
}
export const options = (t, filter) => rows(t).filter((r) => r.is_active !== false && (!filter || filter(r))).map((r) => [r[pk(t)[0]], labelFor(t, r)]).sort((a, b) => a[1].localeCompare(b[1]));

// ---------- SQL export (INSERT statements in foreign-key order) ----------
const q = (v) => (v == null ? 'NULL' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? 'true' : 'false') : "'" + String(v).replace(/'/g, "''") + "'");
export function tableOrder() {
  const out = [], seen = new Set(), visiting = new Set();
  const visit = (t) => { if (seen.has(t) || visiting.has(t)) return; visiting.add(t); for (const [, i] of columns(t)) if (i.fk) { const rt = i.fk.split('.').slice(0, 2).join('.'); if (rt !== t && META[rt]) visit(rt); } visiting.delete(t); seen.add(t); out.push(t); };
  Object.keys(META).sort().forEach(visit); return out;
}
export function exportSql() {
  const out = ['-- Einstein demo data (synthetic). Load into a database created from einstein/db/01_schema.sql and 02_integrity.sql.', 'BEGIN;'];
  for (const t of tableOrder()) {
    const cols = columns(t).filter(([, i]) => !i.generated && !/^_/.test(i.type) && i.type !== 'bytea');
    for (const r of rows(t)) {
      const use = cols.filter(([c, i]) => !(r[c] == null && (i.hasDefault || i.nullable)) || false);
      const names = use.length ? use : cols.slice(0, 1);
      out.push(`INSERT INTO ${t} (${names.map(([c]) => c).join(', ')}) VALUES (${names.map(([c, i]) => (i.type === 'jsonb' ? q(JSON.stringify(r[c])) + '::jsonb' : q(r[c]))).join(', ')});`);
    }
  }
  out.push('COMMIT;'); return out.join('\n');
}
export const counts = () => Object.fromEntries(Object.keys(T).map((t) => [t, T[t].length]));
