// Einstein UI shell: sign-in with quantum-safe handshake, role navigation, voice panel, toasts.
import { h, icon, today } from './util.js';
import { btn, chip } from './ui.js';
import { subscribe, setToast, notify } from './store.js';
import { startSession, sec } from './pqc.js';
import { createVoice, voiceSupported } from './voice.js';
import * as care from './care.js';
import * as ops from './ops.js';
import * as fld from './field.js';
import * as after from './after.js';
import * as mgmt from './mgmt.js';

const ROLES = {
  care: { label: 'Customer care', who: 'Care Coordinator', blurb: 'Inquiries, screening, Ready for Service, quotes', icon: 'heart', start: 'queue',
    nav: [{ id: 'queue', label: 'Cases', icon: 'list', alias: ['cases', 'queue'] }, { id: 'new', label: 'New inquiry', icon: 'plus', alias: ['new inquiry'] }],
    screens: { queue: care.queue, new: care.newCase, case: care.detail }, titles: { queue: 'Case queue', new: 'New inquiry', case: 'Case' } },
  ops: { label: 'Operations', who: 'Operations Lead', blurb: 'Routes, inventory, readiness, cooler logs', icon: 'truck', start: 'route',
    nav: [{ id: 'route', label: 'Route', icon: 'route' }, { id: 'inventory', label: 'Inventory', icon: 'box' }, { id: 'readiness', label: 'Readiness', icon: 'check', alias: ['ready', 'logs'] }],
    screens: { route: ops.route, inventory: ops.inventory, readiness: ops.readiness }, titles: { route: 'Route', inventory: 'Inventory', readiness: 'Readiness and logs' } },
  guide: { label: 'Guide', who: 'Guide', blurb: 'Arrival, consent, payment, custody tag', icon: 'home', start: 'list',
    nav: [{ id: 'list', label: 'Visits', icon: 'home', alias: ['visits', 'today'] }],
    screens: { list: (c) => fld.list(c, 'guide'), visit: fld.guideVisit }, titles: { list: "Today's visits", visit: 'Visit' } },
  vet: { label: 'Veterinarian', who: 'Veterinarian', blurb: 'Clinical record, controlled substances', icon: 'steth', start: 'list',
    nav: [{ id: 'list', label: 'Visits', icon: 'steth', alias: ['visits', 'today'] }],
    screens: { list: (c) => fld.list(c, 'vet'), visit: fld.vetVisit }, titles: { list: "Today's visits", visit: 'Clinical record' } },
  aftercare: { label: 'Aftercare', who: 'Aftercare Specialist', blurb: 'Custody pipeline, holds, family return', icon: 'box', start: 'pipeline',
    nav: [{ id: 'pipeline', label: 'Pipeline', icon: 'list', alias: ['pipeline', 'board'] }],
    screens: { pipeline: after.pipeline, detail: after.detail }, titles: { pipeline: 'Aftercare pipeline', detail: 'Aftercare case' } },
  mgmt: { label: 'Management', who: 'Practice Manager', blurb: 'Pipeline, payments, compliance alerts', icon: 'chart', start: 'dashboard',
    nav: [{ id: 'dashboard', label: 'Dashboard', icon: 'chart', alias: ['dashboard', 'overview'] }],
    screens: { dashboard: mgmt.dashboard }, titles: { dashboard: 'Management dashboard' } },
};
const SECURITY = { id: 'security', label: 'Security', icon: 'shield', alias: ['security', 'audit'] };
const app = document.getElementById('app');
let role = null, route = { screen: null, params: {} }, voice = null, vstate = { listening: false, msg: 'Ready', ok: true, heard: '', interim: '' }, panelOpen = false;

// ---------- toasts ----------
const toasts = h('div', { class: 'toasts', 'aria-live': 'polite' }); document.body.append(toasts);
setToast((m, k) => { const t = h('div', { class: 'toast ' + k, role: 'status' }, m); toasts.append(t); setTimeout(() => t.remove(), 4200); });

// ---------- sign-in ----------
function signIn() {
  role = null; app.replaceChildren(h('main', { class: 'login' },
    h('img', { src: 'assets/anamora-logo-stacked-purple-gray.png', alt: 'Anamora, in-home pet farewells', class: 'login-logo', width: 169, height: 137 }),
    h('h1', {}, 'Einstein'), h('p', { class: 'lead' }, 'Choose your role to begin. Your session starts with a quantum-safe key exchange.'),
    h('div', { class: 'rolegrid' }, Object.entries(ROLES).map(([k, r]) => h('button', { class: 'rolecard', onClick: () => enter(k) }, icon(r.icon, 26), h('strong', {}, r.label), h('span', {}, r.blurb)))),
    h('p', { class: 'fine' }, 'Prototype with synthetic demo data. No real patient, client or payment information.')));
}
async function enter(k) {
  const ov = h('div', { class: 'overlay', role: 'status' }, h('div', { class: 'sheet' }, h('h2', {}, 'Securing your session'), h('ol', { class: 'steps' }, ['Generating ML-KEM-768 key exchange', 'Deriving AES-256-GCM session key', 'Creating ML-DSA-65 signing identity'].map((s) => h('li', {}, s)))));
  document.body.append(ov); await new Promise((r) => setTimeout(r, 60));
  try { await startSession(ROLES[k].who); } catch (e) { ov.remove(); return alert('Security setup failed: ' + e.message); }
  ov.querySelectorAll('li').forEach((li) => li.classList.add('ok')); await new Promise((r) => setTimeout(r, 450)); ov.remove();
  role = k; route = { screen: ROLES[k].start, params: {} }; shell(); render();
}

// ---------- theme and offline ----------
function isDark() { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
function toggleTheme() { const d = !isDark(); document.documentElement.dataset.theme = d ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', d ? '#211b27' : '#7b2fbf'); document.getElementById('themebtn')?.setAttribute('aria-pressed', String(d)); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

// ---------- shell ----------
function allNav() { return [...ROLES[role].nav, SECURITY]; }
function go(screen, params = {}) { route = { screen, params }; render(); window.scrollTo({ top: 0 }); }
function shell() {
  const r = ROLES[role];
  const navBtn = (n, cls) => h('button', { class: cls, 'data-nav': n.id, 'aria-label': n.label, onClick: () => go(n.id) }, icon(n.icon, 22), h('span', {}, n.label));
  app.replaceChildren(
    h('a', { class: 'skip', href: '#view' }, 'Skip to content'),
    h('header', { class: 'top' }, h('img', { src: 'assets/anamora-logo-horizontal-purple-gray.png', alt: 'Anamora', width: 154, height: 48, class: 'logo' }), h('div', { class: 'grow' }),
      h('button', { class: 'pill', id: 'secpill', onClick: () => go('security'), 'aria-label': 'Open security details' }, icon('lock', 16), h('span', {}, 'Quantum-safe')),
      h('button', { class: 'who themebtn', id: 'themebtn', 'aria-label': 'Toggle dark mode', 'aria-pressed': String(isDark()), onClick: toggleTheme }, icon('moon', 18)),
      h('button', { class: 'who', onClick: signIn, 'aria-label': 'Switch role' }, h('span', {}, r.who), icon('swap', 16))),
    h('div', { class: 'body' }, h('nav', { class: 'side', 'aria-label': 'Main' }, h('p', { class: 'role-label' }, r.label), allNav().map((n) => navBtn(n, 'navbtn'))),
      h('main', { id: 'view', tabIndex: -1 })),
    h('nav', { class: 'tabs', 'aria-label': 'Main' }, allNav().map((n) => navBtn(n, 'tabbtn'))),
    h('button', { class: 'fab', id: 'fab', 'aria-label': 'Voice entry', 'aria-pressed': 'false', onClick: () => { setPanel(true); } }, icon('mic', 26)),
    h('div', { id: 'vpanel' }));
  buildVoice(); drawPanel();
}
function render() {
  const r = ROLES[role], view = document.getElementById('view'); if (!view) return;
  const s = route.screen; let el;
  try { el = s === 'security' ? mgmt.security() : (r.screens[s] || (() => h('p', {}, 'Unknown screen')))({ ...route.params, go, filter: route.params.filter }); }
  catch (e) { console.error(e); el = h('p', { class: 'gate bad' }, 'This screen could not load. ' + e.message); }
  const title = s === 'security' ? 'Security' : r.titles[s] || '';
  view.replaceChildren(h('div', { class: 'pagehead' }, h('h1', {}, title), h('p', {}, today())), el);
  document.querySelectorAll('[data-nav]').forEach((b) => { const on = b.dataset.nav === s || (s === 'case' && b.dataset.nav === 'queue') || (s === 'visit' && b.dataset.nav === 'list') || (s === 'detail' && b.dataset.nav === 'pipeline'); b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  document.title = `${title} · Einstein`;
}
subscribe(() => { if (role) render(); });

// ---------- voice ----------
function buildVoice() {
  const screens = allNav().map((n) => ({ ...n }));
  voice = createVoice({ navigate: (id) => go(id), screens, onState: (s) => { vstate = { ...vstate, ...s }; drawPanel(); } });
}
function setPanel(open) { panelOpen = open; drawPanel(); }
document.addEventListener('einstein:dictate', () => { setPanel(true); if (voiceSupported && !voice.listening) voice.start(); });
document.addEventListener('keydown', (e) => { if (e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); setPanel(true); voice && voice.toggle(); } if (e.key === 'Escape' && panelOpen) setPanel(false); });
function drawPanel() {
  const host = document.getElementById('vpanel'); const fab = document.getElementById('fab'); if (!host) return;
  if (fab) { fab.classList.toggle('live', vstate.listening); fab.setAttribute('aria-pressed', String(vstate.listening)); }
  if (!panelOpen) { host.replaceChildren(); return; }
  const input = h('input', { id: 'vtext', type: 'text', placeholder: 'Type a command, e.g. set weight to twelve point five', 'aria-label': 'Voice console input' });
  const send = (e) => { e && e.preventDefault(); const v = input.value; if (v.trim()) { voice.run(v); input.value = ''; } };
  host.replaceChildren(h('section', { class: 'vsheet', role: 'dialog', 'aria-label': 'Voice entry' },
    h('header', {}, h('h2', {}, 'Voice entry'), h('button', { class: 'btn ghost', onClick: () => setPanel(false), 'aria-label': 'Close voice entry' }, icon('close', 20))),
    h('button', { class: 'btn ' + (vstate.listening ? 'danger' : 'primary') + ' big', onClick: () => voice.toggle() }, icon('mic', 20), vstate.listening ? 'Stop listening' : voiceSupported ? 'Start listening' : 'Microphone not supported here'),
    h('p', { class: 'vstatus ' + (vstate.ok ? '' : 'bad'), role: 'status' }, vstate.interim ? `Hearing: ${vstate.interim}` : vstate.msg),
    h('form', { class: 'vconsole', onSubmit: send }, input, h('button', { class: 'btn secondary', type: 'submit' }, 'Run')),
    h('details', {}, h('summary', {}, 'What can I say?'), h('ul', { class: 'cmds' }, ['"Go to inventory"', '"New case"', '"Set pet name to Maple"', '"Set weight to twelve point five"', '"Check payment secured"', '"Next field" or "Previous field"', '"Save"', 'Or tap a text box and just dictate']
      .map((c) => h('li', {}, c))))));
}
signIn();
