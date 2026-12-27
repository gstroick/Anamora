// Demo store. All data is SYNTHETIC. Entities live in schema-shaped tables (tables.js); this module keeps the workflow overlay
// (case state machine, quote selection, visit steps) and mirrors every change into the tables. Every state-changing action is
// signed through pqc.record(); only ids are written to the audit log. Production: encrypted device store plus server database.
import { INTAKE_STATES, aftercareGuard, nextIntake, intakeGuard, nextAftercare, validateUse, QUOTE_CATALOG } from './domain.js';
import { record, seal } from './pqc.js';
import * as TB from './tables.js';
import { seedAll } from './seed.js';
import { pointValues, pointRows, openingProblems, visitAddress, coverageText, byCode, openItems } from './intake-logic.js';
import { bookingProblems, aftercareProblems, TRAVEL_DEFAULT, AFTERCARE_VISIT_MINUTES, membersOf, setSlots, isFieldStaff, assignShift, unassignShift, ensureDefaultShifts, officeAreas, defaultOffice, fullName } from './availability.js';
import { guessJurisdiction, COUNTIES } from './taxrates.js';
import { saveIntake, writePatient, nextCaseNumber, resolveVet, resolveVetClinic } from './intake.js';
import { me, employeeFor, session } from './session.js';
import { caseDetails, apptView, addr } from './view.js';
import { money } from './util.js';
import { ymd, addDays, addMinutes, conflicts, formatPhone, weightToKg, toE164 } from './capture.js';
import { quoteTotals, taxLine } from './domain.js';
import { caseRate } from './taxrates.js';

const H = 3600e3;
export const UI_TO_SCHEMA = { inquiry: 'new_inquiry', contact_attempted: 'attempting_contact', screening: 'connected_intake_in_progress', clinical_review: 'awaiting_vet_review', safety_review: 'safety_review_required', records_pending: 'awaiting_vet_records',
  consent_pathway: 'decision_support_active', payment_pending: 'awaiting_family', aftercare_selected: 'awaiting_family', operations_review: 'routing_availability_review', ready_for_service: 'ready_for_service', scheduled: 'scheduled_conditions_pending',
  completed: 'closed_no_current_action', declined_referred: 'unable_to_serve_referred', closed: 'closed_no_current_action' };
const FLAGS = ['clinical', 'safety', 'records', 'consent_pathway', 'payment', 'aftercare', 'operations'];
const flagObj = (n) => Object.fromEntries(FLAGS.map((k, i) => [k, i < n]));
const newVisit = () => ({ consent: false, signature: null, death: '', tag: '', tag2: '', paid: false, notes: '', signed: false, addenda: [], step: 0, visitId: null, recordId: null });

export const db = { cases: [], aftercare: [], ready: {}, cs: null, visits: {}, surveys: { sent: 18, due: 24 }, seed: null };

// ---------- case overlay: workflow fields here, everything else read live from the tables ----------
function attach(o) {
  const c = o;
  const row = () => TB.find('casework.case_file', c.caseId), det = () => caseDetails(c.caseId);
  Object.defineProperties(c, {
    row: { get: row, enumerable: false }, details: { get: det, enumerable: false },
    client: { get: () => (TB.find('party.client', c.clientId) || {}).display_name || '', enumerable: true },
    phone: { get: () => { const d = det(); return d && d.primary ? `${d.primary.text} (${d.primary.labelText})` : ''; }, enumerable: true },
    address: { get: () => { const d = det(); return d && d.service ? d.service.text : ''; }, enumerable: true },
    clinic: { get: () => { const d = det(); return d && (d.primaryVet || d.referringVet) ? (d.primaryVet || d.referringVet).clinic : ''; }, enumerable: true },
    authorizer: { get: () => { const d = det(); return d ? [d.client.display_name, ...d.reps.map((r) => `${r.name} (${r.roleText})`)].join('; ') : ''; }, enumerable: true },
    urgency: { get: () => { const d = det(); return d ? d.bucket : ''; }, enumerable: true },
    patient: { get: () => TB.find('party.patient', c.patientId) || { name: 'Pet not yet recorded', species_code: null }, enumerable: true },
    appt: { get: () => { const a = c.appointmentId && TB.find('sched.appointment', c.appointmentId); if (!a || a.status === 'cancelled') return null; const v = apptView(a); return { time: v.start, stop: c.stop || 99, row: a, v }; }, enumerable: true },
  });
  return c;
}
function mkCase(s) {
  const c = attach({ id: s.id, caseId: s.caseId, clientId: s.clientId, patientId: s.patientId, state: s.ui || 'inquiry', flags: flagObj(s.nflags || 0), tasks: (s.tasks || []).map((t) => ({ ...t })), log: [], quote: ['visit', 'cremation_private'], bundled: false,
    next: s.next || 'First call', due: Date.now() + (s.dueH ?? 1) * H, history: [{ to: s.ui || 'inquiry', at: Date.now() - 48 * H }], appointmentId: s.appointmentId || null, stop: s.stop });
  mirrorCase(c); c.tasks.forEach((t) => mirrorTask(c, t)); mirrorQuote(c);
  return c;
}
export function mirrorCase(c) {
  const r = c.row; if (!r) return;
  const patch = { state: UI_TO_SCHEMA[c.state] || 'new_inquiry', next_action: c.next, next_action_due: new Date(c.due).toISOString() };
  for (const k of FLAGS) patch[`flag_${k}_ok`] = !!c.flags[k];
  if (patch.state === 'ready_for_service') { patch.ready_for_service_by = r.ready_for_service_by || me(); patch.ready_for_service_at = r.ready_for_service_at || TB.nowIso(); }
  Object.assign(r, patch);
}
function mirrorTask(c, t) {
  if (!t.rowId) { const r = TB.ins('casework.case_task', { case_id: c.caseId, title: t.t, owner_id: me(), due_at: new Date(c.due).toISOString(), status: t.done ? 'done' : 'open', blocks_ready_for_service: !!t.blocking, completed_at: t.done ? TB.nowIso() : null }); t.rowId = r.task_id; }
  else TB.upd('casework.case_task', t.rowId, { status: t.done ? 'done' : 'open', completed_at: t.done ? TB.nowIso() : null });
}
export function mirrorQuote(c) {
  const lines = QUOTE_CATALOG.filter((i) => c.quote.includes(i.id)); const rate = caseRate(c).total, totals = quoteTotals(c.quote, c.bundled, rate);
  let q = TB.one('fin.quote', { case_id: c.caseId });
  if (!q) q = TB.ins('fin.quote', { case_id: c.caseId, version: 1, total_cents: totals.total, tax_cents: totals.tax, quoted_by: me(), mandatory_fees_included: c.quote.includes('visit') });
  else TB.upd('fin.quote', q.quote_id, { total_cents: totals.total, tax_cents: totals.tax, mandatory_fees_included: c.quote.includes('visit') });
  TB.replaceWhere('fin.quote_line', { quote_id: q.quote_id }, lines.map((i) => { const p = TB.one('fin.price_item', { sku: i.id }); return { quote_id: q.quote_id, price_item_id: p.price_item_id, quantity: 1, unit_price_cents: i.cents, tax_code: p.tax_code, tax_cents: taxLine(i.cents, c.bundled && i.kind === 'cremation' && c.quote.includes('urn_standard') ? 'urn' : i.kind, rate), is_optional: i.id !== 'visit', bundle_group: c.bundled && ['cremation_private', 'cremation_communal', 'urn_standard'].includes(i.id) ? 'cremation_urn' : null }; }));
}

// ---------- initial data ----------
export function reset() {
  const s = seedAll(); db.seed = s; db.cases = s.cases.map(mkCase);
  db.aftercare = s.aftercare.map((a) => { const o = { ...a, hold: TB.find('custody.aftercare_case', a.aftercareId).hold, note: TB.find('custody.aftercare_case', a.aftercareId).hold_reason || '', plan: 'private_return', state: TB.find('custody.aftercare_case', a.aftercareId).state };
    Object.defineProperties(o, { pet: { get: () => (TB.find('party.patient', o.patientId) || {}).name + ' (' + ((TB.find('ref.species', TB.find('party.patient', o.patientId).species_code) || {}).label || '').toLowerCase() + ')', enumerable: true }, family: { get: () => TB.find('party.client', o.clientId).display_name, enumerable: true }, caseNo: { get: () => TB.find('casework.case_file', o.caseId).case_number, enumerable: true } });
    syncGates(o); return o; });
  const csRow = s.ops.container;
  db.cs = { containerId: csRow.container_id, transferId: s.ops.transfer.transfer_id, container: csRow.container_code, product: 'Pentobarbital (C-II)', balance: 62300, locked: false, ledger: [], counts: [], discrepancies: [] };
  db.ready = {}; db.visits = {}; db.surveys = { sent: 18, due: 24 };
  for (const c of db.cases) if (c.appt) db.visits[c.id] = newVisit();
  notify();
}
const subs = new Set(); export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const notify = () => subs.forEach((f) => f());
function upsertPoint(caseId, row) {
  const ex = TB.one('casework.intake_data_point', { case_id: caseId, point_code: row.point_code });
  if (ex) TB.upd('casework.intake_data_point', ex.data_point_id, row); else TB.ins('casework.intake_data_point', { case_id: caseId, reported_on: ymd(new Date()), ...row });
}
/** Re-derive the calculated and system-recorded intake values from the case records, so the stored register stays current after intake. */
export function syncRegister(caseId) {
  const points = TB.where('casework.intake_data_point', { case_id: caseId }), c = getCase(caseId); if (!points.length || !c) return;
  const at = (t) => new Date(t).toLocaleString(), set = (code, text) => {
    const row = points.find((p) => p.point_code === code), p = byCode[code]; if (!row) return;
    const v = String(text || '') || null;
    TB.upd('casework.intake_data_point', row.data_point_id, { value_text: v, status: v ? 'known' : p.cls === 'D' || p.cls === 'G' ? 'not_applicable' : p.cls === 'C' ? 'pending_family' : 'unknown', blocks_progress: p.cls === 'C' && !v });
    row.value_text = v;
  };
  const appt = TB.rows('sched.appointment').find((x) => x.case_id === caseId && x.service_team_id && x.status !== 'cancelled');
  if (appt) { const view = apptView(appt); set('D41', ymd(new Date(appt.window_start))); set('D42', `${view.start} to ${view.end}`); set('D43', (TB.find('sched.service_team', appt.service_team_id) || {}).name); }
  set('D71', c.id); set('D75', c.state.replace(/_/g, ' '));
  set('D76', TB.where('casework.contact_log', { case_id: caseId }).map((l) => at(l.attempted_at)).join('; '));
  const task = TB.where('casework.case_task', { case_id: caseId }).find((t) => t.status !== 'done');
  if (task) { set('D79', fullName(task.owner_id)); set('D80', task.due_at ? at(task.due_at) : ''); }
  else if (TB.where('casework.case_task', { case_id: caseId }).length) { set('D79', ''); set('D80', ''); }
  const invoice = TB.one('fin.invoice', { case_id: caseId }), paid = invoice ? TB.where('fin.payment', { invoice_id: invoice.invoice_id }).filter((p) => p.status === 'succeeded') : [];
  const quote = TB.one('fin.quote', { case_id: caseId }), sum = paid.reduce((n, p) => n + p.amount_cents, 0);
  if (quote && c.quote.length) {
    const items = QUOTE_CATALOG.filter((i) => c.quote.includes(i.id)), list = (f) => items.filter(f).map((i) => `${i.label} ${money(i.cents)}`).join(', ');
    set('D59', `${money(quote.total_cents)} including ${money(quote.tax_cents)} sales tax`); set('D60', list((i) => i.id === 'visit') || 'None selected'); set('D61', list((i) => i.id !== 'visit') || 'No optional items'); if (paid.length || !points.find((r) => r.point_code === 'D66')?.value_text) set('D65', money(Math.max(0, quote.total_cents - sum)));
  }
  if (paid.length) { const p = paid[paid.length - 1]; set('D66', money(sum)); set('D67', `${at(p.paid_at)}, reference ${p.idempotency_key}`); set('D68', p.method_category); }
  if (c.state === 'ready_for_service' && c.row.ready_for_service_at) set('D83', `Ready for Service. Approved by ${fullName(c.row.ready_for_service_by)} on ${at(c.row.ready_for_service_at)}`);
  set('D78', openItems(Object.fromEntries(points.map((p) => [p.point_code, p.value_text]))).map((p) => p.title).join(', ') || 'No critical items open');
}
/** Copy edited client and pet details into the stored intake record. */
function refreshEdited(caseId, d) {
  const breed = [d.breed1, d.breed2].filter(Boolean).map((id) => TB.find('ref.breed', id)?.name).filter(Boolean).join(' / ');
  const v = pointValues({ ...d, answers: {}, memorials: d.memorials || [] }, { breed });
  for (const p of TB.where('casework.intake_data_point', { case_id: caseId })) if (['D01', 'D03', 'D04', 'D09', 'D10', 'D11', 'D12', 'D13', 'D14', 'D18', 'D20'].includes(p.point_code) && v[p.point_code])
    TB.upd('casework.intake_data_point', p.data_point_id, { value_text: v[p.point_code], status: 'known', blocks_progress: false });
  syncRegister(caseId);
}
/** After the last visit is cancelled, the confirmed date, window and team are no longer true. */
function releaseVisit(caseId) {
  if (TB.rows('sched.appointment').some((x) => x.case_id === caseId && x.service_team_id && x.status !== 'cancelled')) return syncRegister(caseId);
  for (const p of TB.where('casework.intake_data_point', { case_id: caseId })) {
    if (['D41', 'D42', 'D43'].includes(p.point_code)) TB.upd('casework.intake_data_point', p.data_point_id, { value_text: null, status: 'not_applicable' });
    if (p.point_code === 'INTAKE.DRAFT') TB.upd('casework.intake_data_point', p.data_point_id, { value_text: JSON.stringify({ ...JSON.parse(p.value_text), visit_date: '', visit_time: '', book: false, emergency: false }) });
  }
  syncRegister(caseId);
}
/** Display values for all 102 data requirements, including those only the application knows (case ID, price, team, and so on). */
export function guidedValues(d, c, extras = {}) {
  const vis = visitAddress(d), j = vis.line1 ? guessJurisdiction(`${vis.line1}, ${vis.city}`) : null, county = j && COUNTIES[j.county] ? COUNTIES[j.county].label.replace(/ County$/, '') : '';
  const appt = c && TB.rows('sched.appointment').find((x) => x.case_id === c.caseId && x.service_team_id && x.status !== 'cancelled');
  const x = { coverage: coverageText(vis, county, officeAreas(defaultOffice())), caseNumber: c ? c.id : '', coordinator: fullName(me()), attribution: d.answers.D29 || '', caseState: c ? c.state.replace(/_/g, ' ') : 'new inquiry',
    team: d.team_id ? (TB.find('sched.service_team', d.team_id) || {}).name : '', taskOwner: d.next_action ? fullName(d.task_owner || me()) : '',
    contactLog: c ? c.log.map((l) => new Date(l.at).toLocaleString()).join('; ') : '', ...extras };
  const values = pointValues(d, x);
  if (appt) { values.D41 = ymd(new Date(appt.window_start)); values.D42 = `${apptView(appt).start} to ${apptView(appt).end}`; }
  return values;
}
export const getCase = (id) => db.cases.find((c) => c.id === id || c.caseId === id);
let toastFn = () => {}; export const setToast = (f) => { toastFn = f; };
export const toast = (m, kind = 'ok') => toastFn(m, kind);
async function signed(action, ref, payload) { const e = await record(action, ref, payload); if (e) await seal(payload); return e; }
const iso = (d = Date.now()) => new Date(d).toISOString();

/** Case overlay for a case_file row created outside the intake form (for example from the schedule). */
export function ensureOverlay(caseId) {
  let c = getCase(caseId); if (c) return c; const r = TB.find('casework.case_file', caseId);
  c = attach({ id: r.case_number, caseId, clientId: r.client_id, patientId: r.patient_id, state: 'inquiry', flags: flagObj(0), tasks: [], log: [], quote: ['visit', 'cremation_private'], bundled: false, next: r.next_action || 'First call', due: Date.now() + H, history: [{ to: 'inquiry', at: Date.now() }], appointmentId: null });
  db.cases.unshift(c); mirrorQuote(c); return c;
}
export function ensureTeam(serviceTeamId, day) {
  let t = TB.one('sched.team', (x) => x.service_date === day && x.service_team_id === serviceTeamId); if (t) return t;
  const st = TB.find('sched.service_team', serviceTeamId); if (!st || !st.guide_id || !st.veterinarian_id) return null;
  const any = TB.one('sched.team', (x) => x.service_team_id === serviceTeamId);
  return TB.ins('sched.team', { service_date: day, guide_id: st.guide_id, veterinarian_id: st.veterinarian_id, vehicle_id: any ? any.vehicle_id : null, service_team_id: serviceTeamId });
}
function caseForPatient(clientId, patientId) {
  const ex = TB.where('casework.case_file', { patient_id: patientId }).pop(); if (ex) return ex;
  const home = TB.one('party.address', { client_id: clientId, purpose: 'home' }), svc = TB.one('party.address', { client_id: clientId, purpose: 'service_location' }) || home;
  const jur = (TB.one('ref.jurisdiction', { code: 'MN-TWINCITIES' }) || {}).jurisdiction_id;
  return TB.ins('casework.case_file', { case_number: nextCaseNumber(), jurisdiction_id: jur, client_id: clientId, patient_id: patientId, service_address_id: svc ? svc.address_id : null, state: 'new_inquiry', owner_id: me(), service_requested: 'euthanasia', created_at: iso() });
}

// ---------- inventory read model ----------
export const isDrug = (item) => !!(item && (item.drug_product_id || item.category === 'controlled_substance'));
export function inventoryRows() {
  return TB.rows('inv.item').map((it) => {
    const bal = TB.where('inv.stock_balance', { item_id: it.item_id }); const lots = bal.map((b) => TB.find('inv.lot', b.lot_id));
    const qty = bal.reduce((s, b) => s + Number(b.quantity), 0), lot = lots[0], loc = bal[0] && TB.find('inv.stock_location', bal[0].stock_location_id);
    return { item: it, id: it.item_id, sku: it.sku, name: it.name, unit: it.unit, qty, reorder: Number(it.reorder_point || 0), lot: lot ? lot.lot_number : '', expiry: lot && lot.expiry_date ? lot.expiry_date : '', loc: loc ? loc.name : '', drug: isDrug(it), balance: bal[0] };
  });
}
export const tempRows = () => TB.rows('cs.storage_area').filter((a) => /cooler/.test(a.kind)).map((a) => { const rd = TB.where('cs.temperature_reading', { storage_area_id: a.storage_area_id }).sort((x, y) => new Date(y.read_at) - new Date(x.read_at))[0]; return { id: a.storage_area_id, unit: a.name, min: Number(a.approved_min_c), max: Number(a.approved_max_c), c: rd ? Number(rd.temp_c) : null, at: rd ? new Date(rd.read_at).getTime() : null }; });

function syncGates(a) {
  const want = { 1: a.tagVerified, 2: a.identityVerified, 3: a.partnerConfirmed };
  for (const [g, on] of Object.entries(want)) { const ex = TB.one('custody.aftercare_gate', { aftercare_id: a.aftercareId, gate_no: Number(g) }); if (on && !ex) TB.ins('custody.aftercare_gate', { aftercare_id: a.aftercareId, gate_no: Number(g), passed_at: iso(), passed_by: me(), conditional: false }); if (!on && ex) TB.rows('custody.aftercare_gate').splice(TB.rows('custody.aftercare_gate').indexOf(ex), 1); }
}

export const actions = {
  async newCase(d) {
    const ids = saveIntake(d); const c = mkCase({ id: ids.caseNumber, ...ids, ui: 'inquiry', tasks: [{ t: 'First call to family', blocking: false, done: false }], next: 'First call', dueH: 1 });
    db.cases.unshift(c); await signed('case_create', c.id, { id: c.id }); notify(); return c.id;
  },
  async editCase(id, d) { const c = getCase(id); const ids = saveIntake(d, { clientId: c.clientId, patientId: c.patientId, caseId: c.caseId }); c.patientId = ids.patientId; refreshEdited(c.caseId, d); await signed('case_update', id, { id }); notify(); },
  /** Saves the guided intake at any point: typed records, the 102-item data register, follow-up task, quote and (on request) the booking. */
  async saveGuided(d, { caseId, extras = {} } = {}) {
    const problems = openingProblems(d); if (problems.length) return { error: problems.join('. ') + '.' };
    const a = d.answers, prev = caseId ? getCase(caseId) : null, vis = visitAddress(d);
    const full = (x) => !!(x && x.line1?.trim() && x.city?.trim() && /^[A-Za-z]{2}$/.test((x.state || '').trim()) && /^\d{5}$/.test((x.zip || '').trim()));
    const notes = { residence_type: a.D22 || null, access_obstacles: a.D23 || null, pet_location_notes: a.D24 || null, safety_notes: a.D25 || null };
    const blankAddr = { line1: '', line2: '', city: '', state: 'MN', zip: '' };
    const home = full(d.home) ? { ...d.home, ...(d.serviceSame ? notes : {}) } : blankAddr, service = full(d.service) ? { ...d.service, ...notes } : blankAddr;
    const data = { ...d, first_name: d.first_name, last_name: d.last_name, email: /^\S+@\S+\.\S+$/.test(d.email || '') ? d.email.trim() : '', home, service, serviceSame: d.serviceSame || !full(d.service),
      accommodations: a.D50 || '', reason: a.D16 || a.D37 || '', inquiry_source: a.D72 || '', contact_channel: a.D73 || 'phone', service_requested: a.D51 || 'euthanasia', authorizer_name: a.D49 || null,
      mobility: a.D17 ? `${a.D17.replace(/_/g, ' ')}${a.D19 ? '. ' + a.D19 : ''}` : a.D19 || '', ...(d.pref_date ? { urg_date: d.pref_date, urg_start: d.pref_time || '08:00', urg_end: d.pref_time ? `${String(Math.min(23, Number(d.pref_time.slice(0, 2)) + 2)).padStart(2, '0')}:59` : '20:00' } : {}) };
    const ids = saveIntake(data, prev ? { clientId: prev.clientId, patientId: prev.patientId, caseId: prev.caseId } : {});
    let c = prev;
    if (!c) { c = mkCase({ id: ids.caseNumber, ...ids, ui: 'inquiry', tasks: [], next: d.next_action || 'First call', dueH: 1 }); db.cases.unshift(c); }
    else c.patientId = ids.patientId;
    TB.upd('party.client', ids.clientId, { preferred_channel: a.D05 || null });

    const quote = [a.D51 === 'aftercare_only' || !a.D51 ? null : 'visit', ['cremation_private', 'cremation_communal'].includes(a.D53) ? a.D53 : null, d.memorials.includes('Standard urn') ? 'urn_standard' : null, d.memorials.includes('Paw print keepsake') ? 'paw_print' : null].filter(Boolean);
    if (quote.length) { c.quote = quote; mirrorQuote(c); }

    let bookingError = '';
    const existing = TB.rows('sched.appointment').find((x) => x.case_id === c.caseId && x.service_team_id && x.status !== 'cancelled');
    if (d.book && !existing) {
      if (!ids.patientId || !d.team_id || !d.visit_date || !d.visit_time) bookingError = 'To book the visit, record the pet name and species, the field team, the visit date and the arrival time.';
      else { const r = await actions.addAppointment({ client_id: ids.clientId, patient_id: ids.patientId, team_id: d.team_id, date: d.visit_date, time: d.visit_time, duration: d.duration || 60, emergency: d.emergency, travel: d.travel, type: a.D51 === 'aftercare_only' ? 'aftercare_delivery' : 'euthanasia' }); if (r.error) bookingError = r.error; }
    }
    if (d.team_id) TB.upd('casework.case_file', c.caseId, { preferred_service_team_id: d.team_id });

    if (d.next_action) c.next = d.next_action;
    if (d.task_due) c.due = new Date(d.task_due).getTime();
    const owner = d.task_owner || me();
    if (d.next_action && d.task_due) {
      let t = c.tasks.find((x) => x.t === d.next_action); if (!t) { t = { t: d.next_action, blocking: false, done: false }; c.tasks.push(t); mirrorTask(c, t); }
      TB.upd('casework.case_task', t.rowId, { owner_id: owner, due_at: new Date(d.task_due).toISOString() });
    }
    if (d.exception) {
      const t = { t: `${d.exception}${d.exception_note ? ': ' + d.exception_note : ''}`, blocking: true, done: false }; c.tasks.push(t); mirrorTask(c, t);
      a.D81 = [a.D81, t.t].filter(Boolean).join('\n');
    }
    for (const k of d.rfsFlags || []) c.flags[k] = true;
    if (d.log_contact) { TB.ins('casework.contact_log', { case_id: c.caseId, channel: a.D73 || 'phone', direction: 'inbound', attempted_at: iso(), connected: true, summary: a.D16 || a.D37 || 'Intake conversation', employee_id: me() }); c.log.unshift({ at: Date.now(), text: a.D16 || 'Intake conversation', channel: a.D73 || 'phone' }); TB.upd('casework.case_file', c.caseId, { last_family_contact_at: iso() }); }
    mirrorCase(c);

    const values = guidedValues({ ...d, answers: a }, c, extras);
    for (const row of pointRows(values, me())) upsertPoint(c.caseId, row);
    upsertPoint(c.caseId, { point_code: 'INTAKE.DRAFT', category: 'draft', value_text: JSON.stringify({ ...d, log_contact: false, exception: '', exception_note: '' }), status: 'known', source: 'system', owner_id: me(), blocks_progress: false });
    await signed(prev ? 'intake_update' : 'case_create', c.id, { id: c.id }); notify(); return { id: c.id, bookingError };
  },
  async saveOffice(officeId, o, areas) {
    const vals = { name: o.name.trim(), street_address: o.street_address.trim(), suite: o.suite.trim() || null, city: o.city.trim(), state_code: o.state_code.trim().toUpperCase(), zip5: o.zip5.trim(), phone_e164: toE164(o.phone), is_active: true };
    const row = officeId ? TB.upd('hr.office', officeId, vals) : TB.ins('hr.office', vals), id = row.office_id;
    const used = new Set(TB.rows('sched.service_team_area').map((x) => x.area_id)), keep = new Set();
    for (const x of areas) {
      const v = { office_id: id, kind: x.kind, name: x.name.trim(), state_code: (x.state_code || row.state_code).toUpperCase() };
      const ex = TB.one('hr.office_service_area', (r) => r.office_id === id && r.kind === v.kind && r.name.toLowerCase() === v.name.toLowerCase() && r.state_code === v.state_code);
      keep.add((ex || TB.ins('hr.office_service_area', v)).area_id);
    }
    for (const r of TB.where('hr.office_service_area', { office_id: id })) if (!keep.has(r.area_id)) { if (used.has(r.area_id)) TB.replaceWhere('sched.service_team_area', { area_id: r.area_id }, []); TB.del('hr.office_service_area', r.area_id); }
    ensureDefaultShifts(id); await signed('office_save', id, {}); notify(); return { id };
  },
  async saveStaff(employeeId, s) {
    const vals = { first_name: s.first_name.trim(), last_name: s.last_name.trim(), email: s.email.trim(), personal_email: s.personal_email.trim() || null, office_id: s.office_id || null, street_address: s.street_address.trim() || null, apt_suite: s.apt_suite.trim() || null, city: s.city.trim() || null, state_code: s.state_code.trim().toUpperCase() || null, zip5: s.zip5.trim() || null };
    const phones = s.phones.filter((p) => toE164(p.number)).map((p) => ({ phone_e164: toE164(p.number), label: p.label, is_primary: !!p.primary }));
    if (phones.length && !phones.some((p) => p.is_primary)) phones[0].is_primary = true;
    vals.mobile_e164 = (phones.find((p) => p.label === 'mobile') || phones.find((p) => p.is_primary) || {}).phone_e164 || null;
    const row = employeeId ? TB.upd('hr.employee', employeeId, vals) : TB.ins('hr.employee', { ...vals, is_active: true }), id = row.employee_id;
    TB.replaceWhere('hr.employee_phone', { employee_id: id }, phones.map((p) => ({ employee_id: id, ...p })));
    const managed = ['care_coordinator', 'guide', 'veterinarian', 'aftercare', 'operations'];
    const held = TB.where('hr.employee_role', (r) => r.employee_id === id && !r.revoked_at);
    for (const r of held) if (managed.includes(r.role) && !s.roles.includes(r.role)) r.revoked_at = iso();
    for (const r of s.roles) if (!held.some((h) => h.role === r)) TB.ins('hr.employee_role', { employee_id: id, role: r, granted_at: iso() });
    const vet = s.roles.includes('veterinarian');
    TB.replaceWhere('hr.vet_licensure', { employee_id: id }, vet ? s.licensures.map((l) => ({ employee_id: id, credential: l.credential, state_code: l.state_code.trim().toUpperCase() })) : []);
    TB.replaceWhere('hr.dea_registration', { employee_id: id }, vet && s.has_dea ? [{ employee_id: id, control_number: s.dea_number.trim() }] : []);
    await signed('staff_save', id, {}); notify(); return { id };
  },
  async saveFieldTeam(teamId, t) {
    const vals = { name: t.name.trim(), office_id: t.office_id, guide_id: t.guide_id, veterinarian_id: t.veterinarian_id, is_active: true };
    const colors = ['#7b2fbf', '#2e8b6f', '#c0762b', '#2f6fb0', '#a8447a', '#5c6b2f'];
    const row = teamId ? TB.upd('sched.service_team', teamId, vals) : TB.ins('sched.service_team', { ...vals, color_hex: colors[TB.rows('sched.service_team').length % colors.length] }), id = row.service_team_id;
    TB.replaceWhere('sched.service_team_area', { service_team_id: id }, t.areas.map((area_id) => ({ service_team_id: id, area_id })));
    const today = ymd(new Date());
    for (const x of TB.where('sched.team', (x) => x.service_team_id === id && x.service_date >= today)) Object.assign(x, { guide_id: t.guide_id, veterinarian_id: t.veterinarian_id });
    await signed('field_team_save', id, {}); notify(); return { id };
  },
  async setSchedule(employeeIds, dates, slots, status) { if (status === 'scheduled' && employeeIds.some(isFieldStaff)) return { error: 'Guides and veterinarians are scheduled only by booking their field team.' }; setSlots(employeeIds, dates, slots, status); await signed('staff_schedule', employeeIds[0], { people: employeeIds.length, days: dates.length, status }); notify(); },
  async saveShift(shiftId, v) {
    if (!v.name.trim() || !v.start_time || !v.end_time) return { error: 'Enter the shift name, start and end.' };
    if (v.end_time <= v.start_time) return { error: 'The end time must be after the start time.' };
    if ([v.start_time, v.end_time].some((t) => !['00', '30'].includes(t.slice(3, 5)))) return { error: 'Shifts start and end on the hour or half hour.' };
    const vals = { ...v, name: v.name.trim() }; const id = shiftId ? (TB.upd('sched.shift', shiftId, vals), shiftId) : TB.ins('sched.shift', { ...vals, is_active: true }).shift_id;
    await signed('shift_save', id, { role: v.shift_role }); notify(); return { id };
  },
  async removeShift(shiftId) { TB.upd('sched.shift', shiftId, { is_active: false }); await signed('shift_remove', shiftId, {}); notify(); },
  async scheduleShift(shiftId, ids, from, until, pattern, remove = false) { const n = (remove ? unassignShift : assignShift)(shiftId, ids, from, until, pattern); await signed(remove ? 'shift_unassign' : 'shift_assign', shiftId, { n }); notify(); return { n }; },
  async newPatient(clientId, d) { const p = writePatient(clientId, d, null, resolveVet(d.primary_vet), null); await signed('patient_create', p.patient_id, { client: clientId }); notify(); return p.patient_id; },
  async advanceCase(id) {
    const c = getCase(id), to = nextIntake(c.state); if (!to) return toast('No further step', 'warn');
    const why = intakeGuard(c, to); if (why) return toast(why, 'bad');
    const from = c.state; c.history.push({ to, at: Date.now() }); c.state = to; mirrorCase(c);
    TB.ins('casework.case_state_history', { case_id: c.caseId, from_state: UI_TO_SCHEMA[from], to_state: UI_TO_SCHEMA[to], changed_by: me() });
    syncRegister(c.caseId); await signed('case_state', id, { to }); toast(`${id} moved to ${to.replace(/_/g, ' ')}`); notify();
  },
  async setFlag(id, k, v) { const c = getCase(id); c.flags[k] = v; mirrorCase(c); syncRegister(c.caseId); await signed('rfs_flag', id, { k, v }); notify(); },
  async addLog(id, text, channel = 'phone', direction = 'outbound', connected = true) {
    const c = getCase(id); c.log.unshift({ at: Date.now(), text, channel });
    TB.ins('casework.contact_log', { case_id: c.caseId, channel, direction, attempted_at: iso(), connected, summary: text, employee_id: me() });
    TB.upd('casework.case_file', c.caseId, { last_family_contact_at: connected ? iso() : c.row.last_family_contact_at });
    syncRegister(c.caseId); await signed('contact_log', id, { channel }); notify();
  },
  async addTask(id, title, blocking, dueH = 24) { const c = getCase(id); const t = { t: title, blocking: !!blocking, done: false }; c.tasks.push(t); mirrorTask(c, t); syncRegister(c.caseId); await signed('task_add', id, {}); notify(); },
  async toggleTask(id, i) { const c = getCase(id), t = c.tasks[i]; t.done = !t.done; mirrorTask(c, t); syncRegister(c.caseId); await signed('task', id, { i, done: t.done }); notify(); },
  async setTaxJ(id, county, city) { const c = getCase(id); c.taxJ = county === 'auto' ? null : { county, city }; await signed('tax_jurisdiction', id, { county, city }); notify(); },
  async setQuote(id, ids, bundled) { const c = getCase(id); c.quote = ids; c.bundled = bundled; mirrorQuote(c); syncRegister(c.caseId); await signed('quote', id, { ids }); notify(); },
  async addAppointment(d) {
    const day = d.date, start = new Date(`${d.date}T${d.time}`).toISOString(), end = addMinutes(start, Number(d.duration));
    const cs = caseForPatient(d.client_id, d.patient_id); const cand = { service_team_id: d.team_id, window_start: start, window_end: end, status: 'scheduled', travel_minutes: Number(d.travel ?? TRAVEL_DEFAULT) };
    const clash = conflicts(TB.rows('sched.appointment'), cand); if (clash.length) return { error: 'That team already has an appointment in this time range.' };
    const busy = bookingProblems(d.team_id, start, end, { emergency: !!d.emergency, travel: Number(d.travel ?? TRAVEL_DEFAULT) }); if (busy.length) return { error: `That team is unavailable: ${busy.join('; ')}.` };
    const tm = ensureTeam(d.team_id, day);
    const a = TB.ins('sched.appointment', { case_id: cs.case_id, patient_id: d.patient_id, service_team_id: d.team_id, team_id: tm ? tm.team_id : null, window_start: start, window_end: end, duration_minutes: Number(d.duration), appointment_type: d.type, status: 'scheduled', conditions: d.conditions || null, is_emergency: !!d.emergency, travel_minutes: Number(d.travel ?? TRAVEL_DEFAULT), employee_id: null });
    const c = ensureOverlay(cs.case_id); if (!c.appointmentId) { c.appointmentId = a.appointment_id; c.stop = db.cases.length + 1; }
    if (d.type === 'euthanasia' && !db.visits[c.id]) db.visits[c.id] = newVisit();
    syncRegister(cs.case_id); await signed('appointment_add', a.appointment_id, { case: c.id }); notify(); return { id: a.appointment_id };
  },
  async addAftercareVisit(d) {
    const cs = TB.find('casework.case_file', d.case_id); if (!cs) return { error: 'Choose the family.' };
    if (!d.employee_id) return { error: 'Choose an Aftercare Coordinator.' };
    if (!d.date || !d.time) return { error: 'Choose a date and arrival time.' };
    const start = new Date(`${d.date}T${d.time}`).toISOString(), end = addMinutes(start, AFTERCARE_VISIT_MINUTES), travel = Number(d.travel ?? TRAVEL_DEFAULT);
    const busy = aftercareProblems(d.employee_id, start, end, { emergency: !!d.emergency, travel }); if (busy.length) return { error: `${busy.join('; ')}.` };
    const a = TB.ins('sched.appointment', { case_id: cs.case_id, patient_id: cs.patient_id, service_team_id: null, team_id: null, employee_id: d.employee_id, window_start: start, window_end: end, duration_minutes: AFTERCARE_VISIT_MINUTES, travel_minutes: travel, appointment_type: 'aftercare_delivery', status: 'scheduled', conditions: null, is_emergency: !!d.emergency });
    await signed('appointment_add', a.appointment_id, { case: cs.case_number }); notify(); return { id: a.appointment_id };
  },
  async cancelAppointment(id) { const a = TB.upd('sched.appointment', id, { status: 'cancelled' }) && TB.find('sched.appointment', id); if (a && a.service_team_id) releaseVisit(a.case_id); await signed('appointment_cancel', id, {}); notify(); },
  async advanceAftercare(id) {
    const a = db.aftercare.find((x) => x.id === id), to = nextAftercare(a.state); if (!to) return toast('Case is complete', 'warn');
    const why = aftercareGuard(a, to); if (why) return toast(why, 'bad');
    const from = a.state; a.state = to; TB.upd('custody.aftercare_case', a.aftercareId, { state: to, completed_at: to === 'aftercare_complete' ? iso() : null });
    TB.ins('custody.aftercare_state_history', { aftercare_id: a.aftercareId, from_state: from, to_state: to, changed_by: me() });
    await signed('aftercare_state', id, { to }); toast(`${id} moved to ${to.replace(/_/g, ' ')}`); notify();
  },
  async aftercareFlag(id, k, v) { const a = db.aftercare.find((x) => x.id === id); a[k] = v; syncGates(a); await signed('aftercare_check', id, { k, v }); notify(); },
  async setHold(id, hold, note) { const a = db.aftercare.find((x) => x.id === id); a.hold = hold || null; if (note != null) a.note = note; TB.upd('custody.aftercare_case', a.aftercareId, { hold: a.hold, hold_reason: a.note || null }); await signed('aftercare_hold', id, { hold }); notify(); },
  async saveNote(id, note) { const a = db.aftercare.find((x) => x.id === id); a.note = note; TB.upd('custody.aftercare_case', a.aftercareId, { hold_reason: note || null }); },
  async stock(itemId, delta) {
    const r = inventoryRows().find((x) => x.id === itemId); if (!r || !r.balance) return;
    const q = Math.max(0, Number(r.balance.quantity) + delta); TB.upd('inv.stock_balance', r.balance, { quantity: q });   // composite key: update by row
    TB.ins('inv.stock_movement', { item_id: itemId, lot_id: r.balance.lot_id, movement_type: delta < 0 ? 'issue_to_kit' : 'adjustment', to_location_id: delta > 0 ? r.balance.stock_location_id : null, from_location_id: delta < 0 ? r.balance.stock_location_id : null, quantity: Math.abs(delta), moved_by: me(), moved_at: iso() });
    await signed('stock_move', r.sku, { delta }); notify();
  },
  async addItem(d) {
    const drug = d.category === 'controlled_substance' || !!d.drug_product_id;
    if (drug && !d.expiry) return { error: 'Expiration date is required for drug items' };
    const it = TB.ins('inv.item', { sku: d.sku.trim(), name: d.name.trim(), category: d.category, unit: d.unit.trim(), reorder_point: Number(d.reorder || 0), par_level: Number(d.par || 0) || null, tracks_lot: !!d.lot, storage_requirement: d.storage || null, drug_product_id: d.drug_product_id || null, default_supplier_id: d.supplier_id || null, is_active: true });
    const lot = TB.ins('inv.lot', { item_id: it.item_id, lot_number: d.lot || 'NA-' + it.sku, expiry_date: d.expiry || null, quarantined: false });
    TB.ins('inv.stock_balance', { item_id: it.item_id, stock_location_id: d.location_id, lot_id: lot.lot_id, quantity: Number(d.qty || 0) });
    if (Number(d.qty) > 0) TB.ins('inv.stock_movement', { item_id: it.item_id, lot_id: lot.lot_id, movement_type: 'receipt', to_location_id: d.location_id, quantity: Number(d.qty), moved_by: me(), moved_at: iso(), reference: 'Initial stock' });
    await signed('item_add', it.sku, {}); notify(); return { id: it.item_id };
  },
  async tempLog(areaId, c) { TB.ins('cs.temperature_reading', { storage_area_id: areaId, read_at: iso(), temp_c: c }); const a = TB.find('cs.storage_area', areaId); await signed('temp_log', a.name, { c }); notify(); },
  async setReady(k, v) {
    db.ready[k] = v; const today = ymd(new Date()), veh = TB.one('sched.vehicle', { unit_code: 'Vehicle 1' }).vehicle_id;
    const col = { kit: 'kits_ready', route: 'route_ready', forms: 'paperwork_ready', vehicle: 'vehicle_ready', sanitation: 'sanitation_done' }[k];
    let r = TB.one('inv.daily_readiness', { service_date: today, vehicle_id: veh }); if (!r) r = TB.ins('inv.daily_readiness', { service_date: today, vehicle_id: veh, route_ready: false, kits_ready: false, vehicle_ready: false, paperwork_ready: false, sanitation_done: false, submitted_by: me() });
    TB.upd('inv.daily_readiness', r.readiness_id, { [col]: v, submitted_by: me(), submitted_at: iso() }); await signed('readiness', k, { v }); notify();
  },
  async readyNote(text) { const today = ymd(new Date()), r = TB.one('inv.daily_readiness', { service_date: today }); if (r) TB.upd('inv.daily_readiness', r.readiness_id, { exceptions: text || null }); },
  async visit(id, patch, action = 'visit_update') { db.visits[id] = Object.assign(db.visits[id] || newVisit(), patch); await signed(action, id, Object.keys(patch)); notify(); },
  async arrive(id, f) {
    const c = getCase(id), v = db.visits[id], a = c.appt && c.appt.row; if (!a) return toast('No appointment on this case', 'bad');
    const row = TB.ins('visit.visit', { case_id: c.caseId, appointment_id: a.appointment_id, team_id: a.team_id || (ensureTeam(a.service_team_id, ymd(new Date(a.window_start))) || {}).team_id, status: 'arrived', arrived_at: iso(), arrival_lat: f.lat || null, arrival_lon: f.lon || null, family_participants: f.participants || null, special_items_with_pet: f.items || null });
    v.visitId = row.visit_id; v.step = 1; TB.upd('sched.appointment', a.appointment_id, { status: 'in_progress' }); await signed('visit_arrive', id, {}); notify();
  },
  async consent(id, f, signature) {
    const v = db.visits[id]; if (!v.visitId) await actions.arrive(id, {});
    const hash = signature ? 'sig-' + signature.length : 'typed';
    TB.ins('visit.consent_record', { visit_id: v.visitId, consent_type: f.type || 'euthanasia', template_version: 'v1.0', signer_name: f.signer, signer_relationship: f.relationship || null, signer_authority_confirmed: !!f.authority, signature_image_ref: hash, signed_at: iso(), witnessed_by: f.witness || null });
    v.consent = true; v.signature = signature; v.signer = f.signer; await signed('consent_signed', id, {}); notify();
  },
  async guideNote(id, f) { const v = db.visits[id]; TB.ins('visit.guide_note', { visit_id: v.visitId, author_id: me(), memorial_activities: f.memorial || null, family_notes: f.family || null, pauses_completed: Number(f.pauses || 0) }); await signed('guide_note', id, {}); notify(); },
  async payment(id, method) {
    const c = getCase(id), v = db.visits[id]; const q = TB.one('fin.quote', { case_id: c.caseId }); const rate = caseRate(c).total, t = quoteTotals(c.quote, c.bundled, rate);
    let inv = TB.one('fin.invoice', { case_id: c.caseId }); if (!inv) { inv = TB.ins('fin.invoice', { case_id: c.caseId, quote_id: q ? q.quote_id : null, invoice_number: 'INV-' + c.id, issued_at: iso(), subtotal_cents: t.sub, tax_cents: t.tax, adjustments_cents: 0, amount_due_cents: t.total }); for (const i of t.items) { const p = TB.one('fin.price_item', { sku: i.id }); TB.ins('fin.invoice_line', { invoice_id: inv.invoice_id, price_item_id: p.price_item_id, description: i.label, quantity: 1, unit_price_cents: i.cents, tax_code: p.tax_code, tax_cents: taxLine(i.cents, c.bundled && i.kind === 'cremation' && c.quote.includes('urn_standard') ? 'urn' : i.kind, rate) }); } }
    TB.ins('fin.payment', { invoice_id: inv.invoice_id, amount_cents: t.total, status: 'succeeded', method_category: method || 'card', collected_by: me(), paid_at: iso(), idempotency_key: 'pay-' + c.id + '-' + Date.now() });
    c.flags.payment = true; mirrorCase(c); v.paid = true; syncRegister(c.caseId); await signed('payment_received', id, {}); notify();
  },
  async custody(id, tag, tag2, f = {}) {
    const c = getCase(id), v = db.visits[id];
    const ct = TB.ins('custody.custody_tag', { tag_code: tag, business_date: ymd(new Date()), case_id: c.caseId, patient_id: c.patientId, printed_by: me(), printed_at: iso(), cremation_type: f.cremation || null, special_instructions: f.special || null });
    TB.ins('custody.custody_event', { tag_id: ct.tag_id, event_type: 'tag_verified', actor_id: me(), verifier_id: f.verifier || null, occurred_at: iso(), method: 'manual', note: 'Two-person tag check' });
    v.tag = tag; v.tag2 = tag2; if (v.visitId) TB.upd('visit.visit', v.visitId, { status: 'departed', departed_at: iso() });
    await signed('custody_tag', id, {}); notify();
  },
  async signRecord(id, f) {
    const v = db.visits[id], c = getCase(id); if (!v.visitId) await actions.arrive(id, {});
    const tod = f.time_of_death ? new Date(`${ymd(new Date())}T${f.time_of_death}`).toISOString() : null;
    const mr = TB.ins('visit.medical_record', { visit_id: v.visitId, patient_id: c.patientId, veterinarian_id: me(), history_brief: f.history_brief || null, exam_findings: f.exam_findings || null, tentative_diagnosis: f.tentative_diagnosis || null, treatment_plan: f.treatment_plan || null, indication_for_euthanasia: f.indication || null,
      sedation_summary: f.sedation_summary || null, euthanasia_route: f.route || null, complications: f.complications || null, time_of_death: tod, death_confirmation_method: f.death_method || null, retention_until: null });
    for (const m of f.meds || []) if (m.drug_name) TB.ins('visit.medication_administration', { medical_record_id: mr.medical_record_id, drug_name: m.drug_name, dose_amount: Number(m.dose), dose_unit: m.unit || 'mL', route: m.route || 'IV', administered_at: iso(), administered_by: me() });
    TB.upd('visit.medical_record', mr.medical_record_id, { signed_at: iso() });
    v.recordId = mr.medical_record_id; v.death = f.time_of_death || ''; v.notes = [f.history_brief, f.exam_findings, f.tentative_diagnosis, f.treatment_plan, f.indication].filter(Boolean).join('\n'); v.signed = true;
    TB.upd('visit.visit', v.visitId, { status: 'death_confirmed' }); await signed('record_signed', id, {}); notify();
  },
  async addendum(id, text) { const v = db.visits[id]; TB.ins('visit.medical_record_addendum', { medical_record_id: v.recordId, author_id: me(), body: text }); v.addenda.push({ at: Date.now(), text }); await signed('addendum', id, {}); notify(); },
  async csUse(e, caseId, extra = {}) {
    const problems = validateUse(db.cs, e); if (problems.length) { toast(problems[0], 'bad'); return problems; }
    const c = getCase(caseId), v = db.visits[caseId]; db.cs.balance -= e.drawn; db.cs.ledger.unshift({ at: Date.now(), caseId, ...e, after: db.cs.balance });
    TB.upd('cs.container', db.cs.containerId, { current_balance: db.cs.balance / 1000 });
    const base = { transfer_id: db.cs.transferId, container_id: db.cs.containerId, visit_id: v && v.visitId, patient_id: c && c.patientId, route: extra.route || 'IV', indication: extra.indication || 'Euthanasia', recorded_at: iso(), recorded_by: me(), witness_id: e.witness };
    if (e.given > 0) TB.ins('cs.use_entry', { ...base, use_type: 'administration', volume: e.given / 1000, balance_after: (db.cs.balance + e.wasted) / 1000 });
    if (e.wasted > 0) TB.ins('cs.use_entry', { ...base, use_type: 'waste', volume: e.wasted / 1000, balance_after: db.cs.balance / 1000 });
    await signed('cs_use', caseId, { drawn: e.drawn }); toast(`Entry recorded. Balance ${(db.cs.balance / 1000).toFixed(1)} mL`); notify(); return [];
  },
  async csCount(counted, method = 'volume check') {
    const variance = counted - db.cs.balance; db.cs.counts.unshift({ at: Date.now(), counted, expected: db.cs.balance, variance });
    const rec = TB.ins('cs.reconciliation', { transfer_id: db.cs.transferId, expected_balance: db.cs.balance / 1000, physical_balance: counted / 1000, variance: variance / 1000, measurement_method: method, reconciled_by: me(), reconciled_at: iso() });
    if (variance !== 0) { db.cs.locked = true; db.cs.discrepancies.unshift({ at: Date.now(), variance, open: true }); TB.upd('cs.container', db.cs.containerId, { status: 'locked_discrepancy' }); TB.ins('cs.discrepancy', { reconciliation_id: rec.reconciliation_id, container_id: db.cs.containerId, opened_at: iso(), facts: `Variance ${(variance / 1000).toFixed(3)} mL at reconciliation` }); await signed('cs_discrepancy', db.cs.container, { variance }); toast('Variance found. Container locked.', 'bad'); }
    else { await signed('cs_count_ok', db.cs.container, {}); toast('Count matches ledger'); }
    notify();
  },
  async csUnlock(note) { db.cs.locked = false; db.cs.discrepancies.forEach((d) => (d.open = false)); TB.upd('cs.container', db.cs.containerId, { status: 'in_storage' }); for (const d of TB.where('cs.discrepancy', { container_id: db.cs.containerId })) if (!d.resolved_at) TB.upd('cs.discrepancy', d.discrepancy_id, { resolution: note, resolved_by: me(), resolved_at: iso() }); await signed('cs_resolved', db.cs.container, { note }); notify(); },
  async saveRow(table, values, id) {   // generic capture for any table (Records screens)
    const r = id ? TB.upd(table, id, values) : TB.ins(table, values); await signed('row_' + (id ? 'update' : 'insert'), table, { table }); notify(); return r;
  },
  async deleteRow(table, id) { TB.del(table, id); await signed('row_delete', table, { table }); notify(); },
  async importList(table, text) {   // pasted CSV for reference lists (breeds, referral veterinarians)
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean); let n = 0;
    if (table === 'ref.breed') { for (const l of lines) { const [sp, name] = l.split(',').map((x) => x.trim()); const code = /^(f|cat)/i.test(sp) ? 'feline' : /^(c|d)/i.test(sp) ? 'canine' : null; if (!code || !name || TB.one('ref.breed', (b) => b.species_code === code && b.name.toLowerCase() === name.toLowerCase())) continue; TB.ins('ref.breed', { species_code: code, name, is_unknown: /^unknown$/i.test(name), is_active: true }); n++; } }
    else if (table === 'party.veterinarian') { for (const l of lines) { const [first, last, clinic, phone, email] = l.split(',').map((x) => x.trim()); if (!first || !last || /^first/i.test(first)) continue; const before = TB.rows('party.veterinarian').length; resolveVetClinic({ first_name: first, last_name: last, clinic_name: clinic, phone, email }); if (TB.rows('party.veterinarian').length > before) n++; } }
    else if (table === 'party.referring_clinic') { for (const l of lines) { const [name, street, city, state, zip, phone] = l.split(',').map((x) => x.trim()); if (!name || /^clinic/i.test(name)) continue; if (TB.one('party.referring_clinic', (c) => c.name.toLowerCase() === name.toLowerCase() && String(c.street_address || '').toLowerCase() === String(street || '').toLowerCase())) continue; TB.ins('party.referring_clinic', { name, street_address: street || null, city: city || null, state: (state || 'MN').slice(0, 2).toUpperCase(), zip_code: /^\d{5}/.test(zip || '') ? zip.slice(0, 5) : null, phone_e164: toE164(phone) || null, is_active: true, source_note: 'Imported by management' }); n++; } }
    await signed('import_list', table, { n }); notify(); return n;
  },
};
export { TB, session, employeeFor, me, formatPhone, weightToKg, addDays };
reset();
