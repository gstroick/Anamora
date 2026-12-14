// Management dashboard and Security panel.
import { h, money, pretty, hhmm, hex } from './util.js';
import { chip, btn, card, kv, empty } from './ui.js';
import { db, actions, toast, inventoryRows, tempRows } from './store.js';
import * as TB from './tables.js';
import { field } from './ui.js';
import { coverage, ROLE_LABEL } from './capture-map.js';
import { quoteTotals, INTAKE_STATES } from './domain.js';
import { caseRate } from './taxrates.js';
import { sec, verifyAll, tamper } from './pqc.js';

export function dashboard(ctx) {
  const open = db.cases.filter((c) => !['closed', 'completed'].includes(c.state));
  const secured = db.cases.filter((c) => c.flags.payment).reduce((s, c) => s + quoteTotals(c.quote, c.bundled, caseRate(c).total).total, 0);
  const pending = db.cases.filter((c) => !c.flags.payment).reduce((s, c) => s + quoteTotals(c.quote, c.bundled, caseRate(c).total).total, 0);
  const reorder = inventoryRows().filter((i) => i.qty <= i.reorder), hot = tempRows().filter((t) => t.c < t.min || t.c > t.max);
  const open_disc = db.cs.discrepancies.filter((d) => d.open).length, custody = db.aftercare.filter((a) => a.state !== 'aftercare_complete').length, holds = db.aftercare.filter((a) => a.hold).length;
  const by = INTAKE_STATES.map((s) => [s, db.cases.filter((c) => c.state === s).length]).filter(([, n]) => n); const max = Math.max(1, ...by.map(([, n]) => n));
  const kpi = (label, value, kind = '', sub = '') => h('div', { class: 'kpi ' + kind }, h('span', {}, label), h('strong', {}, value), sub ? h('em', {}, sub) : null);
  return h('div', { class: 'stack' }, h('p', { class: 'hint' }, 'Demo data. Figures update as you work in the other roles.'),
    h('div', { class: 'kpis' }, kpi('Open cases', open.length), kpi('Payment secured', money(secured), 'good'), kpi('Payment pending', money(pending), pending ? 'warn' : ''), kpi('Pets in custody', custody, '', `${holds} on hold`),
      kpi('CS discrepancies', open_disc, open_disc ? 'bad' : 'good', db.cs.locked ? 'Container locked' : 'None open'), kpi('Reorder items', reorder.length, reorder.length ? 'warn' : 'good'), kpi('Cooler alerts', hot.length, hot.length ? 'bad' : 'good'), kpi('Surveys sent', `${db.surveys.sent} of ${db.surveys.due}`)),
    h('div', { class: 'two' }, card('Case pipeline', h('div', { class: 'bars' }, by.map(([s, n]) => h('div', { class: 'bar' }, h('span', {}, pretty(s)), h('div', {}, h('i', { style: `width:${(n / max) * 100}%` })), h('b', {}, n))))),
      card('Needs attention', h('ul', { class: 'log' }, open_disc ? h('li', {}, 'Controlled-substance discrepancy open on ' + db.cs.container) : null, ...hot.map((t) => h('li', {}, `${t.unit} at ${t.c.toFixed(1)} °C`)), ...reorder.map((i) => h('li', {}, `Reorder ${i.name} (${i.qty} left)`)), ...db.aftercare.filter((a) => a.hold).map((a) => h('li', {}, `${a.pet}: hold, ${pretty(a.hold)}`)), (!open_disc && !hot.length && !reorder.length) ? h('li', {}, 'Nothing urgent') : null))));
}

export function security() {
  const i = sec.info; if (!i) return empty('No active session.');
  let res = null;
  const out = h('p', { class: 'gate good', role: 'status' }, 'Not yet verified in this view');
  const run = () => { const r = verifyAll(); out.className = 'gate ' + (r.ok ? 'good' : 'bad'); out.textContent = r.ok ? `All ${sec.chain.length} signatures and chain links verified` : `Chain broken at entry ${r.bad}`; list.replaceChildren(...rows()); };
  const rows = () => sec.chain.slice().reverse().slice(0, 40).map((e) => h('tr', {}, h('td', {}, e.n), h('td', {}, hhmm(e.ts)), h('td', {}, pretty(e.action)), h('td', {}, e.ref), h('td', { class: 'mono' }, hex(e.sig, 6) + '…'), h('td', { class: 'mono' }, e.hash.slice(0, 10) + '…'), h('td', {}, chip(e.verified ? 'Valid' : 'Broken', e.verified ? 'good' : 'bad'))));
  const list = h('tbody', {}, rows());
  return h('div', { class: 'stack' },
    card('Quantum-safe session', h('div', {}, kv('Key exchange', `${i.kem} (FIPS 203), ciphertext ${i.kemCt} bytes`), kv('Signatures', `${i.dsa} (FIPS 204), signature ${i.dsaSig} bytes`), kv('Record encryption', `${i.cipher} with HKDF-derived key`), kv('Audit hash', `${i.hash} chain`), kv('Session fingerprint', i.fingerprint), kv('Handshake', `${i.ms} ms, shared secrets match: ${i.secretsMatch ? 'yes' : 'NO'}`),
      h('p', { class: 'hint' }, 'Production plan: hybrid X25519MLKEM768 TLS between devices and servers, keys in a hardware module or device secure enclave, and algorithm agility so parameters can be upgraded. In this prototype the server key pair is created in the page for demonstration.'))),
    card('Signed audit log', h('div', {}, h('div', { class: 'toolbar' }, btn('Verify all', run, 'primary'), btn('Simulate tampering', () => { tamper(); run(); }, 'ghost')), out,
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['#', 'Time', 'Action', 'Ref', 'Signature', 'Hash', 'Status'].map((x) => h('th', {}, x)))), list)))));
}

function download(name, text, type = 'text/plain') { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); }
export function data(ctx) {
  const cov = coverage(), names = Object.keys(TB.meta).sort(), counts = TB.counts();
  const imp = (table, label, hint) => { const ta = h('textarea', { rows: 6, 'aria-label': `${label} list`, placeholder: hint });
    return card(`Import ${label}`, h('div', {}, h('p', { class: 'hint' }, `Paste one row per line. ${hint}`), ta, h('div', { class: 'actions' }, btn('Import', async () => { const n = await actions.importList(table, ta.value); toast(`${n} row${n === 1 ? '' : 's'} added`); ta.value = ''; }, 'primary')))); };
  return h('div', { class: 'stack' },
    h('div', { class: 'toolbar' }, btn('Download SQL (INSERT statements)', () => download('einstein-demo-data.sql', TB.exportSql()), 'primary'), h('span', { class: 'hint' }, 'Loads into the Einstein schema after 01_schema.sql and 02_integrity.sql.')),
    h('div', { class: 'two' }, imp('ref.breed', 'breeds', 'Format: species, breed name. Example: Dog, Labrador Retriever (use Dog or Cat)'), imp('party.veterinarian', 'referral veterinarians', 'Format: first name, last name, clinic, phone, email')),
    imp('party.referring_clinic', 'referring clinics', 'Format: clinic name, street address, city, state, zip code, phone'),
    card('All tables', h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Table', 'Rows', 'Captured by'].map((x) => h('th', {}, x)))), h('tbody', {}, names.map((t) => h('tr', {}, h('td', { 'data-l': 'Table' }, t), h('td', { 'data-l': 'Rows' }, String(counts[t] ?? TB.rows(t).length)), h('td', { 'data-l': 'Captured by' }, (cov[t] || []).map((c) => c.role === 'system' ? 'System' : ROLE_LABEL[c.role]).filter((x, i, a) => a.indexOf(x) === i).join(', ')))))))));
}
