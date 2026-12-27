// Client, address, phone, communication, representative, veterinarian and pet capture (Care Coordinator).
// Repeating entries show every saved entry plus exactly one blank entry, and a button adds another blank only when the last one is in use.
import { h } from './util.js';
import { field, check, btn, card, radios, modal, liveWarnings } from './ui.js';
import * as TB from './tables.js';
import { PHONE_LABELS, REP_ROLES, EMAIL_TOPICS, SMS_TOPICS, WEIGHT_UNITS, withOneBlank, isBlank, validateIntake, emptyAddress, kgToLbs, weightToKg, weightRangeCheck, ymd, formatPhone } from './capture.js';
import { caseDetails, petOf } from './view.js';

const val = (el, n) => (el.querySelector(`[name="${n}"]`) || {}).value || '';
const sec = (title, ...kids) => h('fieldset', { class: 'sect' }, h('legend', {}, title), ...kids);
const grid = (...k) => h('div', { class: 'fgrid' }, ...k);
let gid = 0;

/** Phone rows: number, identifier (Home/Mobile/Work/Other) and a Primary radio. */
export function phoneRows(saved, { label = 'phone' } = {}) {
  const group = `primary-${++gid}`; let list = withOneBlank(saved.map((p) => ({ number: p.text || p.number || '', label: p.label, primary: !!p.is_primary || !!p.primary })), () => ({ number: '', label: 'mobile', primary: false }));
  if (!list.some((r) => r.primary)) { const i = list.findIndex((r) => String(r.number).trim()); (list[i >= 0 ? i : 0]).primary = true; }
  const host = h('div', { class: 'repeat' }), add = btn(`Add another ${label} number`, () => { sync(); list.push({ number: '', label: 'mobile', primary: false }); draw(); const rr = host.querySelectorAll('.prow'); rr[rr.length - 1].querySelector('input[type=tel]').focus(); }, 'secondary');
  const draw = () => {
    host.replaceChildren(...list.map((r, i) => {
      const num = field({ label: `Phone number ${i + 1}`, name: 'ph_num', type: 'tel', inputmode: 'tel', value: r.number, mic: true, placeholder: '(612) 555-0100', chars: 16, onInput: () => update() });
      const lab = field({ label: `Phone ${i + 1} identifier`, name: 'ph_label', options: PHONE_LABELS, value: r.label, mic: false, chars: 6 });
      const rid = `${group}-${i}`;
      const pr = h('div', { class: 'radio primary' }, h('input', { type: 'radio', name: group, id: rid, checked: r.primary, 'data-i': i }), h('label', { for: rid }, 'Primary', h('span', { class: 'sr' }, ` phone ${i + 1}`)));
      const rm = String(r.number).trim() ? btn('Remove', () => { sync(); list.splice(i, 1); if (!list.length || !list.some((x) => !String(x.number).trim())) list.push({ number: '', label: 'mobile', primary: false }); if (!list.some((x) => x.primary)) list[0].primary = true; draw(); }, 'ghost', { 'aria-label': `Remove phone ${i + 1}` }) : null;
      return h('div', { class: 'prow' }, num, lab, pr, rm);
    }), h('div', { class: 'actions' }, add));
    update();
  };
  const sync = () => { const rowsEl = host.querySelectorAll('.prow'); list = Array.from(rowsEl).map((row) => ({ number: row.querySelector('[name=ph_num]').value, label: row.querySelector('[name=ph_label]').value, primary: row.querySelector('input[type=radio]').checked })); };
  const update = () => { sync(); const blank = list.some((r) => !String(r.number).trim()); add.disabled = blank; add.title = blank ? 'Fill in the empty phone entry first' : ''; };
  host.addEventListener('input', update); host.addEventListener('change', update); draw();
  return { el: host, get: () => { sync(); return list.map((r) => ({ ...r })); } };
}

export function addressBlock(name, a = {}, opts = {}) {
  const v = { ...emptyAddress(), ...a };
  const el = h('div', { class: 'addr', 'data-addr': name }, grid(
    field({ label: `${opts.title || name} street address`, name: `${name}_line1`, value: v.line1, required: opts.required, chars: 24, placeholder: '2214 Lyndale Ave S' }),
    field({ label: `${opts.title || name} suite or apartment`, name: `${name}_line2`, value: v.line2, chars: 7, mic: false }),
    field({ label: `${opts.title || name} city`, name: `${name}_city`, value: v.city, required: opts.required, chars: 13 }),
    field({ label: `${opts.title || name} state`, name: `${name}_state`, value: v.state, required: opts.required, mic: false, placeholder: 'MN', chars: 3 }),
    field({ label: `${opts.title || name} ZIP code`, name: `${name}_zip`, value: v.zip, required: opts.required, inputmode: 'numeric', mic: false, placeholder: '55405', chars: 6 })),
  opts.notes === false ? null : h('details', {}, h('summary', {}, 'Access and safety notes for the Guide'), grid(
    field({ label: `${opts.title || name} residence type`, chars: 14, mic: false, name: `${name}_residence_type`, options: [['', 'Not recorded'], ['house', 'House'], ['apartment', 'Apartment'], ['condo', 'Condo or townhome'], ['care_facility', 'Care facility'], ['other', 'Other']], value: a.residence_type || '' }),
    field({ label: `${opts.title || name} access obstacles`, name: `${name}_access_obstacles`, value: a.access_obstacles || '', placeholder: 'Stairs, gate code, parking', chars: 30 }),
    field({ label: `${opts.title || name} where the pet is resting`, name: `${name}_pet_location_notes`, value: a.pet_location_notes || '', chars: 30 }),
    field({ label: `${opts.title || name} safety notes`, name: `${name}_safety_notes`, value: a.safety_notes || '', hint: 'Other pets, hazards, anything the team should know before arriving', chars: 44 }))));
  return { el, get: () => ({ line1: val(el, `${name}_line1`), line2: val(el, `${name}_line2`), city: val(el, `${name}_city`), state: val(el, `${name}_state`), zip: val(el, `${name}_zip`),
    residence_type: val(el, `${name}_residence_type`), access_obstacles: val(el, `${name}_access_obstacles`), pet_location_notes: val(el, `${name}_pet_location_notes`), safety_notes: val(el, `${name}_safety_notes`) }) };
}

function repBlock(r, i) {
  const phones = phoneRows((r.phones || []).map((p) => ({ number: p.text, label: p.label, is_primary: p.is_primary })), { label: 'representative phone' });
  const el = h('div', { class: 'rep' }, h('h4', {}, r.first_name || r.last_name ? `Authorized representative: ${r.first_name} ${r.last_name}` : 'New authorized representative'),
    grid(field({ label: `Representative ${i + 1} first name`, name: 'rp_first', value: r.first_name || '', chars: 16 }), field({ label: `Representative ${i + 1} last name`, name: 'rp_last', value: r.last_name || '', chars: 18 }),
      field({ label: `Representative ${i + 1} email address`, name: 'rp_email', type: 'email', value: r.email || '', mic: false, chars: 28 }), field({ label: `Representative ${i + 1} role`, name: 'rp_role', options: REP_ROLES, value: r.role || 'representative', mic: false, chars: 12 })),
    phones.el, check(`Representative ${i + 1} is willing to receive SMS messages on their primary phone`, !!r.sms_ok, () => {}), field({ label: `Representative ${i + 1} notes`, name: 'rp_notes', rows: 2, value: r.notes || '', full: true }));
  el.querySelector('.check input').name = 'rp_sms';
  return { el, get: () => ({ first_name: val(el, 'rp_first'), last_name: val(el, 'rp_last'), email: val(el, 'rp_email'), role: val(el, 'rp_role'), notes: val(el, 'rp_notes'), sms_ok: el.querySelector('[name=rp_sms]').checked, phones: phones.get() }) };
}
export function repeater(saved) {
  let blocks = []; const host = h('div', { class: 'repeat' });
  const add = btn('Add another authorized representative', () => { push(); draw(); }, 'secondary');
  const push = () => blocks.push(repBlock({}, blocks.length));
  saved.forEach((r) => blocks.push(repBlock(r, blocks.length))); push();
  const used = () => { const l = blocks[blocks.length - 1]; if (!l) return false; const d = l.get(); return !!(d.first_name.trim() || d.last_name.trim()); };
  const draw = () => { host.replaceChildren(...blocks.map((b) => b.el), h('div', { class: 'actions' }, add)); upd(); };
  const upd = () => { const u = used(); add.disabled = !u; add.title = u ? '' : 'Fill in the empty representative first'; };
  host.addEventListener('input', upd); draw();
  return { el: host, get: () => blocks.map((b) => b.get()).filter((r) => r.first_name.trim() || r.last_name.trim() || r.phones.some((p) => String(p.number).trim())) };
}

/** Combo box: type to filter the list shown beneath the box, keep typing or pick an entry. Holds the chosen id in a hidden input. */
function combo({ label, name, getItems, value = '', onChange, chars = 40 }) {
  const id = `cb${++gid}`, lid = `${id}-list`; let selected = '', active = -1, shown = [];
  const input = h('input', { id, type: 'text', name: `${name}_text`, role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': lid, autocomplete: 'off', placeholder: 'Type a clinic name' });
  const hidden = h('input', { type: 'hidden', name, value: '' });
  const list = h('ul', { id: lid, class: 'combo-list', role: 'listbox', 'aria-label': label, hidden: true });
  const el = h('div', { class: 'field combo', style: { flex: `0 1 calc(${chars}ch + 30px)`, width: `min(100%, calc(${chars}ch + 30px))` } }, h('label', { for: id }, label), h('div', { class: 'ctl' }, input), list);
  const labelOf = (i) => (getItems().find((x) => x.id === i) || {}).label || '';
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const paint = () => { Array.from(list.children).forEach((li, i) => { li.classList.toggle('on', i === active); li.setAttribute('aria-selected', String(i === active)); if (i === active) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } }); };
  const open = () => {
    const q = input.value.trim().toLowerCase(), all = getItems();
    shown = all.filter((x) => x.id === '__new' || !q || x.label.toLowerCase().includes(q));
    list.replaceChildren(...shown.map((x, i) => h('li', { id: `${id}-o${i}`, role: 'option', class: x.id === '__new' ? 'new' : '', 'aria-selected': 'false', onMousedown: (e) => { e.preventDefault(); pick(x); } }, x.label)));
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); active = -1; paint();
  };
  const pick = (x) => { selected = x.id; hidden.value = x.id; input.value = x.label; close(); if (onChange) onChange(x.id); };
  const clear = () => { if (selected) { selected = ''; hidden.value = ''; if (onChange) onChange(''); } };
  input.addEventListener('input', () => { clear(); open(); });
  input.addEventListener('focus', open);
  input.addEventListener('blur', () => { const t = input.value.trim().toLowerCase(); if (!selected && t) { const ex = getItems().filter((x) => x.id !== '__new' && x.label.toLowerCase() === t); if (ex.length === 1) pick(ex[0]); } close(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) open(); active = Math.max(0, Math.min(shown.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))); if (active < 0) active = 0; paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (list.hidden) return; const x = shown[active >= 0 ? active : 0]; const first = shown.find((y) => y.id !== '__new'); if (active >= 0 || first) pick(active >= 0 ? x : first); }
    else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); close(); }
  });
  const set = (i) => { selected = i || ''; hidden.value = selected; input.value = selected ? labelOf(selected) : ''; };
  set(value);
  return { el: h('div', { class: 'combo-wrap' }, el, hidden), get value() { return selected; }, set, input };
}

export function vetPicker(title, initialVetId, { initialClinicId } = {}) {
  const iv = initialVetId && TB.find('party.veterinarian', initialVetId);
  const startClinic = (iv && iv.clinic_id) || initialClinicId || '';
  const clinicLabel = (c) => `${c.name}${c.city ? ' · ' + c.city : ''}${c.street_address ? ' · ' + c.street_address : ''}`;
  const clinicItems = () => [...TB.rows('party.referring_clinic').filter((c) => c.is_active !== false).sort((a, b) => a.name.localeCompare(b.name) || String(a.city).localeCompare(String(b.city))).map((c) => ({ id: c.clinic_id, label: clinicLabel(c) })), { id: '__new', label: 'Clinic not listed, add a new clinic' }];
  const vetOpts = (cid) => [['', cid ? 'Clinic only, no veterinarian named' : 'Select a veterinarian'], ...TB.rows('party.veterinarian').filter((v) => v.is_active !== false && (!cid || v.clinic_id === cid)).sort((a, b) => a.last_name.localeCompare(b.last_name)).map((v) => [v.veterinarian_id, ['Dr.', v.first_name, v.last_name].filter(Boolean).join(' ')])];
  let vetSel = field({ label: title, name: 'vet_sel', options: vetOpts(startClinic), value: initialVetId || '', mic: false, chars: 28 });
  const nc = h('div', { class: 'newvet', hidden: true }, h('h4', {}, `New clinic for ${title.toLowerCase()}`), grid(
    field({ label: `${title} new clinic name`, name: 'nc_name', chars: 30 }), field({ label: `${title} new clinic street address`, name: 'nc_street', chars: 28 }), field({ label: `${title} new clinic suite`, name: 'nc_suite', chars: 8, mic: false }),
    field({ label: `${title} new clinic city`, name: 'nc_city', chars: 16 }), field({ label: `${title} new clinic state`, name: 'nc_state', value: 'MN', mic: false, chars: 3 }), field({ label: `${title} new clinic zip code`, name: 'nc_zip', inputmode: 'numeric', mic: false, chars: 6 }), field({ label: `${title} new clinic phone`, name: 'nc_phone', type: 'tel', inputmode: 'tel', mic: false, chars: 16 })));
  const nf = h('div', { class: 'newvet', hidden: true }, h('h4', {}, `New ${title.toLowerCase()}`), grid(
    field({ label: `${title} new first name`, name: 'nv_first', chars: 14 }), field({ label: `${title} new last name`, name: 'nv_last', chars: 16 }), field({ label: 'Credentials', name: 'nv_cred', value: 'DVM', chars: 7, mic: false })));
  const sel = (f) => f.querySelector('select');
  const redrawVets = () => { const c = cb.value, n = field({ label: title, name: 'vet_sel', options: vetOpts(c === '__new' ? '' : c), value: '', mic: false, chars: 28 }); vetSel.replaceWith(n); vetSel = n; sel(n).addEventListener('change', onVet); };
  const onClinic = () => { nc.hidden = cb.value !== '__new'; redrawVets(); };
  const onVet = () => { const v = TB.find('party.veterinarian', sel(vetSel).value); if (v && v.clinic_id && cb.value !== v.clinic_id) { cb.set(v.clinic_id); nc.hidden = true; } };
  const cb = combo({ label: `${title}: clinic`, name: 'vet_clinic', getItems: clinicItems, value: startClinic, onChange: onClinic, chars: 44 });
  sel(vetSel).addEventListener('change', onVet);
  const toggle = btn('Add a new veterinarian', () => { nf.hidden = !nf.hidden; toggle.textContent = nf.hidden ? 'Add a new veterinarian' : 'Cancel new veterinarian'; if (!nf.hidden) nf.querySelector('input').focus(); }, 'ghost');
  const host = h('div', { class: 'vetpick' }, cb.el, h('div', { class: 'ctl-row' }, vetSel, toggle), nc, nf);
  const el = host;
  return { el, get: () => {
    const cv = cb.value, base = cv === '__new' ? { clinic_id: null, clinic_name: val(nc, 'nc_name'), clinic_street: val(nc, 'nc_street'), clinic_suite: val(nc, 'nc_suite'), clinic_city: val(nc, 'nc_city'), clinic_state: val(nc, 'nc_state'), clinic_zip: val(nc, 'nc_zip'), clinic_phone: val(nc, 'nc_phone') } : { clinic_id: cv || null };
    if (!nf.hidden && (val(nf, 'nv_first') || val(nf, 'nv_last'))) return { ...base, first_name: val(nf, 'nv_first'), last_name: val(nf, 'nv_last'), credentials: val(nf, 'nv_cred') };
    const id = sel(vetSel).value; if (id) return { id };
    return base.clinic_id || base.clinic_name ? base : null; } };
}

/** The pet section. Also used alone by the schedule's "new patient" popup. */
export function petSection(p = {}, { team = true } = {}) {
  const speciesOpts = TB.rows('ref.species').filter((s) => s.is_active !== false).sort((a, b) => a.sort_order - b.sort_order).map((s) => [s.species_code, s.label]);
  const sexOpts = TB.rows('ref.sex').filter((s) => s.is_active !== false).sort((a, b) => a.sort_order - b.sort_order).map((s) => [s.sex_code, s.label]);
  const unit = field({ label: 'Weight unit', name: 'weight_unit', options: WEIGHT_UNITS, value: 'lbs', mic: false, chars: 3 });
  const basis = radios(`wb-${++gid}`, 'Weight is', [['actual', 'Actual'], ['estimated', 'Estimated']], p.weight_basis || 'actual');
  const weightVal = p.weight_kg != null ? String(kgToLbs(p.weight_kg)) : '';
  const species = field({ label: 'Species', name: 'species', options: speciesOpts, value: p.species_code || speciesOpts[0][0], required: true, mic: false, chars: 5 });
  const breedOpts = (sp) => TB.rows('ref.breed').filter((b) => b.species_code === sp && b.is_active !== false).sort((a, b) => (b.is_unknown - a.is_unknown) || a.name.localeCompare(b.name)).map((b) => [b.breed_id, b.name]);
  const breeds = p.patient_id ? TB.where('party.patient_breed', { patient_id: p.patient_id }).sort((a, b) => b.is_primary - a.is_primary) : [];
  let b1 = field({ label: 'Breed', name: 'breed1', options: breedOpts(species.querySelector('select').value), value: breeds[0] ? breeds[0].breed_id : (breedOpts(species.querySelector('select').value)[0] || [])[0], mic: false, chars: 26 });
  let b2 = field({ label: 'Mixed with (second breed, optional)', name: 'breed2', options: [['', 'None'], ...breedOpts(species.querySelector('select').value)], value: breeds[1] ? breeds[1].breed_id : '', mic: false, chars: 26 });
  const redraw = () => { const sp = species.querySelector('select').value, n1 = field({ label: 'Breed', name: 'breed1', options: breedOpts(sp), value: breedOpts(sp)[0][0], mic: false, chars: 26 }), n2 = field({ label: 'Mixed with (second breed, optional)', name: 'breed2', options: [['', 'None'], ...breedOpts(sp)], value: '', mic: false, chars: 26 }); b1.replaceWith(n1); b2.replaceWith(n2); b1 = n1; b2 = n2; };
  species.querySelector('select').addEventListener('change', redraw);
  const ay = field({ label: 'Estimated age: years', name: 'age_years', type: 'number', inputmode: 'decimal', step: '0.5', min: 0, value: p.age_years_est != null ? p.age_years_est : '', mic: false, chars: 4 });
  const teamOpts = [['', 'No preference'], ...TB.options('sched.service_team')];
  const behaviorVal = [p.behavior_history, p.mobility_notes].filter(Boolean).join('\n');
  const el = sec('Pet', grid(
    field({ label: 'Pet name', name: 'pet_name', value: p.name || '', required: true, chars: 16 }), species,
    field({ label: 'Sex', name: 'sex', options: sexOpts, value: p.sex_code || sexOpts[0][0], required: true, mic: false, chars: 8 }),
    b1, b2, field({ label: 'Weight', name: 'weight', type: 'number', inputmode: 'decimal', step: '0.1', min: 0, value: weightVal, chars: 6 }), unit, h('div', { class: 'field wb' }, basis.el), ay,
    field({ label: 'Behavior history and mobility notes', name: 'behavior', rows: 2, value: behaviorVal, full: true, hint: 'Aggressive, Biting (last time and severity), or New people anxiety.' }),
    team ? field({ label: 'Preferred Anamora team', name: 'preferred_team', options: teamOpts, value: p.preferred_team || '', mic: false, hint: 'Only if the family has a preference', chars: 18 }) : null));
  const confirmWeight = weightGuard(el, () => ({ weight: val(el, 'weight'), weight_unit: val(el, 'weight_unit'), weight_basis: basis.get(), breed1: val(el, 'breed1'), breed2: val(el, 'breed2'), sex: val(el, 'sex'), species: val(el, 'species') }));
  return { el, confirmWeight, get: () => ({ pet_name: val(el, 'pet_name'), species: val(el, 'species'), sex: val(el, 'sex'), breed1: val(el, 'breed1'), breed2: val(el, 'breed2'), weight: val(el, 'weight'), weight_unit: val(el, 'weight_unit'), weight_basis: basis.get(),
    age_years: val(el, 'age_years'), behavior: val(el, 'behavior'), mobility: '', preferred_team: val(el, 'preferred_team') || null }) };
}

/** Warns as soon as a weight outside the breed range is entered. Returns a confirm function that resolves false when the user chooses to change it. */
export function weightGuard(el, getData) {
  let acked = '', asking = false;
  const confirmWeight = () => new Promise((resolve) => {
    const d = getData();
    const r = weightRangeCheck(d, TB.rows('ref.breed')); if (!r) return resolve(true);
    const key = [d.weight, d.weight_unit, d.breed1, d.breed2, d.species].join('|'); if (key === acked) return resolve(true);
    let done = false; const fin = (v) => { if (done) return; done = true; if (v) acked = key; asking = false; m.close(); resolve(v); };
    asking = true;
    const wi = el.querySelector('[name=weight]');
    const body = h('div', {}, h('p', {}, r.message), h('p', { class: 'hint' }, `Expected range for ${r.breedText}: ${r.rangeText}. Weights outside the range are allowed.`),
      h('div', { class: 'actions' }, btn('Change weight', () => { fin(false); wi.focus(); wi.select && wi.select(); }, 'primary'), btn('Continue without changing', () => fin(true), 'ghost')));
    const m = modal('Check the weight', body, { onClose: () => { if (!done) { done = true; asking = false; resolve(false); } } });
  });
  // Warn as soon as the weight, unit or breed is entered, not only when the case is created.
  el.addEventListener('change', (ev) => { const n = ev.target && ev.target.name; if (['weight', 'weight_unit', 'breed1', 'breed2'].includes(n) && !asking && val(el, 'weight')) confirmWeight(); });
  return confirmWeight;
}

/** Full intake form. `caseId` switches to edit mode. onSubmit(data) receives validated data. */
export function intakeForm({ caseId, onSubmit, submitLabel = 'Create case' }) {
  const D = caseId ? caseDetails(caseId) : null, cl = D ? D.client : {};
  const pet = D ? { ...D.pet, preferred_team: D.case.preferred_service_team_id } : {};
  const phones = phoneRows(D ? D.phones : []);
  const homeA = D && D.home ? D.home : {}, svcA = D && D.service && !D.serviceSameAsHome ? D.service : {};
  const mapA = (a) => (a && a.line1 ? { line1: a.line1, line2: a.line2_apt_suite || '', city: a.city, state: a.state_code, zip: a.zip5, residence_type: a.residence_type, access_obstacles: a.access_obstacles, pet_location_notes: a.pet_location_notes, safety_notes: a.safety_notes } : {});
  const home = addressBlock('home', mapA(homeA), { title: 'Home', required: true }), service = addressBlock('service', mapA(svcA), { title: 'Service' });
  const same = check('The service address is the same as the home address', D ? D.serviceSameAsHome || !D.service : true, (on) => { svcWrap.hidden = on; });
  const svcWrap = h('div', { hidden: D ? D.serviceSameAsHome || !D.service : true }, h('p', { class: 'hint' }, 'Where Anamora will perform the service.'), service.el);
  const allOn = (L) => Object.fromEntries(L.map(([k]) => [k, true])), prefs = D ? { email: {}, sms: {} } : { email: allOn(EMAIL_TOPICS), sms: allOn(SMS_TOPICS) };
  if (D) for (const r of TB.where('party.client_comm_pref', { client_id: D.case.client_id })) prefs[r.channel][r.topic] = r.opted_in;
  const chk = (ch, k, l) => { const c = check(`${ch === 'email' ? 'Email' : 'Text message'}: ${l}`, !!prefs[ch][k], () => {}); c.querySelector('input').name = `pref_${ch}_${k}`; return c; };
  const reps = repeater(D ? D.reps : []);
  const primary = vetPicker('Primary veterinarian', D && D.pet ? D.pet.primary_veterinarian_id : null, { initialClinicId: D && D.pet ? D.pet.regular_clinic_id : null });
  const sameRef = check('The primary veterinarian also referred this client to Anamora', D ? !(D.case.referring_veterinarian_id || D.case.referring_clinic_id) || D.referringSame : true, (on) => { refWrap.hidden = on; });
  const referring = vetPicker('Referring veterinarian', D ? D.case.referring_veterinarian_id : null, { initialClinicId: D ? D.case.referring_clinic_id : null });
  const refWrap = h('div', { hidden: D ? !(D.case.referring_veterinarian_id || D.case.referring_clinic_id) || D.referringSame ? true : false : true }, referring.el);
  if (D) refWrap.hidden = sameRef.querySelector('input').checked;
  const petS = petSection(pet);
  const errors = h('ul', { class: 'errors', role: 'alert' });
  const el = h('form', { class: 'intake', noValidate: true, onSubmit: async (e) => {
    e.preventDefault(); const data = collect(); const bad = validateIntake(data); errors.replaceChildren(...bad.map((x) => h('li', {}, x)));
    if (bad.length) { errors.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; } if (!(await petS.confirmWeight())) return; await onSubmit(data, el);
  } },
    sec('Client', grid(field({ label: 'Client first name', name: 'first_name', value: cl.first_name || '', required: true, chars: 16 }), field({ label: 'Client last name', name: 'last_name', value: cl.last_name || '', required: true, chars: 18 }),
      field({ label: 'Client email address', name: 'email', type: 'email', value: cl.email || '', mic: false, chars: 30 }), field({ label: 'Accommodations or language needs', name: 'accommodations', value: cl.accommodations || '', chars: 40 }))),
    sec('Client phone numbers', h('p', { class: 'hint' }, 'Choose an identifier for each number and mark the one staff should call first.'), phones.el),
    sec('Home address', home.el), sec('Service address', same, svcWrap),
    sec('Communication preferences', h('p', { class: 'hint' }, 'Text messages go to the primary phone only. All boxes start checked; clear any the family declines.'),
      h('div', { class: 'two' }, h('div', {}, h('h4', {}, 'Email'), EMAIL_TOPICS.map(([k, l]) => chk('email', k, l))), h('div', {}, h('h4', {}, 'Text message (SMS)'), SMS_TOPICS.map(([k, l]) => chk('sms', k, l))))),
    sec('Authorized representatives (optional)', reps.el),
    sec('Veterinarians', primary.el, sameRef, refWrap), petS.el,
    sec('Request', grid(
      field({ label: 'How did they find Anamora', name: 'inquiry_source', options: [['', 'Not recorded'], ['phone', 'Phone'], ['web', 'Website'], ['veterinarian', 'Veterinarian referral'], ['friend', 'Friend or family'], ['other', 'Other']], value: D ? D.case.inquiry_source || '' : '', mic: false, chars: 20 }),
      field({ label: 'Reason for call', name: 'reason', rows: 3, full: true, value: D ? D.reason : '' }))),
    errors, h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'submit', 'data-primary': '' }, submitLabel)));
  function collect() {
    const comm = { email: {}, sms: {} }; for (const [ch, list] of [['email', EMAIL_TOPICS], ['sms', SMS_TOPICS]]) for (const [k] of list) comm[ch][k] = el.querySelector(`[name=pref_${ch}_${k}]`).checked;
    const sameSvc = same.querySelector('input').checked, pv = primary.get(), rv = sameRef.querySelector('input').checked ? null : referring.get(), p = petS.get();
    return { first_name: val(el, 'first_name'), last_name: val(el, 'last_name'), email: val(el, 'email'), accommodations: val(el, 'accommodations'), phones: phones.get(), comm, home: home.get(), serviceSame: sameSvc, service: service.get(), reps: reps.get(),
      primary_vet: pv, referring_same: sameRef.querySelector('input').checked, referring_vet: rv, ...p, inquiry_source: val(el, 'inquiry_source'), reason: val(el, 'reason') };
  }
  liveWarnings(el);
  return el;
}
