// Read models: assemble what each role needs to see about a case from the schema tables. DOM-free.
import { find, one, where, rows, labelFor } from './tables.js';
import { formatPhone, labelOf, PHONE_LABELS, REP_ROLES, addressLine, ageText, weightText, urgencyLabel, urgencyBucket, EMAIL_TOPICS, SMS_TOPICS, timeText, ymd } from './capture.js';

const phoneRows = (table, col, id) => where(table, { [col]: id }).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
export function phonesOf(clientId) { return phoneRows('party.client_phone', 'client_id', clientId).map((p) => ({ ...p, text: formatPhone(p.phone_e164), labelText: labelOf(PHONE_LABELS, p.label) })); }
export function primaryPhone(clientId) { return phonesOf(clientId).find((p) => p.is_primary) || phonesOf(clientId)[0] || null; }
export function repsOf(clientId) {
  return where('party.authorized_representative', { client_id: clientId }).map((r) => ({ ...r, name: `${r.first_name} ${r.last_name}`, roleText: labelOf(REP_ROLES, r.role),
    phones: phoneRows('party.authorized_representative_phone', 'representative_id', r.representative_id).map((p) => ({ ...p, text: formatPhone(p.phone_e164), labelText: labelOf(PHONE_LABELS, p.label) })) }));
}
export function prefsOf(clientId) {
  const on = (ch) => (ch === 'email' ? EMAIL_TOPICS : SMS_TOPICS).filter(([k]) => where('party.client_comm_pref', { client_id: clientId, channel: ch, topic: k })[0]?.opted_in).map(([, l]) => l);
  return { email: on('email'), sms: on('sms') };
}
const clinicLine = (c) => [c.street_address, c.suite, [c.city, c.state].filter(Boolean).join(', ') + (c.zip_code ? ' ' + c.zip_code : '')].filter((x) => x && x.trim()).join(', ');
export const vetText = (id, clinicId) => {
  const v = id && find('party.veterinarian', id); const c = (v && v.clinic_id && find('party.referring_clinic', v.clinic_id)) || (clinicId && find('party.referring_clinic', clinicId)) || null;
  if (!v && !c) return null;
  if (!v) return { name: c.name, clinic: clinicLine(c), clinicPhone: formatPhone(c.phone_e164), phone: formatPhone(c.phone_e164), clinicOnly: true };
  return { ...v, name: ['Dr.', v.first_name, v.last_name].filter(Boolean).join(' '), clinic: c ? c.name : '', clinicPhone: c ? formatPhone(c.phone_e164) : '', phone: formatPhone(v.phone_e164) || (c ? formatPhone(c.phone_e164) : '') };
};
export function breedsOf(patientId) {
  return where('party.patient_breed', { patient_id: patientId }).sort((a, b) => Number(b.is_primary) - Number(a.is_primary)).map((b) => (find('ref.breed', b.breed_id) || {}).name).filter(Boolean);
}
export function petOf(patientId) {
  const p = find('party.patient', patientId); if (!p) return null;
  const sp = find('ref.species', p.species_code), sx = find('ref.sex', p.sex_code);
  return { ...p, species: sp ? sp.label : p.species_code, sex: sx ? sx.label : p.sex_code || 'Sex not recorded', breeds: breedsOf(patientId), breed: breedsOf(patientId).join(' / ') || 'Unknown', age: ageText(p), weight: weightText(p.weight_kg), weightBasis: p.weight_basis ? (p.weight_basis === 'actual' ? 'Actual' : 'Estimated') : '' };
}
export const addr = (id) => { const a = id && find('party.address', id); return a ? { ...a, text: addressLine(a) } : null; };
/** Everything about one case in one object. */
export function caseDetails(caseId) {
  const c = find('casework.case_file', caseId); if (!c) return null;
  const client = find('party.client', c.client_id), team = c.preferred_service_team_id && find('sched.service_team', c.preferred_service_team_id);
  const home = one('party.address', { client_id: c.client_id, purpose: 'home' }), svc = addr(c.service_address_id) || (home && addr(home.address_id));
  return { case: c, client, phones: phonesOf(c.client_id), primary: primaryPhone(c.client_id), home: home && addr(home.address_id), service: svc, serviceSameAsHome: !!(home && c.service_address_id === home.address_id), reps: repsOf(c.client_id), prefs: prefsOf(c.client_id),
    pet: petOf(c.patient_id), primaryVet: vetText(find('party.patient', c.patient_id)?.primary_veterinarian_id, find('party.patient', c.patient_id)?.regular_clinic_id), referringVet: vetText(c.referring_veterinarian_id, c.referring_clinic_id), referringSame: (c.referring_veterinarian_id || null) === (find('party.patient', c.patient_id)?.primary_veterinarian_id || null) && (c.referring_clinic_id || null) === (find('party.patient', c.patient_id)?.regular_clinic_id || null), preferredTeam: team ? team.name : '',
    urgency: urgencyLabel(c.urgency_start, c.urgency_end), bucket: urgencyBucket(c.urgency_start), reason: (one('casework.intake_data_point', { case_id: caseId, point_code: 'reason_for_call' }) || {}).value_text || '' };
}
const personName = (id) => { const e = id && find('hr.employee', id); return e ? `${e.first_name} ${e.last_name}` : ''; };
export const teamName = (id) => (id && find('sched.service_team', id) ? find('sched.service_team', id).name : personName(id) || 'Unassigned');
export const teamColor = (id) => (id && find('sched.service_team', id) ? find('sched.service_team', id).color_hex : '#888888');
/** One-line description of an appointment for lists. */
export function apptView(a) {
  const c = find('casework.case_file', a.case_id), cl = c && find('party.client', c.client_id), p = a.patient_id ? find('party.patient', a.patient_id) : c && find('party.patient', c.patient_id), ad = c && addr(c.service_address_id);
  const t = a.appointment_type && find('ref.appointment_type', a.appointment_type);
  return { ...a, client: cl ? cl.display_name : '', pet: p ? p.name : '', address: ad ? ad.text : '', team: teamName(a.service_team_id || a.employee_id), typeText: t ? t.label : '', start: timeText(a.window_start), end: timeText(a.window_end), caseNo: c ? c.case_number : '' };
}
export const appointments = () => rows('sched.appointment').filter((a) => a.status !== 'cancelled');
export { ymd };
