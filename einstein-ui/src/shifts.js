// Operations Shifts window: draw shift hours by role, choose the dates they apply to, then place teams and staff on them.
import { h } from './util.js';
import { field, check, btn, card, empty, kv, modal, setWarning } from './ui.js';
import * as TB from './tables.js';
import { actions, toast } from './store.js';
import { fullName, fieldTeams, defaultOffice, staffWithRole, shiftLoad, shiftsFor, shiftsOn, shiftDates, shiftHours, roleName, shiftConflicts, lastSchedulable, DAY_PATTERNS, SHIFT_ROLES } from './availability.js';
import { ymd, addDays, parseYmd, dayText } from './capture.js';
import { shiftCalendar, toBlock } from './shiftcalendar.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const freshDates = () => ({ mode: 'once', start: '', until: '', every: 1, days: new Set(), list: new Set(), month: ymd(new Date()).slice(0, 7), clear: new Set() });
const W = { office: '', shift: '', from: '', until: '', days: 'daily', picked: new Set(), date: ymd(new Date()), draft: [], apply: freshDates() };
const val = (el, n) => (el.querySelector(`[name="${n}"]`) || {}).value || '';
const errorList = () => h('ul', { class: 'errors', role: 'alert' });
const showErrors = (ul, list) => { ul.replaceChildren(...list.map((x) => h('li', {}, x))); if (list.length) ul.scrollIntoView({ block: 'center' }); return list.length === 0; };
const shortDate = (d) => parseYmd(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
/** Sorted dates written as runs: "Jan 4, 2027 to Jan 8, 2027, Jan 11, 2027". */
export function dateRuns(dates) {
  const runs = [];
  for (const d of dates) { const last = runs.at(-1); if (last && addDays(last[1], 1) === d) last[1] = d; else runs.push([d, d]); }
  return runs.map(([a, b]) => (a === b ? shortDate(a) : `${shortDate(a)} to ${shortDate(b)}`)).join('; ');
}
/** The dates chosen by the start date and repetition options. */
export function applicableDates(a, today = ymd(new Date())) {
  const last = lastSchedulable(), ok = (d) => d >= today && d <= last;
  if (a.mode === 'list') return [...a.list].filter(ok).sort();
  if (!a.start) return [];
  if (a.mode === 'once') return ok(a.start) ? [a.start] : [];
  if (!a.until || (a.mode === 'weekdays' && !a.days.size)) return [];
  const end = a.until > last ? last : a.until, out = [], weekStart = addDays(a.start, -parseYmd(a.start).getDay());
  for (let d = a.start, n = 0; d <= end; d = addDays(d, 1), n++) {
    if (a.mode === 'weekdays') {
      const week = Math.round((parseYmd(d) - parseYmd(weekStart)) / 864e5 - parseYmd(d).getDay()) / 7;
      if (!a.days.has(parseYmd(d).getDay()) || week % a.every) continue;
    }
    if (ok(d)) out.push(d);
  }
  return out;
}

/** Inline month calendar. Chosen dates are highlighted; a click sets the start date or toggles a date in list mode. */
function datePicker(onPick) {
  const host = h('div', { class: 'mcal' });
  const draw = () => {
    const a = W.apply, today = ymd(new Date()), last = lastSchedulable(), chosen = new Set(applicableDates(a));
    const first = parseYmd(`${a.month}-01`), shift = (n) => { const d = new Date(first); d.setMonth(d.getMonth() + n); a.month = ymd(d).slice(0, 7); draw(); };
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const prev = btn('‹', () => shift(-1), 'ghost', { 'aria-label': 'Previous month' }), next = btn('›', () => shift(1), 'ghost', { 'aria-label': 'Next month' });
    prev.disabled = a.month <= today.slice(0, 7); next.disabled = a.month >= last.slice(0, 7);
    host.replaceChildren(h('div', { class: 'mhead' }, prev, h('strong', { 'aria-live': 'polite' }, first.toLocaleDateString([], { month: 'long', year: 'numeric' })), next),
      h('div', { class: 'mgrid' }, WEEKDAYS.map((d) => h('span', { class: 'mdow', 'aria-hidden': 'true' }, d.slice(0, 2))), Array.from({ length: first.getDay() }, () => h('span')),
        Array.from({ length: count }, (_, i) => {
          const d = `${a.month}-${String(i + 1).padStart(2, '0')}`;
          const el = h('button', { type: 'button', class: `mday${chosen.has(d) ? ' on' : ''}${d === a.start && a.mode !== 'list' ? ' start' : ''}`, 'data-date': d, 'aria-pressed': String(chosen.has(d)), 'aria-label': dayText(d), onClick: () => onPick(d) }, String(i + 1));
          el.disabled = d < today || d > last; return el;
        })));
  };
  draw();
  return { el: host, draw };
}

export function shiftScreen(ctx) {
  const office = W.office || defaultOffice(), re = () => ctx.go('shifts'), list = shiftsFor(office);
  const offices = TB.rows('hr.office').filter((o) => o.is_active !== false).map((o) => [o.office_id, o.name]);
  const officeSel = field({ label: 'Anamora office', name: 'sh_office', options: offices, value: office, mic: false, chars: 18, onInput: (e) => { W.office = e.target.value; W.shift = ''; W.picked.clear(); re(); } });

  // ----- draw shifts and choose dates -----
  const a = W.apply, errors = errorList(), acked = new Set(), warned = new Set();
  const conflictBox = h('div', { class: 'gate bad', role: 'alert', hidden: true }), clearBox = h('div', { class: 'stack tight' }), summary = h('p', { class: 'hint', role: 'status' });
  const conflictsNow = () => shiftConflicts(office, W.draft.map(toBlock), applicableDates(a), a.clear);
  const pairs = (list_) => list_.flatMap((c) => c.dates.map((d) => `${c.role}|${d}`));
  const describe = (list_) => h('ul', {}, list_.map((c) => h('li', {}, h('strong', {}, `${roleName(c.role)}: `), dateRuns(c.dates), c.assignments ? ` (${c.assignments} team or staff assignment${c.assignments === 1 ? '' : 's'} on replaced shifts will be removed)` : '')));
  let open = false;
  function warnOverwrite(conflicts, onContinue) {
    open = true;
    const m = modal('Previously defined shifts will be overwritten', h('div', { class: 'stack' }, h('p', {}, 'These roles already have different shifts on these dates:'), describe(conflicts),
      h('p', { class: 'hint' }, 'Cancel to go back and change the dates or the shifts. Booked visits are not cancelled.'),
      h('div', { class: 'actions' }, btn('Continue', () => { pairs(conflicts).forEach((p) => acked.add(p)); m.close(); onContinue?.(); }, 'primary'), btn('Cancel', () => m.close(), 'secondary'))), { onClose: () => { open = false; } });
  }
  function refresh() {
    for (const [role] of SHIFT_ROLES) if (W.draft.some((s) => s.role === role)) a.clear.delete(role);
    const undrawn = SHIFT_ROLES.filter(([role]) => !W.draft.some((s) => s.role === role));
    clearBox.replaceChildren(...(undrawn.length ? [h('p', { class: 'hint' }, 'Roles with nothing drawn keep their existing shifts unless you check a box.'), h('div', { class: 'checks row' }, undrawn.map(([role, label]) => { const c = check(`Clear ${label} shifts`, a.clear.has(role), (on) => { on ? a.clear.add(role) : a.clear.delete(role); refresh(); }); c.querySelector('input').dataset.clear = role; return c; }))] : []));
    const dates = applicableDates(a);
    summary.textContent = dates.length ? `Applies to ${dates.length} date${dates.length === 1 ? '' : 's'}, ${shortDate(dates[0])}${dates.length > 1 ? ` through ${shortDate(dates.at(-1))}` : ''}.` : 'No dates chosen yet.';
    picker.draw();
    const conflicts = conflictsNow();
    conflictBox.hidden = !conflicts.length;
    conflictBox.replaceChildren(...(conflicts.length ? [h('p', {}, 'Saving will overwrite previously defined shifts:'), describe(conflicts)] : []));
    const unseen = pairs(conflicts).filter((p) => !warned.has(p));
    pairs(conflicts).forEach((p) => warned.add(p));
    if (unseen.length && !open) warnOverwrite(conflicts);
  }
  const picker = datePicker((d) => { if (a.mode === 'list') a.list.has(d) ? a.list.delete(d) : a.list.add(d); else { a.start = d; startIn.querySelector('input').value = d; checkUntil(); } refresh(); picker.el.querySelector(`[data-date="${d}"]`)?.focus(); });
  const startIn = field({ label: 'Start date', name: 'sh_start', type: 'date', value: a.start, mic: false });
  const untilIn = field({ label: 'Repeat until', name: 'sh_end', type: 'date', value: a.until, mic: false });
  const si = startIn.querySelector('input'), ui = untilIn.querySelector('input');
  si.min = ui.min = ymd(new Date()); si.max = ui.max = lastSchedulable();
  const dateRule = (v) => (v && v < ymd(new Date()) ? 'Choose today or a later date.' : v && v > lastSchedulable() ? 'Schedules can be set up to two years ahead.' : '');
  const checkUntil = () => { setWarning(si, dateRule(a.start)); setWarning(ui, dateRule(a.until) || (a.until && a.start && a.until < a.start ? 'The end date is before the start date.' : '')); };
  si.addEventListener('change', () => { a.start = si.value; if (a.start) a.month = a.start.slice(0, 7); checkUntil(); refresh(); });
  ui.addEventListener('change', () => { a.until = ui.value; checkUntil(); refresh(); });
  const every = field({ label: 'Every', name: 'sh_every', options: [1, 2, 3, 4].map((n) => [n, n === 1 ? 'week' : `${n} weeks`]), value: a.every, mic: false, chars: 9, onInput: (e) => { a.every = Number(e.target.value); refresh(); } });
  const weekdays = h('fieldset', { class: 'areas' }, h('legend', {}, 'Days of the week'), h('div', { class: 'checks row' }, WEEKDAYS.map((l, i) => { const c = check(l, a.days.has(i), (on) => { on ? a.days.add(i) : a.days.delete(i); refresh(); }); c.querySelector('input').dataset.weekday = i; return c; })));
  const listNote = h('p', { class: 'hint' }, 'Click each date on the calendar to add or remove it.');
  const show = () => { startIn.hidden = a.mode === 'list'; untilIn.hidden = !['daily', 'weekdays'].includes(a.mode); weekdays.hidden = every.hidden = a.mode !== 'weekdays'; listNote.hidden = a.mode !== 'list'; };
  const mode = field({ label: 'Repeat', name: 'sh_mode', options: [['once', 'This date only'], ['daily', 'Every day until'], ['weekdays', 'Selected days of the week until'], ['list', 'A list of specific dates']], value: a.mode, mic: false, chars: 32, onInput: (e) => { a.mode = e.target.value; show(); refresh(); } });
  show();
  const save = async () => {
    const dates = applicableDates(a), blocks = W.draft.map(toBlock), clear = [...a.clear], bad = [];
    if (!blocks.length && !clear.length) bad.push('Draw at least one shift, or check a box to clear a role');
    if (!dates.length) bad.push(a.mode === 'list' ? 'Choose at least one date' : a.mode === 'once' ? 'Choose a start date from today onward' : a.mode === 'daily' ? 'Choose a start date and a later end date' : 'Choose a start date, an end date and at least one day of the week');
    if (!showErrors(errors, bad)) return;
    const conflicts = conflictsNow();
    if (pairs(conflicts).some((p) => !acked.has(p))) return warnOverwrite(conflicts, save);
    const r = await actions.saveShifts(office, blocks, dates, clear);
    if (r.error) return showErrors(errors, [r.error]);
    toast(`Shifts saved for ${r.days} date${r.days === 1 ? '' : 's'}${r.removed ? `. ${r.removed} assignment${r.removed === 1 ? '' : 's'} removed` : ''}`);
    W.date = dates[0]; W.apply = freshDates(); re();
  };
  const define = card('Define shift hours', h('div', { class: 'stack' },
    h('p', { class: 'hint' }, 'Draw a shift by dragging down a column, by Shift+clicking its first and last box, or by clicking a box, using the up and down arrows and pressing Enter. Click the first or last box of a shift to lengthen or shorten it. Click inside a shift and press Delete, or double-click it, to remove it. On a touch screen, tap the first box and then the last. On-call shifts may overlap regular shifts.'),
    shiftCalendar({ shifts: W.draft, onChange: refresh })));
  const dates = card('Dates the shifts apply to', h('div', { class: 'stack' }, h('div', { class: 'applygrid' }, picker.el, h('div', { class: 'stack' }, h('div', { class: 'fgrid' }, mode, startIn, untilIn, every), weekdays, listNote, summary)),
    clearBox, conflictBox, errors, h('div', { class: 'actions' }, btn('Save shifts', save, 'primary', { 'data-primary': '' }))));

  // ----- put teams and staff on a shift -----
  const today = ymd(new Date()), open_ = list.filter((s) => shiftDates(s.shift_id).some((d) => d >= today));
  const shift = open_.find((s) => s.shift_id === W.shift) || open_[0];
  const people = !shift ? [] : shift.shift_role === 'field_team' ? fieldTeams(office).map((t) => [t.service_team_id, `${t.name} (${fullName(t.guide_id)} + ${fullName(t.veterinarian_id)})`]) : staffWithRole(shift.shift_role, office).map((e) => [e.employee_id, fullName(e.employee_id)]);
  const upcoming = shift ? shiftDates(shift.shift_id).filter((d) => d >= today) : [];
  const from = W.from || upcoming[0] || today, until = W.until && W.until >= from ? W.until : upcoming.at(-1) || from;
  const fromIn = field({ label: 'From', name: 'sh_from', type: 'date', value: from, mic: false }), thruIn = field({ label: 'Through', name: 'sh_until', type: 'date', value: until, mic: false });
  for (const [el, key] of [[fromIn, 'from'], [thruIn, 'until']]) { const i = el.querySelector('input'); i.min = today; i.max = lastSchedulable(); i.addEventListener('change', () => { W[key] = i.value; setWarning(i, i.value > lastSchedulable() ? 'Schedules can be set up to two years ahead.' : ''); }); }
  const errors2 = errorList();
  let assign;
  const run = async (remove) => {
    const x = val(assign, 'sh_from'), y = val(assign, 'sh_until'), ids = people.map(([id]) => id).filter((id) => W.picked.has(id)), bad = [];
    if (!ids.length) bad.push('Choose who to schedule'); if (!x || !y || y < x) bad.push('Choose a date range that ends on or after the start'); if (y > lastSchedulable()) bad.push('Schedules can be set up to two years ahead');
    if (!showErrors(errors2, bad)) return;
    const r = await actions.scheduleShift(shift.shift_id, ids, x, y, W.days, remove); toast(`${r.n} shift date${r.n === 1 ? '' : 's'} ${remove ? 'removed' : 'added'}`); re();
  };
  const label = (s) => { const next = shiftDates(s.shift_id).filter((d) => d >= today); return `${roleName(s.shift_role)}: ${shiftHours(s)} (${next.length} date${next.length === 1 ? '' : 's'} from ${shortDate(next[0])})`; };
  assign = !shift ? empty('No shifts are defined yet. Draw them above first.') : h('div', { class: 'intake' },
    h('div', { class: 'fgrid' }, field({ label: 'Shift', name: 'sh_pick', options: open_.map((s) => [s.shift_id, label(s)]), value: shift.shift_id, mic: false, chars: 52, onInput: (e) => { W.shift = e.target.value; W.from = W.until = ''; W.picked.clear(); re(); } }), fromIn, thruIn,
      field({ label: 'Days', name: 'sh_days', options: DAY_PATTERNS, value: W.days, mic: false, chars: 26, onInput: (e) => { W.days = e.target.value; } })),
    h('div', { class: 'checks row' }, people.map(([id, name]) => check(name, W.picked.has(id), (on) => { on ? W.picked.add(id) : W.picked.delete(id); }))),
    people.length ? null : empty('No one at this office has this role yet.'), errors2,
    h('div', { class: 'actions' }, btn('Add to shift', () => run(false), 'secondary'), btn('Remove from shift', () => run(true), 'secondary')));

  // ----- who is on each shift on one day -----
  const day = field({ label: 'Show date', name: 'sh_day', type: 'date', value: W.date, mic: false });
  const di = day.querySelector('input'); di.addEventListener('change', () => { if (di.value) { W.date = di.value; re(); } });
  const who = (s) => TB.rows('sched.shift_assignment').filter((x) => x.shift_id === s.shift_id && x.service_date === W.date).map((x) => {
    const name = x.service_team_id ? TB.find('sched.service_team', x.service_team_id)?.name : fullName(x.employee_id);
    if (s.is_on_call || (s.shift_role !== 'field_team' && s.shift_role !== 'aftercare')) return name;
    const load = shiftLoad(s, W.date, x.service_team_id || x.employee_id); return `${name} (${load.booked} of about ${load.capacity} visits)`;
  }).sort().join(', ');
  const onDay = shiftsOn(office, W.date);
  const roster = card(`Shifts on ${dayText(W.date)}`, h('div', {}, day, onDay.length ? onDay.map((s) => kv(`${roleName(s.shift_role)}, ${shiftHours(s)}`, who(s) || 'No one scheduled')) : empty('No shifts are defined for this date.')));

  const page = h('div', { class: 'stack' }, officeSel, define, dates, card('Schedule teams and staff', assign), roster);
  // Fill in the date section without opening a warning for work carried over from another visit to this window.
  shiftConflicts(office, W.draft.map(toBlock), applicableDates(a), a.clear).forEach((c) => c.dates.forEach((d) => warned.add(`${c.role}|${d}`)));
  refresh();
  return page;
}
