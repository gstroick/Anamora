// Field screens: Guide (arrival, consent, payment, custody) and Veterinarian (clinical record, controlled substances).
import { h, hhmm, pretty, ml } from './util.js';
import { field, check, chip, btn, card, kv, empty, form, stepper } from './ui.js';
import { db, getCase, actions, toast } from './store.js';
import { toUl, validateUse } from './domain.js';
import { sec, record } from './pqc.js';

export function list(ctx, who) {
  const stops = db.cases.filter((c) => c.appt && db.visits[c.id]).sort((a, b) => a.appt.stop - b.appt.stop);
  return h('div', { class: 'stack' }, h('div', { class: 'cardlist' }, stops.map((c) => { const v = db.visits[c.id]; return h('button', { class: 'row-card', onClick: () => ctx.go('visit', { id: c.id }) },
    h('div', { class: 'rc-main' }, h('strong', {}, `${c.appt.time} · ${c.patient.name}`), h('span', { class: 'sub' }, `${c.client} · ${c.address}`)),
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

export function guideVisit(ctx) {
  const c = getCase(ctx.id), v = db.visits[ctx.id]; if (!c || !v) return empty('Visit not found.');
  const steps = ['Arrive', 'Consent', 'Veterinarian', 'Payment', 'Custody']; let cur = !v.consent ? (v.step > 0 ? 1 : 0) : !v.signed ? 2 : !v.paid ? 3 : !(v.tag && v.tag2) ? 4 : 5;
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to visits', () => ctx.go('list'), 'ghost')),
    card(`${c.patient.name} · ${c.client}`, h('div', {}, kv('Time', c.appt.time), kv('Address', c.address), kv('Pet', `${pretty(c.patient.species)}, ${c.patient.weight} kg`), stepper(steps, Math.min(cur, 4)))),
    cur === 0 ? card('Arrival', h('div', {}, h('p', {}, 'Confirm you are at the right address and the family is ready.'), btn('I have arrived', () => actions.visit(c.id, { step: 1 }, 'visit_arrive'), 'primary', { 'data-primary': '' }))) : null,
    cur <= 1 ? card('Consent and authorization', v.consent ? h('p', { class: 'gate good' }, 'Consent signed and sealed with ML-DSA-65') : h('div', {}, h('p', {}, 'The authorized person signs below. No procedure can start without it.'), field({ label: 'Authorizer full name', name: 'auth', value: c.authorizer, mic: true }), sigPad(async (url) => { await actions.visit(c.id, { consent: true, signature: url }, 'consent_signed'); toast('Consent signed and sealed'); }))) : null,
    cur === 2 ? card('Veterinarian', h('p', {}, 'Waiting for the veterinarian to confirm and sign the clinical record. Open this visit on the veterinarian device.')) : null,
    cur === 3 ? card('Payment', h('div', {}, h('p', {}, 'Card payments use the Stripe reader or payment link. Einstein stores the Stripe reference only, never card numbers.'), btn('Mark payment received', () => actions.visit(c.id, { paid: true }, 'payment_received'), 'primary', { 'data-primary': '' }))) : null,
    cur >= 4 ? card('Custody tag', h('div', {}, v.tag && v.tag2 ? h('p', { class: 'gate good' }, 'Two-person tag check complete. Handoff to Aftercare is queued.') : form([
      field({ label: 'Tag code (scan or type)', name: 'tag', required: true, hint: 'Camera scan fills this field; typing and voice also work' }),
      field({ label: 'Second person confirms tag code', name: 'tag2', required: true })], 'Confirm custody', async (d) => { if (d.tag !== d.tag2) return toast('Tag codes do not match', 'bad'); await actions.visit(c.id, { tag: d.tag, tag2: d.tag2 }, 'custody_tag'); toast('Custody recorded'); }))) : null);
}

export function vetVisit(ctx) {
  const c = getCase(ctx.id), v = db.visits[ctx.id]; if (!c || !v) return empty('Visit not found.');
  const cs = db.cs;
  return h('div', { class: 'stack' }, h('div', { class: 'toolbar' }, btn('Back to visits', () => ctx.go('list'), 'ghost'), h('div', { class: 'grow' }), chip(v.consent ? 'Consent on file' : 'No consent yet', v.consent ? 'good' : 'bad')),
    h('div', { class: 'two' },
      card('Clinical record', v.signed ? h('div', {}, h('p', { class: 'gate good' }, 'Signed and locked. Changes are dated addenda only.'), h('p', { class: 'record' }, v.notes), v.addenda.map((a) => h('p', { class: 'addendum' }, `Addendum ${hhmm(a.at)}: ${a.text}`)),
        form([field({ label: 'Addendum', name: 'text', rows: 2, required: true, full: true })], 'Add addendum', async (d) => { v.addenda.push({ at: Date.now(), text: d.text }); await actions.visit(c.id, {}, 'addendum'); })) :
        form([field({ label: 'Time of death', name: 'death', type: 'time', value: v.death, mic: false }), field({ label: 'Clinical notes', name: 'notes', rows: 6, value: v.notes, full: true, hint: 'Say "dictate" targets: tap the field, then speak' })],
          'Sign and lock record', async (d) => { if (!v.consent) return toast('Signed consent is required first', 'bad'); if (!d.notes.trim()) return toast('Notes are empty', 'bad'); await actions.visit(c.id, { death: d.death, notes: d.notes, signed: true }, 'record_signed'); toast('Record signed with ML-DSA-65 and locked'); }))),
      card(`Controlled substance ${cs.container}`, h('div', {}, h('p', { class: 'big' }, ml(cs.balance), h('span', { class: 'sub' }, ` ${cs.product}`)), cs.locked ? h('p', { class: 'gate bad' }, 'Container locked: open discrepancy. Resolve to continue.') : null,
        form([field({ label: 'Drawn (mL)', name: 'drawn', type: 'number', inputmode: 'decimal', step: '0.1', required: true }), field({ label: 'Given (mL)', name: 'given', type: 'number', inputmode: 'decimal', step: '0.1', required: true }), field({ label: 'Wasted (mL)', name: 'wasted', type: 'number', inputmode: 'decimal', step: '0.1', required: true }), field({ label: 'Witness name', name: 'witness', required: true })],
          'Record entry', async (d) => { const e = { drawn: toUl(d.drawn), given: toUl(d.given), wasted: toUl(d.wasted), witness: d.witness, consent: v.consent }; const p = await actions.csUse(e, c.id); if (p.length) { const box = document.querySelector('#cs-errors'); box.replaceChildren(...p.map((x) => h('li', {}, x))); } else document.querySelector('#cs-errors').replaceChildren(); }),
        h('ul', { id: 'cs-errors', class: 'errors', role: 'alert' }),
        cs.ledger.length ? h('ul', { class: 'log' }, cs.ledger.slice(0, 4).map((l) => h('li', {}, h('strong', {}, `${hhmm(l.at)} · ${l.caseId}`), ` drew ${ml(l.drawn)}, gave ${ml(l.given)}, wasted ${ml(l.wasted)}; balance ${ml(l.after)}`))) : null)),
    card('End-of-day count', h('div', {}, form([field({ label: 'Physical count (mL)', name: 'count', type: 'number', inputmode: 'decimal', step: '0.1', required: true })], 'Reconcile', async (d) => { await actions.csCount(toUl(d.count)); }),
      cs.counts.length ? h('ul', { class: 'log' }, cs.counts.slice(0, 3).map((k) => h('li', {}, `${hhmm(k.at)}: counted ${ml(k.counted)}, ledger ${ml(k.expected)}, variance ${(k.variance / 1000).toFixed(1)} mL`))) : null,
      cs.locked ? btn('Resolve discrepancy and unlock (requires second signer)', () => actions.csUnlock('reviewed'), 'secondary') : null)));
}
