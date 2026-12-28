// Derived and generated intake values, completeness checks and field warnings. DOM-free so it can be tested.
import { POINTS, byCode, SOURCE_ENUM } from './intake-spec.js';
import { toE164, weightToKg, formatPhone } from './capture.js';

/** True when text looks like it contains a payment card number (13 to 19 digits that pass the card checksum). */
export function hasCardNumber(s) {
  for (const m of String(s || '').match(/\d(?:[ -]?\d){12,18}/g) || []) {
    const d = m.replace(/\D/g, ''); let sum = 0;
    for (let i = 0; i < d.length; i++) { let n = Number(d[d.length - 1 - i]); if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; }
    if (sum % 10 === 0) return true;
  }
  return false;
}
export const CHECKS = {
  phone: (v) => (String(v).trim() && !toE164(v) ? 'Enter a 10-digit US phone number.' : ''),
  email: (v) => (String(v).trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim()) ? 'Enter an email address like name@example.com.' : ''),
  zip: (v) => (String(v).trim() && !/^\d{5}$/.test(String(v).trim()) ? 'ZIP code must be five digits.' : ''),
  state: (v) => (String(v).trim() && !/^[A-Za-z]{2}$/.test(String(v).trim()) ? 'Use the two-letter state code.' : ''),
  money: (v) => (String(v).trim() && !(Number(v) >= 0) ? 'Enter a dollar amount of zero or more.' : ''),
  card: (v) => (hasCardNumber(v) ? 'This looks like a card number. Remove it: card details are never stored.' : ''),
};

/** Coverage from the visit address against the office service areas. */
export function coverageText(address, county, areas) {
  if (!address || !String(address.city || '').trim()) return '';
  const city = address.city.trim().toLowerCase().replace(/^saint /, 'st. ').replace(/^st /, 'st. ');
  const hit = areas.find((a) => a.kind === 'city' && a.name.toLowerCase() === city && a.state_code === String(address.state || '').toUpperCase());
  if (hit) return `Covered: ${hit.name} (city)`;
  const c = county && areas.find((a) => a.kind === 'county' && a.name.toLowerCase() === county.toLowerCase() && a.state_code === String(address.state || '').toUpperCase());
  return c ? `Covered: ${c.name} County` : 'Not verified: confirm with Operations';
}
export function extraSupport(d) {
  const out = [], kg = d.weight ? weightToKg(d.weight, d.weight_unit) : null, a = d.answers || {};
  if (kg && kg >= 31.75) out.push('Second person or stretcher (pet 70 lbs or more)');
  if (a.D17 === 'carried') out.push('Stretcher or sling (pet cannot walk)');
  if (/stair|no elevator/i.test(a.D23 || '') && kg && kg >= 18) out.push('Plan the stair carry');
  if (/bite|biting|bitten|aggress/i.test(d.behavior || '') && !/^no(ne)?\b/i.test((d.behavior || '').trim())) out.push('Handling plan for bite risk (muzzle, pre-visit sedation review)');
  return out.join('; ') || (d.weight || a.D17 ? 'None identified' : '');
}
export function transportNeeds(d) {
  const a = d.answers || {}; if (a.D53 === 'family_care') return 'No Anamora transport: family keeps or arranges care';
  if (!a.D53) return ''; const kg = d.weight ? weightToKg(d.weight, d.weight_unit) : null;
  return `Anamora transport to ${a.D53 === 'undecided' ? 'cold storage until the family decides' : 'the crematory'}${kg ? (kg >= 31.75 ? '; two-person transfer' : '; one-person transfer') : ''}${a.D26 ? '; exit route: ' + a.D26 : ''}`;
}

const txt = (v) => String(v ?? '').trim();
const label = (p, v) => (Array.isArray(p.input) ? (p.input.find(([k]) => k === v) || [v, v])[1] : txt(v));
const addressText = (a) => (a && txt(a.line1) && txt(a.city) && txt(a.zip) ? [a.line1, a.line2, `${a.city}, ${a.state} ${a.zip}`].map(txt).filter(Boolean).join(', ') : '');
export const visitAddress = (d) => (d.serviceSame === false ? d.service : d.home) || {};

/** One display value per data requirement. `d` is the collected form data; `x` holds values only the application knows. */
export function pointValues(d, x = {}) {
  const a = d.answers || {}, v = {};
  for (const p of POINTS) v[p.code] = label(p, a[p.code]);
  const phones = (d.phones || []).filter((r) => toE164(r.number)), primary = phones.find((r) => r.primary) || phones[0];
  const vet = (z) => (z ? [z.label, [z.first_name, z.last_name].filter(Boolean).join(' '), z.clinic_name].filter(Boolean).join(', ') : '');
  Object.assign(v, {
    D01: [d.first_name, d.last_name].map(txt).filter(Boolean).join(' '), D03: primary ? formatPhone(toE164(primary.number)) : '', D04: txt(d.email),
    D08: ['email', 'sms'].filter((c) => Object.values(d.comm?.[c] || {}).some(Boolean)).map((c) => (c === 'sms' ? 'Text message' : 'Email')).concat(primary ? ['Phone'] : []).join(', '),
    D09: txt(d.pet_name), D10: d.species === 'canine' ? 'Dog' : d.species === 'feline' ? 'Cat' : '', D11: x.breed || '', D12: d.age_years ? `${d.age_years} years (estimated)` : '', D13: d.sex ? d.sex[0].toUpperCase() + d.sex.slice(1) : '',
    D14: txt(d.weight) ? `${d.weight} ${d.weight_unit} (${d.weight_basis})` : '', D18: txt(d.behavior), D20: addressText(visitAddress(d)), D27: x.primaryVet || vet(d.primary_vet), D28: d.referring_same ? '' : x.referringVet || vet(d.referring_vet),
    D38: [d.pref_date, d.pref_time].filter(Boolean).join(' '), D41: txt(d.visit_date), D42: d.visit_time ? `${d.visit_time}${x.windowEnd ? ' to ' + x.windowEnd : ''}` : '', D43: x.team || '',
    D56: (d.memorials || []).join(', '), D79: x.taskOwner || '', D80: txt(d.task_due), D83: x.rfs || '',
    D21: x.coverage || '', D44: txt(d.support_override) || extraSupport(d), D52: transportNeeds(d), D59: x.total || '', D60: x.mandatory || '', D61: x.options || '', D65: x.due || '',
    D71: x.caseNumber || '', D74: x.attribution || '', D75: x.caseState || '', D76: x.contactLog || '', D77: x.coordinator || '',
  });
  if (v.D66) v.D66 = `$${Number(a.D66).toFixed(2)}`;
  if (v.D39 === '' && a.D39) v.D39 = a.D39;
  v.D78 = openItems(v).map((p) => p.title).join(', ') || 'No critical items open';
  return v;
}
export const openItems = (values) => POINTS.filter((p) => p.cls === 'C' && !txt(values[p.code]));
/** Rows for casework.intake_data_point: all 102 requirements, known or not. */
export function pointRows(values, ownerId) {
  return POINTS.map((p) => ({ point_code: p.code, category: `window_${p.w}_${p.cls}`, value_text: txt(values[p.code]) || null, status: txt(values[p.code]) ? 'known' : p.cls === 'D' || p.cls === 'G' ? 'not_applicable' : p.cls === 'C' ? 'pending_family' : 'unknown', source: p.cls === 'D' ? 'system' : SOURCE_ENUM[p.src], owner_id: ownerId, blocks_progress: p.cls === 'C' && !txt(values[p.code]) }));
}
/** The minimum needed to open a case when the first call ends early. */
export function openingProblems(d) {
  const e = []; if (!txt(d.first_name) || !txt(d.last_name)) e.push('Primary contact first and last name are needed to open a case');
  if (!(d.phones || []).some((r) => toE164(r.number))) e.push('A callback number is needed to open a case');
  return e;
}
export { byCode };
