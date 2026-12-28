// Pure capture logic (no DOM): unit conversion, phone handling, repeating-entry rules, intake validation and schedule layout.
export const KG_PER_LB = 0.45359237;
export const PHONE_LABELS = [['home', 'Home'], ['mobile', 'Mobile'], ['work', 'Work'], ['other', 'Other']];
export const REP_ROLES = [['co_owner', 'Co-Owner'], ['representative', 'Representative']];
export const EMAIL_TOPICS = [['appointment_notifications', 'Appointment Notifications'], ['appointment_reminders', 'Appointment Reminders'], ['post_visit_surveys', 'Post-Visit Surveys'], ['anamora_info', 'Pet Parent Resources']];
export const SMS_TOPICS = EMAIL_TOPICS;   // both channels carry the same four topics
export const DURATIONS = [15, 30, 45, 60];
export const WEIGHT_UNITS = [['lbs', 'lbs'], ['kg', 'kg']];

const r2 = (n) => Math.round(n * 100) / 100;
/** Only kilograms are stored. Pounds are converted (1 lb = 0.45359237 kg) and rounded to the column precision. */
export function weightToKg(value, unit = 'lbs') {
  const n = Number(value); if (!Number.isFinite(n) || n <= 0) return null;
  return r2(unit === 'kg' ? n : n * KG_PER_LB);
}
export const kgToLbs = (kg) => (kg == null ? null : Math.round((Number(kg) / KG_PER_LB) * 10) / 10);
export const weightText = (kg) => (kg == null ? 'Not recorded' : `${kgToLbs(kg)} lbs`);

/** Estimated age from years and months, stored as years to one decimal (age_years_est). */
export function ageYears(years, months) {
  const y = Number(years || 0), m = Number(months || 0); if (!(y >= 0 && m >= 0) || (!y && !m)) return null;
  return Math.round((y + m / 12) * 10) / 10;
}
export function ageText(p) {
  if (p.birth_date) { const b = new Date(p.birth_date + 'T00:00'), n = new Date(); let y = n.getFullYear() - b.getFullYear(); const m = n.getMonth() - b.getMonth(); if (m < 0 || (m === 0 && n.getDate() < b.getDate())) y--; return `${Math.max(0, y)} yr (born ${p.birth_date})`; }
  return p.age_years_est != null ? `about ${p.age_years_est} yr (estimated)` : 'Age not recorded';
}

/** US numbers only for Release 1. Returns +1XXXXXXXXXX or null. */
export function toE164(s) {
  const raw = String(s || '').trim(); if (!raw) return null;
  const d = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return /^\+[1-9][0-9]{7,14}$/.test('+' + d) ? '+' + d : null;
  if (d.length === 10) return '+1' + d; if (d.length === 11 && d[0] === '1') return '+' + d; return null;
}
export const formatPhone = (e) => { const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e || ''); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e || ''; };
export const labelOf = (list, k) => (list.find(([v]) => v === k) || [k, k])[1];

/** Repeating entries: show every saved entry and exactly one blank entry for new data. */
export function withOneBlank(saved, blank) { return [...saved.filter((x) => !isBlank(x)), blank()]; }
export const isBlank = (o) => Object.entries(o).every(([k, v]) => ['primary', 'label', 'role', 'sms_ok', 'id'].includes(k) || !String(v ?? '').trim());
/** Phones: drop blanks, require valid numbers, guarantee exactly one primary. */
export function cleanPhones(rows) {
  const errors = [], out = [];
  for (const r of rows) { if (!String(r.number || '').trim()) continue; const e = toE164(r.number); if (!e) { errors.push(`Phone number "${r.number}" is not a valid US number`); continue; } if (out.some((o) => o.phone_e164 === e)) { errors.push(`Phone number ${formatPhone(e)} is entered twice`); continue; } out.push({ phone_e164: e, label: r.label || 'mobile', is_primary: !!r.primary }); }
  if (out.length) { const first = out.findIndex((o) => o.is_primary); out.forEach((o, i) => (o.is_primary = i === (first < 0 ? 0 : first))); }
  return { rows: out, errors };
}

export const emptyAddress = () => ({ line1: '', line2: '', city: '', state: 'MN', zip: '' });
export const addressBlank = (a) => !a || [a.line1, a.line2, a.city, a.zip].every((x) => !String(x || '').trim());
export function validateAddress(a, name) {
  const e = []; if (!String(a.line1 || '').trim()) e.push(`${name}: street address is required`); if (!String(a.city || '').trim()) e.push(`${name}: city is required`);
  if (!/^[A-Za-z]{2}$/.test(String(a.state || '').trim())) e.push(`${name}: state must be two letters`); if (!/^\d{5}$/.test(String(a.zip || '').trim())) e.push(`${name}: ZIP code must be five digits`); return e;
}
export const addressLine = (a) => a ? [a.line1, a.line2_apt_suite, `${a.city}, ${a.state_code} ${a.zip5}`].filter(Boolean).join(', ') : '';

/** Urgency window: a date with a start and end time. Returns ISO strings (local time) or an error text. */
export function urgencyWindow(date, start, end) {
  if (!date && !start && !end) return { start: null, end: null };
  if (!date || !start || !end) return { error: 'Urgency needs a date, a start time and an end time' };
  const s = new Date(`${date}T${start}`), e = new Date(`${date}T${end}`);
  if (isNaN(s) || isNaN(e)) return { error: 'Urgency date or time is not valid' };
  if (e <= s) return { error: 'Urgency end time must be after the start time' };
  return { start: s.toISOString(), end: e.toISOString() };
}
export function urgencyLabel(startISO, endISO, now = new Date()) {
  if (!startISO) return 'Not set';
  const s = new Date(startISO), day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()), diff = Math.round((day(s) - day(now)) / 864e5);
  const t = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const when = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : s.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  return `${when} ${t(s)} to ${endISO ? t(new Date(endISO)) : ''}`.trim();
}
export function urgencyBucket(startISO, now = new Date()) {
  if (!startISO) return 'Planning ahead';
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()), diff = Math.round((day(new Date(startISO)) - day(now)) / 864e5);
  return diff <= 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff <= 7 ? 'This week' : 'Planning ahead';
}

/** Validate a complete intake submission. Returns a list of problems (empty when valid). */
export function validateIntake(d) {
  const e = [];
  if (!String(d.first_name || '').trim()) e.push('Client first name is required'); if (!String(d.last_name || '').trim()) e.push('Client last name is required');
  e.push(...validateAddress(d.home, 'Home address'));
  if (!d.serviceSame) e.push(...validateAddress(d.service, 'Service address'));
  const ph = cleanPhones(d.phones || []); e.push(...ph.errors); if (!ph.rows.length) e.push('At least one phone number is required');
  for (const [i, r] of (d.reps || []).entries()) { if (isBlank(r) && !(r.phones || []).some((p) => String(p.number || '').trim())) continue; const n = `Authorized representative ${i + 1}`; if (!String(r.first_name || '').trim() || !String(r.last_name || '').trim()) e.push(`${n}: first and last name are required`); e.push(...cleanPhones(r.phones || []).errors.map((x) => `${n}: ${x}`)); if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) e.push(`${n}: email address is not valid`); }
  if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) e.push('Client email address is not valid');
  if (!String(d.pet_name || '').trim()) e.push('Pet name is required'); if (!d.species) e.push('Species is required'); if (!d.sex) e.push('Sex is required');
  if (String(d.weight || '').trim() && weightToKg(d.weight, d.weight_unit) == null) e.push('Weight must be a number above zero');
  for (const v of [d.primary_vet, d.referring_vet]) if (v && !v.clinic_id && String(v.clinic_zip || '').trim() && !/^\d{5}$/.test(String(v.clinic_zip).trim())) e.push('New clinic zip code must be 5 digits');
  if (d.birth_date && d.age_years) e.push('Enter either a date of birth or an estimated age, not both');
  const u = urgencyWindow(d.urg_date, d.urg_start, d.urg_end); if (u.error) e.push(u.error);
  if (d.birth_date && new Date(d.birth_date) > new Date()) e.push('Date of birth cannot be in the future');
  return e;
}

/** Compare an estimated weight with the breed range (lowest minimum and highest maximum across the one or two breeds).
 *  Checks actual and estimated weights; breeds without a range (Unknown, Mixed) use the whole species range. Returns null when there is nothing to warn about, otherwise { message, breedText, rangeText, below, diffKg }.
 *  The supplied breed tables hold one range per breed, so sex does not change the range. */
export function weightRangeCheck(d, breeds) {
  if (!String(d.weight || '').trim()) return null;
  const kg = weightToKg(d.weight, d.weight_unit); if (kg == null) return null;
  const sel = [d.breed1, d.breed2].filter(Boolean).map((id) => breeds.find((b) => b.breed_id === id)).filter((b) => b && b.adult_weight_min_kg != null && b.adult_weight_max_kg != null);
  let breedText = sel.map((b) => b.name).join(' and ');
  if (!sel.length) { const all = breeds.filter((b) => b.species_code === d.species && b.adult_weight_min_kg != null && b.adult_weight_max_kg != null); if (!all.length) return null; sel.push(...all); breedText = d.species === 'feline' ? 'any cat' : 'any dog'; }
  const min = Math.min(...sel.map((b) => Number(b.adult_weight_min_kg))), max = Math.max(...sel.map((b) => Number(b.adult_weight_max_kg)));
  const unit = d.weight_unit === 'kg' ? 'kg' : 'lbs', conv = (x) => (unit === 'kg' ? Math.round(x * 10) / 10 : kgToLbs(x));
  const entered = Number(d.weight), wt = d.weight_basis === 'estimated' ? 'estimated weight' : 'weight';
  const rangeText = `${conv(min)} to ${conv(max)} ${unit}`;
  if (kg < min) { const diff = Math.round((conv(min) - entered) * 10) / 10; return { below: true, diffKg: min - kg, breedText, rangeText, message: `The ${wt} of ${entered} ${unit} is below the minimum weight of ${conv(min)} ${unit} by ${diff} ${unit}.` }; }
  if (kg > max) { const diff = Math.round((entered - conv(max)) * 10) / 10; return { below: false, diffKg: kg - max, breedText, rangeText, message: `The ${wt} of ${entered} ${unit} is above the maximum weight of ${conv(max)} ${unit} by ${diff} ${unit}.` }; }
  return null;
}

// ---------- schedule layout ----------
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
/** Days shown for each view mode: one day, the next five days, or one day grouped by team. */
export const viewDays = (date, mode) => (mode === 'five' ? [0, 1, 2, 3, 4].map((i) => addDays(date, i)) : [date]);
export const minutesOf = (iso) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
export const addMinutes = (iso, m) => new Date(new Date(iso).getTime() + m * 60000).toISOString();
export const timeText = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const dayText = (s) => parseYmd(s).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
/** Appointments for a day, in time order. */
export const onDay = (appts, day) => appts.filter((a) => ymd(new Date(a.window_start)) === day).sort((a, b) => new Date(a.window_start) - new Date(b.window_start));
/** Merge back-to-back appointments of one team into one coloured run so the team name prints once per contiguous block. */
export function mergeRuns(appts) {
  const runs = [];
  for (const a of [...appts].sort((x, y) => new Date(x.window_start) - new Date(y.window_start))) {
    const last = runs.filter((r) => r.team === (a.service_team_id || a.employee_id)).pop();
    if (last && new Date(last.end) >= new Date(a.window_start)) { last.end = new Date(a.window_end) > new Date(last.end) ? a.window_end : last.end; last.items.push(a); }
    else runs.push({ team: a.service_team_id || a.employee_id, start: a.window_start, end: a.window_end, items: [a] });
  }
  return runs;
}
/** Half-hour slot index (0 = start hour) and slot count for a run, clipped to the visible hours. */
export function slotSpan(run, startHour, endHour) {
  const s = Math.max(minutesOf(run.start), startHour * 60), e = Math.min(minutesOf(run.end) || 24 * 60, endHour * 60);
  return { row: Math.floor((s - startHour * 60) / 30), rows: Math.max(1, Math.ceil((e - s) / 30)) };
}
/** Month grid (weeks of 7, null padding) for the calendar popup. */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1), n = new Date(year, month + 1, 0).getDate(), cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null); for (let d = 1; d <= n; d++) cells.push(ymd(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null); const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7)); return weeks;
}
/** Appointments of the same service team that overlap the candidate, counting the drive before each arrival. */
export function conflicts(appts, cand) {
  return appts.filter((a) => a.appointment_id !== cand.appointment_id && a.status !== 'cancelled' && cand.service_team_id && a.service_team_id === cand.service_team_id && new Date(a.window_start) - (a.travel_minutes || 0) * 60000 < new Date(cand.window_end) && new Date(cand.window_start) - (cand.travel_minutes || 0) * 60000 < new Date(a.window_end));
}
