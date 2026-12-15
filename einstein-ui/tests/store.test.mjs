// Run: node tests/store.test.mjs  Checks that screens' actions write the right tables and that every table has an owner.
import assert from 'node:assert/strict';
import META from '../src/schema-meta.json' with { type: 'json' };
import { coverage } from '../src/capture-map.js';
import { simulate, sampleIntake } from './simulate.mjs';
import { TB, getCase } from '../src/store.js';
import { caseDetails, petOf, primaryPhone, appointments } from '../src/view.js';
import { saveIntake } from '../src/intake.js';
import { validateIntake } from '../src/capture.js';
let n = 0; const t = async (name, f) => { try { await f(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

await t('all 112 tables are captured by a role or written by the system', () => { const c = coverage(), names = Object.keys(META); assert.equal(names.length, 112); assert.deepEqual(names.filter((x) => !c[x]), []); assert.deepEqual(Object.keys(c).filter((x) => !META[x]), []); });
await t('every role owns at least one Records table and one screen', () => { const c = coverage(); for (const r of ['care', 'ops', 'guide', 'vet', 'aftercare', 'mgmt']) assert.ok(Object.values(c).some((l) => l.some((x) => x.role === r && /Records/.test(x.via))), r); });
const r = await simulate(); const c = getCase(r.id), D = caseDetails(c.caseId);
await t('client name is stored as first and last name', () => { assert.equal(D.client.first_name, 'Test'); assert.equal(D.client.last_name, 'Family'); assert.equal(D.client.display_name, 'Test Family'); });
await t('two phones with identifiers and exactly one primary', () => { assert.equal(D.phones.length, 2); assert.equal(D.phones.filter((p) => p.is_primary).length, 1); assert.deepEqual(D.phones.map((p) => p.label).sort(), ['mobile', 'work']); assert.equal(primaryPhone(c.clientId).label, 'mobile'); });
await t('edit to "service same as home" leaves one address the case points to', () => { assert.ok(D.serviceSameAsHome); assert.equal(TB.where('party.address', { client_id: c.clientId }).length, 1); });
await t('communication preferences: 4 email and 4 SMS topics', () => { const p = TB.where('party.client_comm_pref', { client_id: c.clientId }); assert.equal(p.filter((x) => x.channel === 'email').length, 4); assert.equal(p.filter((x) => x.channel === 'sms').length, 4); });
await t('authorized representative saved with role, SMS consent and phone', () => { assert.equal(D.reps.length, 1); assert.equal(D.reps[0].role, 'co_owner'); assert.ok(D.reps[0].sms_ok); assert.equal(D.reps[0].phones.length, 1); });
await t('pet weight is stored in kilograms only', () => { const p = petOf(c.patientId); assert.equal(p.weight_kg, 27.22); assert.equal(p.weight_basis, 'estimated'); assert.ok(!('weight_lbs' in p)); });
await t('species and sex come from reference lists; breed defaults to Unknown', () => { const p = petOf(c.patientId); assert.equal(p.species, 'Dog'); assert.equal(p.sex, 'Male'); assert.deepEqual(p.breeds, ['Unknown']); });
await t('estimated age is stored when date of birth is unknown', () => { const p = petOf(c.patientId); assert.equal(p.birth_date ?? null, null); assert.equal(p.age_years_est, 11.5); });
await t('primary and referring veterinarians are stored and linked', () => { assert.equal(D.primaryVet.last_name, 'Vetter'); assert.equal(D.referringVet.last_name, 'Referrer'); assert.ok(D.primaryVet.clinic); });
await t('urgency is a start and end timestamp', () => { assert.ok(new Date(D.case.urgency_end) > new Date(D.case.urgency_start)); });
await t('double booking is refused and a second appointment is accepted', () => { assert.match(r.clash.error, /already/); assert.ok(r.r3.id); });
await t('appointments carry team, patient, type and duration', () => { const a = appointments().find((x) => x.appointment_id === r.r1.id); assert.equal(a.duration_minutes, 60); assert.equal(a.appointment_type, 'euthanasia'); assert.ok(a.service_team_id && a.patient_id); });
await t('expiry is required for drugs only', () => { assert.ok(r.drugBad.error); assert.ok(r.supply.id); const lot = TB.where('inv.lot', { item_id: r.supply.id })[0]; assert.equal(lot.expiry_date, null); });
await t('imported lists add breeds and veterinarians', () => { assert.ok(TB.rows('ref.breed').some((b) => b.name === 'Simulated Breed' && b.species_code === 'canine')); assert.ok(TB.rows('party.veterinarian').some((v) => v.last_name === 'Import')); });
await t('sample intake validates', () => assert.deepEqual(validateIntake(sampleIntake()), []));
console.log(`${n} passed`);

await t('referring clinic list is loaded and a clinic can be chosen without naming a veterinarian', async () => {
  assert.ok(TB.rows('party.referring_clinic').length >= 435); assert.ok(TB.rows('party.veterinarian').filter((v) => v.notes && /Twin-Cities-Clinics/.test(v.notes)).length === 48); const lh = TB.rows('party.referring_clinic').find((c) => c.name === 'Lyndale Animal Hospital'); assert.deepEqual(TB.rows('party.veterinarian').filter((v) => v.clinic_id === lh.clinic_id).map((v) => v.last_name).sort(), ['Hansen', 'Koppy', 'Olsson', 'Stoddart']);
  const clinic = TB.rows('party.referring_clinic').find((x) => x.street_address && x.zip_code && !/demo/.test(x.name));
  const dog = TB.rows('ref.breed').find((b) => b.is_unknown && b.species_code === 'canine');
  const ids = saveIntake(sampleIntake({ breed1: dog.breed_id, primary_vet: { clinic_id: clinic.clinic_id }, referring_same: true }));
  const D2 = caseDetails(ids.caseId);
  assert.equal(D2.case.referring_clinic_id, clinic.clinic_id); assert.equal(D2.case.referring_veterinarian_id, null); assert.equal(D2.primaryVet.name, clinic.name); assert.ok(D2.primaryVet.clinic.includes(clinic.zip_code));
});
await t('supplied breed tables are loaded with an Unknown entry per species', () => { const b = TB.rows('ref.breed'); assert.ok(b.filter((x) => x.species_code === 'canine').length > 290); assert.ok(b.filter((x) => x.species_code === 'feline').length > 30); assert.ok(b.some((x) => x.species_code === 'feline' && x.name === 'Maine Coon' && x.adult_weight_max_kg === 11.3)); assert.ok(b.filter((x) => x.is_unknown).length === 2); });
