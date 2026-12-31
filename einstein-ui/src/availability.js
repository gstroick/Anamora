// Staff and field-team availability in 30-minute intervals. DOM-free. A blank interval means available.
import { ins, rows, where, find, one, replaceWhere } from './tables.js';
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
// Every visit keeps its team busy for the drive to the client as well as the time there.
export const TRAVEL_DEFAULT = 30;
export const TRAVEL_CHOICES = [0, 15, 30, 45, 60, 75, 90, 120];
export const FIELD_VISIT_MINUTES = 60, AFTERCARE_VISIT_MINUTES = 10;
export const travelOf = (a) => a.travel_minutes ?? TRAVEL_DEFAULT;
/** When the drive to this visit starts. */
export const blockStart = (a) => new Date(new Date(a.window_start).getTime() - travelOf(a) * 60000).toISOString();
const apptMembers = (a) => { if (a.employee_id) return [a.employee_id]; const dated = a.team_id && find('sched.team', a.team_id); return dated ? [dated.guide_id, dated.veterinarian_id] : membersOf(a.service_team_id); };

/** employeeId -> 48 entries of null (available) or { status, appt }. Booked appointments count as scheduled for both team members. */
export function dayMap(date) {
  const m = new Map(), from = slotStart(date, 0).getTime(), to = slotStart(date, SLOTS).getTime();
  const col = (id) => { if (!m.has(id)) m.set(id, new Array(SLOTS).fill(null)); return m.get(id); };
  const hits = (s, e) => new Date(s).getTime() < to && new Date(e).getTime() > from;
  for (const r of rows('hr.availability')) if (hits(r.starts_at, r.ends_at)) for (const i of span(date, r.starts_at, r.ends_at)) col(r.employee_id)[i] = r.kind === 'available' ? null : { status: r.kind === 'time_off' ? 'vacation' : r.kind };
  for (const a of rows('sched.appointment')) if (a.status !== 'cancelled' && hits(blockStart(a), a.window_end)) for (const id of apptMembers(a)) for (const i of span(date, blockStart(a), a.window_end)) col(id)[i] = { status: 'scheduled', appt: a };
  return m;
}
export const personSlot = (map, id, i) => (map.get(id) || [])[i] || null;
/** A field team is available only when both members are. */
export function teamSlot(map, team, i) {
  const busy = [team.guide_id, team.veterinarian_id].map((id) => [id, personSlot(map, id, i)]).filter(([, v]) => v);
  return busy.length ? { status: 'unavailable', why: busy.map(([id, v]) => `${fullName(id)} ${v.appt ? 'booked' : statusLabel(v.status).toLowerCase()}`).join(', ') } : null;
}
/** True when [from, to) lies inside the shifts that match, to the minute. Back-to-back shifts count as one. */
function onShift(from, to, match) {
  for (let t = from; t < to;) {
    const date = ymd(new Date(t)), at = (hm) => new Date(`${date}T${hm.slice(0, 5)}`).getTime();
    let next = t;
    for (const a of rows('sched.shift_assignment')) if (a.service_date === date && match(a)) {
      const s = find('sched.shift', a.shift_id); if (!worksOn(s, date)) continue;
      if (at(s.start_time) <= t && at(s.end_time) > next) next = at(s.end_time);
    }
    if (next === t) return false; t = next;
  }
  return true;
}
/** Plain-language reasons these people cannot make a visit that arrives at `start`, counting the drive there. */
function visitProblems(ids, start, end, travel) {
  const out = new Set(), from = new Date(start).getTime() - travel * 60000, to = new Date(end).getTime();
  const overlaps = (s, e) => new Date(s).getTime() < to && new Date(e).getTime() > from;
  for (const id of ids) {
    for (const r of rows('hr.availability')) if (r.employee_id === id && r.kind !== 'available' && overlaps(r.starts_at, r.ends_at)) out.add(`${fullName(id)} is ${statusLabel(r.kind === 'time_off' ? 'vacation' : r.kind).toLowerCase()}`);
    for (const a of rows('sched.appointment')) if (a.status !== 'cancelled' && apptMembers(a).includes(id) && overlaps(blockStart(a), a.window_end)) out.add(`${fullName(id)} is booked`);
  }
  return { out: [...out], from, to };
}
/** Reasons a field team cannot be booked for a visit. Empty when it can. */
export function bookingProblems(teamId, start, end, { emergency = false, travel = TRAVEL_DEFAULT } = {}) {
  const { out, from, to } = visitProblems(membersOf(teamId), start, end, travel);
  if (!emergency && !onShift(from, to, (a) => a.service_team_id === teamId)) out.unshift(`${find('sched.service_team', teamId)?.name || 'The team'} is not on a shift for the whole visit and the drive there`);
  return out;
}
/** The same checks for an Aftercare Coordinator's visit to a family. */
export function aftercareProblems(employeeId, start, end, { emergency = false, travel = TRAVEL_DEFAULT } = {}) {
  const { out, from, to } = visitProblems([employeeId], start, end, travel);
  if (!emergency && !onShift(from, to, (a) => a.employee_id === employeeId)) out.unshift(`${fullName(employeeId)} is not on a shift for the whole visit and the drive there`);
  return out;
}
/** First arrival time (HH:MM, 5-minute steps) on `date` for which `problems(start, end)` is empty. */
export function nextArrival(date, duration, problems) {
  for (let m = 0; m < 1440; m += 5) {
    const s = new Date(`${date}T00:00`); s.setHours(0, m, 0, 0); if (s.getTime() < Date.now()) continue;
    if (!problems(s.toISOString(), new Date(s.getTime() + duration * 60000).toISOString()).length) return `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`;
  }
  return '';
}
/** How many visits of this kind fit in a shift, and how many are already on it that day. */
export function shiftLoad(shift, date, id) {
  const at = (hm) => new Date(`${date}T${hm.slice(0, 5)}`).getTime(), from = at(shift.start_time), to = at(shift.end_time);
  const each = (shift.shift_role === 'aftercare' ? AFTERCARE_VISIT_MINUTES : FIELD_VISIT_MINUTES) + TRAVEL_DEFAULT;
  const booked = rows('sched.appointment').filter((a) => a.status !== 'cancelled' && (shift.shift_role === 'aftercare' ? a.employee_id : a.service_team_id) === id && new Date(blockStart(a)).getTime() >= from && new Date(blockStart(a)).getTime() < to).length;
  return { booked, capacity: Math.floor((to - from) / 60000 / each) };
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
// A shift is a span of hours for one role at one office; sched.shift_date lists the days it applies to.
// On-call shifts are recorded separately and do not put anyone on shift for a normal booking.
export const SHIFT_ROLES = [['care_coordinator', 'Care Coordinator'], ['field_team', 'Field Team'], ['aftercare', 'Aftercare Coordinator'], ['operations', 'Operations']];
export const ONCALL_ROLES = ['field_team', 'aftercare'];
export const DAY_PATTERNS = [['daily', 'Every day the shift applies'], ['mon_thu', 'Monday through Thursday']];
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const onDays = (pattern, date) => pattern !== 'mon_thu' || [1, 2, 3, 4].includes(parseYmd(date).getDay());
export const roleName = (k) => (SHIFT_ROLES.find(([v]) => v === k) || [k, k])[1];
export const clockText = (t) => (t.slice(0, 5) === '24:00' ? 'midnight' : new Date(2000, 0, 1, Number(t.slice(0, 2)), Number(t.slice(3, 5))).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
export const shiftHours = (s) => `${s.is_on_call ? 'On-call ' : ''}${clockText(s.start_time)} to ${clockText(s.end_time)}`;
export const shiftDates = (shiftId) => where('sched.shift_date', (d) => d.shift_id === shiftId).map((d) => d.service_date).sort();
export const runsOn = (shiftId, date) => rows('sched.shift_date').some((d) => d.shift_id === shiftId && d.service_date === date);
const worksOn = (s, date) => !!s && s.is_active !== false && !s.is_on_call && runsOn(s.shift_id, date);
const shiftOrder = (a, b) => SHIFT_ROLES.findIndex(([k]) => k === a.shift_role) - SHIFT_ROLES.findIndex(([k]) => k === b.shift_role) || Number(a.is_on_call) - Number(b.is_on_call) || minutes(a.start_time) - minutes(b.start_time);
export const shiftsFor = (officeId, role) => rows('sched.shift').filter((s) => s.is_active !== false && (!officeId || s.office_id === officeId) && (!role || s.shift_role === role)).sort(shiftOrder);
export const shiftsOn = (officeId, date, role) => shiftsFor(officeId, role).filter((s) => runsOn(s.shift_id, date));

const keyOf = (start, end, onCall) => `${onCall ? 'c' : 'r'}${start.slice(0, 5)}-${end.slice(0, 5)}`;
/** What saving `blocks` ({ role, start, end, on_call }) on `dates` would do. Roles with blocks, or listed in `clear`, are replaced; others are left alone. */
function plan(officeId, blocks, dates, clear) {
  const out = [];
  for (const [role] of SHIFT_ROLES) {
    const mine = blocks.filter((b) => b.role === role);
    if (!mine.length && !clear.has(role)) continue;
    const wanted = new Set(mine.map((b) => keyOf(b.start, b.end, b.on_call)));
    const existing = new Map(shiftsFor(officeId, role).map((s) => [s.shift_id, s]));
    const byDate = new Map();
    for (const d of rows('sched.shift_date')) if (existing.has(d.shift_id)) { if (!byDate.has(d.service_date)) byDate.set(d.service_date, []); byDate.get(d.service_date).push(existing.get(d.shift_id)); }
    for (const date of dates) {
      const now = byDate.get(date) || [], have = new Set(now.map((s) => keyOf(s.start_time, s.end_time, s.is_on_call)));
      out.push({ role, date, drop: now.filter((s) => !wanted.has(keyOf(s.start_time, s.end_time, s.is_on_call))), add: mine.filter((b) => !have.has(keyOf(b.start, b.end, b.on_call))), changed: now.length > 0 && (have.size !== wanted.size || [...wanted].some((k) => !have.has(k))) });
    }
  }
  return out;
}
const assignmentsOn = (dropped) => rows('sched.shift_assignment').filter((a) => dropped.has(`${a.shift_id}|${a.service_date}`));
/** Roles and dates whose previously defined shifts would be overwritten or cleared. */
export function shiftConflicts(officeId, blocks, dates, clear = new Set()) {
  const changed = plan(officeId, blocks, dates, clear).filter((p) => p.changed);
  return SHIFT_ROLES.map(([role]) => {
    const list = changed.filter((p) => p.role === role);
    return { role, dates: list.map((p) => p.date).sort(), assignments: assignmentsOn(new Set(list.flatMap((p) => p.drop.map((s) => `${s.shift_id}|${p.date}`)))).length };
  }).filter((c) => c.dates.length);
}
export function defineShifts(officeId, blocks, dates, clear = new Set()) {
  const steps = plan(officeId, blocks, dates, clear), dropped = new Set(steps.flatMap((p) => p.drop.map((s) => `${s.shift_id}|${p.date}`)));
  const removed = new Set(assignmentsOn(dropped));
  replaceWhere('sched.shift_assignment', (a) => removed.has(a), []);
  replaceWhere('sched.shift_date', (d) => dropped.has(`${d.shift_id}|${d.service_date}`), []);
  const records = new Map(rows('sched.shift').filter((s) => s.office_id === officeId).map((s) => [`${s.shift_role}|${keyOf(s.start_time, s.end_time, s.is_on_call)}`, s]));
  for (const p of steps) for (const b of p.add) {
    const k = `${p.role}|${keyOf(b.start, b.end, b.on_call)}`;
    if (!records.has(k)) records.set(k, ins('sched.shift', { office_id: officeId, shift_role: p.role, start_time: b.start, end_time: b.end, is_on_call: !!b.on_call, is_active: true }));
    const s = records.get(k); s.is_active = true;
    ins('sched.shift_date', { shift_id: s.shift_id, service_date: p.date });
  }
  const used = new Set(rows('sched.shift_date').map((d) => d.shift_id));
  for (const s of rows('sched.shift')) if (s.office_id === officeId && !used.has(s.shift_id)) s.is_active = false;
  return { removed: removed.size };
}
const dutyOf = (date, match) => {
  const out = new Set();
  for (const a of rows('sched.shift_assignment')) if (a.service_date === date && match(a)) {
    const s = find('sched.shift', a.shift_id); if (!worksOn(s, date)) continue;
    for (let i = Math.ceil(minutes(s.start_time) / 30); (i + 1) * 30 <= minutes(s.end_time); i++) out.add(i);
  }
  return out;
};
export const teamDuty = (date, teamId) => dutyOf(date, (a) => a.service_team_id === teamId);
/** A person is on duty on their own shifts and on the shifts of any field team they belong to. */
export const personDuty = (date, employeeId) => dutyOf(date, (a) => a.employee_id === employeeId || (a.service_team_id && membersOf(a.service_team_id).includes(employeeId)));
/** Put field teams (field_team shifts) or staff members on a shift for each date it applies to in the range. Returns how many dates were added. */
export function assignShift(shiftId, ids, from, until, pattern = 'daily') {
  const s = find('sched.shift', shiftId); if (!s) return 0;
  const key = s.shift_role === 'field_team' ? 'service_team_id' : 'employee_id'; let n = 0;
  const have = new Set(where('sched.shift_assignment', (a) => a.shift_id === shiftId).map((a) => `${a.service_date}|${a[key]}`));
  for (const d of shiftDates(shiftId)) if (d >= from && d <= until && onDays(pattern, d)) for (const id of ids) if (!have.has(`${d}|${id}`)) { ins('sched.shift_assignment', { shift_id: shiftId, service_date: d, service_team_id: null, employee_id: null, [key]: id }); n++; }
  return n;
}
export function unassignShift(shiftId, ids, from, until, pattern = 'daily') {
  const list = rows('sched.shift_assignment'); let n = 0;
  for (let k = list.length - 1; k >= 0; k--) { const a = list[k]; if (a.shift_id === shiftId && a.service_date >= from && a.service_date <= until && onDays(pattern, a.service_date) && ids.includes(a.service_team_id || a.employee_id)) { list.splice(k, 1); n++; } }
  return n;
}
