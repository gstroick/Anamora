// Service schedule (Care Coordinator): list and table views, date navigation, calendar popup and the Add appointment popup.
import { h, icon } from './util.js';
import { btn, card, check, field, kv, modal, chip } from './ui.js';
import * as TB from './tables.js';
import { actions, getCase, toast } from './store.js';
import { appointments, apptView, teamName, teamColor } from './view.js';
import { dayGrid, legend, scheduleColumns, roleFilter } from './grid.js';
import { dayMap, fieldTeams, defaultOffice, slotStart, slotText, bookingProblems, aftercareProblems, nextArrival, blockStart, travelOf, rolesOf, staffWithRole, fullName, TRAVEL_DEFAULT, TRAVEL_CHOICES, shiftsOn, AFTERCARE_VISIT_MINUTES, isOpen, BOOKING_ROLE_CHOICES, teamDuty, SLOTS } from './availability.js';
import { intakeForm, petSection } from './intakeform.js';
import { DURATIONS, ymd, parseYmd, addDays, viewDays, onDay, mergeRuns, slotSpan, monthGrid, dayText, minutesOf, timeText } from './capture.js';

const S = { date: ymd(new Date()), span: 'team', fmt: 'table', office: '', roles: new Set(['field_team']), start: '', length: 60, emergency: false };   // view state survives navigation between screens
const ROW = 24;                                                    // pixels per half hour
const textOn = (hex) => { const n = parseInt(hex.slice(1), 16), l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)); return l > 150 ? '#1b1b1b' : '#ffffff'; };
const longDay = (d) => parseYmd(d).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const shortDay = (d) => parseYmd(d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

/** Month calendar popup: today circled, selected date highlighted, month by month with angle brackets. */
export function calendarPopup(selected, onPick) {
  let cur = parseYmd(selected), m; const host = h('div', { class: 'cal' });
  const draw = () => {
    const y = cur.getFullYear(), mo = cur.getMonth(), today = ymd(new Date());
    host.replaceChildren(h('div', { class: 'cal-head' }, h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'Previous month', onClick: () => { cur = new Date(y, mo - 1, 1); draw(); } }, '‹'),
      h('strong', { 'aria-live': 'polite' }, cur.toLocaleDateString([], { month: 'long', year: 'numeric' })), h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'Next month', onClick: () => { cur = new Date(y, mo + 1, 1); draw(); } }, '›')),
      h('div', { class: 'cal-grid', role: 'grid' }, ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => h('span', { class: 'dow' }, d)),
        monthGrid(y, mo).flat().map((d) => d ? h('button', { type: 'button', class: 'day' + (d === today ? ' today' : '') + (d === selected ? ' sel' : ''), 'aria-label': longDay(d), 'aria-pressed': String(d === selected), onClick: () => { m.close(); onPick(d); } }, String(Number(d.slice(8)))) : h('span', {}))));
  };
  draw(); m = modal('Choose a date', host); return m;
}

/** Clock popup: hour, minute (5-minute steps) and AM/PM. Returns HH:MM through onPick. */
export function clockPopup(value, onPick) {
  let [hh, mm] = (value || '09:00').split(':').map(Number), pm = hh >= 12; hh = hh % 12 || 12; let m; const host = h('div', { class: 'clock' });
  const draw = () => host.replaceChildren(
    h('p', { class: 'clock-read', 'aria-live': 'polite' }, `${hh}:${String(mm).padStart(2, '0')} ${pm ? 'PM' : 'AM'}`),
    h('div', { class: 'clock-grid', role: 'group', 'aria-label': 'Hour' }, Array.from({ length: 12 }, (_, i) => i + 1).map((n) => h('button', { type: 'button', class: 'btn ' + (n === hh ? 'primary' : 'secondary'), 'aria-pressed': String(n === hh), onClick: () => { hh = n; draw(); } }, String(n)))),
    h('div', { class: 'clock-grid', role: 'group', 'aria-label': 'Minute' }, Array.from({ length: 12 }, (_, i) => i * 5).map((n) => h('button', { type: 'button', class: 'btn ' + (n === mm ? 'primary' : 'secondary'), 'aria-pressed': String(n === mm), onClick: () => { mm = n; draw(); } }, String(n).padStart(2, '0')))),
    h('div', { class: 'seg' }, ['AM', 'PM'].map((p) => h('button', { type: 'button', class: (p === 'PM') === pm ? 'on' : '', 'aria-pressed': String((p === 'PM') === pm), onClick: () => { pm = p === 'PM'; draw(); } }, p))),
    h('div', { class: 'actions' }, btn('Use this time', () => { const H = (hh % 12) + (pm ? 12 : 0); m.close(); onPick(`${String(H).padStart(2, '0')}:${String(mm).padStart(2, '0')}`); }, 'primary')));
  draw(); m = modal('Choose a time', host); return m;
}

function detailPopup(a, ctx) {
  const v = apptView(a), cs = TB.find('casework.case_file', a.case_id);
  const body = h('div', {}, kv(a.employee_id ? 'Aftercare Coordinator' : 'Team', v.team), kv('Type', a.is_emergency ? `${v.typeText} (emergency)` : v.typeText), kv('Date', longDay(ymd(new Date(a.window_start)))), kv('Time', `${v.start} to ${v.end} (${a.duration_minutes} minutes)`), kv('Travel before arrival', `${travelOf(a)} minutes`), kv('Client', v.client), kv('Pet', v.pet), kv('Service address', v.address || 'Not recorded'),
    h('div', { class: 'actions' }, cs ? btn('Open case', () => { ov.close(); ctx.go('case', { id: cs.case_number }); }, 'primary') : null, btn('Cancel appointment', async () => { await actions.cancelAppointment(a.appointment_id); ov.close(); toast('Appointment cancelled'); }, 'secondary')));
  const ov = modal('Appointment', body);
}

// ---------- table views ----------
const hourRange = () => [0, 24];   // midnight to midnight; the view opens at 7 AM
function lanes(runs) {   // side-by-side lanes for overlapping runs of different teams in one column
  const out = []; const sorted = [...runs].sort((a, b) => new Date(a.start) - new Date(b.start)); const ends = [];
  for (const r of sorted) { let i = ends.findIndex((e) => e <= new Date(r.start)); if (i < 0) { i = ends.length; ends.push(0); } ends[i] = new Date(r.end); out.push({ r, lane: i }); }
  const n = Math.max(1, ends.length); return out.map((o) => ({ ...o, n }));
}
function column(runs, lo, hi, ctx) {
  const col = h('div', { class: 'scol', style: { height: `${(hi - lo) * 2 * ROW}px` } });
  for (const { r, lane, n } of lanes(runs)) {
    const { row, rows } = slotSpan(r, lo, hi), c = teamColor(r.team), first = r.items[0];
    col.append(h('button', { type: 'button', class: 'block', style: { top: `${row * ROW}px`, height: `${rows * ROW - 2}px`, left: `calc(${(lane / n) * 100}% + 1px)`, width: `calc(${100 / n}% - 3px)`, background: c, color: textOn(c) },
      'aria-label': `${teamName(r.team)}, ${r.items.map((a) => { const v = apptView(a); return `${v.start} to ${v.end}, ${v.client}, ${v.pet}`; }).join('; ')}`, onClick: () => (r.items.length === 1 ? detailPopup(first, ctx) : detailPopup(first, ctx)) },
      h('strong', {}, teamName(r.team)), rows > 1 ? h('span', {}, r.items.map((a) => { const v = apptView(a); return `${v.start} ${v.client} · ${v.pet}`; }).join(' | ')) : null));
  }
  return col;
}
const scrollAt = { top: 14 * ROW, left: 0 };
function grid(cols, lo, hi) {   // cols: [{label, el}]
  const hours = []; for (let t = lo; t < hi; t++) hours.push(h('div', { class: 'hour', style: { height: `${2 * ROW}px` } }, new Date(2000, 0, 1, t).toLocaleTimeString([], { hour: 'numeric' })));
  const box = h('div', { class: 'tablewrap sched' }, h('div', { class: 'sgrid', style: { gridTemplateColumns: `56px repeat(${cols.length}, minmax(${cols.length > 3 ? 120 : 160}px, 1fr))` } },
    h('div', { class: 'corner' }), cols.map((c) => h('div', { class: 'chead' }, c.label)), h('div', { class: 'hours' }, hours), cols.map((c) => c.el)));
  box.addEventListener('scroll', () => { scrollAt.top = box.scrollTop; scrollAt.left = box.scrollLeft; });
  requestAnimationFrame(() => { box.scrollTop = scrollAt.top; box.scrollLeft = scrollAt.left; });
  return box;
}
const office = () => S.office || defaultOffice();
const officeAppointments = () => { const ids = new Set([...fieldTeams(office()).map((t) => t.service_team_id), ...staffWithRole('aftercare', office()).map((e) => e.employee_id)]); return appointments().filter((a) => ids.has(a.service_team_id || a.employee_id)); };
/** Slots of the visit time being booked, or null when no start time is chosen. */
const wanted = () => (S.start === '' ? null : Array.from({ length: Math.ceil(S.length / 30) }, (_, k) => Number(S.start) + k));
/** Only those who can still be booked are offered. With no time chosen, anyone with visits that day stays so they can be opened. */
function bookable(map, day, col) {
  const slots = wanted(), need = S.emergency ? null : col.duty, teamId = col.team?.service_team_id, aftercare = !teamId && rolesOf(col.ids[0]).includes('aftercare');
  if (slots && (teamId || aftercare)) {   // the drive there counts too
    const start = slotStart(day, Number(S.start)), end = new Date(start.getTime() + (teamId ? S.length : AFTERCARE_VISIT_MINUTES) * 60000);
    return !(teamId ? bookingProblems : aftercareProblems)(teamId || col.ids[0], start.toISOString(), end.toISOString(), { emergency: S.emergency }).length;
  }
  if (slots) return slots.every((i) => i < SLOTS) && isOpen(map, col.ids, slots, need);
  return isOpen(map, col.ids, null, need) || onDay(appointments(), day).some((a) => (teamId ? a.service_team_id === teamId : a.employee_id === col.ids[0]));
}
function timeFilter(re) {
  const start = field({ label: 'Visit start', name: 'care_start', options: [['', 'Any time'], ...Array.from({ length: SLOTS }, (_, i) => [i, slotText(i)])], value: S.start, mic: false, chars: 10, onInput: (e) => { S.start = e.target.value; re(); } });
  const length = field({ label: 'Visit length', name: 'care_length', options: DURATIONS.map((d) => [d, `${d} minutes`]), value: S.length, mic: false, chars: 12, onInput: (e) => { S.length = Number(e.target.value); re(); } });
  const kind = field({ label: 'Visit type', name: 'care_kind', options: [['', 'On shift'], ['emergency', 'Emergency, any time']], value: S.emergency ? 'emergency' : '', mic: false, chars: 18, onInput: (e) => { S.emergency = !!e.target.value; re(); } });
  return h('div', { class: 'toolbar wrap timefilter' }, kind, start, length);
}
/** Availability by field team or staff member, midnight to midnight, with booked visits shown in place. */
function availabilityView(day, ctx) {
  const map = dayMap(day), appts = onDay(appointments(), day);
  const all = scheduleColumns(office(), S.roles.size ? S.roles : new Set(['field_team']), map, day);
  const offered = all.filter((col) => bookable(map, day, col)), hidden = all.length - offered.length;
  const cols = offered.map((col) => {
    const mine = appts.filter((a) => (col.team ? a.service_team_id === col.team.service_team_id : a.employee_id === col.ids[0]));
    const inSlot = (t, i) => new Date(t) >= slotStart(day, i) && new Date(t) < slotStart(day, i + 1);
    const cell = (i) => {
      const hits = mine.filter((a) => new Date(blockStart(a)) < slotStart(day, i + 1) && new Date(a.window_end) > slotStart(day, i));
      if (!hits.length) return col.cell(i) || (S.emergency || col.duty.has(i) ? null : { status: 'off_shift' });
      const arriving = hits.filter((a) => inSlot(a.window_start, i)), names = arriving.map((a) => { const v = apptView(a); return `${v.client} · ${v.pet}`; });
      return { status: 'scheduled', appt: hits[0], appts: hits, title: hits.map((a) => { const v = apptView(a); return `${a.is_emergency ? 'Emergency: ' : ''}${v.client}, ${v.pet}, ${v.start} to ${v.end}, ${travelOf(a)} minutes travel before`; }).join('; '),
        text: names.join(' | ') || (hits.some((a) => inSlot(blockStart(a), i)) ? 'Travel' : '') };
    };
    return { ...col, cell };
  });
  const note = hidden ? h('p', { class: 'hint', role: 'status' }, `${hidden} not shown because ${hidden === 1 ? 'it is' : 'they are'} not available ${S.start === '' ? 'on this day' : 'for this visit time'}.`) : null;
  if (!cols.length) return h('div', {}, h('p', { class: 'empty' }, 'No one is available. Choose another time or day.'), unset, note);
  const unset = !S.emergency && !shiftsOn(office(), day).some((s) => !s.is_on_call) ? h('p', { class: 'hint', role: 'status' }, 'No shifts are defined for this day. Operations can draw them in the Shifts window, or choose Emergency.') : null;
  const table = dayGrid({ columns: cols, key: 'care', label: `Availability for ${longDay(day)}`, onCell: (c, i) => {
    const col = cols[c], v = col.cell(i);
    if (v && v.appts && v.appts.length > 1) { const pick = modal('Visits in this half hour', h('ul', {}, v.appts.map((a) => apptLine(a, { go: (...x) => { pick.close(); ctx.go(...x); } })))); return pick; }
    if (v && v.appt) return detailPopup(v.appt, ctx);
    if (v && v.status === 'off_shift') return toast(`${col.label} is not on a shift then. Choose Emergency to book outside shifts.`, 'warn');
    if (v) return toast(`${col.label} is not available: ${v.title || v.status.replace('_', '-')}`, 'warn');
    const aftercare = !col.team && rolesOf(col.ids[0]).includes('aftercare');
    if (!col.team && !aftercare) return toast('Visits are booked with a field team or an Aftercare Coordinator.', 'warn');
    // A shift's first half hour is the drive to the first family, so the arrival moves later.
    const first = !S.emergency && col.duty.has(i) && !col.duty.has(i - 1), m = i * 30 + (first ? TRAVEL_DEFAULT : 0), time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (aftercare) return addAftercareVisit(ctx, { date: day, employee: col.ids[0], time, emergency: S.emergency });
    addAppointment(ctx, { date: day, team: col.team.service_team_id, duration: S.start === '' ? undefined : S.length, emergency: S.emergency, time });
  } });
  return h('div', {}, unset, table, note);
}
function tableView(days, ctx) {
  if (S.span === 'team') return availabilityView(days[0], ctx);
  const all = officeAppointments(), [lo, hi] = hourRange();
  return grid(days.map((d) => ({ label: shortDay(d), el: column(mergeRuns(onDay(all, d)), lo, hi, ctx) })), lo, hi);
}

// ---------- list views ----------
function apptLine(a, ctx) { const v = apptView(a); return h('li', {}, h('button', { type: 'button', class: 'linkrow', onClick: () => detailPopup(a, ctx) }, h('strong', {}, `${v.start} to ${v.end}`), ` · ${v.client} · ${v.pet} · ${v.address || 'No service address'}`)); }
function listView(days, ctx) {
  const all = officeAppointments();
  if (S.span === 'team') {
    const day = days[0], appts = onDay(all, day);
    return h('div', { class: 'slist' }, h('h3', {}, longDay(day)), fieldTeams(office()).filter((t) => bookable(dayMap(day), day, { team: t, ids: [t.guide_id, t.veterinarian_id], duty: teamDuty(day, t.service_team_id) })).map((t) => { const l = appts.filter((a) => a.service_team_id === t.service_team_id);
      return h('section', {}, h('h4', {}, h('i', { class: 'dot', style: { background: t.color_hex } }), t.name), l.length ? h('ul', {}, l.map((a) => apptLine(a, ctx))) : h('p', { class: 'hint indent' }, 'No appointments')); }));
  }
  return h('div', { class: 'slist' }, days.map((d) => { const appts = onDay(all, d), teams = [...new Set(appts.map((a) => a.service_team_id || a.employee_id))];
    return h('section', {}, h('h3', {}, longDay(d)), appts.length ? teams.map((t) => h('div', { class: 'indent' }, h('h4', {}, h('i', { class: 'dot', style: { background: teamColor(t) } }), teamName(t)), h('ul', {}, appts.filter((a) => (a.service_team_id || a.employee_id) === t).map((a) => apptLine(a, ctx)))))
      : h('p', { class: 'hint indent' }, 'No appointments')); }));
}

// ---------- screen ----------
export function schedule(ctx) {
  const days = S.span === 'five' ? viewDays(S.date, 'five') : [S.date], re = () => ctx.go('schedule'), set = (k, v) => { S[k] = v; re(); }, nav = (n) => set('date', addDays(S.date, n));
  const seg = (key, items, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, items.map(([k, l]) => h('button', { type: 'button', class: S[key] === k ? 'on' : '', 'aria-pressed': String(S[key] === k), onClick: () => set(key, k) }, l)));
  const heading = S.span === 'five' ? `${shortDay(days[0])} to ${shortDay(days[4])}` : longDay(S.date);
  return h('div', { class: 'stack tight' },
    h('div', { class: 'toolbar wrap' }, seg('span', [['team', 'By team or staff'], ['day', 'Single day'], ['five', 'Next 5 days']], 'Schedule range'), seg('fmt', [['list', 'List'], ['table', 'Table']], 'Display format'), field({ label: 'Anamora office', name: 'care_office', options: TB.rows('hr.office').map((o) => [o.office_id, o.name]), value: office(), mic: false, chars: 14, onInput: (e) => set('office', e.target.value) }), h('div', { class: 'grow' }),
      h('button', { type: 'button', class: 'btn secondary', 'aria-label': 'Open calendar', onClick: () => calendarPopup(S.date, (d) => set('date', d)) }, icon('calendar', 20)),
      btn('Add appointment', () => addAppointment(ctx), 'primary', { 'data-primary': '' }), btn('Add aftercare visit', () => addAftercareVisit(ctx, { date: S.date }), 'secondary')),
    h('div', { class: 'datebar' }, h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'One week earlier', onClick: () => nav(-7) }, '«'), h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'One day earlier', onClick: () => nav(-1) }, '‹'),
      h('h2', { class: 'curdate', 'aria-live': 'polite' }, heading), h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'One day later', onClick: () => nav(1) }, '›'), h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'One week later', onClick: () => nav(7) }, '»')),
    S.span === 'team' && S.fmt === 'table' ? roleFilter(S.roles, re, BOOKING_ROLE_CHOICES) : null,
    S.span === 'team' ? timeFilter(re) : null,
    S.fmt === 'table' ? tableView(days, ctx) : listView(days, ctx),
    S.span === 'team' && S.fmt === 'table' ? legend(['available', 'off_shift', 'scheduled', 'on_call', 'vacation', 'unavailable']) : null);
}

// ---------- Add appointment popup ----------
export function addAppointment(ctx, preset = {}) {
  const clients = () => TB.rows('party.client').sort((a, b) => a.display_name.localeCompare(b.display_name)).map((c) => [c.client_id, c.display_name]);
  const pets = (cid) => TB.where('party.patient', { client_id: cid }).map((p) => [p.patient_id, p.name]);
  const types = TB.rows('ref.appointment_type').filter((t) => t.appointment_type !== 'aftercare_delivery' && t.type_code !== 'aftercare_delivery').sort((a, b) => a.sort_order - b.sort_order).map((t) => [t.appointment_type, t.label]);
  const st = { date: preset.date || S.date, time: preset.time || '10:00', client: preset.client || '', patient: preset.patient || '', team: preset.team || '', duration: preset.duration, emergency: preset.emergency ?? S.emergency, travel: TRAVEL_DEFAULT };
  const problems = (teamId) => { const s = new Date(`${st.date}T${st.time}`); return bookingProblems(teamId, s.toISOString(), new Date(s.getTime() + Number(st.duration || 60) * 60000).toISOString(), { emergency: st.emergency, travel: Number(st.travel) }); };
  const body = h('div', { class: 'addappt' }); let m;
  const err = h('p', { class: 'gate bad', role: 'alert', hidden: true });
  const draw = () => {
    const cl = field({ label: 'Client', name: 'client', options: [['', 'Select a client'], ...clients()], value: st.client, required: true, mic: false, onInput: (e) => { st.client = e.target.value; st.patient = ''; draw(); } });
    const pl = pets(st.client), pt = field({ label: 'Patient', name: 'patient', options: [['', st.client ? 'Select a pet' : 'Choose a client first'], ...pl], value: st.patient || (pl.length === 1 ? pl[0][0] : ''), required: true, mic: false, onInput: (e) => { st.patient = e.target.value; } });
    if (!st.patient && pl.length === 1) st.patient = pl[0][0];
    const type = field({ label: 'Appointment type', name: 'type', options: types, value: st.type || types[0][0], mic: false, onInput: (e) => { st.type = e.target.value; } });
    const free = fieldTeams(office()).filter((t) => !problems(t.service_team_id).length);
    const lost = st.team && !free.some((t) => t.service_team_id === st.team) ? `${teamName(st.team)} is not available then: ${problems(st.team).join(', ')}.` : '';
    if (lost) st.team = '';
    const team = field({ label: 'Field team', name: 'team', options: [['', free.length ? 'Select a team' : 'No team is available then'], ...free.map((t) => [t.service_team_id, t.name])], value: st.team || '', required: true, mic: false, onInput: (e) => { st.team = e.target.value; draw(); } });
    const dur = field({ label: 'Service duration', name: 'duration', options: DURATIONS.map((d) => [d, `${d} minutes`]), value: st.duration || 60, mic: false, onInput: (e) => { st.duration = e.target.value; draw(); } });
    const travel = field({ label: 'Travel time to client', name: 'travel', options: TRAVEL_CHOICES.map((x) => [x, `${x} minutes`]), value: st.travel, mic: false, onInput: (e) => { st.travel = e.target.value; draw(); } });
    const dateIn = field({ label: 'Date', name: 'date', value: longDay(st.date), mic: false }); dateIn.querySelector('input').readOnly = true;
    const timeIn = field({ label: 'Start time', name: 'time', value: timeText(new Date(`${st.date}T${st.time}`).toISOString()), mic: false }); timeIn.querySelector('input').readOnly = true;
    const pick = (inp, fn, ic, lab) => { const c = inp.querySelector('.ctl'); c.append(h('button', { type: 'button', class: 'dict', 'aria-label': lab, onClick: fn }, icon(ic, 18))); inp.querySelector('input').addEventListener('click', fn); };
    pick(dateIn, () => calendarPopup(st.date, (d) => { st.date = d; draw(); }), 'calendar', 'Choose date');
    pick(timeIn, () => clockPopup(st.time, (t) => { st.time = t; draw(); }), 'clock', 'Choose time');
    body.replaceChildren(h('div', { class: 'grid' },
      h('div', { class: 'field' }, cl.querySelector('label'), h('div', { class: 'ctl' }, cl.querySelector('select'), btn('Add new client', newClient, 'ghost'))),
      h('div', { class: 'field' }, pt.querySelector('label'), h('div', { class: 'ctl' }, pt.querySelector('select'), btn('Add new patient', newPatient, 'ghost', { disabled: !st.client }))),
      type, team, dateIn, timeIn, dur, travel),
      check('Emergency visit (any time, inside or outside shifts)', st.emergency, (on) => { st.emergency = on; draw(); }),
      ...(lost ? [h('p', { class: 'gate bad', role: 'alert' }, lost)] : []),
      err, h('div', { class: 'actions' }, btn('Save appointment', save, 'primary', { 'data-primary': '' }), btn('Cancel', () => m.close(), 'ghost')));
  };
  function newClient() {
    const sub = modal('New client and pet', h('div', {}, h('p', { class: 'hint' }, 'This creates the client, the pet and a new case, then returns to the appointment.'), intakeForm({ submitLabel: 'Save client and pet', onSubmit: async (d) => { const id = await actions.newCase(d), c = getCase(id); st.client = c.clientId; st.patient = c.patientId; sub.close(); draw(); toast(`Case ${id} created`); } })), { wide: true });
  }
  function newPatient() {
    const ps = petSection({}, { team: false }), e2 = h('ul', { class: 'errors', role: 'alert' });
    const sub = modal('New patient', h('form', { class: 'intake', noValidate: true, onSubmit: async (ev) => { ev.preventDefault(); const d = ps.get(); if (!d.pet_name.trim()) { e2.replaceChildren(h('li', {}, 'Pet name is required')); return; } if (!(await ps.confirmWeight())) return; st.patient = await actions.newPatient(st.client, d); sub.close(); draw(); toast('Patient added'); } }, ps.el, e2, h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'submit' }, 'Save patient'))), { wide: true });
  }
  async function save() {
    const miss = [!st.client && 'Select a client', !st.patient && 'Select a patient', !(st.team) && 'Select a field team'].filter(Boolean);
    if (miss.length) { err.hidden = false; err.textContent = miss.join('. ') + '.'; return; }
    const r = await actions.addAppointment({ client_id: st.client, patient_id: st.patient, team_id: st.team, date: st.date, time: st.time, duration: st.duration || 60, type: st.type || types[0][0], emergency: st.emergency, travel: st.travel });
    if (r && r.error) { err.hidden = false; err.textContent = r.error; return; }
    m.close(); S.date = st.date; toast('Appointment added'); ctx.go('schedule');
  }
  draw(); m = modal('Add appointment', body, { wide: true }); return m;
}

// ---------- Aftercare visit popup ----------
export function addAftercareVisit(ctx, preset = {}) {
  const families = TB.rows('casework.case_file').filter((c) => c.patient_id).map((c) => { const cl = TB.find('party.client', c.client_id), p = TB.find('party.patient', c.patient_id); return [c.case_id, `${cl ? cl.display_name : ''} · ${p ? p.name : ''} (${c.case_number})`]; }).sort((a, b) => a[1].localeCompare(b[1]));
  const people = staffWithRole('aftercare', office());
  const st = { family: preset.family || '', who: preset.employee || (people[0] || {}).employee_id || '', date: preset.date || ymd(new Date()), time: preset.time || '', travel: TRAVEL_DEFAULT, emergency: !!preset.emergency };
  const problems = (s, e) => aftercareProblems(st.who, s, e, { emergency: st.emergency, travel: Number(st.travel) });
  const suggest = () => { st.time = st.who ? nextArrival(st.date, AFTERCARE_VISIT_MINUTES, problems) : ''; };
  if (!st.time) { suggest(); for (let k = 0; !st.time && st.who && k < 14; k++) { st.date = addDays(st.date, 1); suggest(); } }   // today is used up: offer the next open day
  const body = h('div', { class: 'addappt' }), err = h('p', { class: 'gate bad', role: 'alert', hidden: true }); let m;
  const draw = () => {
    const pick = (key, label, options, after) => field({ label, name: 'av_' + key, options, value: st[key], mic: false, onInput: (e) => { st[key] = e.target.value; if (after) { after(); draw(); } } });
    const date = field({ label: 'Date', name: 'av_date', type: 'date', value: st.date, mic: false }), time = field({ label: 'Arrival time', name: 'av_time', type: 'time', value: st.time, mic: false });
    date.querySelector('input').addEventListener('change', (e) => { st.date = e.target.value; suggest(); draw(); });
    time.querySelector('input').addEventListener('change', (e) => { st.time = e.target.value; });
    body.replaceChildren(h('div', { class: 'grid' }, pick('family', 'Family and pet', [['', 'Select a family'], ...families]), pick('who', 'Aftercare Coordinator', people.map((p) => [p.employee_id, fullName(p.employee_id)]), suggest), date, time,
      pick('travel', 'Travel time to client', TRAVEL_CHOICES.map((x) => [x, `${x} minutes`]), suggest)),
      h('p', { class: 'hint' }, st.time ? `Up to ${AFTERCARE_VISIT_MINUTES} minutes with the family. The next open arrival time is filled in.` : 'No open time on this day. Choose another date, or mark it as an emergency.'),
      check('Emergency visit (any time, inside or outside shifts)', st.emergency, (on) => { st.emergency = on; suggest(); draw(); }),
      err, h('div', { class: 'actions' }, btn('Save visit', save, 'primary', { 'data-primary': '' }), btn('Cancel', () => m.close(), 'ghost')));
  };
  async function save() {
    const r = await actions.addAftercareVisit({ case_id: st.family, employee_id: st.who, date: st.date, time: st.time, travel: st.travel, emergency: st.emergency });
    if (r.error) { err.hidden = false; err.textContent = r.error; return; }
    m.close(); toast('Aftercare visit added'); ctx.go(preset.screen || 'schedule');
  }
  draw(); m = modal('Add aftercare visit', body, { wide: true }); return m;
}
