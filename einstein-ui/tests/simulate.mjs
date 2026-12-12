// Drives the same actions the screens call so the generated rows can be loaded into the real schema (db/ui_seed_test.mjs).
import { actions, TB, session, getCase, db } from '../src/store.js';
import { startSession } from '../src/pqc.js';
import { ymd, addDays } from '../src/capture.js';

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
  const team = TB.rows('sched.service_team')[0].service_team_id, day = ymd(new Date(Date.now() + 3 * 864e5));
  const r1 = await actions.addAppointment({ client_id: c.clientId, patient_id: c.patientId, team_id: team, date: day, time: '09:00', duration: 60, type: 'euthanasia' });
  const clash = await actions.addAppointment({ client_id: c.clientId, patient_id: pid, team_id: team, date: day, time: '09:30', duration: 30, type: 'aftercare_delivery' });
  const r3 = await actions.addAppointment({ client_id: c.clientId, patient_id: pid, team_id: team, date: day, time: '10:00', duration: 30, type: 'aftercare_delivery' });
  await actions.addLog(id, 'Left voicemail', 'phone', 'outbound', false);
  const locs = TB.rows('inv.stock_location')[0];
  const supply = await actions.addItem({ sku: 'SIM-1', name: 'Gloves', category: 'ppe', unit: 'box', qty: 3, reorder: 1, location_id: locs.stock_location_id });
  const drugBad = await actions.addItem({ sku: 'SIM-2', name: 'Drug', category: 'controlled_substance', unit: 'mL', qty: 1, location_id: locs.stock_location_id });
  await actions.importList('ref.breed', 'Canine, Simulated Breed\nFeline, Simulated Cat');
  await actions.importList('party.veterinarian', 'Sam,Import,Import Clinic,612-555-0100,sam@example.com');
  return { id, r1, clash, r3, supply, drugBad };
}
if (process.argv[1] && process.argv[1].endsWith('simulate.mjs')) { const r = await simulate(); console.log(JSON.stringify(r)); }
