// Synthetic demo data written into the schema tables. No real people, pets or payments. DOM-free.
import { ensureDefaultShifts, shiftsFor, assignShift } from './availability.js';
import { ins, one, rows, find, where, T, nowIso } from './tables.js';
import { saveIntake, bumpCaseNumber } from './intake.js';
import { addDays, ymd, DURATIONS } from './capture.js';
import { QUOTE_CATALOG } from './domain.js';
import REF from './reference-data.js';

const P = (n) => '612555' + String(n).padStart(4, '0');
const at = (day, hh, mm) => { const d = new Date(day + 'T00:00'); d.setHours(hh, mm, 0, 0); return d.toISOString(); };

export function seedReference() {
  const us = ins('ref.jurisdiction', { code: 'US', level: 'country', name: 'United States' });
  const mn = ins('ref.jurisdiction', { code: 'US-MN', level: 'state', name: 'Minnesota', parent_id: us.jurisdiction_id });
  const tc = ins('ref.jurisdiction', { code: 'MN-TWINCITIES', level: 'service_region', name: 'Twin Cities Metro', parent_id: mn.jurisdiction_id });
  ins('ref.service_region', { jurisdiction_id: tc.jurisdiction_id, name: 'Twin Cities Metro', is_active: true });
  for (const [c, l, s] of [['canine', 'Dog', 1], ['feline', 'Cat', 2]]) ins('ref.species', { species_code: c, label: l, sort_order: s, is_active: true });
  for (const [c, l, s] of [['female', 'Female', 1], ['male', 'Male', 2]]) ins('ref.sex', { sex_code: c, label: l, sort_order: s, is_active: true });
  for (const sp of ['canine', 'feline']) ins('ref.breed', { species_code: sp, name: 'Unknown', is_unknown: true, is_active: true });
  for (const b of REF.breeds) ins('ref.breed', { species_code: b.species_code, name: b.name, is_unknown: false, size_band: b.size_band || null, adult_weight_min_kg: b.min_kg === '' ? null : b.min_kg, adult_weight_max_kg: b.max_kg === '' ? null : b.max_kg, source_note: b.source_note, is_active: true });
  const clinicIds = {}; for (const c of REF.clinics) clinicIds[c.name + '|' + c.street_address] = ins('party.referring_clinic', { name: c.name, street_address: c.street_address || null, suite: c.suite || null, city: c.city || null, state: c.state || 'MN', zip_code: c.zip_code || null, phone_e164: c.phone_e164 || null, website: c.website || null, source_note: c.source_note, is_active: true }).clinic_id;
  for (const v of REF.vets || []) ins('party.veterinarian', { clinic_id: clinicIds[v.clinic + '|' + v.street_address], first_name: v.first_name, last_name: v.last_name, notes: v.source_note, is_active: true });
  ins('ref.appointment_type', { type_code: 'euthanasia', label: 'Euthanasia', default_minutes: 60, is_active: true });
  ins('ref.appointment_type', { type_code: 'aftercare_delivery', label: 'Aftercare Delivery', default_minutes: 10, is_active: true });
  const tx = { cremation: 'NONTAX_CREMATION', service: 'NONTAX_VET_SERVICE', urn: 'TAX_URN', memorial: 'TAX_GOODS' };
  for (const i of QUOTE_CATALOG) ins('fin.price_item', { jurisdiction_id: tc.jurisdiction_id, sku: i.id, description: i.label, is_mandatory: i.id === 'visit', unit_price_cents: i.cents, tax_code: tx[i.kind], effective_from: '2026-01-01' });
}

export function seedPeople() {
  const emp = (f, l, roles) => { const e = ins('hr.employee', { first_name: f, last_name: l, email: `${f}.${l}@anamora.example`.toLowerCase(), is_active: true }); roles.forEach((r) => ins('hr.employee_role', { employee_id: e.employee_id, role: r })); return e; };
  emp('Dana', 'Coordinator', ['care_coordinator']); emp('Owen', 'Ops', ['operations']); emp('Alma', 'Aftercare', ['aftercare']); emp('Manny', 'Manager', ['management']);
  const guides = ['Gina', 'Gabe', 'Gwen'].map((f) => emp(f, 'Guide', ['guide']));
  const vets = ['Vera', 'Vic', 'Val'].map((f, i) => emp(f, 'Vet', i === 0 ? ['veterinarian', 'dea_registrant', 'medical_director'] : ['veterinarian']));
  const teams = [['Team Aster', '#7b2fbf'], ['Team Birch', '#2e8b6f'], ['Team Cedar', '#c0762b']].map(([n, c]) => ins('sched.service_team', { name: n, color_hex: c, is_active: true }));
  seedOffice(teams, guides, vets);
  const vehicles = ['Vehicle 1', 'Vehicle 2', 'Vehicle 3'].map((u, i) => ins('sched.vehicle', { unit_code: u, has_locked_cs_storage: true, has_temp_logger: true, is_active: true }));
  const today = ymd(new Date());
  for (let d = -1; d <= 8; d++) teams.forEach((t, i) => ins('sched.team', { service_date: addDays(today, d), guide_id: guides[i].employee_id, veterinarian_id: vets[i].employee_id, vehicle_id: vehicles[i].vehicle_id, service_team_id: t.service_team_id }));
  const clinics = [['Northside Vet Clinic', '6125550200'], ['Lakes Animal Hospital', '6125550210'], ['Como Park Veterinary', '6515550220'], ['Southdale Animal Clinic', '9525550230'], ['Roseville Pet Care', '6515550240']].map(([n, p]) => ins('party.referring_clinic', { name: n + ' (demo)', phone_e164: '+1' + p, state: 'MN', is_active: true, source_note: 'Fictional demo clinic' }));
  const vs = [['Helen', 'Ostrander', 0], ['Marcus', 'Bell', 0], ['Priya', 'Nair', 1], ['Tom', 'Lindgren', 2], ['Sofia', 'Alvarez', 3], ['Dean', 'Whitfield', 4], ['Karin', 'Moe', 2]];
  for (const [f, l, c] of vs) ins('party.veterinarian', { clinic_id: clinics[c].clinic_id, first_name: f, last_name: l, credentials: 'DVM', phone_e164: '+1' + (clinics[c].phone_e164.slice(2)), is_active: true });
  ins('party.supplier', { name: 'North Star Vet Supply', dea_registered: true, lead_time_days: 3 }); ins('party.supplier', { name: 'Memorial Goods Co.', dea_registered: false, lead_time_days: 7 });
  ins('party.crematory_partner', { name: 'Lakeside Pet Crematory', license_ref: 'MN-CR-0000', integration_mode: 'email', is_active: true });
  return { teams, guides, vets, vehicles };
}

// Placeholder office, staff profiles and availability: addresses, phone numbers, license and DEA numbers are invented.
function seedOffice(teams, guides, vets) {
  const office = ins('hr.office', { name: 'Twin Cities', street_address: '100 Example Ave S', suite: 'Suite 100', city: 'Minneapolis', state_code: 'MN', zip5: '55400', phone_e164: '+1' + P(100), is_active: true });
  const areas = [['county', ['Hennepin', 'Ramsey', 'Dakota', 'Anoka', 'Washington', 'Scott', 'Carver']], ['city', ['Minneapolis', 'St. Paul', 'Edina', 'St. Louis Park', 'Bloomington', 'Richfield', 'Roseville']], ['neighborhood', ['Uptown', 'Linden Hills', 'Highland Park', 'Como Park']]]
    .flatMap(([kind, names]) => names.map((name) => ins('hr.office_service_area', { office_id: office.office_id, kind, name, state_code: 'MN' })));
  const staff = rows('hr.employee'), by = (first) => staff.find((e) => e.first_name === first);
  staff.forEach((e, i) => { const phone = '+1' + P(800 + i);
    Object.assign(e, { office_id: office.office_id, street_address: `${200 + i} Sample St`, apt_suite: null, city: 'Minneapolis', state_code: 'MN', zip5: '55400', personal_email: `${e.first_name}.${e.last_name}@example.test`.toLowerCase(), mobile_e164: phone });
    ins('hr.employee_phone', { employee_id: e.employee_id, phone_e164: phone, label: 'mobile', is_primary: true }); });
  for (const [v, states, control] of [[vets[0], ['MN', 'WI'], 'DEMO-0000001'], [vets[1], ['MN'], 'DEMO-0000002'], [vets[2], ['MN'], null]]) {
    for (const s of states) ins('hr.vet_licensure', { employee_id: v.employee_id, credential: 'DVM', state_code: s });
    if (control) ins('hr.dea_registration', { employee_id: v.employee_id, control_number: control });
  }
  teams.forEach((t, i) => Object.assign(t, { office_id: office.office_id, guide_id: guides[i].employee_id, veterinarian_id: vets[i].employee_id }));
  // Gina also pairs with Vic, so a second team shares members with two others
  const extra = ins('sched.service_team', { name: 'Team Dogwood', color_hex: '#2f6fb0', office_id: office.office_id, guide_id: guides[0].employee_id, veterinarian_id: vets[1].employee_id, is_active: true });
  [...teams, extra].forEach((t, i) => areas.filter((a, k) => k % 4 === i || a.kind === 'county' && k < 2).forEach((a) => ins('sched.service_team_area', { service_team_id: t.service_team_id, area_id: a.area_id })));
  const today = ymd(new Date()), block = (e, day, from, to, kind) => ins('hr.availability', { employee_id: e.employee_id, starts_at: at(addDays(today, day), from, 0), ends_at: at(addDays(today, day), to, 0), kind });
  // Standard shifts, with every team and office role on them from last week through the next 60 days
  ensureDefaultShifts(office.office_id);
  for (const s of shiftsFor(office.office_id)) {
    const ids = s.shift_role === 'field_team' ? [...teams.map((t) => t.service_team_id), extra.service_team_id] : [by({ care_coordinator: 'Dana', operations: 'Owen', aftercare: 'Alma' }[s.shift_role]).employee_id];
    assignShift(s.shift_id, ids, addDays(today, -7), addDays(today, 60));
  }
  block(guides[1], 0, 19, 24, 'on_call'); block(guides[2], 1, 0, 24, 'unavailable');
  for (let d = 5; d <= 9; d++) { block(vets[2], d, 0, 24, 'vacation'); block(by('Alma'), d + 2, 0, 24, 'vacation'); }
}

const vetId = (last) => (one('party.veterinarian', (v) => v.last_name === last) || {}).veterinarian_id;
const breedId = (sp, name) => (one('ref.breed', (b) => b.species_code === sp && b.name === name) || {}).breed_id;
const teamId = (name) => (one('sched.service_team', { name }) || {}).service_team_id;
const comm = (all) => ({ email: { appointment_notifications: true, appointment_reminders: all, post_visit_surveys: all, anamora_info: false }, sms: { appointment_notifications: true, appointment_reminders: all, post_visit_surveys: all, anamora_info: false } });
const addr = (line1, line2, city, zip, extra = {}) => ({ line1, line2, city, state: 'MN', zip, ...extra });

// [caseNo, first, last, pet, species, sex, breed, ageYears, lbs, address, clinic vet last, uiState, flags, appointment, extras]
const CASES = [
  ['AN-1041', 'Maria', 'Rivera', 'Maple', 'canine', 'female', 'Labrador Retriever', 13, 70, addr('2214 Lyndale Ave S', 'Apt 3', 'Minneapolis', '55405'), 'Ostrander', 'inquiry', 0, null, { next: 'First call', dueH: 1, urg: 'today' }],
  ['AN-1042', 'Chidi', 'Okafor', 'Biscuit', 'feline', 'male', 'Domestic Shorthair', 17, 9.3, addr('1450 W Broadway Ave', '', 'Minneapolis', '55411'), 'Ostrander', 'screening', 1, null, { next: 'Screening questions', dueH: 4, urg: 'week', tasks: [{ t: 'Confirm rabies status', blocking: true, done: false }] }],
  ['AN-1043', 'Anders', 'Lindqvist', 'Otto', 'canine', 'male', 'Beagle', 9, 62, addr('88 Summit Ave', '', 'St. Paul', '55102'), 'Bell', 'payment_pending', 4, null, { next: 'Collect payment link', dueH: 20, urg: 'week', tasks: [{ t: 'Send records request', blocking: true, done: true }] }],
  ['AN-1044', 'Mei', 'Chen', 'Mochi', 'feline', 'female', 'Ragdoll', 15, 8.4, addr('4120 France Ave S', 'Unit B', 'Edina', '55410'), 'Nair', 'operations_review', 6, null, { next: 'Ops confirm route', dueH: 8, urg: 'tomorrow' }],
  ['AN-1045', 'Karl', 'Haugen', 'Bella', 'canine', 'female', 'Golden Retriever', 12, 53, addr('905 W 50th St', '', 'Minneapolis', '55419'), 'Lindgren', 'scheduled', 7, { team: 'Team Aster', day: 0, h: 14, m: 0, min: 60, type: 'euthanasia' }, { next: 'Visit 2:00 PM', dueH: 2, urg: 'today' }],
  ['AN-1046', 'Soo-jin', 'Park', 'Ginger', 'feline', 'female', 'Domestic Longhair', 14, 10.1, addr('1730 Randolph Ave', '', 'St. Paul', '55105'), 'Alvarez', 'scheduled', 7, { team: 'Team Birch', day: 0, h: 16, m: 30, min: 60, type: 'euthanasia' }, { next: 'Visit 4:30 PM', dueH: 4, urg: 'today' }],
  ['AN-1047', 'Luis', 'Moreno', 'Duke', 'canine', 'male', 'German Shepherd', 11, 90, addr('312 Oak Grove St', '', 'Bloomington', '55420'), 'Whitfield', 'scheduled', 7, { team: 'Team Aster', day: 1, h: 10, m: 0, min: 60, type: 'euthanasia' }, { next: 'Visit tomorrow 10:00 AM', dueH: 20, urg: 'tomorrow' }],
  ['AN-1048', 'Grace', 'Nguyen', 'Pepper', 'feline', 'male', 'Domestic Shorthair', 16, 9.8, addr('77 Cedar Ave', '', 'Richfield', '55423'), 'Nair', 'scheduled', 7, { who: 'Alma', day: 0, h: 11, m: 0, min: 10, type: 'aftercare_delivery' }, { next: 'Aftercare delivery 11:00 AM', dueH: 3, urg: 'today' }],
  ['AN-1049', 'Noah', 'Berg', 'Willow', 'canine', 'female', 'Border Collie', 10, 44, addr('640 Grand Ave', '', 'St. Paul', '55105'), 'Bell', 'scheduled', 7, { team: 'Team Cedar', day: 0, h: 10, m: 0, min: 60, type: 'euthanasia' }, { next: 'Visit 10:00 AM', dueH: 1, urg: 'today' }],
  ['AN-1050', 'Fatima', 'Abdi', 'Luna', 'feline', 'female', 'Siamese', 13, 8.1, addr('2900 Cedar Lake Rd', 'Apt 12', 'St. Louis Park', '55416'), 'Ostrander', 'scheduled', 7, { team: 'Team Birch', day: 2, h: 13, m: 0, min: 45, type: 'euthanasia' }, { next: 'Visit in two days', dueH: 40, urg: 'week' }],
];
const AFTER = [['AC-0311', 'AN-1031', 'Erik', 'Berg', 'Willow2', 'canine', 'female', 'handoff_pending', null, ''], ['AC-0308', 'AN-1028', 'Linh', 'Nguyen', 'Pepper2', 'feline', 'male', 'disposition_in_process', null, ''],
  ['AC-0305', 'AN-1024', 'Anna', 'Kowalski', 'Rusty', 'canine', 'male', 'received_for_reconciliation', null, ''], ['AC-0301', 'AN-1019', 'Amina', 'Abdi', 'Luna2', 'feline', 'female', 'ready_for_family_return', 'identity', 'Recipient is a relative; ID pending'],
  ['AC-0297', 'AN-1012', 'Lars', 'Larsen', 'Gus', 'canine', 'male', 'awaiting_return_from_partner', 'partner_delay', 'Partner reports one day delay']];

export function seedCases() {
  const today = ymd(new Date()); const out = { cases: [], aftercare: [] }; let k = 0;
  for (const [no, first, last, pet, sp, sex, breed, age, lbs, home, vlast, ui, nflags, appt, x] of CASES) {
    k++;
    const sameSvc = k % 4 !== 0; const service = sameSvc ? null : addr('9 Lake Harriet Pkwy', '', 'Minneapolis', '55419', { access_obstacles: 'Gate code at side entrance' });
    const ids = saveIntake({ case_number: no, first_name: first, last_name: last, email: `${first}.${last}@example.test`.toLowerCase(),
      phones: [{ number: P(100 + k), label: 'mobile', primary: true }, ...(k % 2 ? [{ number: P(300 + k), label: 'home', primary: false }] : [])], comm: comm(k % 3 !== 0),
      home: { ...home, residence_type: k % 2 ? 'house' : 'apartment', access_obstacles: k % 2 ? 'Two steps at the front door' : 'Elevator; buzzer 3', pet_location_notes: 'Pet rests in the living room', safety_notes: '' }, serviceSame: sameSvc, service,
      reps: k % 3 === 0 ? [{ first_name: 'Jordan', last_name: last, email: `jordan.${last}@example.test`.toLowerCase(), role: 'co_owner', sms_ok: true, notes: 'Lives in the home', phones: [{ number: P(500 + k), label: 'mobile', primary: true }] }] : [],
      primary_vet: { id: vetId(vlast) }, referring_same: k % 5 !== 0, referring_vet: { id: vetId('Moe') }, pet_name: pet, species: sp, sex, is_neutered: 'yes', breed1: breedId(sp, breed), weight: lbs, weight_unit: 'lbs', weight_basis: 'actual', age_years: age, age_months: 0,
      coat: sp === 'canine' ? 'Tan, white chest' : 'Grey tabby', preferred_team: k === 5 ? teamId('Team Aster') : null, urg_date: x.urg === 'today' ? today : x.urg === 'tomorrow' ? addDays(today, 1) : addDays(today, 4), urg_start: '09:00', urg_end: '17:00', reason: 'Family asking about an in-home farewell', inquiry_source: 'phone' });
    bumpCaseNumber(Number(no.slice(3)));
    const o = { id: no, ...ids, ui, nflags, tasks: x.tasks || [], next: x.next, dueH: x.dueH };
    if (appt) {
      const day = addDays(today, appt.day), a = ins('sched.appointment', { case_id: ids.caseId, patient_id: ids.patientId, service_team_id: appt.who ? null : teamId(appt.team), employee_id: appt.who ? one('hr.employee', (e) => e.first_name === appt.who).employee_id : null, travel_minutes: 30, window_start: at(day, appt.h, appt.m), window_end: at(day, appt.h, appt.m + appt.min), duration_minutes: appt.min, appointment_type: appt.type, status: 'scheduled' });
      const tm = one('sched.team', (t) => t.service_date === day && t.service_team_id === a.service_team_id); a.team_id = tm ? tm.team_id : null; if (!appt.who) { o.appointmentId = a.appointment_id; o.stop = k; }
    }
    out.cases.push(o);
  }
  for (const [id, no, first, last, pet, sp, sex, state, hold, note] of AFTER) {
    const ids = saveIntake({ case_number: no, first_name: first, last_name: last, phones: [{ number: P(700 + out.aftercare.length), label: 'mobile', primary: true }], comm: comm(true), home: addr('15 Elm St', '', 'Minneapolis', '55408'), serviceSame: true, reps: [],
      primary_vet: { id: vetId('Bell') }, referring_same: true, pet_name: pet.replace(/\d$/, ''), species: sp, sex, breed1: breedId(sp, 'Unknown'), weight: 40, weight_unit: 'lbs', weight_basis: 'estimated', age_years: 10, age_months: 0, coat: 'Dark coat', reason: 'Aftercare demo' });
    const cf = find('casework.case_file', ids.caseId); cf.state = 'closed_no_current_action';
    const ac = ins('custody.aftercare_case', { case_id: ids.caseId, state, disposition_plan: 'private_return', hold: hold || null, hold_reason: note || null });
    out.aftercare.push({ id, aftercareId: ac.aftercare_id, ...ids, tagVerified: !['handoff_pending'].includes(state), identityVerified: ['disposition_in_process'].includes(state) || state === 'awaiting_return_from_partner', partnerConfirmed: !['handoff_pending', 'disposition_in_process'].includes(state) });
  }
  return out;
}

export function seedOps() {
  const loc = Object.fromEntries(['Vehicle 1', 'Facility'].map((n) => [n, ins('inv.stock_location', { name: n, kind: n === 'Facility' ? 'facility' : 'vehicle', vehicle_id: n === 'Vehicle 1' ? one('sched.vehicle', { unit_code: 'Vehicle 1' }).vehicle_id : null })]));
  const supplier = rows('party.supplier')[0].supplier_id;
  const items = [['PPE-GLV', 'Nitrile gloves (box)', 'ppe', 'box', 14, 10, 'G-2291', '2028-03-01', 'Vehicle 1'], ['SUP-CAT', 'IV catheters 22g', 'consumable', 'each', 18, 20, 'C-7710', '2027-02-15', 'Vehicle 1'],
    ['SUP-SED', 'Sedation kit', 'consumable', 'kit', 6, 4, 'S-0183', '2027-01-10', 'Facility'], ['MEM-URN', 'Standard urn', 'memorial', 'each', 3, 5, '-', '', 'Facility'], ['MEM-PAW', 'Paw print kit', 'memorial', 'each', 22, 10, 'P-114', '2029-01-01', 'Facility'],
    ['SUP-BLK', 'Memorial blankets', 'memorial', 'each', 9, 8, '-', '', 'Vehicle 1'], ['SUP-TAG', 'Custody tags (QR)', 'packaging', 'each', 40, 25, 'T-050', '', 'Facility']];
  for (const [sku, name, cat, unit, qty, reorder, lot, exp, where_] of items) {
    const it = ins('inv.item', { sku, name, category: cat, unit, tracks_lot: lot !== '-', reorder_point: reorder, par_level: reorder * 2, default_supplier_id: supplier, is_active: true });
    const l = ins('inv.lot', { item_id: it.item_id, lot_number: lot === '-' ? 'NA-' + sku : lot, expiry_date: exp || null, quarantined: false });
    ins('inv.stock_balance', { item_id: it.item_id, stock_location_id: loc[where_].stock_location_id, lot_id: l.lot_id, quantity: qty });
  }
  const dp = ins('cs.drug_product', { name: 'Euthanasia solution (pentobarbital)', active_ingredient: 'pentobarbital sodium', schedule: 'II', concentration: '390 mg/mL', unit: 'mL', storage_min_c: 20, storage_max_c: 25 });
  const reg = one('hr.employee_role', { role: 'dea_registrant' }).employee_id;
  const di = ins('inv.item', { sku: 'DRG-PENTO', name: 'Pentobarbital euthanasia solution', category: 'controlled_substance', unit: 'mL', tracks_lot: true, drug_product_id: dp.drug_product_id, reorder_point: 50, is_active: true });
  const dl = ins('inv.lot', { item_id: di.item_id, lot_number: 'P-8841', expiry_date: '2027-08-31', quarantined: false });
  ins('inv.stock_balance', { item_id: di.item_id, stock_location_id: loc.Facility.stock_location_id, lot_id: dl.lot_id, quantity: 62.3 });
  const area = (name, kind, min, max, veh) => ins('cs.storage_area', { kind, name, approved_min_c: min, approved_max_c: max, vehicle_id: veh || null });
  const a1 = area('Vehicle 1 cooler', 'remains_cooler', 1, 5, one('sched.vehicle', { unit_code: 'Vehicle 1' }).vehicle_id), a2 = area('Facility cooler', 'facility_cooler', 1, 5), a3 = area('Facility CS safe', 'facility_cs_safe', 20, 25);
  const nowMs = Date.now();
  ins('cs.temperature_reading', { storage_area_id: a1.storage_area_id, read_at: new Date(nowMs - 3600e3).toISOString(), temp_c: 3.1 }); ins('cs.temperature_reading', { storage_area_id: a2.storage_area_id, read_at: new Date(nowMs - 7200e3).toISOString(), temp_c: 6.4 });
  const ct = ins('cs.container', { drug_product_id: dp.drug_product_id, container_code: 'CS-0007', lot_number: 'P-8841', expiry_date: '2027-08-31', initial_volume: 100, current_balance: 62.3, status: 'in_storage', received_at: nowIso(), received_by: reg, registrant_id: reg, current_holder_id: reg });
  const vet1 = one('hr.employee_role', (r) => r.role === 'veterinarian').employee_id;
  const ft = ins('cs.field_transfer', { container_id: ct.container_id, business_date: ymd(new Date()), veterinarian_id: vet1, prepared_by: reg, starting_balance: 62.3, accepted_at: nowIso(), attestation_hash: 'demo-attestation' });
  ins('inv.daily_readiness', { service_date: ymd(new Date()), vehicle_id: one('sched.vehicle', { unit_code: 'Vehicle 1' }).vehicle_id, route_ready: true, kits_ready: true, vehicle_ready: false, paperwork_ready: true, sanitation_done: false, submitted_by: one('hr.employee_role', { role: 'operations' }).employee_id });
  return { container: ct, transfer: ft, drug: dp, areas: [a1, a2, a3] };
}
export function seedAll() { for (const t of Object.keys(T)) T[t].length = 0; seedReference(); const p = seedPeople(); const ops = seedOps(); const c = seedCases(); return { ...p, ops, ...c }; }
export { DURATIONS };
