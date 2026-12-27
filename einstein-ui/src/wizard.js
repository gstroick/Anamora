// Guided intake for the Care Coordinator: seven windows that follow the Intake Desktop Procedure and capture the 102 data requirements.
import { h, pretty, money } from './util.js';
import { field, check, btn, kv, chip, radios, liveWarnings, setWarning } from './ui.js';
import * as TB from './tables.js';
import { db, getCase, actions, toast, guidedValues } from './store.js';
import { phoneRows, addressBlock, repeater, vetPicker, weightGuard } from './intakeform.js';
import { caseDetails } from './view.js';
import { EMAIL_TOPICS, SMS_TOPICS, WEIGHT_UNITS, DURATIONS, ymd, kgToLbs, addMinutes, timeText, formatPhone, toE164 } from './capture.js';
import { WINDOWS, POINTS, byCode, CLASS_LABEL, EXCEPTIONS, RFS_CHECKS } from './intake-spec.js';
import { openItems, CHECKS, visitAddress } from './intake-logic.js';
import { fieldTeams, defaultOffice, bookingProblems, TRAVEL_CHOICES, TRAVEL_DEFAULT, fullName, lastSchedulable } from './availability.js';
import { QUOTE_CATALOG, quoteTotals } from './domain.js';
import { caseRate } from './taxrates.js';

const S = { window: {} };   // last window shown per case, kept while moving between screens
const val = (el, n) => (el.querySelector(`[name="${n}"]`) || {}).value || '';
const MEMORIALS = ['Standard urn', 'Paw print keepsake', 'Fur clipping', 'Nose print'];

function draftOf(caseId) {
  const r = TB.one('casework.intake_data_point', { case_id: caseId, point_code: 'INTAKE.DRAFT' });
  try { return r ? JSON.parse(r.value_text) : {}; } catch { return {}; }
}

export function guidedIntake(ctx) {
  const c = ctx.id ? getCase(ctx.id) : null, D = c ? caseDetails(c.caseId) : null, draft = c ? draftOf(c.caseId) : {};
  const answers = { D73: 'phone', ...(draft.answers || {}) };
  if (D) { // values recorded elsewhere (cases opened before the guided intake, or edited since) take priority
    Object.assign(answers, { D50: D.client.accommodations || answers.D50, D72: D.case.inquiry_source || answers.D72, D16: answers.D16 || D.reason, D49: D.case.authorizer_name || answers.D49 });
  }
  const pet = D && D.pet ? D.pet : {};
  const breedRows = D && D.pet ? TB.where('party.patient_breed', { patient_id: pet.patient_id }).sort((a, b) => b.is_primary - a.is_primary) : [];
  const a0 = (a, fallback) => (a && a.line1 ? { line1: a.line1, line2: a.line2_apt_suite || '', city: a.city, state: a.state_code, zip: a.zip5 } : fallback);
  const sameAddr = draft.serviceSame !== undefined ? draft.serviceSame : D ? D.serviceSameAsHome || !D.service : true;
  const wrap = (...k) => h('div', { class: 'fgrid' }, ...k);

  // ---- one control per data requirement ----
  const point = (code) => {
    const p = byCode[code], v = answers[code] || '';
    const opts = Array.isArray(p.input) ? p.input : null;
    const f = field({ label: p.title, name: 'pt_' + code, value: v, options: opts, rows: p.input === 'area' ? 2 : undefined, type: p.input === 'money' ? 'number' : 'text', step: p.input === 'money' ? '0.01' : undefined, min: p.input === 'money' ? 0 : undefined, inputmode: p.input === 'money' ? 'decimal' : undefined,
      hint: p.desc, full: p.input === 'area', mic: p.input !== 'money' });
    if (p.input === 'money') f.querySelector('input').dataset.check = 'money';
    f.classList.add('cls-' + p.cls); f.querySelector('label').append(h('span', { class: 'tag' }, CLASS_LABEL[p.cls]));
    return f;
  };
  const tagged = (el, code) => { const p = byCode[code], l = el.querySelector('label'); el.classList.add('cls-' + p.cls); if (l) l.append(h('span', { class: 'tag' }, CLASS_LABEL[p.cls])); return el; };
  const auto = (code) => h('div', { class: 'auto', 'data-auto': code }, h('span', {}, byCode[code].title), h('strong', {}, 'Not yet available'), h('small', {}, byCode[code].src === 'S' || byCode[code].cls === 'D' ? 'Calculated' : 'Recorded automatically'));
  const enhanced = (...codes) => h('details', { class: 'enh' }, h('summary', {}, 'Gather when welcomed (optional)'), wrap(codes.map(point)));
  const ownBox = (code, ...kids) => h('div', { class: 'own cls-' + byCode[code].cls }, h('h5', {}, byCode[code].title, h('span', { class: 'tag' }, CLASS_LABEL[byCode[code].cls])), ...kids);

  // ---- composed controls ----
  const first = field({ label: 'Primary contact first name', name: 'first_name', value: D ? D.client.first_name : '', required: true, chars: 16 });
  const last = field({ label: 'Primary contact last name', name: 'last_name', value: D ? D.client.last_name : '', required: true, chars: 18 });
  const email = field({ label: 'Email', name: 'email', type: 'email', value: D ? D.client.email || draft.email || '' : '', mic: false, chars: 30 });
  const phones = phoneRows(D ? D.phones : []);
  const prefs = {}; if (D) for (const r of TB.where('party.client_comm_pref', { client_id: D.case.client_id })) prefs[r.channel + r.topic] = r.opted_in;
  const consent = [['email', EMAIL_TOPICS, 'Email'], ['sms', SMS_TOPICS, 'Text message']].map(([ch, list, name]) => h('div', {}, h('h4', {}, name), list.map(([k, l]) => { const x = check(`${name}: ${l}`, D ? !!prefs[ch + k] : false, () => {}); x.querySelector('input').name = `pref_${ch}_${k}`; return x; })));
  const reps = repeater(D ? D.reps : []);
  const referring = vetPicker('Referring veterinarian', D ? D.case.referring_veterinarian_id : null, { initialClinicId: D ? D.case.referring_clinic_id : null });
  const primary = vetPicker('Primary veterinarian', pet.primary_veterinarian_id || null, { initialClinicId: pet.regular_clinic_id || null });
  const sameRef = check('The primary veterinarian also referred this family', draft.referring_same !== undefined ? draft.referring_same : D ? D.referringSame && !!D.case.referring_clinic_id : false, () => {});

  const petName = field({ label: 'Pet name', name: 'pet_name', value: pet.name || draft.pet_name || '', chars: 16 });
  const species = field({ label: 'Species', name: 'species', value: pet.species_code || draft.species || '', options: [['', 'Select dog or cat'], ['canine', 'Dog'], ['feline', 'Cat']], mic: false, chars: 12 });
  const sex = field({ label: 'Sex', name: 'sex', value: pet.sex_code || draft.sex || '', options: [['', 'Not recorded'], ['female', 'Female'], ['male', 'Male']], mic: false, chars: 10 });
  const breedOpts = (sp) => [['', sp ? 'Unknown' : 'Choose species first'], ...TB.rows('ref.breed').filter((b) => b.species_code === sp && !b.is_unknown && b.is_active !== false).sort((a, b) => a.name.localeCompare(b.name)).map((b) => [b.breed_id, b.name])];
  const known = (id) => { const b = id && TB.find('ref.breed', id); return b && !b.is_unknown ? id : ''; };
  const speciesSel = species.querySelector('select');
  const mkBreed = (name, label, value) => tagged(field({ label, name, options: breedOpts(speciesSel.value), value, mic: false, chars: 26 }), 'D11');
  let b1 = mkBreed('breed1', 'Breed', known(breedRows[0]?.breed_id || draft.breed1)), b2 = mkBreed('breed2', 'Mixed with (second breed)', known(breedRows[1]?.breed_id || draft.breed2));
  speciesSel.addEventListener('change', () => { const n1 = mkBreed('breed1', 'Breed', ''), n2 = mkBreed('breed2', 'Mixed with (second breed)', ''); b1.replaceWith(n1); b2.replaceWith(n2); b1 = n1; b2 = n2; });
  const weight = field({ label: 'Weight', name: 'weight', type: 'number', inputmode: 'decimal', step: '0.1', min: 0, value: pet.weight_kg != null ? String(kgToLbs(pet.weight_kg)) : draft.weight || '', chars: 6 });
  const unit = field({ label: 'Weight unit', name: 'weight_unit', options: WEIGHT_UNITS, value: 'lbs', mic: false, chars: 3 });
  const basis = radios('wz-basis', 'Weight is', [['actual', 'Actual'], ['estimated', 'Estimated']], pet.weight_basis || draft.weight_basis || 'estimated');
  const age = field({ label: 'Age in years (approximate)', name: 'age_years', type: 'number', inputmode: 'decimal', step: '0.5', min: 0, value: pet.age_years_est != null ? pet.age_years_est : draft.age_years || '', chars: 4 });
  const behavior = field({ label: 'Behavior', name: 'behavior', rows: 2, value: pet.behavior_history || draft.behavior || '', full: true, hint: byCode.D18.desc });

  const home = addressBlock('home', a0(D && D.home, draft.home), { title: 'Home', notes: false });
  const service = addressBlock('service', a0(D && !D.serviceSameAsHome && D.service, draft.service), { title: 'Service', notes: false });
  const svcWrap = h('div', { hidden: sameAddr }, h('p', { class: 'hint' }, 'Where the visit would take place.'), service.el);
  const same = check('The visit would take place at the home address', sameAddr, (on) => { svcWrap.hidden = on; });

  const memos = draft.memorials || [];
  const memorials = h('div', { class: 'checks' }, MEMORIALS.map((m) => { const x = check(m, memos.includes(m), () => {}); x.querySelector('input').dataset.memorial = m; return x; }));
  const prefDate = field({ label: 'Preferred date', name: 'pref_date', type: 'date', value: draft.pref_date || '', mic: false });
  const prefTime = field({ label: 'Preferred time (optional)', name: 'pref_time', type: 'time', value: draft.pref_time || '', mic: false });
  const teams = fieldTeams(defaultOffice());
  const appt = c && c.appt ? c.appt : null;
  const teamSel = field({ label: 'Field team', name: 'team_id', options: [['', 'Not assigned'], ...teams.map((t) => [t.service_team_id, t.name])], value: appt ? appt.row.service_team_id : draft.team_id || (D ? D.case.preferred_service_team_id || '' : ''), mic: false, chars: 20 });
  const visitDate = field({ label: 'Visit date', name: 'visit_date', type: 'date', value: appt ? ymd(new Date(appt.row.window_start)) : draft.visit_date || '', mic: false });
  const visitTime = field({ label: 'Arrival window starts', name: 'visit_time', type: 'time', value: appt ? new Date(appt.row.window_start).toTimeString().slice(0, 5) : draft.visit_time || '', mic: false });
  const duration = field({ label: 'Visit length', name: 'duration', options: DURATIONS.map((x) => [x, `${x} minutes`]), value: appt ? appt.row.duration_minutes : draft.duration || 60, mic: false });
  const travel = field({ label: 'Travel time to client', name: 'travel', options: TRAVEL_CHOICES.map((x) => [x, `${x} minutes`]), value: appt ? appt.row.travel_minutes ?? TRAVEL_DEFAULT : draft.travel ?? TRAVEL_DEFAULT, mic: false });
  const book = check(appt ? 'This visit is on the team schedule' : 'The family accepted: book this visit on the team schedule', !!appt, () => {}, !!appt);
  const teamNote = h('p', { class: 'warn', role: 'alert', hidden: true });
  const emergency = check('Emergency visit (book at any time, inside or outside shifts)', appt ? !!appt.row.is_emergency : !!draft.emergency, () => {}, !!appt);
  emergency.querySelector('input').dataset.emergency = '1';
  let dropped = '';   // why the last chosen team was removed from the list
  for (const x of [visitDate, prefDate]) { const i = x.querySelector('input'); i.min = ymd(new Date()); i.max = lastSchedulable(); i.dataset.check = 'date'; }

  const support = field({ label: 'Extra support (change the calculated value)', name: 'support_override', value: draft.support_override || '', chars: 44 });
  const nextAction = field({ label: 'Next action', name: 'next_action', value: draft.next_action || (c ? c.next : 'Call the family back'), chars: 40 });
  const owner = tagged(field({ label: 'Task owner', name: 'task_owner', options: TB.rows('hr.employee').filter((e) => e.is_active !== false).map((e) => [e.employee_id, fullName(e.employee_id)]).sort((x, y) => x[1].localeCompare(y[1])), value: draft.task_owner || TB.one('hr.employee_role', { role: 'care_coordinator' })?.employee_id, mic: false, chars: 24 }), 'D79');
  const due = tagged(field({ label: 'Due time', name: 'task_due', type: 'datetime-local', value: draft.task_due || '', mic: false }), 'D80');
  const exception = field({ label: 'Exception', name: 'exception', options: [['', 'None'], ...EXCEPTIONS.map((x) => [x, x])], value: '', mic: false, chars: 46 });
  const excNote = field({ label: 'What happened and the decision needed', name: 'exception_note', rows: 2, full: true });
  const rfs = RFS_CHECKS.map(([k, l]) => { const x = check(l, !!(draft.rfs || {})[k], () => {}); x.querySelector('input').dataset.rfs = k; return x; });
  const acceptedBy = field({ label: 'Accepted by (Care Operations)', name: 'accepted_by', value: draft.accepted_by || '', chars: 28 });
  const logContact = check('Record this conversation in the contact log when saving', !c, () => {});

  // ---- live panels ----
  const searchIn = field({ label: 'Find an existing case', name: 'case_search', placeholder: 'Phone, family name or pet', chars: 30 }), found = h('ul', { class: 'found' });
  searchIn.querySelector('input').addEventListener('input', (e) => {
    e.stopPropagation(); const q = e.target.value.trim().toLowerCase(), digits = q.replace(/\D/g, '');
    const hits = q.length < 2 ? [] : db.cases.filter((x) => `${x.client} ${x.patient.name}`.toLowerCase().includes(q) || (digits.length >= 4 && x.phone.replace(/\D/g, '').includes(digits))).slice(0, 5);
    found.replaceChildren(...hits.map((x) => h('li', {}, `${x.patient.name} · ${x.client} · ${x.id} `, btn('Open this case', () => ctx.go('new', { id: x.id }), 'ghost'))), ...(q.length >= 2 && !hits.length ? [h('li', { class: 'hint' }, 'No matching case. Continue with a new one.')] : []));
  });
  const quoteBox = h('div', { class: 'totals' }), readBack = h('div', {}), brief = h('p', { class: 'brief' }), openBox = h('ul', { class: 'found' });

  // ---- windows ----
  const step = (i, j, ...kids) => h('section', { class: 'step' }, h('h4', {}, `§${WINDOWS[i].steps[j][0]} ${WINDOWS[i].steps[j][1]}`), h('p', { class: 'guide' }, WINDOWS[i].steps[j][2]), ...kids);
  const panes = [
    [step(0, 0, searchIn, found, wrap(auto('D71'), point('D72'), point('D73'), point('D29'), auto('D74')), ownBox('D28', referring.el), enhanced('E18')),
      step(0, 1, wrap(tagged(first, 'D01'), tagged(last, 'D01'), point('D02')), ownBox('D03', phones.el), wrap(tagged(email, 'D04'), point('D05'), point('D07')), ownBox('D08', h('p', { class: 'hint' }, 'Check only the messages the family agrees to receive.'), h('div', { class: 'two' }, consent)), h('details', {}, h('summary', {}, 'Authorized representatives'), reps.el),
        wrap(tagged(petName, 'D09'), tagged(species, 'D10'), auto('D77'), auto('D76')), logContact, enhanced('E02', 'E12'))],
    [step(1, 0, wrap(point('D16'), point('D37'), point('D39'), point('D34'), point('D15'), point('D31')), ownBox('D27', primary.el, sameRef), enhanced('E05')),
      step(1, 1, wrap(point('D36'), point('D06'), point('D49'), point('D48')), enhanced('E16'))],
    [step(2, 0, ownBox('D20', home.el, same, svcWrap), wrap(point('D22'), point('D23'), point('D24'), point('D26'), point('D25')), ownBox('D14', wrap(weight, unit, h('div', { class: 'field wb' }, basis.el))), wrap(b1, b2, tagged(age, 'D12'), tagged(sex, 'D13')), wrap(point('D17'), tagged(behavior, 'D18'), point('D19'), point('D30'), point('D32'), point('D33'))),
      step(2, 1, h('p', { class: 'hint' }, 'Let the family name the open question and choose the pace.'), enhanced('E01', 'E03', 'E04', 'E06', 'E07', 'E19'))],
    [step(3, 0, wrap(point('D51'), point('D53'), point('D54'), point('D55')), ownBox('D56', memorials), wrap(point('D57'), point('D45'), point('D46'), point('D47'), point('D50')), enhanced('E08', 'E09', 'E10', 'E11', 'E13', 'E14', 'E15')),
      step(3, 1, wrap(auto('D21'), point('D35'), tagged(prefDate, 'D38'), prefTime, point('D40'), tagged(teamSel, 'D43')), emergency, teamNote, wrap(auto('D44'), support, auto('D52'), point('D58')))],
    [step(4, 0, quoteBox, wrap(auto('D59'), auto('D60'), auto('D61'), point('D62'), point('D63'), auto('D65'), point('D66'), point('D67'), point('D68'), point('D69'), point('D70'))),
      step(4, 1, wrap(tagged(visitDate, 'D41'), tagged(visitTime, 'D42'), duration, travel, point('D64')), book)],
    [step(5, 0, readBack, wrap(point('D82')), enhanced('E17')),
      step(5, 1, wrap(auto('D75'), nextAction, owner, due), h('h5', {}, 'Open items'), openBox, auto('D78'), wrap(point('D81')))],
    [step(6, 0, h('div', { class: 'checks' }, rfs), wrap(acceptedBy, auto('D83')), h('h5', {}, 'Verbal handoff'), brief)],
  ];
  const windows = panes.map((p, i) => h('div', { class: 'wpane', 'data-window': i + 1, hidden: true }, h('h3', { tabIndex: -1 }, `${i + 1}. ${WINDOWS[i].title}`), ...p, h('p', { class: 'before' }, h('strong', {}, 'Before you move on: '), WINDOWS[i].before)));
  const excPane = h('details', { class: 'excbox' }, h('summary', {}, 'Exceptions: when the usual sequence changes'), h('p', { class: 'hint' }, 'Pause the commitment, record the facts and name who will decide. Saving adds a blocking task to the case.'), wrap(exception, excNote));

  const nav = h('ol', { class: 'wnav' }, WINDOWS.map((w, i) => h('li', {}, h('button', { type: 'button', onClick: () => show(i) }, h('b', {}, String(i + 1)), h('span', {}, w.title), h('small', {})))));
  const progress = h('p', { class: 'progress', 'aria-live': 'polite' }), errors = h('ul', { class: 'errors', role: 'alert' });
  const back = btn('Back', () => show(cur - 1), 'ghost'), next = btn('Next window', () => show(cur + 1), 'secondary');
  const saveBtn = h('button', { type: 'submit', class: 'btn primary', 'data-primary': '' }, c ? 'Save' : 'Save case');
  const done = btn('Complete intake', () => submit(true), 'secondary');
  const el = h('form', { class: 'intake wizard', noValidate: true, onSubmit: (e) => { e.preventDefault(); submit(false); } }, nav, progress, windows, excPane, errors, h('div', { class: 'actions wfoot' }, back, next, h('div', { class: 'grow' }), saveBtn, done));
  const confirmWeight = weightGuard(el, () => ({ weight: val(el, 'weight'), weight_unit: val(el, 'weight_unit'), weight_basis: basis.get(), breed1: val(el, 'breed1'), breed2: val(el, 'breed2'), species: val(el, 'species') }));
  liveWarnings(el);

  let cur = Math.min(S.window[ctx.id || 'new'] || 0, WINDOWS.length - 1);
  function show(i) {
    cur = Math.max(0, Math.min(WINDOWS.length - 1, i)); S.window[ctx.id || 'new'] = cur;
    windows.forEach((w, k) => (w.hidden = k !== cur));
    nav.querySelectorAll('button').forEach((b, k) => { b.classList.toggle('on', k === cur); k === cur ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
    back.disabled = cur === 0; next.disabled = cur === WINDOWS.length - 1; refresh();
    if (el.isConnected) windows[cur].querySelector('h3').focus();
  }
  function collect() {
    const ans = { ...answers }; for (const p of POINTS) { const x = el.querySelector(`[name="pt_${p.code}"]`); if (x) ans[p.code] = x.value.trim(); }
    if (CHECKS.money(ans.D66 || '')) ans.D66 = '';
    for (const k of Object.keys(ans)) if (CHECKS.card(ans[k])) ans[k] = '';
    const comm = { email: {}, sms: {} }; for (const [ch, list] of [['email', EMAIL_TOPICS], ['sms', SMS_TOPICS]]) for (const [k] of list) comm[ch][k] = el.querySelector(`[name=pref_${ch}_${k}]`).checked;
    const rfsState = Object.fromEntries(Array.from(el.querySelectorAll('[data-rfs]')).map((x) => [x.dataset.rfs, x.checked]));
    return { answers: ans, first_name: val(el, 'first_name'), last_name: val(el, 'last_name'), email: val(el, 'email'), phones: phones.get(), comm, reps: reps.get(), primary_vet: primary.get(), referring_same: sameRef.querySelector('input').checked, referring_vet: sameRef.querySelector('input').checked ? null : referring.get(),
      pet_name: val(el, 'pet_name'), species: val(el, 'species'), sex: val(el, 'sex'), breed1: val(el, 'breed1'), breed2: val(el, 'breed2'), weight: val(el, 'weight'), weight_unit: val(el, 'weight_unit'), weight_basis: basis.get(), age_years: val(el, 'age_years'), behavior: CHECKS.card(val(el, 'behavior')) ? '' : val(el, 'behavior'),
      home: home.get(), serviceSame: same.querySelector('input').checked, service: service.get(), memorials: Array.from(el.querySelectorAll('[data-memorial]')).filter((x) => x.checked).map((x) => x.dataset.memorial),
      pref_date: val(el, 'pref_date'), pref_time: val(el, 'pref_time'), team_id: val(el, 'team_id'), visit_date: val(el, 'visit_date'), visit_time: val(el, 'visit_time'), duration: Number(val(el, 'duration')) || 60, travel: Number(val(el, 'travel') || TRAVEL_DEFAULT), emergency: emergency.querySelector('input').checked, book: book.querySelector('input').checked, support_override: val(el, 'support_override'),
      next_action: val(el, 'next_action'), task_owner: val(el, 'task_owner'), task_due: val(el, 'task_due'), exception: val(el, 'exception'), exception_note: val(el, 'exception_note'), rfs: rfsState, accepted_by: val(el, 'accepted_by'), log_contact: logContact.querySelector('input').checked,
      rfsFlags: RFS_CHECKS.filter(([k]) => rfsState[k]).flatMap(([, , flags]) => flags) };
  }
  /** Values the screen calculates: price, primary veterinarian names, readiness sign-off. */
  function extrasFor(d) {
    const a = d.answers, ids = [a.D51 === 'euthanasia' ? 'visit' : null, ['cremation_private', 'cremation_communal'].includes(a.D53) ? a.D53 : null, d.memorials.includes('Standard urn') ? 'urn_standard' : null, d.memorials.includes('Paw print keepsake') ? 'paw_print' : null].filter(Boolean);
    const vis = visitAddress(d), rate = caseRate({ address: `${vis.line1 || ''}, ${vis.city || ''}`, taxJ: c ? c.taxJ : null }).total, t = quoteTotals(ids, false, rate);
    const items = (f) => QUOTE_CATALOG.filter((i) => ids.includes(i.id) && f(i)).map((i) => `${i.label} ${money(i.cents)}`).join(', ');
    const x = { quoteIds: ids, totals: t };
    if (ids.length) Object.assign(x, { total: `${money(t.total)} including ${money(t.tax)} sales tax`, mandatory: items((i) => i.id === 'visit') || 'None selected', options: items((i) => i.id !== 'visit') || 'No optional items', due: money(Math.max(0, t.total - Math.round(Number(a.D66 || 0) * 100))) });
    const beside = (s) => el.querySelector(`[name="${s}_text"]`);
    const vetName = (v, title) => { if (!v) return ''; const clinic = Array.from(el.querySelectorAll('[role=combobox]')).find((x) => x.closest('.field').querySelector('label').textContent.startsWith(title)); const sel = v.id && TB.find('party.veterinarian', v.id); return [sel ? `Dr. ${sel.first_name} ${sel.last_name}` : [v.first_name, v.last_name].filter(Boolean).join(' '), clinic ? clinic.value : ''].filter(Boolean).join(', '); };
    Object.assign(x, { primaryVet: vetName(d.primary_vet, 'Primary'), referringVet: vetName(d.referring_vet, 'Referring') });
    const b = [d.breed1, d.breed2].filter(Boolean).map((id) => TB.find('ref.breed', id)?.name).filter(Boolean).join(' / '); if (b) x.breed = b;
    if (d.visit_date && d.visit_time) x.windowEnd = timeText(addMinutes(new Date(`${d.visit_date}T${d.visit_time}`).toISOString(), d.duration));
    const ready = RFS_CHECKS.every(([k]) => d.rfs[k]) && d.accepted_by.trim() && !openItems(guidedValues(d, c, x)).length;
    if (ready) x.rfs = `Ready for Service. Accepted by ${d.accepted_by.trim()}; approved by ${fullName(TB.one('hr.employee_role', { role: 'care_coordinator' })?.employee_id)} on ${new Date().toLocaleString()}`;
    return x;
  }
  function refresh() {
    const d = collect(), x = extrasFor(d), v = guidedValues(d, c, x), open = openItems(v);
    el.querySelectorAll('[data-auto]').forEach((n) => { n.querySelector('strong').textContent = v[n.dataset.auto] || (n.dataset.auto === 'D71' || n.dataset.auto === 'D76' ? 'Assigned when the case is saved' : 'Not yet available'); });
    progress.textContent = `${17 - open.length} of 17 critical items recorded${c ? ` · case ${c.id}` : ''}`;
    nav.querySelectorAll('button').forEach((b, k) => { const n = open.filter((p) => p.w === k + 1).length; b.querySelector('small').textContent = n ? `${n} critical open` : ''; });
    openBox.replaceChildren(...open.map((p) => h('li', {}, btn(`${p.title} (window ${p.w})`, () => show(p.w - 1), 'ghost'))), ...(open.length ? [] : [h('li', { class: 'hint' }, 'No critical items open.')]));
    quoteBox.replaceChildren(x.quoteIds.length ? h('div', {}, QUOTE_CATALOG.filter((i) => x.quoteIds.includes(i.id)).map((i) => kv(i.label, money(i.cents))), kv('Sales tax', money(x.totals.tax)), kv('Total', money(x.totals.total))) : h('p', { class: 'hint' }, 'Choose the core service, aftercare and memorials in window 4 to build the price.'));
    readBack.replaceChildren(h('h5', {}, 'Read back to the family'), ...[['Pet', v.D09], ['Day-of contact', [v.D01, v.D03].filter(Boolean).join(', ')], ['Service address', v.D20], ['Date and arrival window', [v.D41, v.D42].filter(Boolean).join(', ')], ['Service', v.D51], ['Aftercare', v.D53], ['Agreed price', v.D59], ['Payment received', v.D66 || 'None yet']].map(([k, t]) => kv(k, t || 'Not recorded')));
    brief.textContent = `${v.D09 || '[Pet]'} is ${v.D41 ? `scheduled for ${v.D41} ${v.D42}` : 'not yet scheduled'} at ${v.D20 || '[address]'}. Call ${v.D01 || '[contact]'} ${v.D03}. What matters most to the family: ${v.E06 || v.E05 || '[priority]'}. Clinical and handling: ${[v.D16, v.D18, v.D44].filter(Boolean).join('; ') || '[summary]'}. Access and transport: ${[v.D23, v.D52].filter(Boolean).join('; ') || '[details]'}. Aftercare: ${v.D53 || '[choice]'}. Remaining: ${d.next_action || '[task]'}${d.task_due ? ' by ' + new Date(d.task_due).toLocaleString() : ''}. Can you accept the case?`;
    // immediate availability warning for the chosen team and time
    const day = d.visit_date || d.pref_date, time = d.visit_time || d.pref_time;
    const sel = teamSel.querySelector('select'), s = !appt && day && time ? new Date(`${day}T${time}`).toISOString() : null;
    const problems = (id) => (s ? bookingProblems(id, s, addMinutes(s, d.duration), { emergency: d.emergency, travel: d.travel }) : []);
    const free = teams.filter((t) => !problems(t.service_team_id).length), chosen = sel.value;
    if (chosen && !appt && problems(chosen).length) dropped = `${teams.find((t) => t.service_team_id === chosen)?.name} is not available then: ${problems(chosen).join('; ')}. Only available teams are listed.`;
    else if (chosen) dropped = '';
    sel.replaceChildren(new Option(free.length ? 'Not assigned' : 'No team is available then', ''), ...free.map((t) => new Option(t.name, t.service_team_id)));
    sel.value = free.some((t) => t.service_team_id === chosen) ? chosen : '';
    const msg = s ? dropped || (free.length ? '' : 'No field team is available then. Choose another date or time.') : '';
    teamNote.hidden = !msg; teamNote.textContent = msg;
    setWarning(visitTime.querySelector('input'), msg);
    if (x.quoteIds.length === 0) setWarning(el.querySelector('[name=pt_D66]'), '');
  }
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.check === 'date') setWarning(t, t.value && t.value < ymd(new Date()) ? 'This date is in the past.' : t.value > lastSchedulable() ? 'Visits can be scheduled up to two years ahead.' : '');
    if (t.name === 'pt_D21' || /_city$|_line1$/.test(t.name || '')) { refresh(); const cov = el.querySelector('[data-auto=D21] strong').textContent; const city = el.querySelector(`[name="${same.querySelector('input').checked ? 'home' : 'service'}_city"]`); if (city && city.value) setWarning(city, cov.startsWith('Not verified') ? 'This address is outside the recorded service areas. Confirm coverage with Operations.' : ''); return; }
    refresh();
  });
  async function submit(complete) {
    const d = collect(); errors.replaceChildren();
    const say = (list) => { errors.replaceChildren(...list.map((x) => h('li', {}, x))); errors.scrollIntoView({ block: 'center' }); };
    const bad = [];
    for (const r of d.phones) if (CHECKS.phone(r.number)) bad.push(`Phone number "${r.number}" is not a valid US number`);
    if (CHECKS.email(d.email)) bad.push('Email address is not valid');
    for (const [n, a] of [['Home', d.home], ['Service', d.serviceSame ? {} : d.service]]) { if (CHECKS.zip(a.zip || '')) bad.push(`${n} ZIP code must be five digits`); if (CHECKS.state(a.state || '')) bad.push(`${n} state must be two letters`); }
    if (complete) for (const p of openItems(guidedValues(d, c, extrasFor(d)))) bad.push(`Critical item still open: ${p.title} (window ${p.w})`);
    if (bad.length) return say(bad);
    if (val(el, 'weight') && !(await confirmWeight())) return show(2);
    const r = await actions.saveGuided(d, { caseId: c ? c.caseId : null, extras: extrasFor(d) });
    if (r.error) return say([r.error]);
    delete S.window.new; S.window[r.id] = complete ? 0 : cur;
    if (r.bookingError) toast(`Case saved. Visit not booked: ${r.bookingError}`, 'bad'); else toast(complete ? `Intake complete for ${r.id}` : `Case ${r.id} saved`);
    ctx.go(complete ? 'case' : 'new', { id: r.id });
  }
  show(cur);
  return el;
}
