// Staff and field-team availability in 30-minute intervals. DOM-free. A blank interval means available.
import { ins, rows, where, find, one } from './tables.js';
import { ymd, parseYmd, addDays } from './capture.js';

export const SLOTS = 48;
export const STATUSES = [['available', 'Available'], ['scheduled', 'Scheduled'], ['on_call', 'On-call'], ['vacation', 'Vacation'], ['unavailable', 'Unavailable']];
export const statusLabel = (k) => (k === 'off_shift' ? 'Not on shift' : (STATUSES.find(([v]) => v === k) || [k, k])[1]);
export const STAFF_ROLES = [['care_coordinator', 'Care Coordinator'], ['guide', 'Guide'], ['veterinarian', 'Veterinarian'], ['aftercare', 'Aftercare Coordinator'], ['operations', 'Operations']];
export const ROLE_CHOICES = [...STAFF_ROLES, ['field_team', 'Field Team']];
export const MAX_DAYS_AHEAD = 730;
// Guides and veterinarians are booked only as a field team, so the booking screens never offer them one at a time.
export const FIELD_ROLES = ['guide', 'veterinarian'];
export const BOOKING_ROLE_CHOICES = ROLE_CHOICES.filter(([k]) => !FIELD_ROLES.includes(k));
export const lastSchedulable = () => { const d = new Date(); d.setFullYear(d.getFullYear() + 2); return ymd(d); };

export const slotStart = (date, i) => { const d = parseYmd(date); d.setHours(0, i * 30, 0, 0); return d; };
export const slotText = (i) => new Date(2000, 0, 1, 0, i * 30).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
/** Slot indexes of one day touched by [start, end). */
function span(date, start, end) {
  const s = new Date(start).getTime(), e = new Date(end).getTime(), out = [];
  for (let i = 0; i < SLOTS; i++) if (slotStart(date, i).getTime() < e && slotStart(date, i + 1).getTime() > s) out.push(i);
  return out;
}
export const fullName = (id) => { const e = find('hr.employee', id); return e ? `${e.first_name} ${e.last_name}` : ''; };
export const rolesOf = (id) => where('hr.employee_role', (r) => r.employee_id === id && !r.revoked_at).map((r) => r.role);
export const staffWithRole = (role, officeId) => rows('hr.employee').filter((e) => e.is_active !== false && (!officeId || e.office_id === officeId) && rolesOf(e.employee_id).includes(role));
export const fieldTeams = (officeId) => rows('sched.service_team').filter((t) => t.is_active !== false && t.guide_id && t.veterinarian_id && (!officeId || t.office_id === officeId)).sort((a, b) => a.name.localeCompare(b.name));
export const membersOf = (teamId) => { const t = find('sched.service_team', teamId); return t ? [t.guide_id, t.veterinarian_id].filter(Boolean) : []; };
const apptMembers = (a) => { const dated = a.team_id && find('sched.team', a.team_id); return dated ? [dated.guide_id, dated.veterinarian_id] : membersOf(a.service_team_id); };

/** employeeId -> 48 entries of null (available) or { status, appt }. Booked appointments count as scheduled for both team members. */
export function dayMap(date) {
  const m = new Map(), from = slotStart(date, 0).getTime(), to = slotStart(date, SLOTS).getTime();
  const col = (id) => { if (!m.has(id)) m.set(id, new Array(SLOTS).fill(null)); return m.get(id); };
  const hits = (s, e) => new Date(s).getTime() < to && new Date(e).getTime() > from;
  for (const r of rows('hr.availability')) if (hits(r.starts_at, r.ends_at)) for (const i of span(date, r.starts_at, r.ends_at)) col(r.employee_id)[i] = r.kind === 'available' ? null : { status: r.kind === 'time_off' ? 'vacation' : r.kind };
  for (const a of rows('sched.appointment')) if (a.status !== 'cancelled' && hits(a.window_start, a.window_end)) for (const id of apptMembers(a)) for (const i of span(date, a.window_start, a.window_end)) col(id)[i] = { status: 'scheduled', appt: a };
  return m;
}
export const personSlot = (map, id, i) => (map.get(id) || [])[i] || null;
/** A field team is available only when both members are. */
export function teamSlot(map, team, i) {
  const busy = [team.guide_id, team.veterinarian_id].map((id) => [id, personSlot(map, id, i)]).filter(([, v]) => v);
  return busy.length ? { status: 'unavailable', why: busy.map(([id, v]) => `${fullName(id)} ${v.appt ? 'booked' : statusLabel(v.status).toLowerCase()}`).join(', ') } : null;
}
/** Plain-language reasons a team cannot be booked for [start, end). Empty when both members are free. */
export function bookingProblems(teamId, start, end, { emergency = false } = {}) {
  const out = new Set(); let d = ymd(new Date(start)); const last = ymd(new Date(new Date(end).getTime() - 1));
  for (; d <= last; d = addDays(d, 1)) { const map = dayMap(d), duty = teamDuty(d, teamId); if (!emergency && span(d, start, end).some((i) => !duty.has(i))) out.add(`${find('sched.service_team', teamId)?.name || 'The team'} is not on a shift for the whole visit`); for (const i of span(d, start, end)) for (const id of membersOf(teamId)) { const v = personSlot(map, id, i); if (v) out.add(`${fullName(id)} is ${v.appt ? 'booked' : statusLabel(v.status).toLowerCase()}`); } }
  return [...out];
}
/** Dates for a weekly repeat: the same weekday from `date` through `until`, never more than two years ahead. */
export function weeklyDates(date, until) {
  const end = !until || until < date ? date : until > lastSchedulable() ? lastSchedulable() : until, out = [];
  for (let d = date; d <= end; d = addDays(d, 7)) out.push(d); return out;
}
/** Set the status of the chosen intervals for the chosen people, replacing whatever was recorded for those intervals. */
export function setSlots(employeeIds, dates, slots, status) {
  const list = rows('hr.availability');
  for (const id of employeeIds) {
    const targets = dates.flatMap((d) => slots.map((i) => [slotStart(d, i).getTime(), slotStart(d, i + 1).getTime()])).filter(([s, e]) => e > s);
    const keep = [];
    for (let k = list.length - 1; k >= 0; k--) {
      const r = list[k]; if (r.employee_id !== id) continue;
      let parts = [[new Date(r.starts_at).getTime(), new Date(r.ends_at).getTime()]], touched = false;
      for (const [s, e] of targets) parts = parts.flatMap(([a, b]) => { if (e <= a || s >= b) return [[a, b]]; touched = true; return [[a, s], [e, b]].filter(([x, y]) => y > x); });
      if (touched) { list.splice(k, 1); for (const [a, b] of parts) keep.push({ employee_id: id, starts_at: new Date(a).toISOString(), ends_at: new Date(b).toISOString(), kind: r.kind }); }
    }
    for (const r of keep) ins('hr.availability', r);
    for (const [s, e] of targets) ins('hr.availability', { employee_id: id, starts_at: new Date(s).toISOString(), ends_at: new Date(e).toISOString(), kind: status });
  }
}
export const isFieldStaff = (id) => rolesOf(id).some((r) => FIELD_ROLES.includes(r));
/** True when every listed person is free in every listed slot. With no slots given: free for at least one half hour of the day. */
export function isOpen(map, ids, slots, duty = null) {
  const free = (i) => (!duty || duty.has(i)) && ids.every((id) => !personSlot(map, id, i));
  return slots ? slots.every(free) : Array.from({ length: SLOTS }, (_, i) => i).some(free);
}
export const officeAreas = (officeId) => where('hr.office_service_area', (a) => !officeId || a.office_id === officeId);
export const defaultOffice = () => (one('hr.office', (o) => o.is_active !== false) || {}).office_id || '';

// ---------- shifts ----------
export const SHIFT_ROLES = [['field_team', 'Field Team'], ['care_coordinator', 'Care Coordinator'], ['operations', 'Operations'], ['aftercare', 'Aftercare Coordinator']];
export const DAY_PATTERNS = [['daily', 'Daily'], ['mon_thu', 'Monday through Thursday']];
const DEFAULT_HOURS = { field_team: [['08:00', '13:00'], ['13:00', '18:00']], care_coordinator: [['08:00', '13:00'], ['13:00', '18:00']], operations: [['10:00', '15:00'], ['15:00', '20:00']], aftercare: [['08:00', '13:00'], ['13:00', '18:00']] };
/** Give an office the standard morning and afternoon shift for every role it does not have yet. */
export function ensureDefaultShifts(officeId) {
  for (const [role] of SHIFT_ROLES) if (!where('sched.shift', (s) => s.office_id === officeId && s.shift_role === role).length)
    DEFAULT_HOURS[role].forEach(([start_time, end_time], k) => ins('sched.shift', { office_id: officeId, shift_role: role, name: k ? 'Afternoon' : 'Morning', start_time, end_time, day_pattern: 'daily', is_active: true }));
}
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const runsOn = (pattern, date) => pattern !== 'mon_thu' || [1, 2, 3, 4].includes(parseYmd(date).getDay());
export const shiftsFor = (officeId, role) => rows('sched.shift').filter((s) => s.is_active !== false && (!officeId || s.office_id === officeId) && (!role || s.shift_role === role)).sort((a, b) => SHIFT_ROLES.findIndex(([k]) => k === a.shift_role) - SHIFT_ROLES.findIndex(([k]) => k === b.shift_role) || minutes(a.start_time) - minutes(b.start_time));
const dutyOf = (date, match) => {
  const out = new Set();
  for (const a of rows('sched.shift_assignment')) if (a.service_date === date && match(a)) {
    const s = find('sched.shift', a.shift_id); if (!s || s.is_active === false || !runsOn(s.day_pattern, date)) continue;
    for (let i = Math.ceil(minutes(s.start_time) / 30); (i + 1) * 30 <= minutes(s.end_time); i++) out.add(i);
  }
  return out;
};
export const teamDuty = (date, teamId) => dutyOf(date, (a) => a.service_team_id === teamId);
/** A person is on duty on their own shifts and on the shifts of any field team they belong to. */
export const personDuty = (date, employeeId) => dutyOf(date, (a) => a.employee_id === employeeId || (a.service_team_id && membersOf(a.service_team_id).includes(employeeId)));
const datesBetween = (from, until) => { const end = until > lastSchedulable() ? lastSchedulable() : until, out = []; for (let d = from; d <= end; d = addDays(d, 1)) out.push(d); return out; };
/** Put field teams (field_team shifts) or staff members on a shift for every matching date. Returns how many dates were added. */
export function assignShift(shiftId, ids, from, until, pattern = 'daily') {
  const s = find('sched.shift', shiftId); if (!s) return 0;
  const key = s.shift_role === 'field_team' ? 'service_team_id' : 'employee_id'; let n = 0;
  const have = new Set(where('sched.shift_assignment', (a) => a.shift_id === shiftId).map((a) => `${a.service_date}|${a[key]}`));
  for (const d of datesBetween(from, until)) if (runsOn(s.day_pattern, d) && runsOn(pattern, d)) for (const id of ids) if (!have.has(`${d}|${id}`)) { ins('sched.shift_assignment', { shift_id: shiftId, service_date: d, service_team_id: null, employee_id: null, [key]: id }); n++; }
  return n;
}
export function unassignShift(shiftId, ids, from, until, pattern = 'daily') {
  const list = rows('sched.shift_assignment'); let n = 0;
  for (let k = list.length - 1; k >= 0; k--) { const a = list[k]; if (a.shift_id === shiftId && a.service_date >= from && a.service_date <= until && runsOn(pattern, a.service_date) && ids.includes(a.service_team_id || a.employee_id)) { list.splice(k, 1); n++; } }
  return n;
}
