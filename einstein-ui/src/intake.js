// Writes one intake submission (client, phones, preferences, addresses, representatives, vets, pet, case) into the schema tables.
import { ins, upd, find, one, where, rows, del, uuid, nowIso } from './tables.js';
import { cleanPhones, toE164, weightToKg, ageYears, urgencyWindow, addressBlank, EMAIL_TOPICS, SMS_TOPICS } from './capture.js';
import { me } from './session.js';

let seq = 1060;
export const nextCaseNumber = () => 'AN-' + seq++;
export const bumpCaseNumber = (n) => { seq = Math.max(seq, n + 1); };
const jurisdiction = () => (one('ref.jurisdiction', { code: 'MN-TWINCITIES' }) || {}).jurisdiction_id;

function writeAddress(clientId, purpose, a) {
  const cur = one('party.address', { client_id: clientId, purpose });
  if (addressBlank(a)) { if (cur) del('party.address', cur.address_id); return null; }
  const vals = { client_id: clientId, purpose, line1: a.line1.trim(), line2_apt_suite: (a.line2 || '').trim() || null, city: a.city.trim(), state_code: a.state.trim().toUpperCase(), zip5: a.zip.trim(),
    residence_type: a.residence_type || null, access_obstacles: a.access_obstacles || null, pet_location_notes: a.pet_location_notes || null, safety_notes: a.safety_notes || null };
  return cur ? upd('party.address', cur.address_id, vals) : ins('party.address', vals);
}
function writePhones(table, ownerCol, ownerId, phones) {
  const pkc = table === 'party.client_phone' ? 'client_phone_id' : 'representative_phone_id';
  for (const r of where(table, { [ownerCol]: ownerId })) del(table, r[pkc]);
  for (const p of cleanPhones(phones).rows) ins(table, { [ownerCol]: ownerId, phone_e164: p.phone_e164, label: p.label, is_primary: p.is_primary });
}
/** Resolve a veterinarian picker value to { vetId, clinicId }. A clinic can be chosen without naming a veterinarian. */
export function resolveVetClinic(v) {
  if (!v) return { vetId: null, clinicId: null };
  if (v.id) { const x = find('party.veterinarian', v.id); return { vetId: v.id, clinicId: (x && x.clinic_id) || null }; }
  let cid = v.clinic_id || null;
  if (!cid && String(v.clinic_name || '').trim()) { const ex = one('party.referring_clinic', (c) => c.name.toLowerCase() === v.clinic_name.trim().toLowerCase()); cid = (ex || ins('party.referring_clinic', { name: v.clinic_name.trim(), street_address: String(v.clinic_street || '').trim() || null, suite: String(v.clinic_suite || '').trim() || null, city: String(v.clinic_city || '').trim() || null, state: String(v.clinic_state || 'MN').trim().toUpperCase().slice(0, 2) || 'MN', zip_code: /^\d{5}/.test(String(v.clinic_zip || '').trim()) ? String(v.clinic_zip).trim().slice(0, 5) : null, phone_e164: toE164(v.clinic_phone) || null, is_active: true, source_note: 'Added at intake' })).clinic_id; }
  return { vetId: resolveVet({ ...v, clinic_id: cid }, cid), clinicId: cid };
}
export function resolveVet(v, clinicId) {
  if (!v) return null; if (v.id) return v.id;
  if (!String(v.first_name || '').trim() || !String(v.last_name || '').trim()) return null;
  const cid = v.clinic_id || clinicId || null;
  const ex = one('party.veterinarian', (x) => x.clinic_id === cid && x.first_name.toLowerCase() === v.first_name.trim().toLowerCase() && x.last_name.toLowerCase() === v.last_name.trim().toLowerCase());
  return (ex || ins('party.veterinarian', { clinic_id: cid, first_name: v.first_name.trim(), last_name: v.last_name.trim(), credentials: v.credentials || 'DVM', phone_e164: toE164(v.phone) || null, email: v.email || null, is_active: true })).veterinarian_id;
}


/** Create or update the pet record (and its breed selections) for a client. */
export function writePatient(cid, d, patientId, primaryVet, clinicId) {
  const species = d.species, w = String(d.weight || '').trim() ? weightToKg(d.weight, d.weight_unit) : null;
  const pv = { client_id: cid, name: d.pet_name.trim(), species_code: species, sex_code: d.sex || null, ...(d.is_neutered === undefined ? {} : { is_neutered: d.is_neutered === '' || d.is_neutered == null ? null : d.is_neutered === 'yes' }),
    ...(d.birth_date === undefined ? {} : { birth_date: d.birth_date || null }), age_years_est: d.birth_date ? null : ageYears(d.age_years, d.age_months), weight_kg: w, weight_basis: w == null ? null : d.weight_basis || 'actual', weight_source: w == null ? null : 'family', weight_reported_at: w == null ? null : nowIso().slice(0, 10),
    ...(d.coat === undefined ? {} : { coat_description: d.coat || null }), behavior_history: d.behavior || null, ...(d.mobility === undefined ? {} : { mobility_notes: d.mobility || null }), ...(d.microchip === undefined ? {} : { microchip_no: d.microchip || null }), regular_clinic_id: clinicId || null, primary_veterinarian_id: primaryVet || null };
  const pet = patientId ? upd('party.patient', patientId, pv) : ins('party.patient', pv);
  for (const b of where('party.patient_breed', { patient_id: pet.patient_id })) rows('party.patient_breed').splice(rows('party.patient_breed').indexOf(b), 1);
  const unknown = one('ref.breed', { species_code: species, is_unknown: true });
  const b1 = d.breed1 || (unknown && unknown.breed_id); if (b1) ins('party.patient_breed', { patient_id: pet.patient_id, breed_id: b1, is_primary: true });
  if (d.breed2 && d.breed2 !== b1) ins('party.patient_breed', { patient_id: pet.patient_id, breed_id: d.breed2, is_primary: false });
  return pet;
}

/** Create or update everything an intake captures. `ids` (clientId, patientId, caseId) switches to update mode. Returns the ids. */
export function saveIntake(d, ids = {}) {
  const client = ids.clientId ? upd('party.client', ids.clientId, { first_name: d.first_name.trim(), last_name: d.last_name.trim(), email: d.email || null, accommodations: d.accommodations || null, jurisdiction_id: jurisdiction() })
    : ins('party.client', { first_name: d.first_name.trim(), last_name: d.last_name.trim(), email: d.email || null, accommodations: d.accommodations || null, jurisdiction_id: jurisdiction(), language_code: 'en', do_not_survey: false });
  const cid = client.client_id;
  writePhones('party.client_phone', 'client_id', cid, d.phones || []);
  // communication preferences: one row per channel and topic (SMS has no surveys)
  for (const r of where('party.client_comm_pref', { client_id: cid })) rows('party.client_comm_pref').splice(rows('party.client_comm_pref').indexOf(r), 1);
  for (const [ch, list] of [['email', EMAIL_TOPICS], ['sms', SMS_TOPICS]]) for (const [k] of list) ins('party.client_comm_pref', { client_id: cid, channel: ch, topic: k, opted_in: !!(d.comm && d.comm[ch] && d.comm[ch][k]), updated_at: nowIso() });
  upd('party.client', cid, { email_consent_at: EMAIL_TOPICS.some(([k]) => d.comm?.email?.[k]) ? client.email_consent_at || nowIso() : null, sms_consent_at: SMS_TOPICS.some(([k]) => d.comm?.sms?.[k]) ? client.sms_consent_at || nowIso() : null });
  // addresses: home plus, when different, the service address
  const home = writeAddress(cid, 'home', d.home);
  const svc = d.serviceSame ? (writeAddress(cid, 'service_location', null), home) : writeAddress(cid, 'service_location', d.service);
  // authorized representatives (replace the set so edits and removals stay consistent)
  for (const r of where('party.authorized_representative', { client_id: cid })) { for (const p of where('party.authorized_representative_phone', { representative_id: r.representative_id })) del('party.authorized_representative_phone', p.representative_phone_id); del('party.authorized_representative', r.representative_id); }
  for (const r of d.reps || []) {
    if (!String(r.first_name || '').trim() && !String(r.last_name || '').trim()) continue;
    const rep = ins('party.authorized_representative', { client_id: cid, first_name: r.first_name.trim(), last_name: r.last_name.trim(), email: r.email || null, role: r.role || 'representative', sms_ok: !!r.sms_ok, notes: r.notes || null });
    writePhones('party.authorized_representative_phone', 'representative_id', rep.representative_id, r.phones || []);
  }
  // veterinarians
  const pv = resolveVetClinic(d.primary_vet), rv = d.referring_same ? pv : resolveVetClinic(d.referring_vet);
  const primaryVet = pv.vetId, referringVet = rv.vetId, clinicId = pv.clinicId, referringClinic = rv.clinicId;
  // a first call may end before the pet is named; the case still opens
  const pet = String(d.pet_name || '').trim() && d.species ? writePatient(cid, d, ids.patientId, primaryVet, clinicId) : ids.patientId ? find('party.patient', ids.patientId) : null;
  // case
  const u = d.urg_date === undefined ? null : urgencyWindow(d.urg_date, d.urg_start, d.urg_end);
  const cv = { client_id: cid, patient_id: pet ? pet.patient_id : null, service_address_id: svc ? svc.address_id : null, referring_clinic_id: referringClinic, referring_veterinarian_id: referringVet, preferred_service_team_id: d.preferred_team || null,
    ...(u ? { urgency_start: u.start, urgency_end: u.end } : {}), inquiry_source: d.inquiry_source || null, contact_channel: d.contact_channel || null, service_requested: d.service_requested || 'euthanasia', authorizer_name: d.authorizer_name || null, authorizer_relationship: d.authorizer_relationship || null };
  let cs;
  if (ids.caseId) cs = upd('casework.case_file', ids.caseId, cv);
  else cs = ins('casework.case_file', { ...cv, case_number: d.case_number || nextCaseNumber(), jurisdiction_id: jurisdiction(), state: 'new_inquiry', owner_id: me(), next_action: 'First call', next_action_due: new Date(Date.now() + 3600e3).toISOString(), created_at: nowIso() });
  if (String(d.reason || '').trim()) {
    const ex = one('casework.intake_data_point', { case_id: cs.case_id, point_code: 'reason_for_call' });
    if (ex) upd('casework.intake_data_point', ex.data_point_id, { value_text: d.reason }); else ins('casework.intake_data_point', { case_id: cs.case_id, point_code: 'reason_for_call', category: 'inquiry', value_text: d.reason, status: 'known', source: 'family', owner_id: me(), blocks_progress: false });
  }
  return { clientId: cid, patientId: pet ? pet.patient_id : null, caseId: cs.case_id, caseNumber: cs.case_number };
}
