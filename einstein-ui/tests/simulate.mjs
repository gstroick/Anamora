// Drives the same actions the screens call so the generated rows can be loaded into the real schema (db/ui_seed_test.mjs).
import { actions, TB, session, getCase, db } from '../src/store.js';
import { startSession } from '../src/pqc.js';
import { ymd, addDays } from '../src/capture.js';
import { defaultOffice, fieldTeams, staffWithRole } from '../src/availability.js';

/** Shifts are not pre-defined, so tests draw morning and afternoon hours and put every team and office role on them. */
export async function standardShifts(days = 140) {
  const office = defaultOffice(), dates = Array.from({ length: days }, (_, i) => addDays(ymd(new Date()), i));
  const hours = { care_coordinator: ['08:00', '13:00', '18:00'], field_team: ['08:00', '13:00', '18:00'], aftercare: ['08:00', '13:00', '18:00'], operations: ['10:00', '15:00', '20:00'] };
  const blocks = Object.entries(hours).flatMap(([role, [a, b, c]]) => [{ role, on_call: false, start: a, end: b }, { role, on_call: false, start: b, end: c }]);
  await actions.saveShifts(office, blocks, dates);
  for (const s of TB.where('sched.shift', (x) => x.office_id === office)) {
    const ids = s.shift_role === 'field_team' ? fieldTeams(office).map((t) => t.service_team_id) : staffWithRole(s.shift_role, office).map((e) => e.employee_id);
    await actions.scheduleShift(s.shift_id, ids, dates[0], dates.at(-1), 'daily');
  }
}

export const sampleIntake = (over = {}) => ({
  first_name: 'Test', last_name: 'Family', email: 'test.family@example.com', accommodations: '',
  phones: [{ number: '(612) 555-0171', label: 'mobile', primary: true }, { number: '612-555-0172', label: 'work', primary: false }],
  comm: { email: { appointment_notifications: true, appointment_reminders: true, post_visit_surveys: true, business_information: false }, sms: { appointment_notifications: true, appointment_reminders: false, business_information: false } },
  home: { line1: '100 Example Ave', line2: 'Apt 4', city: 'Minneapolis', state: 'MN', zip: '55405', residence_type: 'apartment', access_obstacles: 'Buzzer 4', pet_location_notes: 'Living room', safety_notes: 'Small dog in unit 3' },
  serviceSame: false, service: { line1: '200 Lake St', line2: '', city: 'Edina', state: 'MN', zip: '55424', residence_type: 'house', access_obstacles: 'Side door', pet_location_notes: '', safety_notes: '' },
  reps: [{ first_name: 'Pat', last_name: 'Family', email: 'pat@example.com', role: 'co_owner', sms_ok: true, notes: 'Co-owner', phones: [{ number: '612-555-0173', label: 'home', primary: true }] }],
  primary_vet: { first_name: 'Jo', last_name: 'Vetter', credentials: 'DVM', clinic_name: 'Sample Animal Clinic', phone: '612-555-0190' }, referring_same: false, referring_vet: { first_name: 'Lee', last_name: 'Referrer', clinic_name: 'Other Clinic' },
  pet_name: 'Biscuit', species: 'canine', sex: 'male', is_neutered: 'yes', breed1: null, breed2: null, weight: '55', weight_unit: 'lbs', weight_basis: 'estimated', birth_date: '', age_years: '11', age_months: '6',
  coat: 'Golden', behavior: 'Gentle', mobility: 'Needs ramp', microchip: '985112345678901', preferred_team: null, urg_date: ymd(new Date()), urg_start: '14:00', urg_end: '17:00', reason: 'Declining quality of life', inquiry_source: 'veterinarian', ...over });

export async function simulate() {
  await startSession('Care Coordinator'); session.role = 'care';
  const dog = TB.rows('ref.breed').find((b) => b.is_unknown && b.species_code === 'canine'); const d = sampleIntake({ breed1: dog.breed_id });
  const id = await actions.newCase(d); const c = getCase(id);
  await actions.editCase(id, { ...d, pet_name: 'Biscuit', weight: '60', serviceSame: true });
  const pid = await actions.newPatient(c.clientId, { pet_name: 'Mochi', species: 'feline', sex: 'female', weight: '9', weight_unit: 'lbs', weight_basis: 'actual', age_years: '4', age_months: '0' });
  await standardShifts();
  const team = TB.rows('sched.service_team')[0].service_team_id, day = ymd(new Date(Date.now() + 3 * 864e5));
  const r1 = await actions.addAppointment({ client_id: c.clientId, patient_id: c.patientId, team_id: team, date: day, time: '09:00', duration: 60, type: 'euthanasia' });
  const clash = await actions.addAppointment({ client_id: c.clientId, patient_id: pid, team_id: team, date: day, time: '09:30', duration: 30, type: 'aftercare_delivery' });
  const r3 = await actions.addAppointment({ client_id: c.clientId, patient_id: pid, team_id: team, date: day, time: '10:30', duration: 30, type: 'aftercare_delivery' });
  await actions.addLog(id, 'Left voicemail', 'phone', 'outbound', false);
  const locs = TB.rows('inv.stock_location')[0];
  const supply = await actions.addItem({ sku: 'SIM-1', name: 'Gloves', category: 'ppe', unit: 'box', qty: 3, reorder: 1, location_id: locs.stock_location_id });
  const drugBad = await actions.addItem({ sku: 'SIM-2', name: 'Drug', category: 'controlled_substance', unit: 'mL', qty: 1, location_id: locs.stock_location_id });
  await actions.importList('ref.breed', 'Canine, Simulated Breed\nFeline, Simulated Cat');
  await actions.importList('party.veterinarian', 'Sam,Import,Import Clinic,612-555-0100,sam@example.com');
  await addOperations();
  return { id, r1, clash, r3, supply, drugBad };
}
/** The Operations windows: an added office, a veterinarian profile, a field team, a schedule and a guided intake. */
export async function addOperations() {
  const office = await actions.saveOffice(null, { name: 'Test Office', street_address: '1 Test Way', suite: '', city: 'Duluth', state_code: 'mn', zip5: '55802', phone: '218-555-0100' }, [{ kind: 'county', name: 'St. Louis', state_code: 'MN' }]);
  const person = (first, roles) => actions.saveStaff(null, { first_name: first, last_name: 'Tester', email: `${first}.tester@anamora.example`, personal_email: '', office_id: office.id, street_address: '2 Test Way', apt_suite: '', city: 'Duluth', state_code: 'MN', zip5: '55802',
    phones: [{ number: '218-555-0111', label: 'mobile', primary: true }], roles, licensures: roles.includes('veterinarian') ? [{ credential: 'DVM', state_code: 'MN' }, { credential: 'DVM', state_code: 'wi' }] : [], has_dea: roles.includes('veterinarian'), dea_number: 'DEMO-TEST-1' });
  const guide = await person('Gail', ['guide']), vet = await person('Vaughn', ['veterinarian']);
  const team = await actions.saveFieldTeam(null, { name: 'Team North', office_id: office.id, guide_id: guide.id, veterinarian_id: vet.id });
  await actions.setSchedule([guide.id, vet.id], [ymd(new Date(Date.now() + 20 * 864e5))], [18, 19, 20], 'on_call');
  return { office: office.id, guide: guide.id, vet: vet.id, team: team.id };
}
if (process.argv[1] && process.argv[1].endsWith('simulate.mjs')) { const r = await simulate(); console.log(JSON.stringify(r)); }
