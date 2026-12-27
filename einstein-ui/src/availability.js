// Staff and field-team availability in 30-minute intervals. DOM-free. A blank interval means available.
import { ins, rows, where, find, one } from './tables.js';
import { ymd, parseYmd, addDays } from './capture.js';

export const SLOTS = 48;
export const STATUSES = [['available', 'Available'], ['scheduled', 'Scheduled'], ['on_call', 'On-call'], ['vacation', 'Vacation'], ['unavailable', 'Unavailable']];
export const statusLabel = (k) => (STATUSES.find(([v]) => v === k) || [k, k])[1];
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
export function bookingProblems(teamId, start, end) {
  const out = new Set(); let d = ymd(new Date(start)); const last = ymd(new Date(new Date(end).getTime() - 1));
  for (; d <= last; d = addDays(d, 1)) { const map = dayMap(d); for (const i of span(d, start, end)) for (const id of membersOf(teamId)) { const v = personSlot(map, id, i); if (v) out.add(`${fullName(id)} is ${v.appt ? 'booked' : statusLabel(v.status).toLowerCase()}`); } }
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
export function isOpen(map, ids, slots) {
  const free = (i) => ids.every((id) => !personSlot(map, id, i));
  return slots ? slots.every(free) : Array.from({ length: SLOTS }, (_, i) => i).some(free);
}
export const officeAreas = (officeId) => where('hr.office_service_area', (a) => !officeId || a.office_id === officeId);
export const defaultOffice = () => (one('hr.office', (o) => o.is_active !== false) || {}).office_id || '';
