// Core business rules, mirroring the Python domain core (src/einstein/*.py) so the UI enforces the same gates.
// Rule sources: Einstein Requirements Specification (CS-*, COC-*, INT-*, PAY-*).

export const INTAKE_STATES = ['inquiry', 'contact_attempted', 'screening', 'clinical_review', 'safety_review', 'records_pending',
  'consent_pathway', 'payment_pending', 'aftercare_selected', 'operations_review', 'ready_for_service', 'scheduled', 'completed',
  'declined_referred', 'closed'];

// 18 aftercare states, same order as custody.aftercare_state in db/01_schema.sql
export const AFTERCARE_STATES = ['handoff_pending', 'handoff_review', 'conditionally_accepted', 'aftercare_accepted',
  'awaiting_crematorium_acceptance', 'crematorium_custody_accepted', 'disposition_in_process', 'disposition_complete',
  'memorialization_in_process', 'awaiting_return_from_partner', 'received_for_reconciliation', 'quality_review', 'rework_required',
  'ready_for_family_return', 'family_return_scheduled', 'family_release_complete', 'closure_review', 'aftercare_complete'];
export const HOLDS = ['identity', 'authorization', 'custody', 'family_decision_pending', 'partner_delay'];

export const RFS_ITEMS = [['clinical', 'Clinical review done'], ['safety', 'Safety review done'], ['records', 'Records received'],
  ['consent_pathway', 'Consent pathway set'], ['payment', 'Payment secured'], ['aftercare', 'Aftercare option chosen'], ['operations', 'Operations can serve']];

/** Unmet Ready-for-Service items for a case (empty list = gate passes). */
export function rfsMissing(c) {
  const miss = RFS_ITEMS.filter(([k]) => !c.flags[k]).map(([, l]) => l);
  const open = c.tasks.filter((t) => t.blocking && !t.done).length;
  if (open) miss.push(`${open} blocking task${open > 1 ? 's' : ''}`);
  return miss;
}

/** Reason a case cannot move to `to`, or null if allowed. Fail closed. */
export function intakeGuard(c, to) {
  if (to === 'ready_for_service') { const m = rfsMissing(c); if (m.length) return 'Ready for Service blocked: ' + m.join(', '); }
  if (to === 'scheduled' && !c.flags.payment) return 'Payment gate: secure payment before scheduling';
  return null;
}
export function nextIntake(state) { const i = INTAKE_STATES.indexOf(state); return i >= 0 && i < INTAKE_STATES.indexOf('completed') ? INTAKE_STATES[i + 1] : null; }

export function aftercareGuard(a, to) {
  if (to === 'aftercare_accepted' && !a.tagVerified) return 'Two-person custody tag check required first';
  if (to === 'family_return_scheduled' && !a.identityVerified) return 'Verify the recipient identity before scheduling return';
  if (to === 'disposition_complete' && !a.partnerConfirmed) return 'Crematory completion confirmation required';
  if (a.hold) return `On hold: ${a.hold.replace(/_/g, ' ')}`;
  return null;
}
export function nextAftercare(state) {
  const i = AFTERCARE_STATES.indexOf(state);
  if (state === 'rework_required') return 'quality_review';
  if (state === 'quality_review') return 'ready_for_family_return';
  if (state === 'awaiting_return_from_partner') return 'received_for_reconciliation';
  if (state === 'disposition_complete') return 'memorialization_in_process';
  if (state === 'memorialization_in_process') return 'awaiting_return_from_partner';
  if (state === 'received_for_reconciliation') return 'quality_review';
  return i >= 0 && i < AFTERCARE_STATES.length - 1 ? AFTERCARE_STATES[i + 1] : null;
}

// ---- Controlled substances (CS-*): all volumes are integer microlitres ----
export const toUl = (mlText) => Math.round(parseFloat(mlText) * 1000);
/** Validate a use entry; returns list of problems (empty = valid). */
export function validateUse(container, e) {
  const p = [];
  if (container.locked) p.push('Container is locked pending discrepancy resolution');
  if (!e.consent) p.push('Signed consent is required before any use');
  if (!(e.drawn > 0)) p.push('Drawn volume must be greater than zero');
  if (e.drawn !== e.given + e.wasted) p.push(`Drawn (${e.drawn / 1000} mL) must equal given + wasted (${(e.given + e.wasted) / 1000} mL)`);
  if (e.drawn > container.balance) p.push('Draw exceeds container balance');
  if (!e.witness) p.push('A witness is required');
  return p;
}

// ---- Quote and tax: money in integer cents; rate in 1/100,000 units (6.875% = 6875). state rate; local rates come from taxrates.js. ----
export const TAX_RATE = 6875;
export const QUOTE_CATALOG = [
  { id: 'cremation_private', label: 'Private cremation', cents: 24500, kind: 'cremation' },
  { id: 'cremation_communal', label: 'Communal cremation', cents: 9500, kind: 'cremation' },
  { id: 'urn_standard', label: 'Standard urn', cents: 8500, kind: 'urn' },
  { id: 'paw_print', label: 'Paw print keepsake', cents: 6500, kind: 'memorial' },
  { id: 'visit', label: 'In-home visit', cents: 34500, kind: 'service' },
];
export function taxLine(cents, kind, combined = TAX_RATE) {
  const rate = kind === 'cremation' || kind === 'service' ? 0 : combined; // MN DOR: cremation service not taxable; urns taxable
  const num = cents * rate; let q = Math.floor(num / 100000); if ((num % 100000) * 2 >= 100000) q += 1; return q;
}
export function quoteTotals(ids, bundled, combined = TAX_RATE) {
  const items = QUOTE_CATALOG.filter((i) => ids.includes(i.id));
  const sub = items.reduce((s, i) => s + i.cents, 0);
  const tax = items.reduce((s, i) => s + taxLine(i.cents, bundled && i.kind === 'cremation' && ids.includes('urn_standard') ? 'urn' : i.kind, combined), 0);
  return { items, sub, tax, total: sub + tax };
}
