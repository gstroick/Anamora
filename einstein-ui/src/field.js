// Field screens: Guide (arrival, consent, payment, custody) and Veterinarian (clinical record, controlled substances).
import { h, hhmm, pretty, ml } from './util.js';
import { field, check, chip, btn, card, kv, empty, form, stepper } from './ui.js';
import { db, getCase, actions, toast } from './store.js';
import * as TB from './tables.js';
import { caseDetails, apptView, petOf } from './view.js';
import { toUl, validateUse } from './domain.js';
import { sec, record } from './pqc.js';

export function list(ctx, who) {
  const stops = db.cases.filter((c) => c.appt && db.visits[c.id]).sort((a, b) => new Date(a.appt.row.window_start) - new Date(b.appt.row.window_start));
  return h('div', { class: 'stack' }, h('div', { class: 'cardlist' }, stops.map((c) => { const v = db.visits[c.id], p = petOf(c.patientId); return h('button', { class: 'row-card', onClick: () => ctx.go('visit', { id: c.id }) },
    h('div', { class: 'rc-main' }, h('strong', {}, `${c.appt.time} · ${c.patient.name}`), h('span', { class: 'sub' }, `${c.client} · ${c.address}`), h('span', { class: 'sub' }, p ? `${p.sex}, ${p.breed}, ${p.weight}` : '')),
    h('div', { class: 'rc-side' }, chip(v.signed ? 'Record signed' : v.consent ? 'Consent signed' : 'Not started', v.signed ? 'good' : v.consent ? 'info' : 'warn'))); })),
    h('p', { class: 'hint' }, 'Visit packets are loaded the evening before and work without a signal. Actions queue and sync when back online.'));
}

function sigPad(onDone) {
  const cv = h('canvas', { class: 'sig', width: 640, height: 220, 'aria-label': 'Signature pad. Draw with finger, stylus or mouse.' }); const g = cv.getContext('2d');
  g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = '#2b2233'; let down = false, any = false;
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', (e) => { down = true; any = true; cv.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...pt(e)); });
  cv.addEventListener('pointermove', (e) => { if (down) { g.lineTo(...pt(e)); g.stroke(); } });
  const up = () => (down = false); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  return h('div', { class: 'sigwrap' }, cv, h('div', { class: 'actions' }, btn('Clear', () => { g.clearRect(0, 0, cv.width, cv.height); any = false; }, 'ghost'),
    btn('Accept signature', () => { if (!any) return toast('Please sign first', 'bad'); onDone(cv.toDataURL('image/png')); }, 'primary')));
}

/** Everything the field team needs to know about the family, address and pet. */
function briefing(c, who) {
  const D = caseDetails(c.caseId), p = D.pet, n = D.service || {}, vt = (x) => (x ? `${x.name}${x.clinic ? `, ${x.clinic}` : ''}${x.phone ? ` · ${x.phone}` : ''}` : 'None');
  const rows = [kv('Client', D.client.display_name), kv('Call first', D.primary ? `${D.primary.text} (${D.primary.labelText})` : 'No phone on file'), ...D.phones.filter((x) => !x.is_primary).map((x) => kv(`Other phone (${x.labelText})`, x.text)),
    ...D.reps.map((r) => kv(`${r.roleText}: ${r.name}`, r.phones.map((x) => `${x.text} ${x.labelText}`).join(', ') || r.email || 'No contact')),
    kv('Service address', D.service ? D.service.text : 'Not recorded'), n.access_obstacles ? kv('Access', n.access_obstacles) : null, n.pet_location_notes ? kv('Pet location', n.pet_location_notes) : null, n.safety_notes ? kv('Safety', n.safety_notes) : null,
    kv('Pet', `${p.species}, ${p.sex}, ${p.breed}`), kv('Weight', `${p.weight}${p.weight_basis ? ` (${p.weight_basis})` : ''}`), kv('Age', p.age)];
  if (who === 'vet') rows.push(kv('Coat', p.coat_description || 'Not recorded'), kv('Behavior', p.behavior_history || 'Not recorded'), kv('Mobility', p.mobility_notes || 'Not recorded'), kv('Microchip', p.microchip_no || 'None'), kv('Primary veterinarian', vt(D.primaryVet)), kv('Referring veterinarian', D.referringVet ? (D.case.referring_veterinarian_id === p.primary_veterinarian_id ? 'Same as primary' : vt(D.referringVet)) : 'None'), kv('Reason for call', D.reason || 'Not recorded'));
  return h('div', {}, rows);
}
const emp = () => [['', 'Select a person'], ...TB.options('hr.employee')];

export function guideVisit(ctx) {
  const c = getCase(ctx.id), v = db.visits[ctx.id]; if (!c || !v) return empty('Visit not found.');
  const steps = ['Arrive', 'Consent', 'Veterinarian', 'Payment', 'Custody']; let cur = !v.consent ? (v.step > 0 ? 1 : 0) : !v.signed ? 2 : !v.paid ? 3 : !(v.tag && v.tag2) ? 4 : 5;
  const val = (box, n) => (box.querySelector(`[name="${n}"]`) || {}).value || '';
  const arrive = h('div', {}, h('p', {}, 'Confirm you are at the right address and the family is ready.'),
    h('div', { class: 'grid' }, field({ label: 'Family members present', name: 'participants' }), field({ label: 'Special items with the pet', name: 'items', hint: 'Blankets, toys, collars' }), field({ label: 'Latitude', name: 'lat', mic: false }), field({ label: 'Longitude', name: 'lon', mic: false })),
    h('div', { class: 'actions' }, btn('Use my location', () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { arrive.querySelector('[name=lat]').value = p.coords.latitude.toFixed(5); arrive.querySelector('[name=lon]').value = p.coords.longitude.toFixed(5); }, () => toast('Location is not available', 'warn')) : toast('Location is not available', 'warn'), 'ghost'),
      btn('I have arrived', () => actions.arrive(c.id, { participants: val(arrive, 'participants'), items: val(arrive, 'items'), lat: parseFloat(val(arrive, 'lat')) || null, lon: parseFloat(val(arrive, 'lon')) || null }), 'primary', { 'data-primary': '' })));
  const consent = h('div', {}, h('p', {}, 'The authorized person signs below. No procedure can start without it.'),
    h('div', { class: 'grid' }, field({ label: 'Signer full name', name: 'signer', value: c.authorizer, required: true }), field({ label: 'Relationship to pet', name: 'relationship', options: [['owner', 'Owner'], ['co_owner', 'Co-owner'], ['representative', 'Authorized representative'], ['other', 'Other']], mic: false }),
      field({ label: 'Witness', name: 'witness', options: emp(), mic: false })), check('Signer confirmed as authorized to consent for this pet', false, () => {}),
    sigPad(async (url) => { const f = (n) => val(consent, n); if (!f('signer').trim()) return toast('Signer name is required', 'bad'); const authority = consent.querySelector('.check input').checked; if (!authority) return toast('Confirm the signer has authority', 'bad');
      await actions.consent(c.id, { signer: f('signer'), relationship: f('relationship'), authority, witness: f('witness') || null }, url); toast('Consent signed and sealed'); }));
  const note = h('div', {}, h('div', { class: 'grid' }, field({ label: 'Memorial activities', name: 'memorial', rows: 2, full: true }), field({ label: 'Family notes', name: 'family', rows: 2, full: true }), field({ label: 'Pauses completed', name: 'pauses', type: 'number', inputmode: 'numeric', min: 0, value: 0, mic: false })),
    h('div', { class: 'actions' }, btn('Save Guide note', () => { actions.guideNote(c.id, { memorial: val(note, 'memorial'), family: val(note, 'family'), pauses: val(note, 'pauses') }); toast('Guide note saved'); }, 'secondary')));
  const methods = TB.meta['fin.payment'].columns.method_category.enum || TB.meta['fin.payment'].columns.method_category.in;
  const pay = h('div', {}, h('p', {}, 'Card payments use the Stripe reader or payment link. Einstein stores the Stripe reference only, never card numbers.'), field({ label: 'Payment method', name: 'method', options: methods.map((m) => [m, pretty(m)]), mic: false }),
    btn('Mark payment received', () => actions.payment(c.id, val(pay, 'method')), 'primary', { 'data-primary': '' }));
  const tag = form([field({ label: 'Tag code (scan or type)', name: 'tag', required: true, hint: 'Camera scan fills this field; typing and voice also work' }), field({ label: 'Second person confirms tag code', name: 'tag2', required: true }),
    field({ label: 'Cremation type', name: 'cremation', options: [['', 'Not chosen'], ['private', 'Private'], ['communal', 'Communal']], mic: false }), field({ label: 'Second person who verified', name: 'verifier', options: emp(), mic: false }), field({ label: 'Special instructions', name: 'special', rows: 2, full: true })],
    'Confirm custody', async (d) => { if (d.tag !== d.tag2) return toast('Tag codes do not match', 'bad'); await actions.custody(c.id, d.tag, d.tag2, { cremation: d.cremation || null, special: d.special || null, verifier: d.verifier || null }); toast('Custody recorded'); });
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to visits', () => ctx.go('list'), 'ghost')),
    card(`${c.patient.name} · ${c.client}`, h('div', {}, kv('Time', c.appt.time), briefing(c, 'guide'), stepper(steps, Math.min(cur, 4)))),
    cur === 0 ? card('Arrival', arrive) : null, cur <= 1 ? card('Consent and authorization', v.consent ? h('p', { class: 'gate good' }, 'Consent signed and sealed with ML-DSA-65') : consent) : null,
    cur >= 2 ? card('Guide note', note) : null,
    cur === 2 ? card('Veterinarian', h('p', {}, 'Waiting for the veterinarian to confirm and sign the clinical record. Open this visit on the veterinarian device.')) : null,
    cur === 3 ? card('Payment', pay) : null,
    cur >= 4 ? card('Custody tag', h('div', {}, v.tag && v.tag2 ? h('p', { class: 'gate good' }, 'Two-person tag check complete. Handoff to Aftercare is queued.') : tag)) : null);
}

function medRows() {
  const host = h('div', { class: 'repeat' }), add = btn('Add another medication', () => { blocks.push(blk()); draw(); }, 'secondary'); const blocks = [];
  const blk = () => h('div', { class: 'grid medrow' }, field({ label: 'Drug name', name: 'm_drug' }), field({ label: 'Dose', name: 'm_dose', type: 'number', inputmode: 'decimal', step: '0.01', mic: false }), field({ label: 'Unit', name: 'm_unit', options: ['mL', 'mg'], mic: false }), field({ label: 'Route', name: 'm_route', options: ['IV', 'IM', 'SC', 'PO'], mic: false }));
  const draw = () => { host.replaceChildren(...blocks, h('div', { class: 'actions' }, add)); upd(); }, upd = () => { const l = blocks[blocks.length - 1]; add.disabled = !l.querySelector('[name=m_drug]').value.trim(); };
  blocks.push(blk()); host.addEventListener('input', upd); draw();
  return { el: host, get: () => blocks.map((b) => ({ drug_name: b.querySelector('[name=m_drug]').value.trim(), dose: b.querySelector('[name=m_dose]').value, unit: b.querySelector('[name=m_unit]').value, route: b.querySelector('[name=m_route]').value })).filter((m) => m.drug_name) };
}

export function vetVisit(ctx) {
  const c = getCase(ctx.id), v = db.visits[ctx.id]; if (!c || !v) return empty('Visit not found.');
  const cs = db.cs, meds = medRows();
  const rec = form([field({ label: 'Brief history', name: 'history_brief', rows: 2, full: true }), field({ label: 'Exam findings', name: 'exam_findings', rows: 2, full: true }), field({ label: 'Tentative diagnosis', name: 'tentative_diagnosis', rows: 2, full: true }), field({ label: 'Treatment plan', name: 'treatment_plan', rows: 2, full: true }),
    field({ label: 'Indication for euthanasia', name: 'indication', rows: 2, full: true, required: true }), field({ label: 'Sedation summary', name: 'sedation_summary', rows: 2, full: true }), field({ label: 'Euthanasia route', name: 'route', options: ['IV', 'IC', 'IP', 'Other'], mic: false }),
    field({ label: 'Complications', name: 'complications', rows: 2, full: true }), field({ label: 'Time of death', name: 'time_of_death', type: 'time', value: v.death, mic: false }), field({ label: 'How death was confirmed', name: 'death_method', options: ['Auscultation', 'Auscultation and absent corneal reflex', 'Other'], mic: false }),
    h('div', { class: 'full' }, h('h4', {}, 'Medications given'), meds.el)], 'Sign and lock record', async (d) => { if (!v.consent) return toast('Signed consent is required first', 'bad'); await actions.signRecord(c.id, { ...d, meds: meds.get() }); toast('Record signed with ML-DSA-65 and locked'); });
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to visits', () => ctx.go('list'), 'ghost'), h('div', { class: 'grow' }), chip(v.consent ? 'Consent on file' : 'No consent yet', v.consent ? 'good' : 'bad')),
    card(`${c.patient.name} · ${c.client}`, briefing(c, 'vet')),
    h('div', { class: 'two' },
      card('Clinical record', v.signed ? h('div', {}, h('p', { class: 'gate good' }, 'Signed and locked. Changes are dated addenda only.'), h('p', { class: 'record' }, v.notes), v.addenda.map((a) => h('p', { class: 'addendum' }, `Addendum ${hhmm(a.at)}: ${a.text}`)),
        form([field({ label: 'Addendum', name: 'text', rows: 2, required: true, full: true })], 'Add addendum', async (d) => { await actions.addendum(c.id, d.text); })) : rec),
      card(`Controlled substance ${cs.container}`, h('div', {}, h('p', { class: 'big' }, ml(cs.balance), h('span', { class: 'sub' }, ` ${cs.product}`)), cs.locked ? h('p', { class: 'gate bad' }, 'Container locked: open discrepancy. Resolve to continue.') : null,
        form([field({ label: 'Drawn (mL)', name: 'drawn', type: 'number', inputmode: 'decimal', step: '0.1', required: true }), field({ label: 'Given (mL)', name: 'given', type: 'number', inputmode: 'decimal', step: '0.1', required: true }), field({ label: 'Wasted (mL)', name: 'wasted', type: 'number', inputmode: 'decimal', step: '0.1', required: true }),
          field({ label: 'Witness', name: 'witness', options: emp(), required: true, mic: false })],
          'Record entry', async (d) => { const e = { drawn: toUl(d.drawn), given: toUl(d.given), wasted: toUl(d.wasted), witness: d.witness, consent: v.consent }; const p = await actions.csUse(e, c.id); const box = document.querySelector('#cs-errors'); if (p.length) box.replaceChildren(...p.map((x) => h('li', {}, x))); else box.replaceChildren(); }),
        h('ul', { id: 'cs-errors', class: 'errors', role: 'alert' }),
        cs.ledger.length ? h('ul', { class: 'log' }, cs.ledger.slice(0, 4).map((l) => h('li', {}, h('strong', {}, `${hhmm(l.at)} · ${l.caseId}`), ` drew ${ml(l.drawn)}, gave ${ml(l.given)}, wasted ${ml(l.wasted)}; balance ${ml(l.after)}`))) : null))),
    card('End-of-day count', h('div', {}, form([field({ label: 'Physical count (mL)', name: 'count', type: 'number', inputmode: 'decimal', step: '0.1', required: true })], 'Reconcile', async (d) => { await actions.csCount(toUl(d.count)); }),
      cs.counts.length ? h('ul', { class: 'log' }, cs.counts.slice(0, 3).map((k) => h('li', {}, `${hhmm(k.at)}: counted ${ml(k.counted)}, ledger ${ml(k.expected)}, variance ${(k.variance / 1000).toFixed(1)} mL`))) : null,
      cs.locked ? btn('Resolve discrepancy and unlock (requires second signer)', () => actions.csUnlock('reviewed'), 'secondary') : null)));
}
