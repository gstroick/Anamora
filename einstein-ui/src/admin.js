// Operations windows: Anamora offices, staff profiles, field teams and the staff schedule.
import { h } from './util.js';
import { field, check, btn, card, chip, empty, kv, liveWarnings, setWarning } from './ui.js';
import * as TB from './tables.js';
import { actions, toast } from './store.js';
import { phoneRows } from './intakeform.js';
import { calendarPopup } from './schedule.js';
import { dayGrid, legend, scheduleColumns, roleFilter } from './grid.js';
import { STATUSES, STAFF_ROLES, fullName, rolesOf, fieldTeams, officeAreas, defaultOffice, dayMap, personSlot, staffWithRole, isFieldStaff, shiftLoad, SHIFT_ROLES, DAY_PATTERNS, shiftsFor, runsOn, lastSchedulable, weeklyDates, statusLabel } from './availability.js';
import { ymd, addDays, parseYmd, toE164, formatPhone, dayText } from './capture.js';

const val = (el, n) => (el.querySelector(`[name="${n}"]`) || {}).value || '';
const wrap = (...k) => h('div', { class: 'fgrid' }, ...k);
const offices = () => TB.rows('hr.office').filter((o) => o.is_active !== false);
const officeOptions = () => offices().map((o) => [o.office_id, o.name]);
const S = { office: '', staff: '', team: '' };      // record being edited on each window ('new' for a blank form)
const errorList = () => h('ul', { class: 'errors', role: 'alert' });
const showErrors = (ul, list) => { ul.replaceChildren(...list.map((x) => h('li', {}, x))); if (list.length) ul.scrollIntoView({ block: 'center' }); return list.length === 0; };
/** Warn immediately when a field fails a rule, and again when the form is saved. */
const watch = (el, name, rule) => { const i = el.querySelector(`[name="${name}"]`); i.addEventListener('change', () => setWarning(i, rule(i.value))); return i; };
const requiredRule = (label) => (v) => (String(v).trim() ? '' : `${label} is required.`);

function chooser({ title, items, current, onPick, addLabel }) {
  return card(title, h('div', {}, items.length ? h('ul', { class: 'records' }, items.map((x) => h('li', { class: x.id === current ? 'on' : '' }, h('div', {}, h('strong', {}, x.title), h('span', { class: 'sub' }, x.sub)), btn('Edit', () => onPick(x.id), 'ghost', { 'aria-label': `Edit ${x.title}` })))) : empty('Nothing recorded yet.'),
    h('div', { class: 'actions' }, btn(addLabel, () => onPick('new'), 'secondary'))));
}

// ---------- Anamora office ----------
export function officeScreen(ctx) {
  const id = S.office || defaultOffice() || 'new', o = id !== 'new' ? TB.find('hr.office', id) || {} : {};
  const pick = (x) => { S.office = x; ctx.go('office'); };
  const areas = o.office_id ? officeAreas(o.office_id).map((a) => ({ kind: a.kind, name: a.name, state_code: a.state_code })) : [];
  const host = h('div', { class: 'repeat' }), blankArea = () => ({ kind: 'county', name: '', state_code: 'MN' });
  let list = [...areas, blankArea()];
  const sync = () => { list = Array.from(host.querySelectorAll('.arow')).map((r) => ({ kind: val(r, 'area_kind'), name: val(r, 'area_name'), state_code: val(r, 'area_state') })); };
  const draw = () => {
    const add = btn('Add another service area', () => { sync(); list.push(blankArea()); draw(); host.querySelectorAll('[name=area_name]')[list.length - 1].focus(); }, 'secondary');
    add.disabled = list.some((a) => !a.name.trim());
    host.replaceChildren(...list.map((a, i) => h('div', { class: 'arow fgrid' }, field({ label: `Area ${i + 1} type`, name: 'area_kind', options: [['county', 'County'], ['city', 'City'], ['neighborhood', 'Neighborhood']], value: a.kind, mic: false, chars: 14 }), field({ label: `Area ${i + 1} name`, name: 'area_name', value: a.name, chars: 24 }), field({ label: `Area ${i + 1} state`, name: 'area_state', value: a.state_code, mic: false, chars: 9 }),
      a.name.trim() ? btn('Remove', () => { sync(); list.splice(i, 1); if (!list.some((x) => !x.name.trim())) list.push(blankArea()); draw(); }, 'ghost', { 'aria-label': `Remove area ${a.name}` }) : null)), h('div', { class: 'actions' }, add));
    host.addEventListener('input', () => { sync(); add.disabled = list.some((a) => !a.name.trim()); });
  };
  draw();
  const errors = errorList();
  const form = h('form', { class: 'intake', noValidate: true, onSubmit: async (e) => {
    e.preventDefault(); sync();
    const d = Object.fromEntries(['name', 'street_address', 'suite', 'city', 'state_code', 'zip5', 'phone'].map((n) => [n, val(form, 'of_' + n)]));
    const used = list.filter((a) => a.name.trim()), bad = [];
    for (const [k, l] of [['name', 'Office name'], ['street_address', 'Street address'], ['city', 'City'], ['state_code', 'State'], ['zip5', 'ZIP code'], ['phone', 'Office phone']]) if (!d[k].trim()) bad.push(`${l} is required`);
    if (d.zip5 && !/^\d{5}$/.test(d.zip5.trim())) bad.push('ZIP code must be five digits');
    if (d.state_code && !/^[A-Za-z]{2}$/.test(d.state_code.trim())) bad.push('State must be two letters');
    if (d.phone && !toE164(d.phone)) bad.push('Office phone is not a valid US number');
    if (dup(d.name)) bad.push('Another office already uses this name');
    if (!used.length) bad.push('Add at least one service area');
    if (!showErrors(errors, bad)) return;
    const r = await actions.saveOffice(o.office_id || null, d, used); S.office = r.id; toast('Office saved'); ctx.go('office');
  } },
    wrap(field({ label: 'Office name', name: 'of_name', value: o.name || '', required: true, chars: 24 }), field({ label: 'Office phone number', name: 'of_phone', type: 'tel', inputmode: 'tel', value: formatPhone(o.phone_e164) || '', required: true, mic: false, chars: 16 })),
    wrap(field({ label: 'Street address', name: 'of_street_address', value: o.street_address || '', required: true, chars: 28 }), field({ label: 'Suite', name: 'of_suite', value: o.suite || '', mic: false, chars: 8 }), field({ label: 'City', name: 'of_city', value: o.city || '', required: true, chars: 16 }), field({ label: 'State', name: 'of_state_code', value: o.state_code || 'MN', required: true, mic: false, chars: 3 }), field({ label: 'ZIP code', name: 'of_zip5', value: o.zip5 || '', required: true, inputmode: 'numeric', mic: false, chars: 6 })),
    h('h4', {}, 'Geographic service areas'), h('p', { class: 'hint' }, 'Counties, cities and neighborhoods this office supports.'), host, errors, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary', 'data-primary': '' }, 'Save office')));
  const dup = (n) => offices().some((x) => x.office_id !== o.office_id && x.name.toLowerCase() === String(n).trim().toLowerCase());
  liveWarnings(form);
  watch(form, 'of_name', (v) => (dup(v) ? 'Another office already uses this name.' : requiredRule('Office name')(v)));
  return h('div', { class: 'stack' }, chooser({ title: 'Offices', items: offices().map((x) => ({ id: x.office_id, title: x.name, sub: `${x.street_address}, ${x.city}, ${x.state_code} ${x.zip5} · ${formatPhone(x.phone_e164)}` })), current: o.office_id, onPick: pick, addLabel: 'Add an office' }),
    card(o.office_id ? `Edit ${o.name}` : 'New office', form));
}

// ---------- staff profile ----------
const CREDENTIALS = [['DVM', 'DVM, Doctor of Veterinary Medicine'], ['VMD', 'VMD, Veterinary Medical Doctor'], ['LVT', 'LVT, Licensed Veterinary Technician'], ['RVT', 'RVT, Registered Veterinary Technician'], ['CVT', 'CVT, Certified Veterinary Technician']];
export function staffScreen(ctx) {
  const id = S.staff || 'new', e = id !== 'new' ? TB.find('hr.employee', id) || {} : {};
  const pick = (x) => { S.staff = x; ctx.go('staff'); };
  const held = e.employee_id ? rolesOf(e.employee_id) : [];
  const phones = phoneRows(e.employee_id ? TB.where('hr.employee_phone', { employee_id: e.employee_id }).map((p) => ({ text: formatPhone(p.phone_e164), label: p.label, is_primary: p.is_primary })) : [], { label: 'staff phone' });
  const dea = e.employee_id ? TB.one('hr.dea_registration', { employee_id: e.employee_id }) : null;
  const blankLic = () => ({ credential: 'DVM', state_code: '' });
  let lic = [...(e.employee_id ? TB.where('hr.vet_licensure', { employee_id: e.employee_id }).map((l) => ({ credential: l.credential, state_code: l.state_code })) : []), blankLic()];
  const licHost = h('div', { class: 'repeat' });
  const syncLic = () => { lic = Array.from(licHost.querySelectorAll('.lrow')).map((r) => ({ credential: val(r, 'lic_cred'), state_code: val(r, 'lic_state') })); };
  const drawLic = () => {
    const add = btn('Add another licensure', () => { syncLic(); lic.push(blankLic()); drawLic(); licHost.querySelectorAll('[name=lic_state]')[lic.length - 1].focus(); }, 'secondary');
    add.disabled = lic.some((l) => !l.state_code.trim());
    licHost.replaceChildren(...lic.map((l, i) => h('div', { class: 'lrow fgrid' }, field({ label: `Licensure ${i + 1} credential`, name: 'lic_cred', options: CREDENTIALS, value: l.credential, mic: false, chars: 36 }), field({ label: `Licensure ${i + 1} state`, name: 'lic_state', value: l.state_code, mic: false, placeholder: 'MN', chars: 4 }),
      l.state_code.trim() ? btn('Remove', () => { syncLic(); lic.splice(i, 1); if (!lic.some((x) => !x.state_code.trim())) lic.push(blankLic()); drawLic(); }, 'ghost', { 'aria-label': `Remove licensure ${i + 1}` }) : null)), h('div', { class: 'actions' }, add));
    licHost.addEventListener('input', () => { syncLic(); add.disabled = lic.some((x) => !x.state_code.trim()); });
  };
  drawLic();
  const deaNum = field({ label: 'DEA control number', name: 'st_dea', value: dea ? dea.control_number : '', mic: false, chars: 20 });
  const deaWrap = h('div', { hidden: !dea }, deaNum);
  const hasDea = check('Holds a DEA license', !!dea, (on) => { deaWrap.hidden = !on; setWarning(deaNum.querySelector('input'), on && !deaNum.querySelector('input').value.trim() ? 'Enter the DEA control number.' : ''); });
  const vetBox = h('fieldset', { class: 'sect', hidden: !held.includes('veterinarian') }, h('legend', {}, 'Veterinarian licensure'), h('p', { class: 'hint' }, 'Record each credential with every state in which it is licensed.'), licHost, hasDea, deaWrap);
  const roles = h('div', { class: 'checks row' }, STAFF_ROLES.map(([k, l]) => { const c = check(l, held.includes(k), (on) => { if (k === 'veterinarian') vetBox.hidden = !on; }); c.querySelector('input').dataset.role = k; return c; }));
  const errors = errorList();
  const dupEmail = (v) => TB.rows('hr.employee').some((x) => x.employee_id !== e.employee_id && x.email.toLowerCase() === String(v).trim().toLowerCase());
  const f = (label, name, value, chars, extra = {}) => field({ label, name: 'st_' + name, value: value || '', chars, ...extra });
  const form = h('form', { class: 'intake', noValidate: true, onSubmit: async (ev) => {
    ev.preventDefault(); syncLic();
    const d = Object.fromEntries(['first_name', 'last_name', 'street_address', 'apt_suite', 'city', 'state_code', 'zip5', 'personal_email', 'email', 'office_id'].map((n) => [n, val(form, 'st_' + n)]));
    d.phones = phones.get(); d.roles = Array.from(roles.querySelectorAll('input:checked')).map((x) => x.dataset.role);
    d.licensures = lic.filter((l) => l.state_code.trim()); d.has_dea = hasDea.querySelector('input').checked; d.dea_number = val(form, 'st_dea');
    const bad = [];
    for (const [k, l] of [['first_name', 'First name'], ['last_name', 'Last name'], ['email', 'Anamora email']]) if (!d[k].trim()) bad.push(`${l} is required`);
    for (const [k, l] of [['email', 'Anamora email'], ['personal_email', 'Personal email']]) if (d[k].trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d[k].trim())) bad.push(`${l} is not a valid email address`);
    if (dupEmail(d.email)) bad.push('Another staff member already uses this Anamora email');
    if (d.zip5.trim() && !/^\d{5}$/.test(d.zip5.trim())) bad.push('ZIP code must be five digits');
    if (d.state_code.trim() && !/^[A-Za-z]{2}$/.test(d.state_code.trim())) bad.push('State must be two letters');
    for (const p of d.phones) if (p.number.trim() && !toE164(p.number)) bad.push(`Phone number "${p.number}" is not a valid US number`);
    if (!d.roles.length && !held.length) bad.push('Select at least one role');
    if (d.roles.includes('veterinarian')) {
      for (const l of d.licensures) if (!/^[A-Za-z]{2}$/.test(l.state_code.trim())) bad.push(`${l.credential} licensure state must be two letters`);
      if (new Set(d.licensures.map((l) => l.credential + l.state_code.trim().toUpperCase())).size !== d.licensures.length) bad.push('The same credential and state is entered twice');
      if (d.has_dea && !d.dea_number.trim()) bad.push('Enter the DEA control number');
    }
    if (!showErrors(errors, bad)) return;
    const r = await actions.saveStaff(e.employee_id || null, d); S.staff = r.id; toast('Staff profile saved'); ctx.go('staff');
  } },
    wrap(f('First name', 'first_name', e.first_name, 16, { required: true }), f('Last name', 'last_name', e.last_name, 18, { required: true }), field({ label: 'Anamora office', name: 'st_office_id', options: officeOptions(), value: e.office_id || defaultOffice(), mic: false, chars: 18 })),
    wrap(f('Street address', 'street_address', e.street_address, 28), f('Apt or suite', 'apt_suite', e.apt_suite, 8, { mic: false }), f('City', 'city', e.city, 16), f('State', 'state_code', e.state_code || 'MN', 3, { mic: false }), f('ZIP code', 'zip5', e.zip5, 6, { inputmode: 'numeric', mic: false })),
    h('h4', {}, 'Phone numbers'), phones.el,
    wrap(f('Personal email', 'personal_email', e.personal_email, 30, { type: 'email', mic: false }), f('Anamora email', 'email', e.email, 30, { type: 'email', mic: false, required: true })),
    h('h4', {}, 'Roles'), roles, vetBox, errors, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary', 'data-primary': '' }, 'Save staff profile')));
  liveWarnings(form);
  for (const [n, l] of [['st_first_name', 'First name'], ['st_last_name', 'Last name']]) watch(form, n, requiredRule(l));
  watch(form, 'st_email', (v) => (dupEmail(v) ? 'Another staff member already uses this Anamora email.' : !v.trim() ? 'Anamora email is required.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com.'));
  const staff = TB.rows('hr.employee').filter((x) => x.is_active !== false).sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name));
  const roleNames = (x) => rolesOf(x).map((r) => (STAFF_ROLES.find(([k]) => k === r) || [])[1]).filter(Boolean).join(', ') || 'Management';
  return h('div', { class: 'stack' }, card(e.employee_id ? `Edit ${e.first_name} ${e.last_name}` : 'New staff profile', form),
    chooser({ title: 'Staff', items: staff.map((x) => ({ id: x.employee_id, title: `${x.first_name} ${x.last_name}`, sub: `${roleNames(x.employee_id)} · ${x.email}` })), current: e.employee_id, onPick: (x) => { pick(x); window.scrollTo({ top: 0 }); }, addLabel: 'Add a staff member' }));
}

// ---------- field teams ----------
export function fieldTeamScreen(ctx) {
  const id = S.team || 'new', t = id !== 'new' ? TB.find('sched.service_team', id) || {} : {};
  const pick = (x) => { S.team = x; ctx.go('teams'); window.scrollTo({ top: 0 }); };
  const chosen = new Set(t.service_team_id ? TB.where('sched.service_team_area', { service_team_id: t.service_team_id }).map((x) => x.area_id) : []);
  const officeSel = field({ label: 'Anamora office', name: 'tm_office', options: officeOptions(), value: t.office_id || defaultOffice(), mic: false, chars: 18 });
  const host = h('div', {});
  const draw = () => {
    const office = officeSel.querySelector('select').value;
    const people = (role) => [['', `Select a ${role === 'guide' ? 'Guide' : 'Veterinarian'}`], ...staffWithRole(role, office).map((p) => [p.employee_id, `${p.first_name} ${p.last_name}`])];
    const areas = officeAreas(office);
    host.replaceChildren(wrap(field({ label: 'Guide', name: 'tm_guide', options: people('guide'), value: t.guide_id || '', mic: false, chars: 24 }), field({ label: 'Veterinarian', name: 'tm_vet', options: people('veterinarian'), value: t.veterinarian_id || '', mic: false, chars: 24 })),
      h('h4', {}, 'Geographic service areas'), areas.length ? h('div', {}, ['county', 'city', 'neighborhood'].map((k) => { const l = areas.filter((a) => a.kind === k); return l.length ? h('fieldset', { class: 'areas' }, h('legend', {}, k === 'county' ? 'Counties' : k === 'city' ? 'Cities' : 'Neighborhoods'), h('div', { class: 'checks row' }, l.map((a) => { const c = check(a.name, chosen.has(a.area_id), (on) => { on ? chosen.add(a.area_id) : chosen.delete(a.area_id); }); c.querySelector('input').dataset.area = a.area_id; return c; }))) : null; })) : empty('Add service areas in the Anamora Office window first.'));
  };
  draw(); officeSel.querySelector('select').addEventListener('change', () => { chosen.clear(); draw(); });
  const name = field({ label: 'Field team name', name: 'tm_name', value: t.name || '', required: true, chars: 24 });
  const dupName = (v) => TB.rows('sched.service_team').some((x) => x.service_team_id !== t.service_team_id && x.name.toLowerCase() === String(v).trim().toLowerCase());
  const dupPair = (g, v) => g && v && TB.rows('sched.service_team').find((x) => x.service_team_id !== t.service_team_id && x.guide_id === g && x.veterinarian_id === v);
  const errors = errorList();
  const form = h('form', { class: 'intake', noValidate: true, onSubmit: async (e) => {
    e.preventDefault();
    const d = { name: val(form, 'tm_name'), office_id: val(form, 'tm_office'), guide_id: val(form, 'tm_guide'), veterinarian_id: val(form, 'tm_vet'), areas: Array.from(form.querySelectorAll('[data-area]:checked')).map((x) => x.dataset.area) };
    const bad = [];
    if (!d.name.trim()) bad.push('Field team name is required'); else if (dupName(d.name)) bad.push('Another field team already has this name');
    if (!d.guide_id) bad.push('Select one Guide'); if (!d.veterinarian_id) bad.push('Select one Veterinarian');
    if (d.guide_id && d.guide_id === d.veterinarian_id) bad.push('The Guide and Veterinarian must be different people');
    const p = dupPair(d.guide_id, d.veterinarian_id); if (p) bad.push(`This Guide and Veterinarian are already ${p.name}`);
    if (!d.areas.length) bad.push('Select at least one geographic service area');
    if (!showErrors(errors, bad)) return;
    const r = await actions.saveFieldTeam(t.service_team_id || null, d); S.team = r.id; toast('Field team saved'); ctx.go('teams');
  } }, wrap(name, officeSel), host, errors, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary', 'data-primary': '' }, 'Save field team')));
  watch(form, 'tm_name', (v) => (dupName(v) ? 'Another field team already has this name.' : requiredRule('Field team name')(v)));
  form.addEventListener('change', (e) => { const n = e.target.name; if (n !== 'tm_guide' && n !== 'tm_vet') return; const g = val(form, 'tm_guide'), v = val(form, 'tm_vet'), p = dupPair(g, v); setWarning(e.target, p ? `This Guide and Veterinarian are already ${p.name}.` : g && g === v ? 'The Guide and Veterinarian must be different people.' : ''); });
  const areaNames = (tid) => TB.where('sched.service_team_area', { service_team_id: tid }).map((x) => TB.find('hr.office_service_area', x.area_id)?.name).filter(Boolean).join(', ');
  return h('div', { class: 'stack' }, card(t.service_team_id ? `Edit ${t.name}` : 'New field team', form),
    chooser({ title: 'Field teams', items: fieldTeams().map((x) => ({ id: x.service_team_id, title: x.name, sub: `Guide ${fullName(x.guide_id)} · Veterinarian ${fullName(x.veterinarian_id)} · ${areaNames(x.service_team_id) || 'No service areas'}` })), current: t.service_team_id, onPick: pick, addLabel: 'Add a field team' }));
}

// ---------- staff schedule ----------
const V = { office: '', roles: new Set(), date: ymd(new Date()), selection: new Set(), repeat: 'once', until: '', key: '' };

export function staffScheduleScreen(ctx) {
  const office = V.office || defaultOffice(), re = () => ctx.go('staffschedule'), map = dayMap(V.date), past = V.date < ymd(new Date());
  const cols = scheduleColumns(office, V.roles, map, V.date);
  const key = [office, [...V.roles].sort().join(), V.date].join('|'); if (key !== V.key) { V.key = key; V.selection.clear(); }
  const officeSel = field({ label: 'Anamora office', name: 'sch_office', options: officeOptions(), value: office, mic: false, chars: 18, onInput: (e) => { V.office = e.target.value; re(); } });
  const go = (d) => { V.date = d > lastSchedulable() ? lastSchedulable() : d; if (d > lastSchedulable()) toast('Schedules can be set up to two years ahead', 'warn'); re(); };
  const dateIn = field({ label: 'Schedule date', name: 'sch_date', type: 'date', value: V.date, mic: false });
  const di = dateIn.querySelector('input'); di.max = lastSchedulable(); di.addEventListener('change', () => { if (di.value) go(di.value); });

  const count = h('strong', { 'aria-live': 'polite' }), note = h('p', { class: 'hint' }), buttons = STATUSES.map(([k, l]) => btn(l, () => apply(k), 'secondary', { 'data-status': k }));
  const clear = btn('Clear selection', () => { V.selection.clear(); V.key = ''; re(); }, 'ghost');
  const repeat = field({ label: 'Applies to', name: 'sch_repeat', options: [['once', 'This date only'], ['weekly', `Every ${parseYmd(V.date).toLocaleDateString([], { weekday: 'long' })} until`]], value: V.repeat, mic: false, onInput: (e) => { V.repeat = e.target.value; untilWrap.hidden = V.repeat !== 'weekly'; } });
  const until = field({ label: 'Repeat until', name: 'sch_until', type: 'date', value: V.until || addDays(V.date, 84), mic: false });
  const ui = until.querySelector('input'); ui.min = V.date; ui.max = lastSchedulable();
  ui.addEventListener('change', () => { V.until = ui.value; setWarning(ui, ui.value > lastSchedulable() ? 'Schedules can be set up to two years ahead.' : ui.value < V.date ? 'The end date is before the first date.' : ''); });
  const untilWrap = h('div', { hidden: V.repeat !== 'weekly' }, until);
  const picked = () => [...V.selection].map((k) => k.split(':').map(Number));
  function update() {
    const list = picked(); count.textContent = list.length ? `${list.length} time period${list.length > 1 ? 's' : ''} selected` : 'Select time periods in the grid';
    const fieldStaff = list.some(([c]) => cols[c]?.ids.some(isFieldStaff));
    buttons.forEach((b) => (b.disabled = !list.length || past || (fieldStaff && b.dataset.status === 'scheduled'))); clear.disabled = !list.length;
    bar.classList.toggle('active', list.length > 0);
    note.textContent = past ? 'Past dates are read only.' : fieldStaff ? 'Guides and veterinarians show as scheduled only when their field team is booked. A team selection updates both members.' : 'Click or drag to select. On a touch screen, tap each half hour.';
  }
  async function apply(status) {
    const dates = V.repeat === 'weekly' ? weeklyDates(V.date, ui.value) : [V.date];
    const byPerson = new Map(); for (const [c, i] of picked()) for (const pid of cols[c].ids) { if (!byPerson.has(pid)) byPerson.set(pid, new Set()); byPerson.get(pid).add(i); }
    const booked = [...byPerson].some(([pid, slots]) => dates.some((d) => { const m = d === V.date ? map : dayMap(d); return [...slots].some((i) => personSlot(m, pid, i)?.appt); }));
    V.selection.clear(); V.key = '';
    const groups = new Map(); for (const [pid, slots] of byPerson) { const k = [...slots].sort((a, b) => a - b).join(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(pid); }
    for (const [k, ids] of groups) await actions.setSchedule(ids, dates, k.split(',').map(Number), status);
    if (booked) toast('Some selected periods have booked appointments and stay scheduled. Reschedule those visits if needed.', 'warn');
    else toast(`${statusLabel(status)} saved for ${dates.length} date${dates.length > 1 ? 's' : ''}`);
  }
  const bar = h('div', { class: 'selbar' });
  const grid = dayGrid({ columns: cols, key: 'staff', selection: V.selection, onSelect: update, label: `Staff schedule for ${dayText(V.date)}` });
  update();
  bar.append(count, h('div', { class: 'actions' }, buttons, clear), wrap(repeat, untilWrap), note);
  const step = (n, mark, label) => btn(mark, () => go(addDays(V.date, n)), 'ghost', { 'aria-label': label });
  return h('div', { class: 'stack tight' },
    h('div', { class: 'schbar' }, officeSel, h('div', { class: 'datebar' }, step(-7, '«', 'One week earlier'), step(-1, '‹', 'One day earlier'), dateIn, step(1, '›', 'One day later'), step(7, '»', 'One week later')), btn('Calendar', () => calendarPopup(V.date, go), 'secondary'), h('h2', { class: 'curdate', 'aria-live': 'polite' }, dayText(V.date))),
    roleFilter(V.roles, re),
    grid,
    legend(),
    h('p', { class: 'hint' }, h('i', { class: 'swatch onduty', 'aria-hidden': 'true' }), ' A purple edge marks shift hours.'),
    bar);
}

// ---------- shifts ----------
const W = { office: '', edit: '', shift: '', from: '', until: '', days: 'daily', picked: new Set(), date: ymd(new Date()) };
const clock = (t) => new Date(2000, 0, 1, Number(t.slice(0, 2)), Number(t.slice(3, 5))).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const hours = (s) => `${clock(s.start_time)} to ${clock(s.end_time)}`;
const roleName = (k) => (SHIFT_ROLES.find(([v]) => v === k) || [k, k])[1];
export function shiftScreen(ctx) {
  const office = W.office || defaultOffice(), re = () => ctx.go('shifts'), list = shiftsFor(office);
  const officeSel = field({ label: 'Anamora office', name: 'sh_office', options: officeOptions(), value: office, mic: false, chars: 18, onInput: (e) => { W.office = e.target.value; W.edit = W.shift = ''; W.picked.clear(); re(); } });

  // define shifts
  const cur = list.find((s) => s.shift_id === W.edit) || {}, errors = errorList();
  const form = h('form', { class: 'intake', noValidate: true, onSubmit: async (e) => {
    e.preventDefault();
    const r = await actions.saveShift(cur.shift_id || null, { office_id: office, shift_role: val(form, 'sh_role'), name: val(form, 'sh_name'), start_time: val(form, 'sh_start'), end_time: val(form, 'sh_end'), day_pattern: val(form, 'sh_pattern') });
    if (r.error) return showErrors(errors, [r.error]);
    W.edit = ''; toast('Shift saved'); re();
  } },
    wrap(field({ label: 'Role', name: 'sh_role', options: SHIFT_ROLES, value: cur.shift_role || 'field_team', mic: false, chars: 20 }), field({ label: 'Shift name', name: 'sh_name', value: cur.name || '', chars: 16 }), field({ label: 'Starts', name: 'sh_start', type: 'time', value: (cur.start_time || '').slice(0, 5), mic: false }), field({ label: 'Ends', name: 'sh_end', type: 'time', value: (cur.end_time || '').slice(0, 5), mic: false }), field({ label: 'Runs', name: 'sh_pattern', options: DAY_PATTERNS, value: cur.day_pattern || 'daily', mic: false, chars: 24 })),
    errors, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary' }, cur.shift_id ? 'Save shift' : 'Add shift'), cur.shift_id ? btn('Remove shift', async () => { await actions.removeShift(cur.shift_id); W.edit = ''; toast('Shift removed'); re(); }, 'secondary') : null, cur.shift_id ? btn('Cancel', () => { W.edit = ''; re(); }, 'ghost') : null));
  watch(form, 'sh_end', (v) => (v && val(form, 'sh_start') && v <= val(form, 'sh_start') ? 'The end time must be after the start time.' : ''));
  const defs = card('Shifts by role', h('div', {}, h('ul', { class: 'records' }, list.map((s) => h('li', { class: s.shift_id === W.edit ? 'on' : '' }, h('div', {}, h('strong', {}, `${roleName(s.shift_role)}: ${s.name}`), h('span', { class: 'sub' }, `${hours(s)} · ${DAY_PATTERNS.find(([k]) => k === s.day_pattern)[1]}`)), btn('Edit', () => { W.edit = s.shift_id; re(); }, 'ghost', { 'aria-label': `Edit ${roleName(s.shift_role)} ${s.name}` })))), form));

  // put teams and staff on a shift
  const shift = list.find((s) => s.shift_id === W.shift) || list[0];
  const people = !shift ? [] : shift.shift_role === 'field_team' ? fieldTeams(office).map((t) => [t.service_team_id, `${t.name} (${fullName(t.guide_id)} + ${fullName(t.veterinarian_id)})`]) : staffWithRole(shift.shift_role, office).map((e) => [e.employee_id, fullName(e.employee_id)]);
  const from = W.from || ymd(new Date()), until = W.until || addDays(from, 27);
  const fromIn = field({ label: 'From', name: 'sh_from', type: 'date', value: from, mic: false }), untilIn = field({ label: 'Through', name: 'sh_until', type: 'date', value: until, mic: false });
  for (const [el, key] of [[fromIn, 'from'], [untilIn, 'until']]) { const i = el.querySelector('input'); i.min = ymd(new Date()); i.max = lastSchedulable(); i.addEventListener('change', () => { W[key] = i.value; setWarning(i, i.value > lastSchedulable() ? 'Schedules can be set up to two years ahead.' : ''); }); }
  const errors2 = errorList();
  const run = async (remove) => {
    const a = val(assign, 'sh_from'), b = val(assign, 'sh_until'), ids = people.map(([id]) => id).filter((id) => W.picked.has(id)), bad = [];
    if (!ids.length) bad.push('Choose who to schedule'); if (!a || !b || b < a) bad.push('Choose a date range that ends on or after the start'); if (b > lastSchedulable()) bad.push('Schedules can be set up to two years ahead');
    if (!showErrors(errors2, bad)) return;
    const r = await actions.scheduleShift(shift.shift_id, ids, a, b, W.days, remove); toast(`${r.n} shift date${r.n === 1 ? '' : 's'} ${remove ? 'removed' : 'added'}`); re();
  };
  const assign = h('div', { class: 'intake' },
    wrap(field({ label: 'Shift', name: 'sh_pick', options: list.map((s) => [s.shift_id, `${roleName(s.shift_role)}: ${s.name}, ${hours(s)}`]), value: shift ? shift.shift_id : '', mic: false, chars: 44, onInput: (e) => { W.shift = e.target.value; W.picked.clear(); re(); } }), fromIn, untilIn,
      field({ label: 'Days', name: 'sh_days', options: [['daily', 'Every day the shift runs'], ['mon_thu', 'Monday through Thursday']], value: W.days, mic: false, chars: 26, onInput: (e) => { W.days = e.target.value; } })),
    h('div', { class: 'checks row' }, people.map(([id, name]) => check(name, W.picked.has(id), (on) => { on ? W.picked.add(id) : W.picked.delete(id); }))),
    people.length ? null : empty('No one at this office has this role yet.'), errors2,
    h('div', { class: 'actions' }, btn('Add to shift', () => run(false), 'primary', { 'data-primary': '' }), btn('Remove from shift', () => run(true), 'secondary')));

  // who is on each shift on one day
  const day = field({ label: 'Show date', name: 'sh_day', type: 'date', value: W.date, mic: false });
  const di = day.querySelector('input'); di.addEventListener('change', () => { if (di.value) { W.date = di.value; re(); } });
  const who = (s) => TB.rows('sched.shift_assignment').filter((a) => a.shift_id === s.shift_id && a.service_date === W.date).map((a) => {
    const name = a.service_team_id ? TB.find('sched.service_team', a.service_team_id)?.name : fullName(a.employee_id);
    if (s.shift_role !== 'field_team' && s.shift_role !== 'aftercare') return name;
    const load = shiftLoad(s, W.date, a.service_team_id || a.employee_id); return `${name} (${load.booked} of about ${load.capacity} visits)`;
  }).sort().join(', ');
  const roster = card(`On shift ${dayText(W.date)}`, h('div', {}, day, list.map((s) => kv(`${roleName(s.shift_role)}, ${hours(s)}`, !runsOn(s.day_pattern, W.date) ? 'Shift does not run this day' : who(s) || 'No one scheduled'))));

  return h('div', { class: 'stack' }, officeSel, card('Schedule teams and staff', assign), roster, defs);
}
