// In-memory demo store. All data is SYNTHETIC. Persistence in production: encrypted device store + server database.
// Every state-changing action is signed through pqc.record(); only ids are written to the audit log.
import { INTAKE_STATES, AFTERCARE_STATES, intakeGuard, nextIntake, aftercareGuard, nextAftercare, validateUse } from './domain.js';
import { record, seal } from './pqc.js';

const now = Date.now(), H = 3600e3, D = 24 * H;
const flags = (n) => Object.fromEntries(['clinical', 'safety', 'records', 'consent_pathway', 'payment', 'aftercare', 'operations'].map((k, i) => [k, i < n]));
const mk = (id, client, name, species, age, weight, state, urgency, nflags, extra = {}) => ({
  id, client, phone: '612-555-01' + id.slice(-2), patient: { name, species, age, weight }, state, urgency, address: extra.address || '', clinic: extra.clinic || '',
  authorizer: client, flags: flags(nflags), tasks: extra.tasks || [], log: extra.log || [], quote: extra.quote || ['visit', 'cremation_private'], bundled: false,
  next: extra.next || 'Call family', due: now + (extra.dueH ?? 6) * H, history: [{ to: state, at: now - 2 * D }], ...extra.rest });
export const db = {
  cases: [
    mk('AN-1041', 'Rivera family', 'Maple', 'dog', '13', 32, 'inquiry', 'Today', 0, { next: 'First call', dueH: 1, address: '2214 Lyndale Ave, Minneapolis' }),
    mk('AN-1042', 'Okafor household', 'Biscuit', 'cat', '17', 4.2, 'screening', 'This week', 1, { next: 'Screening questions', dueH: 4, clinic: 'Northside Vet Clinic', tasks: [{ t: 'Confirm rabies status', blocking: true, done: false }] }),
    mk('AN-1043', 'Lindqvist family', 'Otto', 'dog', '9', 28, 'payment_pending', 'This week', 4, { next: 'Collect payment link', dueH: 20, address: '88 Summit Ave, St. Paul', tasks: [{ t: 'Send records request', blocking: true, done: true }] }),
    mk('AN-1044', 'Chen household', 'Mochi', 'cat', '15', 3.8, 'operations_review', 'Tomorrow', 6, { next: 'Ops confirm route', dueH: 8, address: '4120 France Ave S, Edina' }),
    mk('AN-1045', 'Haugen family', 'Bella', 'dog', '12', 24, 'scheduled', 'Today', 7, { next: 'Visit 2:00 PM', dueH: 2, address: '905 W 50th St, Minneapolis', rest: { appt: { time: '2:00 PM', stop: 1 } } }),
    mk('AN-1046', 'Park household', 'Ginger', 'cat', '14', 4.6, 'scheduled', 'Today', 7, { next: 'Visit 4:30 PM', dueH: 4, address: '1730 Randolph Ave, St. Paul', rest: { appt: { time: '4:30 PM', stop: 2 } } }),
    mk('AN-1047', 'Moreno family', 'Duke', 'dog', '11', 41, 'scheduled', 'Tomorrow', 7, { next: 'Visit tomorrow 10:00 AM', dueH: 20, address: '312 Oak Grove, Bloomington', rest: { appt: { time: '10:00 AM', stop: 3 } } }),
  ],
  aftercare: [
    { id: 'AC-0311', caseId: 'AN-1031', pet: 'Willow (dog)', family: 'Berg family', state: 'handoff_pending', plan: 'private_return', tagVerified: false, identityVerified: false, partnerConfirmed: false, hold: null, note: '' },
    { id: 'AC-0308', caseId: 'AN-1028', pet: 'Pepper (cat)', family: 'Nguyen household', state: 'disposition_in_process', plan: 'private_return', tagVerified: true, identityVerified: true, partnerConfirmed: false, hold: null, note: '' },
    { id: 'AC-0305', caseId: 'AN-1024', pet: 'Rusty (dog)', family: 'Kowalski family', state: 'received_for_reconciliation', plan: 'private_return', tagVerified: true, identityVerified: false, partnerConfirmed: true, hold: null, note: '' },
    { id: 'AC-0301', caseId: 'AN-1019', pet: 'Luna (cat)', family: 'Abdi household', state: 'ready_for_family_return', plan: 'private_return', tagVerified: true, identityVerified: false, partnerConfirmed: true, hold: 'identity', note: 'Recipient is a relative; ID pending' },
    { id: 'AC-0297', caseId: 'AN-1012', pet: 'Gus (dog)', family: 'Larsen family', state: 'awaiting_return_from_partner', plan: 'private_return', tagVerified: true, identityVerified: true, partnerConfirmed: true, hold: 'partner_delay', note: 'Partner reports one day delay' },
  ],
  inventory: [
    { sku: 'PPE-GLV', name: 'Nitrile gloves (box)', qty: 14, reorder: 10, unit: 'box', lot: 'G-2291', expiry: '2028-03-01', loc: 'Vehicle 1' },
    { sku: 'SUP-CAT', name: 'IV catheters 22g', qty: 18, reorder: 20, unit: 'each', lot: 'C-7710', expiry: '2027-02-15', loc: 'Vehicle 1' },
    { sku: 'SUP-SED', name: 'Sedation kit', qty: 6, reorder: 4, unit: 'kit', lot: 'S-0183', expiry: '2027-01-10', loc: 'Facility' },
    { sku: 'MEM-URN', name: 'Standard urn', qty: 3, reorder: 5, unit: 'each', lot: '-', expiry: '', loc: 'Facility' },
    { sku: 'MEM-PAW', name: 'Paw print kit', qty: 22, reorder: 10, unit: 'each', lot: 'P-114', expiry: '2029-01-01', loc: 'Facility' },
    { sku: 'SUP-BLK', name: 'Memorial blankets', qty: 9, reorder: 8, unit: 'each', lot: '-', expiry: '', loc: 'Vehicle 1' },
    { sku: 'SUP-TAG', name: 'Custody tags (QR)', qty: 40, reorder: 25, unit: 'each', lot: 'T-050', expiry: '', loc: 'Facility' },
  ],
  temps: [
    { unit: 'Vehicle 1 cooler', c: 3.1, at: now - 1 * H, min: 1, max: 5 },
    { unit: 'Facility cooler', c: 6.4, at: now - 2 * H, min: 1, max: 5 },
  ],
  ready: { kit: true, drugs: false, forms: true, route: true, vehicle: false },
  cs: { container: 'CS-0007', product: 'Pentobarbital (C-II)', balance: 62300, locked: false, ledger: [], counts: [], discrepancies: [] },
  visits: { 'AN-1045': { consent: false, signature: null, death: '', tag: '', tag2: '', paid: false, notes: '', signed: false, addenda: [], step: 0 },
            'AN-1046': { consent: false, signature: null, death: '', tag: '', tag2: '', paid: false, notes: '', signed: false, addenda: [], step: 0 },
            'AN-1047': { consent: false, signature: null, death: '', tag: '', tag2: '', paid: false, notes: '', signed: false, addenda: [], step: 0 } },
  surveys: { sent: 18, due: 24 },
  nextCase: 1048,
};
const subs = new Set(); export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const notify = () => subs.forEach((f) => f());
export const getCase = (id) => db.cases.find((c) => c.id === id);
let toastFn = () => {}; export const setToast = (f) => { toastFn = f; };
export const toast = (m, kind = 'ok') => toastFn(m, kind);

async function signed(action, ref, payload) { const e = await record(action, ref, payload); if (e) await seal(payload); return e; }

export const actions = {
  async newCase(f) {
    const id = 'AN-' + db.nextCase++;
    db.cases.unshift({ id, client: f.client, phone: f.phone, patient: { name: f.pet, species: f.species, age: f.age, weight: f.weight }, state: 'inquiry', urgency: f.urgency,
      address: f.address, clinic: f.clinic, authorizer: f.authorizer || f.client, flags: { clinical: false, safety: false, records: false, consent_pathway: false, payment: false, aftercare: false, operations: false },
      tasks: [{ t: 'First call to family', blocking: false, done: false }], log: [], quote: ['visit', 'cremation_private'], bundled: false, next: 'First call', due: Date.now() + 3600e3, history: [{ to: 'inquiry', at: Date.now() }] });
    await signed('case_create', id, { id }); notify(); return id;
  },
  async advanceCase(id) {
    const c = getCase(id), to = nextIntake(c.state); if (!to) return toast('No further step', 'warn');
    const why = intakeGuard(c, to); if (why) return toast(why, 'bad');
    c.history.push({ to, at: Date.now() }); c.state = to; await signed('case_state', id, { to }); toast(`${id} moved to ${to.replace(/_/g, ' ')}`); notify();
  },
  async setFlag(id, k, v) { getCase(id).flags[k] = v; await signed('rfs_flag', id, { k, v }); notify(); },
  async addLog(id, text, channel) { getCase(id).log.unshift({ at: Date.now(), text, channel }); await signed('contact_log', id, { channel }); notify(); },
  async toggleTask(id, i) { const t = getCase(id).tasks[i]; t.done = !t.done; await signed('task', id, { i, done: t.done }); notify(); },
  async setTaxJ(id, county, city) { const c = getCase(id); c.taxJ = county === 'auto' ? null : { county, city }; await signed('tax_jurisdiction', id, { county, city }); notify(); },
  async setQuote(id, ids, bundled) { const c = getCase(id); c.quote = ids; c.bundled = bundled; await signed('quote', id, { ids }); notify(); },
  async advanceAftercare(id) {
    const a = db.aftercare.find((x) => x.id === id), to = nextAftercare(a.state); if (!to) return toast('Case is complete', 'warn');
    const why = aftercareGuard(a, to); if (why) return toast(why, 'bad');
    a.state = to; await signed('aftercare_state', id, { to }); toast(`${id} moved to ${to.replace(/_/g, ' ')}`); notify();
  },
  async aftercareFlag(id, k, v) { const a = db.aftercare.find((x) => x.id === id); a[k] = v; await signed('aftercare_check', id, { k, v }); notify(); },
  async setHold(id, hold, note) { const a = db.aftercare.find((x) => x.id === id); a.hold = hold || null; if (note != null) a.note = note; await signed('aftercare_hold', id, { hold }); notify(); },
  async stock(sku, delta) { const i = db.inventory.find((x) => x.sku === sku); i.qty = Math.max(0, i.qty + delta); await signed('stock_move', sku, { delta }); notify(); },
  async tempLog(unit, c) { const t = db.temps.find((x) => x.unit === unit); t.c = c; t.at = Date.now(); await signed('temp_log', unit, { c }); notify(); },
  async setReady(k, v) { db.ready[k] = v; await signed('readiness', k, { v }); notify(); },
  async visit(id, patch, action = 'visit_update') { Object.assign(db.visits[id], patch); await signed(action, id, Object.keys(patch)); notify(); },
  async csUse(e, caseId) {
    const problems = validateUse(db.cs, e); if (problems.length) { toast(problems[0], 'bad'); return problems; }
    db.cs.balance -= e.drawn; db.cs.ledger.unshift({ at: Date.now(), caseId, ...e, after: db.cs.balance });
    await signed('cs_use', caseId, { drawn: e.drawn }); toast(`Entry recorded. Balance ${(db.cs.balance / 1000).toFixed(1)} mL`); notify(); return [];
  },
  async csCount(counted) {
    const variance = counted - db.cs.balance; db.cs.counts.unshift({ at: Date.now(), counted, expected: db.cs.balance, variance });
    if (variance !== 0) { db.cs.locked = true; db.cs.discrepancies.unshift({ at: Date.now(), variance, open: true }); await signed('cs_discrepancy', db.cs.container, { variance }); toast('Variance found. Container locked.', 'bad'); }
    else { await signed('cs_count_ok', db.cs.container, {}); toast('Count matches ledger'); }
    notify();
  },
  async csUnlock(note) { db.cs.locked = false; db.cs.discrepancies.forEach((d) => (d.open = false)); await signed('cs_resolved', db.cs.container, { note }); notify(); },
};
